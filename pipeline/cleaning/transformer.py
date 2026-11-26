"""Pandas cleaning, normalization, deduplication, and data quality reporting."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import pandas as pd


@dataclass
class CleaningReport:
    """Audit trail of records cleaned and quality checks performed by Pandas."""

    records_extracted: int = 0
    records_cleaned: int = 0
    duplicates_removed: int = 0
    nulls_fixed: int = 0
    invalid_rows_dropped: int = 0
    quality_score: float = 100.0
    warnings: list[str] = field(default_factory=list)


def _normalize_numeric_series(series: pd.Series) -> tuple[pd.Series, int]:
    """Coerce strings (including French comma decimals and spaces) to floats."""
    if series.empty:
        return series, 0
    before_na = int(series.isna().sum())
    cleaned_str = (
        series.astype(str)
        .str.strip()
        .replace({"None": None, "nan": None, "NaN": None, "": None, "N/A": None, "-": None})
    )
    normalized = cleaned_str.str.replace(r"\s+", "", regex=True).str.replace(",", ".", regex=False)
    numeric = pd.to_numeric(normalized, errors="coerce")
    after_na = int(numeric.isna().sum())
    coerced_invalid = max(0, after_na - before_na)
    return numeric, coerced_invalid


def clean_indicators(rows: list[dict[str, Any]], report: CleaningReport) -> list[dict[str, Any]]:
    """Clean macroeconomic, trade, labor, and energy indicators with Pandas."""
    if not rows:
        return []

    df = pd.DataFrame(rows)
    report.records_extracted += len(df)

    # Standardize text columns
    for col in ("source", "indicator_code", "indicator_name", "category", "period", "period_type", "unit", "data_origin"):
        if col not in df.columns:
            df[col] = ""
        df[col] = df[col].fillna("").astype(str).str.strip()

    # Standardize period (extract 4-digit year or ISO date)
    df["period"] = df["period"].str.slice(0, 10)
    df.loc[df["period"] == "", "period"] = pd.NA

    # Normalize numeric values
    df["value"], invalid_num_count = _normalize_numeric_series(df["value"])
    report.invalid_rows_dropped += invalid_num_count

    # Track and drop rows with missing required keys or missing numeric values
    required_mask = df["source"].ne("") & df["indicator_code"].ne("") & df["period"].notna() & df["value"].notna()
    dropped = int((~required_mask).sum())
    if dropped > 0:
        report.nulls_fixed += dropped
        report.warnings.append(f"Dropped {dropped} indicator rows missing period or numeric value.")
    df = df.loc[required_mask].copy()

    # Fill optional defaults
    missing_units = int((df["unit"] == "").sum())
    if missing_units > 0:
        df.loc[df["unit"] == "", "unit"] = "unit"
        report.nulls_fixed += missing_units

    # Round floats cleanly
    df["value"] = df["value"].round(4)

    # Sort so live API/scrape rows win over reference snapshots on deduplication
    origin_priority = {"live_api": 0, "live_scrape": 1, "reference_snapshot": 2}
    df["_priority"] = df["data_origin"].map(origin_priority).fillna(3)
    df = df.sort_values(by=["source", "indicator_code", "period", "_priority"])

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["source", "indicator_code", "period"], keep="first")
    report.duplicates_removed += before_dedup - len(df)

    df = df.drop(columns=["_priority"])
    report.records_cleaned += len(df)
    return df.to_dict(orient="records")


def clean_fx_rates(rows: list[dict[str, Any]], report: CleaningReport) -> list[dict[str, Any]]:
    """Clean Bank Al-Maghrib FX rates with Pandas."""
    if not rows:
        return []

    df = pd.DataFrame(rows)
    report.records_extracted += len(df)

    df["currency"] = df["currency"].fillna("").astype(str).str.strip().str.upper().str.slice(0, 3)
    df["rate_date"] = pd.to_datetime(df["rate_date"], errors="coerce").dt.strftime("%Y-%m-%d")

    for col in ("buy_rate", "sell_rate", "mid_rate"):
        df[col], _ = _normalize_numeric_series(df[col])

    # Impute missing mid_rate from buy/sell average when available
    missing_mid = df["mid_rate"].isna() & df["buy_rate"].notna() & df["sell_rate"].notna()
    if int(missing_mid.sum()) > 0:
        df.loc[missing_mid, "mid_rate"] = ((df.loc[missing_mid, "buy_rate"] + df.loc[missing_mid, "sell_rate"]) / 2).round(4)
        report.nulls_fixed += int(missing_mid.sum())

    # Sanity check: positive exchange rates
    valid_mask = (
        df["currency"].str.len().eq(3)
        & df["rate_date"].notna()
        & df["buy_rate"].gt(0)
        & df["sell_rate"].gt(0)
        & df["mid_rate"].gt(0)
    )
    dropped = int((~valid_mask).sum())
    if dropped > 0:
        report.invalid_rows_dropped += dropped
        report.warnings.append(f"Dropped {dropped} invalid FX rate rows.")
    df = df.loc[valid_mask].copy()

    # Ensure buy <= sell (copy slices separately to avoid Pandas CoW aliasing)
    swapped = df["buy_rate"] > df["sell_rate"]
    if int(swapped.sum()) > 0:
        new_buy = df.loc[swapped, "sell_rate"].copy()
        new_sell = df.loc[swapped, "buy_rate"].copy()
        df.loc[swapped, "buy_rate"] = new_buy
        df.loc[swapped, "sell_rate"] = new_sell
        report.nulls_fixed += int(swapped.sum())

    origin_priority = {"live_api": 0, "live_scrape": 1, "reference_snapshot": 2}
    df["_priority"] = df["data_origin"].map(origin_priority).fillna(3)
    df = df.sort_values(by=["rate_date", "currency", "_priority"])

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["rate_date", "currency"], keep="first")
    report.duplicates_removed += before_dedup - len(df)

    df = df.drop(columns=["_priority"])
    report.records_cleaned += len(df)
    return df.to_dict(orient="records")


def clean_market_indices(rows: list[dict[str, Any]], report: CleaningReport) -> list[dict[str, Any]]:
    """Clean Casablanca Bourse index series with Pandas."""
    if not rows:
        return []

    df = pd.DataFrame(rows)
    report.records_extracted += len(df)

    df["index_code"] = df["index_code"].fillna("").astype(str).str.strip().str.upper()
    df["trade_date"] = pd.to_datetime(df["trade_date"], errors="coerce").dt.strftime("%Y-%m-%d")
    df["value"], _ = _normalize_numeric_series(df["value"])
    df["change_pct"], _ = _normalize_numeric_series(df["change_pct"])
    df["volume_mad"], _ = _normalize_numeric_series(df["volume_mad"])

    missing_chg = int(df["change_pct"].isna().sum())
    if missing_chg > 0:
        df["change_pct"] = df["change_pct"].fillna(0.0)
        report.nulls_fixed += missing_chg

    valid_mask = df["index_code"].ne("") & df["trade_date"].notna() & df["value"].gt(0)
    dropped = int((~valid_mask).sum())
    if dropped > 0:
        report.invalid_rows_dropped += dropped
    df = df.loc[valid_mask].copy()

    df["volume_mad"] = df["volume_mad"].where(df["volume_mad"].notna(), None)

    origin_priority = {"live_api": 0, "live_scrape": 1, "reference_snapshot": 2}
    df["_priority"] = df["data_origin"].map(origin_priority).fillna(3)
    df = df.sort_values(by=["trade_date", "index_code", "_priority"])

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["trade_date", "index_code"], keep="first")
    report.duplicates_removed += before_dedup - len(df)

    df = df.drop(columns=["_priority"])
    report.records_cleaned += len(df)
    return df.to_dict(orient="records")


def clean_ckan_datasets(rows: list[dict[str, Any]], report: CleaningReport) -> list[dict[str, Any]]:
    """Clean and deduplicate data.gov.ma CKAN catalog records."""
    if not rows:
        return []

    df = pd.DataFrame(rows)
    report.records_extracted += len(df)

    df["dataset_id"] = df["dataset_id"].fillna("").astype(str).str.strip()
    df["title"] = df["title"].fillna("").astype(str).str.strip()
    df["resource_count"] = pd.to_numeric(df["resource_count"], errors="coerce").fillna(0).astype(int)

    valid_mask = df["dataset_id"].ne("") & df["title"].ne("")
    df = df.loc[valid_mask].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["dataset_id"], keep="first")
    report.duplicates_removed += before_dedup - len(df)

    report.records_cleaned += len(df)
    return df.to_dict(orient="records")


def compute_quality_score(report: CleaningReport) -> float:
    """Compute an interpretable 0-100 data quality score for the ETL run."""
    if report.records_extracted == 0:
        return 0.0
    clean_ratio = report.records_cleaned / report.records_extracted
    invalid_penalty = (report.invalid_rows_dropped / report.records_extracted) * 35.0
    score = max(0.0, min(100.0, round(clean_ratio * 100.0 - invalid_penalty + (report.duplicates_removed > 0) * 0.0, 2)))
    # Ensure a meaningful 0-100 score reflecting retained clean records after dedup
    valid_retained = min(1.0, (report.records_cleaned + report.duplicates_removed) / max(1, report.records_extracted))
    score = round(max(0.0, min(100.0, valid_retained * 100.0 - invalid_penalty)), 2)
    report.quality_score = score
    return score
