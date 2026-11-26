import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getChartTokens, type ResolvedTheme } from "../hooks/useTheme";
import type { FxRate, MarketIndex } from "../types";

interface Props {
  fxRates: FxRate[];
  marketIndices: MarketIndex[];
  theme: ResolvedTheme;
  showTable?: boolean;
}

export function FxMarketPanel({ fxRates, marketIndices, theme, showTable = false }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<"MASI" | "MASI20">("MASI");
  const palette = getChartTokens(theme);

  const fxByDate = new Map<string, Record<string, string | number>>();
  for (const row of fxRates) {
    if (!["EUR", "USD", "GBP"].includes(row.currency)) continue;
    const entry = fxByDate.get(row.rate_date) || { date: row.rate_date.slice(5) };
    entry[row.currency] = row.mid_rate;
    fxByDate.set(row.rate_date, entry);
  }
  const fxChartData = Array.from(fxByDate.values());

  const latestByCurrency = new Map<string, FxRate>();
  for (const row of fxRates) {
    const prev = latestByCurrency.get(row.currency);
    if (!prev || row.rate_date >= prev.rate_date) {
      latestByCurrency.set(row.currency, row);
    }
  }

  const indexData = marketIndices
    .filter((m) => m.index_code === selectedIndex)
    .map((m) => ({
      date: m.trade_date.slice(5),
      value: m.value,
      change_pct: m.change_pct,
    }));

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    color: palette.tooltipText,
    borderRadius: "0.5rem",
    fontSize: "12px",
  };

  return (
    <section aria-label="FX rates and Casablanca Stock Exchange" className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="panel-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Bank Al-Maghrib Reference FX Rates (MAD)
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              Daily EUR, USD & GBP mid-rates against the Moroccan Dirham
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fxChartData}>
                <CartesianGrid vertical={false} stroke={palette.grid} />
                <XAxis dataKey="date" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={palette.axis} fontSize={11} domain={["auto", "auto"]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line type="monotone" dataKey="EUR" stroke={palette.primaryLine} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="USD" stroke={palette.secondaryLine} strokeWidth={2} strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="GBP" stroke={palette.seriesEmerald} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel-card p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Bourse de Casablanca — {selectedIndex}
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                {selectedIndex === "MASI" ? "Moroccan All Shares Index" : "MASI 20 Most Liquid Index"} (points)
              </p>
            </div>
            <div
              role="group"
              aria-label="Select Casablanca index"
              className="inline-flex rounded-lg p-0.5"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {(["MASI", "MASI20"] as const).map((code) => {
                const active = selectedIndex === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedIndex(code)}
                    className="rounded-md px-2.5 py-1 text-xs font-medium transition"
                    style={{
                      backgroundColor: active ? "var(--bg-surface)" : "transparent",
                      color: active ? "var(--text-primary)" : "var(--text-muted)",
                    }}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={indexData}>
                <defs>
                  <pattern id="masiHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                    <line x1="0" y1="0" x2="0" y2="8" stroke={palette.hatchStroke} strokeWidth="1.5" />
                  </pattern>
                </defs>
                <CartesianGrid vertical={false} stroke={palette.grid} />
                <XAxis dataKey="date" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={palette.axis} fontSize={11} domain={["auto", "auto"]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="value"
                  name={selectedIndex}
                  stroke={palette.primaryLine}
                  strokeWidth={2}
                  fill="url(#masiHatch)"
                  fillOpacity={0.9}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {showTable && latestByCurrency.size > 0 && (
        <div className="panel-card p-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Latest BKAM Reference Currencies
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              Official buy, sell, and mid rates per foreign currency unit in MAD
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                  <th className="py-2.5 pr-4">Currency</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4 text-right">Buy (MAD)</th>
                  <th className="py-2.5 pr-4 text-right">Sell (MAD)</th>
                  <th className="py-2.5 pr-4 text-right">Mid (MAD)</th>
                  <th className="py-2.5">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {Array.from(latestByCurrency.values()).map((fx) => (
                  <tr key={fx.currency} className="tabular-nums">
                    <td className="py-2.5 pr-4 font-mono font-semibold" style={{ color: "var(--text-primary)" }}>{fx.currency}</td>
                    <td className="py-2.5 pr-4" style={{ color: "var(--text-muted)" }}>{fx.rate_date}</td>
                    <td className="py-2.5 pr-4 text-right" style={{ color: "var(--text-secondary)" }}>{fx.buy_rate.toFixed(4)}</td>
                    <td className="py-2.5 pr-4 text-right" style={{ color: "var(--text-secondary)" }}>{fx.sell_rate.toFixed(4)}</td>
                    <td className="py-2.5 pr-4 text-right font-semibold" style={{ color: "var(--text-primary)" }}>{fx.mid_rate.toFixed(4)}</td>
                    <td className="py-2.5" style={{ color: "var(--text-muted)" }}>{fx.data_origin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
