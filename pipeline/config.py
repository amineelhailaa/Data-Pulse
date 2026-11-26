"""Configuration settings for the Data Pulse ETL pipeline."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache


@dataclass
class PipelineSettings:
    database_url: str
    collector_mode: str
    bkam_api_key: str
    http_timeout_seconds: float


@lru_cache(maxsize=1)
def get_pipeline_settings() -> PipelineSettings:
    return PipelineSettings(
        database_url=os.getenv("DATABASE_URL", "sqlite:///./datapulse.db"),
        collector_mode=os.getenv("COLLECTOR_MODE", "auto"),
        bkam_api_key=os.getenv("BKAM_API_KEY", ""),
        http_timeout_seconds=float(os.getenv("HTTP_TIMEOUT_SECONDS", "12.0")),
    )
