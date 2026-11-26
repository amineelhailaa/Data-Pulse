"""Bank Al-Maghrib (bkam.ma) FX & monetary indicators collector."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from bs4 import BeautifulSoup

from pipeline.collectors.base import CollectorResult, fetch_json, fetch_text, utc_now_iso
from pipeline.seed_data.morocco_reference import get_bkam_reference

BKAM_REF_URL = "https://www.bkam.ma/March%C3%A9s/Cours-de-change/Cours-de-reference"
BKAM_API_BASE = "https://api.centralbankofmorocco.ma/cours/Version1/api/CoursBBE"


def _parse_french_float(text: str) -> float | None:
    cleaned = re.sub(r"[^\d,.-]", "", text.strip()).replace(",", ".")
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _parse_bkam_html(html: str, now: str) -> list[dict[str, Any]]:
    """Extract reference FX rates from the BKAM HTML table."""
    soup = BeautifulSoup(html, "lxml")
    today_str = date.today().isoformat()
    rates: list[dict[str, Any]] = []

    for table in soup.find_all("table"):
        for row in table.find_all("tr"):
            cells = [td.get_text(" ", strip=True) for td in row.find_all(["td", "th"])]
            if len(cells) < 3:
                continue
            code_match = re.search(r"\b(EUR|USD|GBP|CHF|CAD|JPY|SAR|AED)\b", cells[0].upper())
            if not code_match:
                continue
            ccy = code_match.group(1)
            nums = [v for v in (_parse_french_float(c) for c in cells[1:]) if v is not None and v > 0]
            if not nums:
                continue
            if len(nums) >= 2:
                buy, sell = min(nums[0], nums[1]), max(nums[0], nums[1])
                mid = round((buy + sell) / 2, 4)
            else:
                mid = round(nums[0], 4)
                buy = round(mid * 0.992, 4)
                sell = round(mid * 1.008, 4)
            rates.append({
                "rate_date": today_str,
                "currency": ccy,
                "buy_rate": buy,
                "sell_rate": sell,
                "mid_rate": mid,
                "source": "Bank Al-Maghrib",
                "data_origin": "live_scrape",
                "collected_at": now,
            })
    return rates


def collect_bkam(mode: str = "auto", api_key: str = "", timeout: float = 12.0) -> CollectorResult:
    """Collect Bank Al-Maghrib FX rates via official API (if key set) or bkam.ma HTML."""
    ref_fx, ref_indicators = get_bkam_reference()
    if mode == "seed_only":
        return CollectorResult(
            source="Bank Al-Maghrib",
            origin="reference_snapshot",
            status="fallback",
            fx_rates=ref_fx,
            indicators=ref_indicators,
        )

    now = utc_now_iso()
    errors: list[str] = []

    # 1. Official BKAM Developer Portal REST API if user supplied BKAM_API_KEY
    if api_key:
        try:
            payload = fetch_json(
                BKAM_API_BASE,
                headers={"Ocp-Apim-Subscription-Key": api_key},
                timeout=timeout,
            )
            api_rates: list[dict[str, Any]] = []
            items = payload if isinstance(payload, list) else payload.get("data", [])
            for item in items:
                ccy = str(item.get("libDevise") or item.get("currency") or "").upper()[:3]
                if not ccy:
                    continue
                buy = float(item.get("achatClientele") or item.get("moyen") or 0)
                sell = float(item.get("venteClientele") or item.get("moyen") or buy)
                if buy > 0:
                    api_rates.append({
                        "rate_date": str(item.get("date") or date.today().isoformat())[:10],
                        "currency": ccy,
                        "buy_rate": round(buy, 4),
                        "sell_rate": round(sell, 4),
                        "mid_rate": round((buy + sell) / 2, 4),
                        "source": "Bank Al-Maghrib",
                        "data_origin": "live_api",
                        "collected_at": now,
                    })
            if api_rates:
                return CollectorResult(
                    source="Bank Al-Maghrib",
                    origin="live_api",
                    status="success",
                    fx_rates=api_rates,
                    indicators=ref_indicators,
                )
        except Exception as exc:
            errors.append(f"BKAM API: {exc}")

    # 2. Public bkam.ma reference page scrape
    try:
        html = fetch_text(BKAM_REF_URL, timeout=timeout)
        scraped_rates = _parse_bkam_html(html, now)
        if scraped_rates:
            return CollectorResult(
                source="Bank Al-Maghrib",
                origin="live_scrape",
                status="success",
                fx_rates=scraped_rates,
                indicators=ref_indicators,
            )
        errors.append("BKAM HTML parsed 0 currency rows")
    except Exception as exc:
        errors.append(f"BKAM scrape: {exc}")

    if mode == "live_only":
        return CollectorResult(
            source="Bank Al-Maghrib",
            origin="live_scrape",
            status="error",
            error="; ".join(errors),
        )

    return CollectorResult(
        source="Bank Al-Maghrib",
        origin="reference_snapshot",
        status="fallback",
        fx_rates=ref_fx,
        indicators=ref_indicators,
        error="; ".join(errors),
    )
