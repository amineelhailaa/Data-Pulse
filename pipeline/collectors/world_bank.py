"""World Bank REST v2 API collector for Morocco (MAR)."""

from __future__ import annotations

from typing import Any

from pipeline.collectors.base import CollectorResult, fetch_json, utc_now_iso
from pipeline.seed_data.morocco_reference import get_world_bank_reference

WORLD_BANK_INDICATORS: list[tuple[str, str, str, str, float]] = [
    ("NY.GDP.MKTP.CD", "GDP (current US$)", "Macroeconomy", "Billion USD", 1e-9),
    ("NY.GDP.MKTP.KD.ZG", "GDP growth (annual %)", "Macroeconomy", "%", 1.0),
    ("FP.CPI.TOTL.ZG", "Inflation, consumer prices (annual %)", "Prices", "%", 1.0),
    ("SL.UEM.TOTL.ZS", "Unemployment, total (% of labor force)", "Labor", "%", 1.0),
    ("NE.TRD.GNFS.ZS", "Trade (% of GDP)", "External Trade", "% of GDP", 1.0),
]


def collect_world_bank(mode: str = "auto", timeout: float = 12.0) -> CollectorResult:
    """Fetch Morocco macroeconomic series from api.worldbank.org/v2."""
    if mode == "seed_only":
        return CollectorResult(
            source="World Bank",
            origin="reference_snapshot",
            status="fallback",
            indicators=get_world_bank_reference(),
        )

    records: list[dict[str, Any]] = []
    errors: list[str] = []
    now = utc_now_iso()

    for code, default_name, category, unit, scale in WORLD_BANK_INDICATORS:
        url = f"https://api.worldbank.org/v2/country/MAR/indicator/{code}"
        try:
            payload = fetch_json(url, params={"format": "json", "per_page": 12}, timeout=timeout)
            if isinstance(payload, list) and len(payload) > 1 and isinstance(payload[1], list):
                for item in payload[1]:
                    raw_val = item.get("value")
                    records.append({
                        "source": "World Bank",
                        "indicator_code": code,
                        "indicator_name": item.get("indicator", {}).get("value") or default_name,
                        "category": category,
                        "period": str(item.get("date", "")),
                        "period_type": "annual",
                        "value": round(float(raw_val) * scale, 4) if raw_val is not None else None,
                        "unit": unit,
                        "data_origin": "live_api",
                        "collected_at": now,
                    })
        except Exception as exc:
            errors.append(f"{code}: {exc}")

    if records:
        return CollectorResult(
            source="World Bank",
            origin="live_api",
            status="success",
            indicators=records,
            error="; ".join(errors) if errors else None,
        )

    if mode == "live_only":
        return CollectorResult(
            source="World Bank",
            origin="live_api",
            status="error",
            error="; ".join(errors) or "No records returned",
        )

    return CollectorResult(
        source="World Bank",
        origin="reference_snapshot",
        status="fallback",
        indicators=get_world_bank_reference(),
        error="; ".join(errors),
    )
