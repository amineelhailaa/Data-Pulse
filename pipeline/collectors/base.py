"""Shared collector abstractions and resilient HTTP helpers."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

import httpx


DEFAULT_HEADERS = {
    "User-Agent": "MoroccoDataPulse/1.0 (+https://github.com/data-pulse-morocco)",
    "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
}


@dataclass
class CollectorResult:
    """Standardized output produced by every data collector."""

    source: str
    origin: str  # "live_api" | "live_scrape" | "reference_snapshot"
    status: str  # "success" | "fallback" | "error"
    indicators: list[dict[str, Any]] = field(default_factory=list)
    fx_rates: list[dict[str, Any]] = field(default_factory=list)
    market_indices: list[dict[str, Any]] = field(default_factory=list)
    ckan_datasets: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def fetch_json(url: str, params: dict[str, Any] | None = None, headers: dict[str, str] | None = None, timeout: float = 12.0) -> Any:
    """Perform a synchronous GET request and decode JSON."""
    merged_headers = {**DEFAULT_HEADERS, **(headers or {})}
    with httpx.Client(timeout=timeout, follow_redirects=True, headers=merged_headers) as client:
        response = client.get(url, params=params)
        response.raise_for_status()
        return response.json()


def fetch_text(url: str, headers: dict[str, str] | None = None, timeout: float = 12.0) -> str:
    """Perform a synchronous GET request and return decoded HTML/text."""
    merged_headers = {**DEFAULT_HEADERS, **(headers or {})}
    with httpx.Client(timeout=timeout, follow_redirects=True, headers=merged_headers) as client:
        response = client.get(url)
        response.raise_for_status()
        return response.text
