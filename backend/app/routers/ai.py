"""AI executive brief generation (Gemini API) + DB numeric verification endpoint."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import desc, select

from backend.app.config import get_backend_settings
from backend.app.schemas import AiSummaryRequest, AiSummaryResponse, ClaimVerificationOut
from backend.app.services.gemini_client import generate_summary
from backend.app.services.verifier import verify_summary_against_db
from pipeline.db.models import AiSummary, FxRate, MarketIndex
from pipeline.db.repository import (
    create_db_engine,
    get_latest_indicators_by_code,
    get_session,
    save_ai_summary,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _engine():
    return create_db_engine(get_backend_settings().database_url)


def _gather_topic_evidence(topic: str) -> list[dict[str, Any]]:
    evidence: list[dict[str, Any]] = []
    with get_session(_engine()) as session:
        latest_ind = get_latest_indicators_by_code(session)
        topic_categories = {
            "macro": {"Macroeconomy", "Prices", "Labor", "Public Finance", "Monetary Policy"},
            "trade_energy": {"External Trade", "External Sector", "Energy Transition"},
        }
        allowed_cats = topic_categories.get(topic)

        if topic != "fx_market":
            for r in latest_ind:
                if allowed_cats is None or r.category in allowed_cats:
                    evidence.append({
                        "code": r.indicator_code,
                        "label": r.indicator_name,
                        "source": r.source,
                        "period": r.period,
                        "value": r.value,
                        "unit": r.unit,
                    })

        if topic in ("full", "fx_market"):
            fx_rows = session.execute(
                select(FxRate).order_by(desc(FxRate.rate_date))
            ).scalars().all()
            seen_ccy: set[str] = set()
            for r in fx_rows:
                if r.currency not in seen_ccy and r.currency in {"EUR", "USD", "GBP"}:
                    seen_ccy.add(r.currency)
                    evidence.append({
                        "code": f"FX_{r.currency}_MAD",
                        "label": f"{r.currency}/MAD Exchange Rate (Mid)",
                        "source": r.source,
                        "period": r.rate_date,
                        "value": r.mid_rate,
                        "unit": "MAD",
                    })

            market_rows = session.execute(
                select(MarketIndex).order_by(desc(MarketIndex.trade_date))
            ).scalars().all()
            seen_idx: set[str] = set()
            for r in market_rows:
                if r.index_code not in seen_idx:
                    seen_idx.add(r.index_code)
                    evidence.append({
                        "code": r.index_code,
                        "label": r.index_name,
                        "source": r.source,
                        "period": r.trade_date,
                        "value": r.value,
                        "unit": "pts",
                    })
                    evidence.append({
                        "code": f"{r.index_code}_CHG",
                        "label": f"{r.index_code} Daily Change",
                        "source": r.source,
                        "period": r.trade_date,
                        "value": r.change_pct,
                        "unit": "%",
                    })
    return evidence


@router.post("/summary", response_model=AiSummaryResponse)
def create_verified_ai_summary(req: AiSummaryRequest) -> AiSummaryResponse:
    settings = get_backend_settings()
    evidence = _gather_topic_evidence(req.topic)
    if not evidence:
        raise HTTPException(status_code=400, detail="Database has no records yet. Run the ETL pipeline first.")

    try:
        summary_text, model_used, provider_mode = generate_summary(
            evidence=evidence,
            topic=req.topic,
            language=req.language,
            provider=settings.llm_provider,
            groq_api_key=settings.groq_api_key,
            groq_model=settings.groq_model,
            groq_api_url=settings.groq_api_url,
            gemini_api_key=settings.gemini_api_key,
            gemini_model=settings.gemini_model,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM API request failed: {exc}") from exc

    verification = verify_summary_against_db(summary_text, evidence)

    with get_session(_engine()) as session:
        saved = save_ai_summary(session, {
            "topic": req.topic,
            "language": req.language,
            "model_name": model_used,
            "summary_text": summary_text,
            "claims": verification["claims"],
            "verified_claims": verification["verified_claims"],
            "total_claims": verification["total_claims"],
            "verification_status": verification["verification_status"],
        })

    return AiSummaryResponse(
        id=saved.id,
        topic=saved.topic,
        language=saved.language,
        model_name=saved.model_name,
        provider_mode=provider_mode,
        summary_text=saved.summary_text,
        verified_claims=saved.verified_claims,
        total_claims=saved.total_claims,
        grounding_score=verification["grounding_score"],
        verification_status=saved.verification_status,
        claims=[ClaimVerificationOut(**c) for c in verification["claims"]],
        evidence_used=evidence,
        created_at=saved.created_at.isoformat(),
    )


@router.get("/history", response_model=list[AiSummaryResponse])
def list_ai_summaries(limit: int = 10) -> list[AiSummaryResponse]:
    with get_session(_engine()) as session:
        rows = session.execute(
            select(AiSummary).order_by(desc(AiSummary.created_at)).limit(limit)
        ).scalars().all()
        out: list[AiSummaryResponse] = []
        for r in rows:
            claims = json.loads(r.claims_json or "[]")
            total = r.total_claims or len(claims)
            score = round((r.verified_claims / total) * 100.0, 1) if total > 0 else 100.0
            out.append(AiSummaryResponse(
                id=r.id,
                topic=r.topic,
                language=r.language,
                model_name=r.model_name,
                provider_mode=(
                    "grounded_fallback_no_key"
                    if "key not set" in r.model_name
                    else ("gemini_api" if "gemini" in r.model_name.lower() else "groq_api")
                ),
                summary_text=r.summary_text,
                verified_claims=r.verified_claims,
                total_claims=r.total_claims,
                grounding_score=score,
                verification_status=r.verification_status,
                claims=[ClaimVerificationOut(**c) for c in claims],
                evidence_used=[],
                created_at=r.created_at.isoformat(),
            ))
        return out
