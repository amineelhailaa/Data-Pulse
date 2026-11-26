import { useCallback, useEffect, useState } from "react";
import { Activity, BarChart3, Database, FileSpreadsheet, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "./api/client";
import { AiAnalystPanel } from "./components/AiAnalystPanel";
import { DataExplorerPanel } from "./components/DataExplorerPanel";
import { DatasetsCatalog } from "./components/DatasetsCatalog";
import { FxMarketPanel } from "./components/FxMarketPanel";
import { KpiCards } from "./components/KpiCards";
import { MacroCharts } from "./components/MacroCharts";
import { PipelineQualityPanel } from "./components/PipelineQualityPanel";
import { ThemeToggle } from "./components/ThemeToggle";
import { TradeEnergyPanel } from "./components/TradeEnergyPanel";
import { useTheme } from "./hooks/useTheme";
import type {
  AiSummaryResponse,
  CkanDataset,
  FxRate,
  Indicator,
  MarketIndex,
  OverviewResponse,
  PipelineRun,
} from "./types";

type WorkspaceTab = "overview" | "markets" | "explorer" | "pipeline";

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Activity }> = [
  { id: "overview", label: "Executive Overview", icon: Activity },
  { id: "markets", label: "Markets & Trade", icon: BarChart3 },
  { id: "explorer", label: "Data Explorer", icon: FileSpreadsheet },
  { id: "pipeline", label: "Pipeline & Audit", icon: ShieldCheck },
];

export function App() {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [fxRates, setFxRates] = useState<FxRate[]>([]);
  const [marketIndices, setMarketIndices] = useState<MarketIndex[]>([]);
  const [datasets, setDatasets] = useState<CkanDataset[]>([]);
  const [runs, setRuns] = useState<PipelineRun[]>([]);
  const [aiSummary, setAiSummary] = useState<AiSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [ov, ind, fx, mkt, ds, pipeRuns, aiHist] = await Promise.all([
        api.getOverview(),
        api.getIndicators(),
        api.getFxRates(),
        api.getMarketIndices(),
        api.getDatasets(),
        api.getPipelineRuns(),
        api.getAiHistory(),
      ]);
      setOverview(ov);
      setIndicators(ind);
      setFxRates(fx);
      setMarketIndices(mkt);
      setDatasets(ds);
      setRuns(pipeRuns);
      if (aiHist.length > 0) {
        setAiSummary(aiHist[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach the Morocco Data Pulse backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleTriggerPipeline = async (mode: "auto" | "seed_only") => {
    setTriggering(true);
    try {
      await api.triggerPipeline(mode);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pipeline trigger failed");
    } finally {
      setTriggering(false);
    }
  };

  const handleGenerateAi = async (
    topic: "full" | "macro" | "fx_market" | "trade_energy",
    language: "fr" | "en",
  ) => {
    setAiLoading(true);
    setError(null);
    try {
      const result = await api.generateAiSummary(topic, language);
      setAiSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)", color: "var(--text-primary)" }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:text-xs focus:font-semibold"
        style={{ backgroundColor: "var(--accent-primary)", color: "#ffffff" }}
      >
        Skip to main content
      </a>

      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "var(--bg-header)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "var(--accent-primary-soft)",
                  color: "var(--accent-primary-text)",
                  border: "1px solid var(--status-success-border)",
                }}
              >
                <Activity className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight" style={{ color: "var(--text-primary)" }}>
                  Morocco Data Pulse
                </h1>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  BKAM · Casablanca Bourse · HCP · Office des Changes · Energy · data.gov.ma · World Bank · IMF
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {overview && (
                <div
                  className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium md:inline-flex"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <Database className="h-3.5 w-3.5" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                  <span className="tabular-nums">
                    {overview.sources_count} sources · Quality {overview.latest_quality_score ?? "—"}%
                  </span>
                </div>
              )}

              <ThemeToggle preference={preference} onChange={setPreference} />

              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh
              </button>
            </div>
          </div>

          <nav aria-label="Dashboard sections" role="tablist" className="flex gap-1 overflow-x-auto pb-0.5">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition"
                  style={{
                    borderColor: active ? "var(--accent-primary)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm"
            style={{
              backgroundColor: "var(--status-danger-bg)",
              border: "1px solid var(--status-danger-border)",
              color: "var(--status-danger-text)",
            }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded-lg px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-primary)" }}
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="surface-card h-32 animate-pulse" />
              <div className="surface-card h-32 animate-pulse" />
            </div>
            <div className="surface-card h-64 animate-pulse" />
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <>
                {overview && <KpiCards kpis={overview.kpis} />}
                <AiAnalystPanel latestSummary={aiSummary} loading={aiLoading} onGenerate={handleGenerateAi} />
                <MacroCharts indicators={indicators} theme={resolvedTheme} />
                <FxMarketPanel fxRates={fxRates} marketIndices={marketIndices} theme={resolvedTheme} />
              </>
            )}

            {activeTab === "markets" && (
              <>
                <FxMarketPanel fxRates={fxRates} marketIndices={marketIndices} theme={resolvedTheme} showTable />
                <TradeEnergyPanel indicators={indicators} theme={resolvedTheme} />
              </>
            )}

            {activeTab === "explorer" && (
              <>
                <DataExplorerPanel indicators={indicators} />
                <DatasetsCatalog datasets={datasets} />
              </>
            )}

            {activeTab === "pipeline" && (
              <>
                <PipelineQualityPanel runs={runs} triggering={triggering} onTrigger={handleTriggerPipeline} />
                <AiAnalystPanel latestSummary={aiSummary} loading={aiLoading} onGenerate={handleGenerateAi} />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
