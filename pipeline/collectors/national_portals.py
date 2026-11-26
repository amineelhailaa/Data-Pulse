"""National institutional portals collector: HCP, Office des Changes, Ministry of Energy."""

from __future__ import annotations

import re
from typing import Any

from bs4 import BeautifulSoup

from pipeline.collectors.base import CollectorResult, fetch_text, utc_now_iso
from pipeline.seed_data.morocco_reference import get_national_portals_reference

PORTAL_CONFIGS = [
    ("HCP", "https://www.hcp.ma", "HCP_CPI_YOY", "National Consumer Price Index YoY (%)", "Prices", "%", r"(?:IPC|inflation)[^\d]{0,35}(\d+[.,]\d+)\s*%"),
    ("Office des Changes", "https://www.oc.gov.ma", "OC_MRE_REMITTANCES", "MRE Remittances (Billion MAD)", "External Trade", "Billion MAD", r"(?:MRE|transferts)[^\d]{0,35}(\d+[.,]\d+)"),
    ("Ministry of Energy", "https://www.mem.gov.ma", "MEM_RENEWABLE_SHARE", "Renewable Installed Capacity Share (%)", "Energy Transition", "%", r"(?:renouvelables?|renewable)[^\d]{0,35}(\d+[.,]\d+)\s*%"),
]


def collect_national_portals(mode: str = "auto", timeout: float = 12.0) -> CollectorResult:
    """Collect indicators from HCP, Office des Changes, and Ministry of Energy."""
    reference_rows = get_national_portals_reference()
    if mode == "seed_only":
        return CollectorResult(
            source="National Portals (HCP / OC / MEM)",
            origin="reference_snapshot",
            status="fallback",
            indicators=reference_rows,
        )

    now = utc_now_iso()
    live_rows: list[dict[str, Any]] = []
    errors: list[str] = []

    for source_name, url, code, name, category, unit, pattern in PORTAL_CONFIGS:
        try:
            html = fetch_text(url, timeout=timeout)
            text = BeautifulSoup(html, "lxml").get_text(" ", strip=True)
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                val = float(match.group(1).replace(",", "."))
                live_rows.append({
                    "source": source_name,
                    "indicator_code": code,
                    "indicator_name": name,
                    "category": category,
                    "period": "2025",
                    "period_type": "annual",
                    "value": round(val, 2),
                    "unit": unit,
                    "data_origin": "live_scrape",
                    "collected_at": now,
                })
            else:
                errors.append(f"{source_name}: pattern not matched on landing page")
        except Exception as exc:
            errors.append(f"{source_name}: {exc}")

    if mode == "live_only":
        return CollectorResult(
            source="National Portals (HCP / OC / MEM)",
            origin="live_scrape",
            status="success" if live_rows else "error",
            indicators=live_rows,
            error="; ".join(errors) if errors else None,
        )

    # Merge any live scraped values on top of historical series from reference snapshots
    live_keys = {(r["source"], r["indicator_code"], r["period"]) for r in live_rows}
    merged = live_rows + [
        row for row in reference_rows
        if (row["source"], row["indicator_code"], row["period"]) not in live_keys
    ]
    return CollectorResult(
        source="National Portals (HCP / OC / MEM)",
        origin="live_scrape" if live_rows else "reference_snapshot",
        status="success" if len(live_rows) == len(PORTAL_CONFIGS) else "fallback",
        indicators=merged,
        error="; ".join(errors) if errors else None,
    )
