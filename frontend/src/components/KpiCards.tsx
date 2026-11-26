import { Banknote, BarChart2, Percent, TrendingUp } from "lucide-react";
import type { KpiItem } from "../types";

interface Props {
  kpis: KpiItem[];
}

function getKpiIcon(key: string) {
  if (key.includes("gdp")) return TrendingUp;
  if (key.includes("inflation") || key.includes("rate")) return Percent;
  if (key.includes("fx")) return Banknote;
  return BarChart2;
}

export function KpiCards({ kpis }: Props) {
  const topFour = kpis.slice(0, 4);

  return (
    <section aria-label="Key indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {topFour.map((kpi) => {
        const Icon = getKpiIcon(kpi.key);
        return (
          <div
            key={kpi.key}
            className="panel-card flex items-center justify-between gap-4 p-4"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                {kpi.label}
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className="tabular-nums text-[26px] font-semibold leading-none tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  {kpi.value !== null
                    ? kpi.value.toLocaleString("en-US", { maximumFractionDigits: 2 })
                    : "—"}
                </span>
                <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  {kpi.unit}
                </span>
              </div>
              <div className="mt-1.5 truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                {kpi.source} · {kpi.period}
              </div>
            </div>

            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            </div>
          </div>
        );
      })}
    </section>
  );
}
