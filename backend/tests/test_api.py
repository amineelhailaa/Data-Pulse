"""Integration tests for FastAPI endpoints and ETL pipeline persistence."""

from fastapi.testclient import TestClient

from backend.app.config import get_backend_settings
from backend.app.main import create_app


def test_api_end_to_end_with_seed_pipeline(tmp_path, monkeypatch):
    db_file = tmp_path / "test_pulse.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("COLLECTOR_MODE", "seed_only")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_backend_settings.cache_clear()

    from pipeline.config import get_pipeline_settings
    get_pipeline_settings.cache_clear()

    app = create_app()
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        overview = client.get("/api/overview")
        assert overview.status_code == 200
        ov_json = overview.json()
        assert len(ov_json["kpis"]) >= 5
        assert ov_json["sources_count"] >= 6

        indicators = client.get("/api/indicators")
        assert indicators.status_code == 200
        assert len(indicators.json()) > 20

        fx = client.get("/api/fx-rates")
        assert fx.status_code == 200
        assert len(fx.json()) > 10

        market = client.get("/api/market")
        assert market.status_code == 200
        assert any(row["index_code"] == "MASI" for row in market.json())

        datasets = client.get("/api/datasets")
        assert datasets.status_code == 200
        assert len(datasets.json()) >= 4

        runs = client.get("/api/pipeline-runs")
        assert runs.status_code == 200
        assert runs.json()[0]["quality_score"] > 90.0

        ai_resp = client.post("/api/ai/summary", json={"topic": "full", "language": "fr"})
        assert ai_resp.status_code == 200
        ai_json = ai_resp.json()
        assert ai_json["total_claims"] > 0
        assert ai_json["grounding_score"] == 100.0
        assert ai_json["verification_status"] == "verified"

    get_backend_settings.cache_clear()
    get_pipeline_settings.cache_clear()
