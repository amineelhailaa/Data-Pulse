import { useState } from "react";
import { CheckCircle2, Folder, Pencil, Search, SlidersHorizontal } from "lucide-react";
import type { NavSection } from "./Sidebar";

type TopicKey = "macro" | "fx_market" | "trade_energy" | "full";

interface Props {
  language: "fr" | "en";
  onLanguageChange: (lang: "fr" | "en") => void;
  loadingTopic: string | null;
  onVerifyBrief: (topic: TopicKey) => void;
  onInspectSection: (section: NavSection) => void;
}

const DOMAIN_CARDS: Array<{
  topic: TopicKey;
  title: string;
  description: string;
  sourcesLabel: string;
  targetSection: NavSection;
}> = [
  {
    topic: "macro",
    title: "Macro & Inflation",
    description: "Real GDP growth, CPI inflation, public debt, and labor rates across HCP, IMF, and World Bank.",
    sourcesLabel: "3 sources",
    targetSection: "analytics",
  },
  {
    topic: "fx_market",
    title: "FX & Casablanca Bourse",
    description: "Bank Al-Maghrib reference Dirham exchange rates paired with MASI and MASI 20 market sessions.",
    sourcesLabel: "2 sources",
    targetSection: "markets",
  },
  {
    topic: "trade_energy",
    title: "Trade & MRE Flows",
    description: "Goods exports, imports, diaspora remittances, and tourism receipts from Office des Changes.",
    sourcesLabel: "2 sources",
    targetSection: "analytics",
  },
  {
    topic: "full",
    title: "Energy & Open Data",
    description: "Renewable installed share, net electricity demand, and indexed data.gov.ma public datasets.",
    sourcesLabel: "8 sources",
    targetSection: "datasets",
  },
];

export function DomainCards({
  language,
  onLanguageChange,
  loadingTopic,
  onVerifyBrief,
  onInspectSection,
}: Props) {
  const [query, setQuery] = useState("");

  const visibleCards = DOMAIN_CARDS.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
  });

  return (
    <section aria-label="Economic data domains and verification briefs" className="panel-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          Data domains & verified briefs
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search domains"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-40 rounded-lg py-1.5 pl-8 pr-3 text-xs sm:w-48"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => onLanguageChange(language === "fr" ? "en" : "fr")}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
            title="Toggle brief language"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            Brief: {language.toUpperCase()}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visibleCards.map((card) => {
          const isBusy = loadingTopic === card.topic;
          return (
            <div
              key={card.topic}
              className="flex flex-col justify-between rounded-xl p-4"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div
                    className="flex h-10 w-12 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <Folder className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                    {card.sourcesLabel}
                  </span>
                </div>

                <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  {card.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {card.description}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingTopic !== null}
                  onClick={() => onVerifyBrief(card.topic)}
                  className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isBusy ? "Verifying..." : "Verify Brief"}
                </button>
                <button
                  type="button"
                  onClick={() => onInspectSection(card.targetSection)}
                  className="btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  Inspect
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
