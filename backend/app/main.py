"""FastAPI application entrypoint for Morocco Data Pulse."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from backend.app.config import get_backend_settings
from backend.app.routers import ai, analytics, pipeline
from pipeline.db.models import MacroIndicator
from pipeline.db.repository import create_db_engine, get_session, init_db
from pipeline.run_pipeline import run_full_pipeline


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_backend_settings()
    engine = create_db_engine(settings.database_url)
    init_db(engine)
    with get_session(engine) as session:
        count = session.execute(select(func.count()).select_from(MacroIndicator)).scalar_one()
    if count == 0:
        run_full_pipeline(
            database_url=settings.database_url,
            collector_mode=settings.collector_mode,
            trigger_type="startup_bootstrap",
        )
    yield


def create_app() -> FastAPI:
    settings = get_backend_settings()
    app = FastAPI(
        title="Morocco Data Pulse API",
        version="1.0.0",
        description="Automated Moroccan macro, FX, market, trade & energy analytics with Gemini grounding verification.",
        lifespan=lifespan,
    )

    origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins or ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(analytics.router)
    app.include_router(pipeline.router)
    app.include_router(ai.router)

    @app.get("/api/health")
    def health():
        return {"status": "ok", "service": "morocco-data-pulse"}

    return app


app = create_app()
