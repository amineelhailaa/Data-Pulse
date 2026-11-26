import { Play, ShieldCheck } from "lucide-react";
import type { PipelineRun } from "../types";

interface Props {
  runs: PipelineRun[];
  triggering: boolean;
  onTrigger: (mode: "auto" | "seed_only") => void;
}

export function PipelineQualityPanel({ runs, triggering, onTrigger }: Props) {
  const latest = runs[0];

  return (
    <section aria-label="Airflow and Pandas ETL quality monitor" className="surface-card overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
            Airflow & Pandas Data Quality Monitor
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Daily Airflow orchestration, Pandas deduplication, format normalization & provenance audit
          </p>
        </div>

        <button
          type="button"
          disabled={triggering}
          onClick={() => onTrigger("auto")}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition disabled:opacity-50"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {triggering ? "Running ETL..." : "Run Pipeline Now"}
        </button>
      </div>

      {latest && (
        <div
          className="grid grid-cols-2 divide-x divide-y border-b sm:grid-cols-5 sm:divide-y-0"
          style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-subtle)" }}
        >
          <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Quality Score</div>
            <div className="tabular-nums mt-1 text-xl font-bold" style={{ color: "var(--status-success-text)" }}>
              {latest.quality_score}%
            </div>
          </div>
          <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Extracted</div>
            <div className="tabular-nums mt-1 text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {latest.records_extracted}
            </div>
          </div>
          <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Cleaned & Loaded</div>
            <div className="tabular-nums mt-1 text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {latest.records_cleaned}
            </div>
          </div>
          <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Duplicates Removed</div>
            <div className="tabular-nums mt-1 text-xl font-bold" style={{ color: "var(--accent-secondary-text)" }}>
              {latest.duplicates_removed}
            </div>
          </div>
          <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Nulls / Formats Fixed</div>
            <div className="tabular-nums mt-1 text-xl font-bold" style={{ color: "var(--accent-ochre-text)" }}>
              {latest.nulls_fixed}
            </div>
          </div>
        </div>
      )}

      <div className="p-5 space-y-5">
        {latest?.details?.sources && (
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Institutional Source Provenance
            </h3>
            <div className="flex flex-wrap gap-2">
              {latest.details.sources.map((src) => {
                const ok = src.status === "success";
                return (
                  <span
                    key={src.source}
                    title={src.error || src.origin}
                    className="rounded-md px-2.5 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: ok ? "var(--status-success-bg)" : "var(--status-warn-bg)",
                      color: ok ? "var(--status-success-text)" : "var(--status-warn-text)",
                      border: `1px solid ${ok ? "var(--status-success-border)" : "var(--status-warn-border)"}`,
                    }}
                  >
                    {src.source}: {src.origin === "live_api" ? "Live API" : src.origin === "live_scrape" ? "Live Web" : "Snapshot"}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                <th className="py-2.5 pr-4">Run ID</th>
                <th className="py-2.5 pr-4">Trigger</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4 text-right">Cleaned</th>
                <th className="py-2.5 text-right">Quality</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {runs.slice(0, 8).map((run) => (
                <tr key={run.run_id}>
                  <td className="py-2.5 pr-4 font-mono" style={{ color: "var(--text-primary)" }}>{run.run_id}</td>
                  <td className="py-2.5 pr-4" style={{ color: "var(--text-secondary)" }}>{run.trigger_type}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className="rounded px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: "var(--status-success-bg)",
                        color: "var(--status-success-text)",
                      }}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-4 text-right" style={{ color: "var(--text-secondary)" }}>
                    {run.records_cleaned}
                  </td>
                  <td className="tabular-nums py-2.5 text-right font-semibold" style={{ color: "var(--text-primary)" }}>
                    {run.quality_score}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
