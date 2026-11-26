"""IMF DataMapper API v1 collector for Morocco (MAR)."""

from __future__ import annotations

from typing import Any

from pipeline.collectors.base import CollectorResult, fetch_json, utc_now_iso
from pipeline.seed_data.morocco_reference import get_imf_reference

IMF_INDICATORS: list[tuple[str, str, str, str]] = [
    ("NGDP_RPCH", "Real GDP Growth (IMF WEO)", "Macroeconomy", "%"),
    ("PCPIPCH", "Consumer Price Inflation (IMF WEO)", "Prices", "%"),
    ("GGXWDG_NGDP", "General Government Gross Debt (% of GDP)", "Public Finance", "% of GDP"),
    ("BCA_NGDPD", "Current Account Balance (% of GDP)", "External Sector", "% of GDP"),
]


def collect_imf(mode: str = "auto", timeout: float = 12.0) -> CollectorResult:
    """Fetch Morocco macro projections and historical series from IMF DataMapper."""
    if mode == "seed_only":
        return CollectorResult(
            source="IMF",
            origin="reference_snapshot",
            status="fallback",
            indicators=get_imf_reference(),
        )

    records: list[dict[str, Any]] = []
    errors: list[str] = []
    now = utc_now_iso()

    for code, name, category, unit in IMF_INDICATORS:
        url = f"https://www.imf.org/external/datamapper/api/v1/{code}/MAR"
        try:
            payload = fetch_json(url, timeout=timeout)
            mar_series = payload.get("values", {}).get(code, {}).get("MAR", {})
            for period, val in mar_series.items():
                if str(period).isdigit() and 2018 <= int(period) <= 2028:
                    records.append({
                        "source": "IMF",
                        "indicator_code": code,
                        "indicator_name": name,
                        "category": category,
                        "period": str(period),
                        "period_type": "annual",
                        "value": float(val) if val is not None else None,
                        "unit": unit,
                        "data_origin": "live_api",
                        "collected_at": now,
                    })
        except Exception as exc:
            errors.append(f"{code}: {exc}")

    if records:
        return CollectorResult(
            source="IMF",
            origin="live_api",
            status="success",
            indicators=records,
            error="; ".join(errors) if errors else None,
        )

    if mode == "live_only":
        return CollectorResult(
            source="IMF",
            origin="live_api",
            status="error",
            error="; ".join(errors) or "No IMF records returned",
        )

    return CollectorResult(
        source="IMF",
        origin="reference_snapshot",
        status="fallback",
        indicators=get_imf_reference(),
        error="; ".join(errors),
    )
