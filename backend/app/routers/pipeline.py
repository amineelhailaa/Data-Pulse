"""Pipeline monitoring and manual trigger endpoints."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter
from sqlalchemy import desc, select

from backend.app.config import get_backend_settings
from backend.app.schemas import PipelineRunOut, PipelineTriggerRequest
from pipeline.db.models import PipelineRun
from pipeline.db.repository import create_db_engine, get_session
from pipeline.run_pipeline import run_full_pipeline

router = APIRouter(prefix="/api", tags=["pipeline"])


def _engine():
    return create_db_engine(get_backend_settings().database_url)


@router.get("/pipeline-runs", response_model=list[PipelineRunOut])
def list_pipeline_runs(limit: int = 15) -> list[PipelineRunOut]:
    with get_session(_engine()) as session:
        rows = session.execute(
            select(PipelineRun).order_by(desc(PipelineRun.started_at)).limit(limit)
        ).scalars().all()
        return [
            PipelineRunOut(
                run_id=r.run_id,
                trigger_type=r.trigger_type,
                started_at=r.started_at.isoformat(),
                finished_at=r.finished_at.isoformat() if r.finished_at else None,
                status=r.status,
                records_extracted=r.records_extracted,
                records_cleaned=r.records_cleaned,
                duplicates_removed=r.duplicates_removed,
                nulls_fixed=r.nulls_fixed,
                quality_score=r.quality_score,
                details=json.loads(r.details_json or "{}"),
            )
            for r in rows
        ]


@router.post("/pipeline/trigger")
def trigger_pipeline(req: PipelineTriggerRequest) -> dict[str, Any]:
    settings = get_backend_settings()
    return run_full_pipeline(
        database_url=settings.database_url,
        collector_mode=req.mode,
        trigger_type="api_manual",
    )
