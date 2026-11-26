import type {
  AiConfigResponse,
  AiSummaryResponse,
  CkanDataset,
  FxRate,
  Indicator,
  MarketIndex,
  OverviewResponse,
  PipelineRun,
} from "../types";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(body || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getOverview: () => request<OverviewResponse>("/api/overview"),
  getIndicators: (params?: { source?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.source) qs.set("source", params.source);
    if (params?.category) qs.set("category", params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Indicator[]>(`/api/indicators${suffix}`);
  },
  getFxRates: () => request<FxRate[]>("/api/fx-rates"),
  getMarketIndices: () => request<MarketIndex[]>("/api/market"),
  getDatasets: () => request<CkanDataset[]>("/api/datasets"),
  getPipelineRuns: () => request<PipelineRun[]>("/api/pipeline-runs"),
  triggerPipeline: (mode: "auto" | "live_only" | "seed_only" = "auto") =>
    request<{ run_id: string; status: string; quality_score: number }>("/api/pipeline/trigger", {
      method: "POST",
      body: JSON.stringify({ mode }),
    }),
  getAiConfig: () => request<AiConfigResponse>("/api/ai/config"),
  generateAiSummary: (
    topic: "full" | "macro" | "fx_market" | "trade_energy",
    language: "fr" | "en",
    provider?: string | null,
  ) =>
    request<AiSummaryResponse>("/api/ai/summary", {
      method: "POST",
      body: JSON.stringify({ topic, language, ...(provider ? { provider } : {}) }),
    }),
  getAiHistory: () => request<AiSummaryResponse[]>("/api/ai/history"),
};
