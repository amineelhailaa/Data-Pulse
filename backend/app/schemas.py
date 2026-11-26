"""Pydantic schemas for API requests and responses."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class KpiItem(BaseModel):
    key: str
    label: str
    value: float | None
    unit: str
    period: str
    source: str
    data_origin: str
    delta: float | None = None


class OverviewResponse(BaseModel):
    kpis: list[KpiItem]
    latest_quality_score: float | None
    last_updated: str | None
    sources_count: int


class IndicatorOut(BaseModel):
    source: str
    indicator_code: str
    indicator_name: str
    category: str
    period: str
    period_type: str
    value: float
    unit: str
    data_origin: str
    collected_at: str


class FxRateOut(BaseModel):
    rate_date: str
    currency: str
    buy_rate: float
    sell_rate: float
    mid_rate: float
    source: str
    data_origin: str


class MarketIndexOut(BaseModel):
    trade_date: str
    index_code: str
    index_name: str
    value: float
    change_pct: float
    volume_mad: float | None
    source: str
    data_origin: str


class CkanDatasetOut(BaseModel):
    dataset_id: str
    title: str
    organization: str
    category: str
    resource_count: int
    formats: str
    last_modified: str
    url: str
    data_origin: str


class PipelineRunOut(BaseModel):
    run_id: str
    trigger_type: str
    started_at: str
    finished_at: str | None
    status: str
    records_extracted: int
    records_cleaned: int
    duplicates_removed: int
    nulls_fixed: int
    quality_score: float
    details: dict[str, Any]


class PipelineTriggerRequest(BaseModel):
    mode: str = Field(default="auto", pattern="^(auto|live_only|seed_only)$")


class AiSummaryRequest(BaseModel):
    topic: str = Field(default="full", pattern="^(full|macro|fx_market|trade_energy)$")
    language: str = Field(default="fr", pattern="^(fr|en)$")
    provider: str | None = Field(default=None, pattern="^(groq|gemini)$")
    model: str | None = None


class LlmProviderInfo(BaseModel):
    id: str
    label: str
    default_model: str


class AiConfigResponse(BaseModel):
    configured: bool
    active_provider: str | None
    active_model: str | None
    providers: list[LlmProviderInfo]


class ClaimVerificationOut(BaseModel):
    cited_text: str
    cited_number: float
    status: str  # "verified" | "rounded_match" | "mismatch" | "unverified"
    matched_metric: str | None = None
    matched_source: str | None = None
    matched_period: str | None = None
    db_value: float | None = None
    db_unit: str | None = None
    difference: float | None = None


class AiSummaryResponse(BaseModel):
    id: int
    topic: str
    language: str
    model_name: str
    provider_mode: str  # "groq_api" | "gemini_api"
    summary_text: str
    verified_claims: int
    total_claims: int
    grounding_score: float
    verification_status: str
    claims: list[ClaimVerificationOut]
    evidence_used: list[dict[str, Any]]
    created_at: str
