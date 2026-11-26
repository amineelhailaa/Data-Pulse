import { useState } from "react";
import { AlertTriangle, CheckCircle2, FileCheck2 } from "lucide-react";
import type { AiSummaryResponse } from "../types";

interface Props {
  latestSummary: AiSummaryResponse | null;
  loading: boolean;
  onGenerate: (topic: "full" | "macro" | "fx_market" | "trade_energy", language: "fr" | "en") => void;
}

export function AiAnalystPanel({ latestSummary, loading, onGenerate }: Props) {
  const [topic, setTopic] = useState<"full" | "macro" | "fx_market" | "trade_energy">("full");
  const [language, setLanguage] = useState<"fr" | "en">("fr");

  const scoreOk = (latestSummary?.grounding_score ?? 0) >= 90;

  return (
    <section aria-label="Verified economic summary and database audit" className="panel-card overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            <FileCheck2 className="h-4 w-4" style={{ color: "var(--text-secondary)" }} aria-hidden="true" />
            Executive Brief & PostgreSQL Verification
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Generates a structured brief via the configured LLM API and audits every cited number against stored database rows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Brief topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value as typeof topic)}
            className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="full">Full Executive Brief</option>
            <option value="macro">Macro & Inflation</option>
            <option value="fx_market">FX & Bourse de Casablanca</option>
            <option value="trade_energy">Trade & Energy Transition</option>
          </select>

          <select
            aria-label="Brief language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as typeof language)}
            className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => onGenerate(topic, language)}
            className="btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Verifying..." : "Generate & Verify"}
          </button>
        </div>
      </div>

      {latestSummary ? (
        <div
          className="grid grid-cols-1 divide-y lg:grid-cols-12 lg:divide-x lg:divide-y-0"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="p-5 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style={{ color: "var(--text-muted)" }}>
                Model: <strong className="font-mono" style={{ color: "var(--text-primary)" }}>{latestSummary.model_name}</strong>
              </span>
              <span
                className="tabular-nums rounded-full px-2.5 py-0.5 font-semibold"
                style={{
                  backgroundColor: scoreOk ? "var(--status-success-bg)" : "var(--status-warn-bg)",
                  color: scoreOk ? "var(--status-success-text)" : "var(--status-warn-text)",
                  border: `1px solid ${scoreOk ? "var(--status-success-border)" : "var(--status-warn-border)"}`,
                }}
              >
                DB Grounding: {latestSummary.grounding_score}% ({latestSummary.verified_claims}/{latestSummary.total_claims})
              </span>
            </div>
            <div
              className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {latestSummary.summary_text}
            </div>
          </div>

          <div className="p-5 lg:col-span-5" style={{ backgroundColor: "var(--bg-surface-subtle)" }}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Numeric Claim Audit
            </h3>
            {latestSummary.claims.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No numeric figures extracted from this brief.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {latestSummary.claims.map((c, idx) => {
                  const ok = c.status === "verified" || c.status === "rounded_match";
                  return (
                    <div key={`${c.cited_text}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="tabular-nums font-semibold" style={{ color: "var(--text-primary)" }}>
                          {c.cited_text}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: ok ? "var(--status-success-text)" : "var(--status-danger-text)" }}
                        >
                          {ok ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {c.status}
                        </span>
                      </div>
                      {c.matched_metric && (
                        <div className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                          DB: {c.matched_metric} ({c.matched_source}, {c.matched_period}) ={" "}
                          <strong className="tabular-nums" style={{ color: "var(--text-primary)" }}>
                            {c.db_value} {c.db_unit}
                          </strong>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          Select a focus area above or click <strong>Verify Brief</strong> on any domain card to audit figures against PostgreSQL.
        </div>
      )}
    </section>
  );
}
