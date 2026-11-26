"""Bourse de Casablanca (casablanca-bourse.com) market indices collector."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from bs4 import BeautifulSoup

from pipeline.collectors.base import CollectorResult, fetch_text, utc_now_iso
from pipeline.seed_data.morocco_reference import get_casablanca_bourse_reference

CASABLANCA_BOURSE_URL = "https://www.casablanca-bourse.com/fr/live-market/indices"


def _parse_bourse_html(html: str, now: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "lxml")
    today_str = date.today().isoformat()
    indices: list[dict[str, Any]] = []
    text = soup.get_text(" ", strip=True)

    for code, label in [("MASI", "Moroccan All Shares Index"), ("MASI 20", "MASI 20 Most Liquid Index")]:
        pattern = re.compile(rf"\b{re.escape(code)}\b[^\d]{{0,30}}([\d\s]+[.,]\d{{2}})", re.IGNORECASE)
        match = pattern.search(text)
        if match:
            raw_val = match.group(1).replace(" ", "").replace(",", ".")
            try:
                val = float(raw_val)
            except ValueError:
                continue
            if val > 100:
                indices.append({
                    "trade_date": today_str,
                    "index_code": code.replace(" ", ""),
                    "index_name": label,
                    "value": round(val, 2),
                    "change_pct": 0.0,
                    "volume_mad": None,
                    "source": "Bourse de Casablanca",
                    "data_origin": "live_scrape",
                    "collected_at": now,
                })
    return indices


def collect_casablanca_bourse(mode: str = "auto", timeout: float = 12.0) -> CollectorResult:
    """Fetch Casablanca Stock Exchange indices (MASI / MASI20) with safe fallback."""
    if mode == "seed_only":
        return CollectorResult(
            source="Bourse de Casablanca",
            origin="reference_snapshot",
            status="fallback",
            market_indices=get_casablanca_bourse_reference(),
        )

    now = utc_now_iso()
    try:
        html = fetch_text(CASABLANCA_BOURSE_URL, timeout=timeout)
        parsed = _parse_bourse_html(html, now)
        if parsed:
            return CollectorResult(
                source="Bourse de Casablanca",
                origin="live_scrape",
                status="success",
                market_indices=parsed,
            )
        err = "Bourse de Casablanca page returned no parseable MASI index (JS/Cloudflare protected)"
    except Exception as exc:
        err = str(exc)

    if mode == "live_only":
        return CollectorResult(
            source="Bourse de Casablanca",
            origin="live_scrape",
            status="error",
            error=err,
        )

    return CollectorResult(
        source="Bourse de Casablanca",
        origin="reference_snapshot",
        status="fallback",
        market_indices=get_casablanca_bourse_reference(),
        error=err,
    )
