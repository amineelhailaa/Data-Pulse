"""End-to-end ETL runner for Morocco Data Pulse."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pipeline.cleaning.transformer import (
    CleaningReport,
    clean_ckan_datasets,
    clean_fx_rates,
    clean_indicators,
    clean_market_indices,
    compute_quality_score,
)
from pipeline.collectors import (
    collect_bkam,
    collect_casablanca_bourse,
    collect_datagov_ma,
    collect_imf,
    collect_national_portals,
    collect_world_bank,
)
from pipeline.config import get_pipeline_settings
from pipeline.db.repository import (
    create_db_engine,
    get_session,
    init_db,
    record_pipeline_run,
    upsert_ckan_datasets,
    upsert_fx_rates,
    upsert_indicators,
    upsert_market_indices,
)


def run_full_pipeline(
    database_url: str | None = None,
    collector_mode: str | None = None,
    trigger_type: str = "manual",
) -> dict[str, Any]:
    """Run extraction across all sources, clean with Pandas, and upsert into DB."""
    settings = get_pipeline_settings()
    mode = collector_mode or settings.collector_mode
    started_at = datetime.now(timezone.utc)
    run_id = f"pulse-{started_at.strftime('%Y%m%dT%H%M%S')}-{uuid4().hex[:6]}"

    results = [
        collect_world_bank(mode=mode, timeout=settings.http_timeout_seconds),
        collect_imf(mode=mode, timeout=settings.http_timeout_seconds),
        collect_datagov_ma(mode=mode, timeout=settings.http_timeout_seconds),
        collect_bkam(mode=mode, api_key=settings.bkam_api_key, timeout=settings.http_timeout_seconds),
        collect_casablanca_bourse(mode=mode, timeout=settings.http_timeout_seconds),
        collect_national_portals(mode=mode, timeout=settings.http_timeout_seconds),
    ]

    raw_indicators: list[dict[str, Any]] = []
    raw_fx: list[dict[str, Any]] = []
    raw_market: list[dict[str, Any]] = []
    raw_datasets: list[dict[str, Any]] = []
    source_statuses: list[dict[str, Any]] = []

    for res in results:
        raw_indicators.extend(res.indicators)
        raw_fx.extend(res.fx_rates)
        raw_market.extend(res.market_indices)
        raw_datasets.extend(res.ckan_datasets)
        source_statuses.append({
            "source": res.source,
            "origin": res.origin,
            "status": res.status,
            "error": res.error,
        })

    report = CleaningReport()
    cleaned_indicators = clean_indicators(raw_indicators, report)
    cleaned_fx = clean_fx_rates(raw_fx, report)
    cleaned_market = clean_market_indices(raw_market, report)
    cleaned_datasets = clean_ckan_datasets(raw_datasets, report)
    quality_score = compute_quality_score(report)

    engine = create_db_engine(database_url)
    init_db(engine)

    finished_at = datetime.now(timezone.utc)
    run_summary = {
        "run_id": run_id,
        "trigger_type": trigger_type,
        "started_at": started_at,
        "finished_at": finished_at,
        "status": "success" if report.records_cleaned > 0 else "error",
        "records_extracted": report.records_extracted,
        "records_cleaned": report.records_cleaned,
        "duplicates_removed": report.duplicates_removed,
        "nulls_fixed": report.nulls_fixed,
        "quality_score": quality_score,
        "details": {
            "mode": mode,
            "sources": source_statuses,
            "warnings": report.warnings,
            "counts": {
                "indicators": len(cleaned_indicators),
                "fx_rates": len(cleaned_fx),
                "market_indices": len(cleaned_market),
                "ckan_datasets": len(cleaned_datasets),
            },
        },
    }

    with get_session(engine) as session:
        upsert_indicators(session, cleaned_indicators)
        upsert_fx_rates(session, cleaned_fx)
        upsert_market_indices(session, cleaned_market)
        upsert_ckan_datasets(session, cleaned_datasets)
        record_pipeline_run(session, run_summary)

    return {
        "run_id": run_id,
        "status": run_summary["status"],
        "records_extracted": report.records_extracted,
        "records_cleaned": report.records_cleaned,
        "duplicates_removed": report.duplicates_removed,
        "nulls_fixed": report.nulls_fixed,
        "quality_score": quality_score,
        "sources": source_statuses,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Morocco Data Pulse ETL pipeline.")
    parser.add_argument("--mode", choices=["auto", "live_only", "seed_only"], default=None)
    parser.add_argument("--trigger", default="cli")
    args = parser.parse_args()
    summary = run_full_pipeline(collector_mode=args.mode, trigger_type=args.trigger)
    print(summary)


if __name__ == "__main__":
    main()
