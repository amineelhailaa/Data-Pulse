import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, FileCheck2 } from "lucide-react";
import type { AiConfigResponse, AiSummaryResponse } from "../types";

interface Props {
  aiConfig: AiConfigResponse | null;
  latestSummary: AiSummaryResponse | null;
  loading: boolean;
  onGenerate: (
    topic: "full" | "macro" | "fx_market" | "trade_energy",
    language: "fr" | "en",
    provider?: string | null,
  ) => void;
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold" style={{ color: "var(--text-primary)" }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedBrief({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="space-y-2.5 pl-4">
        {bulletBuffer.map((item, idx) => (
          <li
            key={`${keyPrefix}-${idx}`}
            className="relative pl-3 text-[13.5px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            <span
              className="absolute left-0 top-[9px] h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--text-muted)" }}
              aria-hidden="true"
            />
            {renderInlineBold(item)}
          </li>
        ))}
      </ul>,
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(`bullets-${idx}`);
      return;
    }

    if (/^#{1,4}\s+/.test(trimmed)) {
      flushBullets(`bullets-${idx}`);
      const heading = trimmed.replace(/^#{1,4}\s+/, "").replace(/\*\*/g, "");
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="pt-2 text-xs font-semibold uppercase tracking-wider first:pt-0"
          style={{ color: "var(--text-primary)" }}
        >
          {heading}
        </h4>,
      );
      return;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      bulletBuffer.push(trimmed.replace(/^[-*•]\s+/, ""));
      return;
    }

    flushBullets(`bullets-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="text-[13.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        {renderInlineBold(trimmed)}
      </p>,
    );
  });

  flushBullets("bullets-end");

  return <div className="space-y-3">{blocks}</div>;
}

export function AiAnalystPanel({ aiConfig, latestSummary, loading, onGenerate }: Props) {
  const [topic, setTopic] = useState<"full" | "macro" | "fx_market" | "trade_energy">("full");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [claimFilter, setClaimFilter] = useState<"all" | "issues">("all");
  const [copied, setCopied] = useState(false);

  const isConfigured = aiConfig?.configured ?? false;
  const activeProvider = selectedProvider || aiConfig?.active_provider || "";
  const activeModel =
    aiConfig?.providers.find((p) => p.id === activeProvider)?.default_model || aiConfig?.active_model || null;

  const claims = latestSummary?.claims ?? [];
  const issueCount = claims.filter((c) => c.status !== "verified" && c.status !== "rounded_match").length;
  const visibleClaims =
    claimFilter === "issues"
      ? claims.filter((c) => c.status !== "verified" && c.status !== "rounded_match")
      : claims;

  const scoreOk = (latestSummary?.grounding_score ?? 0) >= 85;

  const handleCopy = async () => {
    if (!latestSummary) return;
    try {
      await navigator.clipboard.writeText(latestSummary.summary_text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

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
            {activeModel
              ? `Active model: ${activeModel} · Audits every cited figure against stored database rows`
              : "Configure GROQ_API_KEY or GEMINI_API_KEY in .env to enable brief generation"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiConfig && aiConfig.providers.length > 1 && (
            <select
              aria-label="Select LLM provider"
              value={activeProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {aiConfig.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.default_model})
                </option>
              ))}
            </select>
          )}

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
            disabled={loading || !isConfigured}
            onClick={() => onGenerate(topic, language, activeProvider || undefined)}
            className="btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Generating..." : "Generate & Verify"}
          </button>
        </div>
      </div>

      {!isConfigured ? (
        <div className="p-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
          No LLM provider is configured. Add <code className="font-mono">GROQ_API_KEY</code> or{" "}
          <code className="font-mono">GEMINI_API_KEY</code> to <code className="font-mono">.env</code> and restart the backend container.
        </div>
      ) : latestSummary ? (
        <div
          className="grid grid-cols-1 divide-y lg:grid-cols-12 lg:divide-x lg:divide-y-0"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {/* Left: Structured Brief Reader */}
          <div className="p-5 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {latestSummary.model_name}
                </span>
                <span style={{ color: "var(--text-muted)" }}>
                  {latestSummary.topic} · {latestSummary.language.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-2">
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
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="btn-secondary inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
                  title="Copy summary"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="max-w-[70ch]">
              <FormattedBrief text={latestSummary.summary_text} />
            </div>
          </div>

          {/* Right: Verification Audit Table */}
          <div className="p-5 lg:col-span-5" style={{ backgroundColor: "var(--bg-surface-subtle)" }}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Numeric Claim Audit
              </h3>

              <div
                role="group"
                aria-label="Filter claims"
                className="inline-flex rounded-md p-0.5 text-[11px]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <button
                  type="button"
                  aria-pressed={claimFilter === "all"}
                  onClick={() => setClaimFilter("all")}
                  className="rounded px-2 py-0.5 font-medium"
                  style={{
                    backgroundColor: claimFilter === "all" ? "var(--bg-nav-active)" : "transparent",
                    color: claimFilter === "all" ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  All ({claims.length})
                </button>
                <button
                  type="button"
                  aria-pressed={claimFilter === "issues"}
                  onClick={() => setClaimFilter("issues")}
                  className="rounded px-2 py-0.5 font-medium"
                  style={{
                    backgroundColor: claimFilter === "issues" ? "var(--bg-nav-active)" : "transparent",
                    color: claimFilter === "issues" ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  Issues ({issueCount})
                </button>
              </div>
            </div>

            {visibleClaims.length === 0 ? (
              <p className="py-4 text-xs" style={{ color: "var(--text-muted)" }}>
                {claimFilter === "issues"
                  ? "All cited figures match stored database records."
                  : "No numeric figures extracted from this brief."}
              </p>
            ) : (
              <div className="max-h-96 divide-y overflow-y-auto pr-1" style={{ borderColor: "var(--border-subtle)" }}>
                {visibleClaims.map((c, idx) => {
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
                          {c.matched_metric} ({c.matched_source}, {c.matched_period}) ={" "}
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
          Click <strong>Generate & Verify</strong> or choose a domain card above to produce an audited brief using{" "}
          <code className="font-mono text-xs">{activeModel}</code>.
        </div>
      )}
    </section>
  );
}
