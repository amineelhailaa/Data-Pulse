"""Integration tests for FastAPI endpoints and ETL pipeline persistence."""

from fastapi.testclient import TestClient
import httpx

from backend.app.config import get_backend_settings
from backend.app.main import create_app


def test_api_end_to_end_with_seed_pipeline(tmp_path, monkeypatch):
    db_file = tmp_path / "test_pulse.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("COLLECTOR_MODE", "seed_only")
    monkeypatch.setenv("LLM_PROVIDER", "auto")
    monkeypatch.setenv("GROQ_API_KEY", "")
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

        cfg_resp = client.get("/api/ai/config")
        assert cfg_resp.status_code == 200
        assert cfg_resp.json()["configured"] is False

        ai_resp = client.post("/api/ai/summary", json={"topic": "full", "language": "fr"})
        assert ai_resp.status_code == 503
        assert "No LLM provider configured" in ai_resp.json()["detail"]

    get_backend_settings.cache_clear()
    get_pipeline_settings.cache_clear()


def test_groq_summary_integration_and_verification(tmp_path, monkeypatch):
    db_file = tmp_path / "test_groq.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("COLLECTOR_MODE", "seed_only")
    monkeypatch.setenv("LLM_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_key")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")
    get_backend_settings.cache_clear()

    from pipeline.config import get_pipeline_settings
    get_pipeline_settings.cache_clear()

    captured = {}

    class DummyResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "choices": [
                    {
                        "message": {
                            "content": (
                                "### Macroéconomie\n"
                                "- **Croissance du PIB** : En 2025, la croissance (HCP) est de **3,8 %** et le taux directeur "
                                "de Bank Al-Maghrib s'établit à **2,5 %**.\n"
                                "### Marché Financier\n"
                                "- **Bourse de Casablanca** : L'indice MASI atteint **14 518,6 points**."
                            )
                        }
                    }
                ]
            }

    class DummyClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, headers=None, json=None):
            captured["url"] = url
            captured["headers"] = headers
            captured["json"] = json
            return DummyResponse()

    monkeypatch.setattr(httpx, "Client", DummyClient)

    app = create_app()
    with TestClient(app) as client:
        cfg = client.get("/api/ai/config")
        assert cfg.status_code == 200
        assert cfg.json()["configured"] is True
        assert cfg.json()["active_provider"] == "groq"
        assert cfg.json()["active_model"] == "openai/gpt-oss-120b"

        resp = client.post("/api/ai/summary", json={"topic": "full", "language": "fr"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["provider_mode"] == "groq_api"
        assert data["model_name"] == "openai/gpt-oss-120b"
        assert data["total_claims"] == 3
        assert data["verified_claims"] == 3
        assert data["grounding_score"] == 100.0
        assert captured["url"] == "https://api.groq.com/openai/v1/chat/completions"
        assert captured["headers"]["Authorization"] == "Bearer gsk_test_key"
        assert captured["json"]["model"] == "openai/gpt-oss-120b"
        assert captured["json"]["max_completion_tokens"] == 2500
        assert captured["json"]["reasoning_effort"] == "low"

    get_backend_settings.cache_clear()
    get_pipeline_settings.cache_clear()
