# Morocco Data Pulse

Automated macroeconomic, financial, trade, and energy intelligence platform for **Morocco**, implementing a full 6-stage data engineering & AI verification pipeline:

1. **Collecte (`pipeline/collectors/`)**: Automated Python collectors (`httpx`, `BeautifulSoup`) for **World Bank**, **IMF DataMapper**, **data.gov.ma (CKAN API)**, **Bank Al-Maghrib (`bkam.ma`)**, **Bourse de Casablanca**, **HCP**, **Office des Changes**, and **Ministry of Energy**.
2. **Nettoyage (`pipeline/cleaning/transformer.py`)**: Pandas normalization (French comma decimals, date standardization), missing-value handling, composite-key deduplication (prioritizing live fetches over snapshots), quality scoring, and idempotent upsert into **PostgreSQL**.
3. **Mise à jour (`airflow/dags/morocco_data_pulse_dag.py`)**: Daily scheduled **Apache Airflow** DAG (`0 7 * * *`) with parallel extraction tasks, Pandas validation, and PostgreSQL loading.
4. **API (`backend/app/`)**: **FastAPI** REST API exposing KPIs, time-series indicators, FX rates, Casablanca Bourse MASI indices, `data.gov.ma` catalog, pipeline run audits, and manual ETL triggers.
5. **Interface (`frontend/`)**: **React + TypeScript + Vite + Tailwind + Recharts** interactive analytics dashboard.
6. **IA & Fact-Checking (`backend/app/services/`)**: Direct REST integration with **Google Gemini Free Tier** (`generativelanguage.googleapis.com`), paired with a deterministic **PostgreSQL Numeric Grounding Verifier** that audits every number cited by the LLM against the database.

---

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and add your free Google AI Studio key (`GEMINI_API_KEY`):
   ```bash
   cp .env.example .env
   ```
   Get a free key at Google AI Studio (`https://aistudio.google.com/apikey`).

2. Start PostgreSQL, Airflow, FastAPI, and React:
   ```bash
   docker compose up --build
   ```

3. Open the services:
   - **Dashboard (React)**: http://localhost:5173
   - **FastAPI Docs (Swagger)**: http://localhost:8000/docs
   - **Airflow UI**: http://localhost:8080 (`admin` / `admin`)

---

## Local Development (Without Docker)

```bash
# Backend + Pipeline
python3 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
PYTHONPATH=. pytest backend/tests -v
PYTHONPATH=. uvicorn backend.app.main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev
```

## Environment Modes

- `COLLECTOR_MODE=auto` *(default)*: Queries live APIs/portals first and falls back gracefully to labeled `reference_snapshot` rows if an institutional portal blocks scraping (e.g., Cloudflare/WAF) or when offline.
- `COLLECTOR_MODE=live_only`: Strict live-only mode without fallback.
- `COLLECTOR_MODE=seed_only`: Deterministic offline mode using reference snapshots.
