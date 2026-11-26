"""Daily Apache Airflow DAG for Morocco Data Pulse ETL."""

from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timedelta, timezone
from typing import Any

from airflow.decorators import dag, task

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

DEFAULT_ARGS = {
    "owner": "datapulse",
    "depends_on_past": False,
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
}


@dag(
    dag_id="morocco_data_pulse_daily",
    description="Daily ETL for Morocco macro, FX, Bourse, trade, and energy data",
    schedule="0 7 * * *",
    start_date=datetime(2025, 1, 1, tzinfo=timezone.utc),
    catchup=False,
    default_args=DEFAULT_ARGS,
    tags=["morocco", "pandas", "etl", "datapulse"],
)
def morocco_data_pulse_dag():
    @task
    def extract_world_bank() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_world_bank(mode=s.collector_mode, timeout=s.http_timeout_seconds))

    @task
    def extract_imf() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_imf(mode=s.collector_mode, timeout=s.http_timeout_seconds))

    @task
    def extract_datagov_ma() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_datagov_ma(mode=s.collector_mode, timeout=s.http_timeout_seconds))

    @task
    def extract_bkam() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_bkam(mode=s.collector_mode, api_key=s.bkam_api_key, timeout=s.http_timeout_seconds))

    @task
    def extract_casablanca_bourse() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_casablanca_bourse(mode=s.collector_mode, timeout=s.http_timeout_seconds))

    @task
    def extract_national_portals() -> dict[str, Any]:
        s = get_pipeline_settings()
        return asdict(collect_national_portals(mode=s.collector_mode, timeout=s.http_timeout_seconds))

    @task
    def clean_and_validate(extracted_batches: list[dict[str, Any]]) -> dict[str, Any]:
        raw_indicators: list[dict[str, Any]] = []
        raw_fx: list[dict[str, Any]] = []
        raw_market: list[dict[str, Any]] = []
        raw_datasets: list[dict[str, Any]] = []
        source_statuses: list[dict[str, Any]] = []

        for batch in extracted_batches:
            raw_indicators.extend(batch.get("indicators", []))
            raw_fx.extend(batch.get("fx_rates", []))
            raw_market.extend(batch.get("market_indices", []))
            raw_datasets.extend(batch.get("ckan_datasets", []))
            source_statuses.append({
                "source": batch.get("source"),
                "origin": batch.get("origin"),
                "status": batch.get("status"),
                "error": batch.get("error"),
            })

        report = CleaningReport()
        cleaned_indicators = clean_indicators(raw_indicators, report)
        cleaned_fx = clean_fx_rates(raw_fx, report)
        cleaned_market = clean_market_indices(raw_market, report)
        cleaned_datasets = clean_ckan_datasets(raw_datasets, report)
        quality_score = compute_quality_score(report)

        return {
            "indicators": cleaned_indicators,
            "fx_rates": cleaned_fx,
            "market_indices": cleaned_market,
            "ckan_datasets": cleaned_datasets,
            "metrics": {
                "records_extracted": report.records_extracted,
                "records_cleaned": report.records_cleaned,
                "duplicates_removed": report.duplicates_removed,
                "nulls_fixed": report.nulls_fixed,
                "quality_score": quality_score,
                "warnings": report.warnings,
                "sources": source_statuses,
            },
        }

    @task
    def load_to_postgres(cleaned_payload: dict[str, Any], **context: Any) -> dict[str, Any]:
        metrics = cleaned_payload["metrics"]
        started_at = datetime.now(timezone.utc)
        dag_run = context.get("dag_run")
        run_id = dag_run.run_id if dag_run else f"airflow-{started_at.strftime('%Y%m%dT%H%M%S')}"

        engine = create_db_engine()
        init_db(engine)

        with get_session(engine) as session:
            upsert_indicators(session, cleaned_payload["indicators"])
            upsert_fx_rates(session, cleaned_payload["fx_rates"])
            upsert_market_indices(session, cleaned_payload["market_indices"])
            upsert_ckan_datasets(session, cleaned_payload["ckan_datasets"])
            record_pipeline_run(session, {
                "run_id": run_id,
                "trigger_type": "airflow",
                "started_at": started_at,
                "finished_at": datetime.now(timezone.utc),
                "status": "success" if metrics["records_cleaned"] > 0 else "error",
                "records_extracted": metrics["records_extracted"],
                "records_cleaned": metrics["records_cleaned"],
                "duplicates_removed": metrics["duplicates_removed"],
                "nulls_fixed": metrics["nulls_fixed"],
                "quality_score": metrics["quality_score"],
                "details": {
                    "sources": metrics["sources"],
                    "warnings": metrics["warnings"],
                },
            })
        return {"run_id": run_id, "quality_score": metrics["quality_score"]}

    batches = [
        extract_world_bank(),
        extract_imf(),
        extract_datagov_ma(),
        extract_bkam(),
        extract_casablanca_bourse(),
        extract_national_portals(),
    ]
    cleaned = clean_and_validate(batches)
    load_to_postgres(cleaned)


morocco_data_pulse_dag()
