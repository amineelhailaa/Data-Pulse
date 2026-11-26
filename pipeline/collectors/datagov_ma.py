"""Morocco Open Data Portal (data.gov.ma) CKAN Action API collector."""

from __future__ import annotations

from typing import Any

from pipeline.collectors.base import CollectorResult, fetch_json, utc_now_iso
from pipeline.seed_data.morocco_reference import get_datagov_ma_reference

SEARCH_QUERIES = ["economie", "energie", "finances", "commerce", "emploi"]


def collect_datagov_ma(mode: str = "auto", timeout: float = 12.0) -> CollectorResult:
    """Query data.gov.ma CKAN API for public Moroccan datasets."""
    if mode == "seed_only":
        return CollectorResult(
            source="data.gov.ma",
            origin="reference_snapshot",
            status="fallback",
            ckan_datasets=get_datagov_ma_reference(),
        )

    url = "https://www.data.gov.ma/data/api/3/action/package_search"
    now = utc_now_iso()
    seen_ids: set[str] = set()
    datasets: list[dict[str, Any]] = []
    errors: list[str] = []

    for query in SEARCH_QUERIES:
        try:
            payload = fetch_json(url, params={"q": query, "rows": 5}, timeout=timeout)
            if payload.get("success"):
                for pkg in payload.get("result", {}).get("results", []):
                    ds_id = str(pkg.get("name") or pkg.get("id") or "").strip()
                    if not ds_id or ds_id in seen_ids:
                        continue
                    seen_ids.add(ds_id)
                    resources = pkg.get("resources", [])
                    formats = sorted({
                        str(r.get("format", "")).upper()
                        for r in resources
                        if r.get("format")
                    })
                    groups = pkg.get("groups", [])
                    category = groups[0].get("title") if groups else query.capitalize()
                    org = (pkg.get("organization") or {}).get("title") or "Administration Marocaine"
                    datasets.append({
                        "dataset_id": ds_id,
                        "title": str(pkg.get("title") or ds_id),
                        "organization": str(org),
                        "category": str(category),
                        "resource_count": len(resources),
                        "formats": ", ".join(formats) if formats else "N/A",
                        "last_modified": str(pkg.get("metadata_modified") or "")[:10] or "N/A",
                        "url": f"https://www.data.gov.ma/data/dataset/{ds_id}",
                        "data_origin": "live_api",
                        "collected_at": now,
                    })
        except Exception as exc:
            errors.append(f"{query}: {exc}")

    if datasets:
        return CollectorResult(
            source="data.gov.ma",
            origin="live_api",
            status="success",
            ckan_datasets=datasets,
            error="; ".join(errors) if errors else None,
        )

    if mode == "live_only":
        return CollectorResult(
            source="data.gov.ma",
            origin="live_api",
            status="error",
            error="; ".join(errors) or "No datasets returned",
        )

    return CollectorResult(
        source="data.gov.ma",
        origin="reference_snapshot",
        status="fallback",
        ckan_datasets=get_datagov_ma_reference(),
        error="; ".join(errors),
    )
