"""Database repository with dialect-aware idempotent upserts (PostgreSQL & SQLite)."""

from __future__ import annotations

import json
from contextlib import contextmanager
from typing import Any, Iterator

from sqlalchemy import create_engine, desc, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session, sessionmaker

from pipeline.config import get_pipeline_settings
from pipeline.db.models import (
    AiSummary,
    Base,
    CkanDataset,
    FxRate,
    MacroIndicator,
    MarketIndex,
    PipelineRun,
)


def create_db_engine(database_url: str | None = None):
    url = database_url or get_pipeline_settings().database_url
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, pool_pre_ping=True, connect_args=connect_args)


def init_db(engine=None) -> None:
    eng = engine or create_db_engine()
    Base.metadata.create_all(bind=eng)


@contextmanager
def get_session(engine=None) -> Iterator[Session]:
    eng = engine or create_db_engine()
    SessionLocal = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _upsert_rows(
    session: Session,
    model: Any,
    rows: list[dict[str, Any]],
    index_elements: list[str],
    update_cols: list[str],
) -> int:
    if not rows:
        return 0
    dialect = session.bind.dialect.name if session.bind is not None else "sqlite"
    insert_fn = pg_insert if dialect == "postgresql" else sqlite_insert

    stmt = insert_fn(model).values(rows)
    update_map = {col: getattr(stmt.excluded, col) for col in update_cols}
    stmt = stmt.on_conflict_do_update(index_elements=index_elements, set_=update_map)
    session.execute(stmt)
    return len(rows)


def upsert_indicators(session: Session, rows: list[dict[str, Any]]) -> int:
    return _upsert_rows(
        session,
        MacroIndicator,
        rows,
        index_elements=["source", "indicator_code", "period"],
        update_cols=["indicator_name", "category", "period_type", "value", "unit", "data_origin", "collected_at"],
    )


def upsert_fx_rates(session: Session, rows: list[dict[str, Any]]) -> int:
    return _upsert_rows(
        session,
        FxRate,
        rows,
        index_elements=["rate_date", "currency"],
        update_cols=["buy_rate", "sell_rate", "mid_rate", "source", "data_origin", "collected_at"],
    )


def upsert_market_indices(session: Session, rows: list[dict[str, Any]]) -> int:
    return _upsert_rows(
        session,
        MarketIndex,
        rows,
        index_elements=["trade_date", "index_code"],
        update_cols=["index_name", "value", "change_pct", "volume_mad", "source", "data_origin", "collected_at"],
    )


def upsert_ckan_datasets(session: Session, rows: list[dict[str, Any]]) -> int:
    return _upsert_rows(
        session,
        CkanDataset,
        rows,
        index_elements=["dataset_id"],
        update_cols=["title", "organization", "category", "resource_count", "formats", "last_modified", "url", "data_origin", "collected_at"],
    )


def record_pipeline_run(session: Session, run_data: dict[str, Any]) -> None:
    run = PipelineRun(
        run_id=run_data["run_id"],
        trigger_type=run_data.get("trigger_type", "manual"),
        started_at=run_data["started_at"],
        finished_at=run_data.get("finished_at"),
        status=run_data.get("status", "success"),
        records_extracted=run_data.get("records_extracted", 0),
        records_cleaned=run_data.get("records_cleaned", 0),
        duplicates_removed=run_data.get("duplicates_removed", 0),
        nulls_fixed=run_data.get("nulls_fixed", 0),
        quality_score=run_data.get("quality_score", 100.0),
        details_json=json.dumps(run_data.get("details", {}), ensure_ascii=False),
    )
    session.add(run)


def save_ai_summary(session: Session, summary_data: dict[str, Any]) -> AiSummary:
    record = AiSummary(
        topic=summary_data["topic"],
        language=summary_data.get("language", "fr"),
        model_name=summary_data["model_name"],
        summary_text=summary_data["summary_text"],
        claims_json=json.dumps(summary_data.get("claims", []), ensure_ascii=False),
        verified_claims=summary_data.get("verified_claims", 0),
        total_claims=summary_data.get("total_claims", 0),
        verification_status=summary_data.get("verification_status", "verified"),
    )
    session.add(record)
    session.flush()
    return record


def get_latest_indicators_by_code(session: Session) -> list[MacroIndicator]:
    rows = session.execute(
        select(MacroIndicator).order_by(MacroIndicator.source, MacroIndicator.indicator_code, desc(MacroIndicator.period))
    ).scalars().all()
    latest: dict[tuple[str, str], MacroIndicator] = {}
    for row in rows:
        key = (row.source, row.indicator_code)
        if key not in latest:
            latest[key] = row
    return list(latest.values())
