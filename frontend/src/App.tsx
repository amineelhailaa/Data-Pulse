import { useCallback, useEffect, useState } from "react";
import { Download, LayoutGrid, Menu, Plus } from "lucide-react";
import { api } from "./api/client";
import { AiAnalystPanel } from "./components/AiAnalystPanel";
import { DataExplorerPanel } from "./components/DataExplorerPanel";
import { DatasetsCatalog } from "./components/DatasetsCatalog";
import { DomainCards } from "./components/DomainCards";
import { FxMarketPanel } from "./components/FxMarketPanel";
import { KpiCards } from "./components/KpiCards";
import { MacroCharts } from "./components/MacroCharts";
import { OverviewSplit } from "./components/OverviewSplit";
import { PipelineQualityPanel } from "./components/PipelineQualityPanel";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { ThemeToggle } from "./components/ThemeToggle";
import { TradeEnergyPanel } from "./components/TradeEnergyPanel";
import { useTheme } from "./hooks/useTheme";
import type {
  AiConfigResponse,
  AiSummaryResponse,
  CkanDataset,
  FxRate,
  Indicator,
  MarketIndex,
  OverviewResponse,
  PipelineRun,
} from "./types";

const SECTION_META: Record<NavSection, { breadcrumb: string; title: string }> = {
  overview: { breadcrumb: "Dashboard", title: "Morocco Economic Pulse" },
  analytics: { breadcrumb: "Analytics", title: "Macro, Trade & Energy Analytics" },
  markets: { breadcrumb: "FX & Bourse", title: "Bank Al-Maghrib & Casablanca Bourse" },
  indicators: { breadcrumb: "Indicators", title: "Cleaned Institutional Indicators" },
  datasets: { breadcrumb: "Open Data", title: "data.gov.ma CKAN Catalog" },
  pipeline: { breadcrumb: "Pipeline & Audit", title: "Airflow ETL & Fact-Check Audit" },
};

export function App() {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [explorerSource, setExplorerSource] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [fxRates, setFxRates] = useState<FxRate[]>([]);
  const [marketIndices, setMarketIndices] = useState<MarketIndex[]>([]);
  const [datasets, setDatasets] = useState<CkanDataset[]>([]);
  const [runs, setRuns] = useState<PipelineRun[]>([]);
  const [aiConfig, setAiConfig] = useState<AiConfigResponse | null>(null);
  const [aiSummary, setAiSummary] = useState<AiSummaryResponse | null>(null);
  const [language, setLanguage] = useState<"fr" | "en">("fr");

  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [loadingTopic, setLoadingTopic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [ov, ind, fx, mkt, ds, pipeRuns, aiCfg, aiHist] = await Promise.all([
        api.getOverview(),
        api.getIndicators(),
        api.getFxRates(),
        api.getMarketIndices(),
        api.getDatasets(),
        api.getPipelineRuns(),
        api.getAiConfig(),
        api.getAiHistory(),
      ]);
      setOverview(ov);
      setIndicators(ind);
      setFxRates(fx);
      setMarketIndices(mkt);
      setDatasets(ds);
      setRuns(pipeRuns);
      setAiConfig(aiCfg);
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

  const handleTriggerPipeline = async () => {
    setTriggering(true);
    setError(null);
    try {
      await api.triggerPipeline("auto");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pipeline trigger failed");
    } finally {
      setTriggering(false);
    }
  };

  const handleGenerateAi = async (
    topic: "full" | "macro" | "fx_market" | "trade_energy",
    lang: "fr" | "en",
    provider?: string | null,
  ) => {
    setLoadingTopic(topic);
    setError(null);
    try {
      const result = await api.generateAiSummary(topic, lang, provider);
      setAiSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Brief verification failed");
    } finally {
      setLoadingTopic(null);
    }
  };

  const handleExportAll = () => {
    if (indicators.length === 0) return;
    const header = ["source", "indicator_code", "indicator_name", "category", "period", "value", "unit", "data_origin"];
    const rows = indicators.map((r) =>
      [r.source, r.indicator_code, `"${r.indicator_name.replace(/"/g, '""')}"`, r.category, r.period, r.value, r.unit, r.data_origin].join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "morocco-data-pulse.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const meta = SECTION_META[activeSection];
  const lastUpdatedText = overview?.last_updated
    ? `Last updated · ${new Date(overview.last_updated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
    : "Last updated · Today";

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: "var(--bg-canvas)", color: "var(--text-primary)" }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:text-xs focus:font-semibold"
        style={{ backgroundColor: "var(--action-primary-bg)", color: "var(--action-primary-text)" }}
      >
        Skip to main content
      </a>

      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          if (sec !== "indicators") setExplorerSource("ALL");
          setActiveSection(sec);
        }}
        onSelectInstitution={(inst) => {
          setExplorerSource(inst);
          setActiveSection("indicators");
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        qualityScore={overview?.latest_quality_score ?? null}
        triggering={triggering}
        onTriggerSync={() => void handleTriggerPipeline()}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Strip */}
        <header
          className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 backdrop-blur-md lg:px-7"
          style={{
            backgroundColor: "var(--bg-header)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
              className="btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-lg lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <LayoutGrid className="h-4 w-4" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            <span className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
              {meta.breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs sm:inline" style={{ color: "var(--text-muted)" }}>
              {lastUpdatedText}
            </span>
            <ThemeToggle preference={preference} onChange={setPreference} />
          </div>
        </header>

        {/* Main Workspace */}
        <main id="main-content" className="mx-auto w-full max-w-[1320px] flex-1 space-y-5 px-5 py-6 lg:px-7">
          {/* Title & Primary Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              {meta.title}
            </h1>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportAll}
                disabled={indicators.length === 0}
                className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </button>

              <button
                type="button"
                disabled={loadingTopic !== null || !aiConfig?.configured}
                onClick={() => void handleGenerateAi("full", language)}
                className="btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {loadingTopic ? "Verifying..." : "Verify Brief"}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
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
                className="btn-secondary rounded-md px-2.5 py-1 text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="panel-card h-24 animate-pulse" />
                <div className="panel-card h-24 animate-pulse" />
                <div className="panel-card h-24 animate-pulse" />
                <div className="panel-card h-24 animate-pulse" />
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="panel-card h-72 animate-pulse" />
                <div className="panel-card h-72 animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeSection === "overview" && (
                <>
                  {overview && <KpiCards kpis={overview.kpis} />}
                  <OverviewSplit indicators={indicators} theme={resolvedTheme} />
                  <DomainCards
                    language={language}
                    onLanguageChange={setLanguage}
                    loadingTopic={loadingTopic}
                    onVerifyBrief={(topic) => void handleGenerateAi(topic, language)}
                    onInspectSection={(sec) => setActiveSection(sec)}
                  />
                  <AiAnalystPanel
                    aiConfig={aiConfig}
                    latestSummary={aiSummary}
                    loading={loadingTopic !== null}
                    onGenerate={(topic, lang, prov) => void handleGenerateAi(topic, lang, prov)}
                  />
                </>
              )}

              {activeSection === "analytics" && (
                <>
                  <MacroCharts indicators={indicators} theme={resolvedTheme} />
                  <TradeEnergyPanel indicators={indicators} theme={resolvedTheme} />
                </>
              )}

              {activeSection === "markets" && (
                <FxMarketPanel fxRates={fxRates} marketIndices={marketIndices} theme={resolvedTheme} showTable />
              )}

              {activeSection === "indicators" && (
                <DataExplorerPanel
                  indicators={indicators}
                  externalSourceFilter={explorerSource}
                  externalSearchQuery={searchQuery}
                />
              )}

              {activeSection === "datasets" && <DatasetsCatalog datasets={datasets} />}

              {activeSection === "pipeline" && (
                <>
                  <PipelineQualityPanel runs={runs} triggering={triggering} onTrigger={() => void handleTriggerPipeline()} />
                  <AiAnalystPanel
                    aiConfig={aiConfig}
                    latestSummary={aiSummary}
                    loading={loadingTopic !== null}
                    onGenerate={(topic, lang, prov) => void handleGenerateAi(topic, lang, prov)}
                  />
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
