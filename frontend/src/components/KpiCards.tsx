import { ArrowDownRight, ArrowUpRight, Radio } from "lucide-react";
import type { KpiItem } from "../types";

interface Props {
  kpis: KpiItem[];
}

function originMeta(origin: string) {
  if (origin === "live_api") {
    return {
      label: "Live API",
      bg: "var(--status-success-bg)",
      text: "var(--status-success-text)",
      border: "var(--status-success-border)",
      isLive: true,
    };
  }
  if (origin === "live_scrape") {
    return {
      label: "Live Web",
      bg: "var(--accent-secondary-soft)",
      text: "var(--accent-secondary-text)",
      border: "var(--border-subtle)",
      isLive: true,
    };
  }
  return {
    label: "Snapshot",
    bg: "var(--status-warn-bg)",
    text: "var(--status-warn-text)",
    border: "var(--status-warn-border)",
    isLive: false,
  };
}

export function KpiCards({ kpis }: Props) {
  const leadKpis = kpis.slice(0, 2);
  const secondaryKpis = kpis.slice(2);

  return (
    <section aria-label="Key macroeconomic and market indicators" className="space-y-4">
      {/* Primary benchmark strip: GDP & Inflation */}
      {leadKpis.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {leadKpis.map((kpi) => {
            const origin = originMeta(kpi.data_origin);
            return (
              <div key={kpi.key} className="surface-card p-5 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {kpi.label}
                    </h2>
                    <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                      {kpi.source} · Period {kpi.period}
                    </p>
                  </div>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: origin.bg,
                      color: origin.text,
                      border: `1px solid ${origin.border}`,
                    }}
                  >
                    {origin.isLive && <Radio className="h-3 w-3" aria-hidden="true" />}
                    {origin.label}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="tabular-nums text-3xl font-bold tracking-tight"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {kpi.value !== null
                        ? kpi.value.toLocaleString("en-US", { maximumFractionDigits: 4 })
                        : "—"}
                    </span>
                    <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
                      {kpi.unit}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Secondary unified metric rail — single container divided by hairlines */}
      {secondaryKpis.length > 0 && (
        <div className="surface-card overflow-hidden">
          <div className="grid grid-cols-1 divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3 lg:divide-x"
               style={{ borderColor: "var(--border-subtle)" }}>
            {secondaryKpis.map((kpi, idx) => {
              const origin = originMeta(kpi.data_origin);
              const isPositive = (kpi.delta ?? 0) >= 0;
              return (
                <div
                  key={kpi.key}
                  className="p-4 transition-colors"
                  style={{
                    borderColor: "var(--border-subtle)",
                    borderTopWidth: idx >= 3 ? "1px" : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {kpi.label}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: origin.bg,
                        color: origin.text,
                      }}
                    >
                      {origin.label}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className="tabular-nums text-2xl font-bold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {kpi.value !== null
                          ? kpi.value.toLocaleString("en-US", { maximumFractionDigits: 4 })
                          : "—"}
                      </span>
                      <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                        {kpi.unit}
                      </span>
                    </div>

                    {kpi.delta !== undefined && kpi.delta !== null && (
                      <span
                        className="tabular-nums inline-flex items-center gap-0.5 text-xs font-semibold"
                        style={{
                          color: isPositive ? "var(--status-success-text)" : "var(--status-danger-text)",
                        }}
                      >
                        {isPositive ? (
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isPositive ? "+" : ""}
                        {kpi.delta}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
                    {kpi.source} · {kpi.period}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
