"""SQLAlchemy ORM models for Morocco Data Pulse (compatible with SQLAlchemy 1.4 & 2.x)."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import declarative_base

Base = declarative_base()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MacroIndicator(Base):
    __tablename__ = "macro_indicators"
    __table_args__ = (
        UniqueConstraint("source", "indicator_code", "period", name="uq_indicator_source_code_period"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    source = Column(String(80), index=True, nullable=False)
    indicator_code = Column(String(80), index=True, nullable=False)
    indicator_name = Column(String(255), nullable=False)
    category = Column(String(80), index=True, nullable=False)
    period = Column(String(20), index=True, nullable=False)
    period_type = Column(String(20), default="annual", nullable=False)
    value = Column(Float, nullable=False)
    unit = Column(String(60), nullable=False)
    data_origin = Column(String(40), default="live_api", nullable=False)
    collected_at = Column(String(64), nullable=False)


class FxRate(Base):
    __tablename__ = "fx_rates"
    __table_args__ = (
        UniqueConstraint("rate_date", "currency", name="uq_fx_date_currency"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    rate_date = Column(String(20), index=True, nullable=False)
    currency = Column(String(10), index=True, nullable=False)
    buy_rate = Column(Float, nullable=False)
    sell_rate = Column(Float, nullable=False)
    mid_rate = Column(Float, nullable=False)
    source = Column(String(80), default="Bank Al-Maghrib", nullable=False)
    data_origin = Column(String(40), default="live_scrape", nullable=False)
    collected_at = Column(String(64), nullable=False)


class MarketIndex(Base):
    __tablename__ = "market_indices"
    __table_args__ = (
        UniqueConstraint("trade_date", "index_code", name="uq_market_date_code"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    trade_date = Column(String(20), index=True, nullable=False)
    index_code = Column(String(30), index=True, nullable=False)
    index_name = Column(String(120), nullable=False)
    value = Column(Float, nullable=False)
    change_pct = Column(Float, default=0.0, nullable=False)
    volume_mad = Column(Float, nullable=True)
    source = Column(String(80), default="Bourse de Casablanca", nullable=False)
    data_origin = Column(String(40), default="live_scrape", nullable=False)
    collected_at = Column(String(64), nullable=False)


class CkanDataset(Base):
    __tablename__ = "ckan_datasets"

    dataset_id = Column(String(180), primary_key=True)
    title = Column(String(300), nullable=False)
    organization = Column(String(200), nullable=False)
    category = Column(String(120), nullable=False)
    resource_count = Column(Integer, default=0, nullable=False)
    formats = Column(String(120), default="N/A", nullable=False)
    last_modified = Column(String(30), default="N/A", nullable=False)
    url = Column(String(400), nullable=False)
    data_origin = Column(String(40), default="live_api", nullable=False)
    collected_at = Column(String(64), nullable=False)


class PipelineRun(Base):
    __tablename__ = "pipeline_runs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    run_id = Column(String(80), unique=True, index=True, nullable=False)
    trigger_type = Column(String(40), default="airflow", nullable=False)
    started_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    finished_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(30), default="running", nullable=False)
    records_extracted = Column(Integer, default=0, nullable=False)
    records_cleaned = Column(Integer, default=0, nullable=False)
    duplicates_removed = Column(Integer, default=0, nullable=False)
    nulls_fixed = Column(Integer, default=0, nullable=False)
    quality_score = Column(Float, default=100.0, nullable=False)
    details_json = Column(Text, default="{}", nullable=False)


class AiSummary(Base):
    __tablename__ = "ai_summaries"

    id = Column(Integer, primary_key=True, autoincrement=True)
    topic = Column(String(60), index=True, nullable=False)
    language = Column(String(10), default="fr", nullable=False)
    model_name = Column(String(80), nullable=False)
    summary_text = Column(Text, nullable=False)
    claims_json = Column(Text, default="[]", nullable=False)
    verified_claims = Column(Integer, default=0, nullable=False)
    total_claims = Column(Integer, default=0, nullable=False)
    verification_status = Column(String(40), default="verified", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
