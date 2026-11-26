import { useMemo, useState } from "react";
import { Calendar, Search } from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getChartTokens, type ResolvedTheme } from "../hooks/useTheme";
import type { Indicator } from "../types";

interface Props {
  indicators: Indicator[];
  theme: ResolvedTheme;
}

function sourceMonogram(source: string) {
  const parts = source.trim().split(/\s+/);
  if (parts.length === 1) return source.slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function OverviewSplit({ indicators, theme }: Props) {
  const [seriesMode, setSeriesMode] = useState<"gdp" | "cpi">("gdp");
  const [tableQuery, setTableQuery] = useState("");
  const palette = getChartTokens(theme);

  const chartData = useMemo(() => {
    const codes =
      seriesMode === "gdp"
        ? ["NY.GDP.MKTP.KD.ZG", "NGDP_RPCH"]
        : ["FP.CPI.TOTL.ZG", "PCPIPCH"];
    const byPeriod = new Map<string, { period: string; worldBank?: number; imf?: number }>();
    for (const row of indicators) {
      if (!codes.includes(row.indicator_code)) continue;
      const entry = byPeriod.get(row.period) || { period: row.period };
      if (row.source === "World Bank") entry.worldBank = row.value;
      if (row.source === "IMF") entry.imf = row.value;
      byPeriod.set(row.period, entry);
    }
    return Array.from(byPeriod.values()).sort((a, b) => a.period.localeCompare(b.period));
  }, [indicators, seriesMode]);

  const recentRows = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    const latestByCode = new Map<string, Indicator>();
    for (const row of indicators) {
      const key = `${row.source}:${row.indicator_code}`;
      const existing = latestByCode.get(key);
      if (!existing || row.period > existing.period) {
        latestByCode.set(key, row);
      }
    }
    return Array.from(latestByCode.values())
      .filter((r) =>
        q
          ? r.indicator_name.toLowerCase().includes(q) ||
            r.source.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => b.period.localeCompare(a.period) || a.source.localeCompare(b.source))
      .slice(0, 6);
  }, [indicators, tableQuery]);

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    color: palette.tooltipText,
    borderRadius: "0.5rem",
    fontSize: "12px",
  };

  return (
    <section aria-label="Macro trends and recent institutional releases" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Chart matching reference monochrome line + hatched area + dashed series */}
      <div className="panel-card p-5 lg:col-span-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {seriesMode === "gdp" ? "GDP growth over time (%)" : "Inflation CPI over time (%)"}
          </h2>

          <button
            type="button"
            onClick={() => setSeriesMode((prev) => (prev === "gdp" ? "cpi" : "gdp"))}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium"
          >
            <Calendar className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            {seriesMode === "gdp" ? "GDP · WB vs IMF" : "CPI · WB vs IMF"}
          </button>
        </div>

        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <pattern id="diagonalHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="8" stroke={palette.hatchStroke} strokeWidth="1.5" />
                </pattern>
              </defs>
              <CartesianGrid vertical={false} stroke={palette.grid} />
              <XAxis dataKey="period" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="worldBank"
                name="World Bank"
                stroke={palette.secondaryLine}
                strokeWidth={1.75}
                fill="url(#diagonalHatch)"
                fillOpacity={0.85}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="imf"
                name="IMF WEO"
                stroke={palette.primaryLine}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Recent Institutional Releases matching reference table */}
      <div className="panel-card p-5 lg:col-span-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Recent releases
          </h2>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search recent releases"
              value={tableQuery}
              onChange={(e) => setTableQuery(e.target.value)}
              placeholder="Search"
              className="w-40 rounded-lg py-1 pl-8 pr-2.5 text-xs sm:w-48"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                <th className="py-2 pr-3 font-medium">Indicator</th>
                <th className="py-2 pr-3 font-medium">Institution</th>
                <th className="py-2 pr-3 text-right font-medium">Value</th>
                <th className="py-2 text-right font-medium">Period</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {recentRows.map((row) => (
                <tr key={`${row.source}-${row.indicator_code}`}>
                  <td className="max-w-[180px] truncate py-2.5 pr-3 font-medium" style={{ color: "var(--text-primary)" }}>
                    {row.indicator_name}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                      <span
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold"
                        style={{
                          backgroundColor: "var(--bg-nav-active)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {sourceMonogram(row.source)}
                      </span>
                      <span className="truncate">{row.source}</span>
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-semibold" style={{ color: "var(--text-primary)" }}>
                    {row.value.toLocaleString("en-US", { maximumFractionDigits: 2 })} {row.unit}
                  </td>
                  <td className="tabular-nums py-2.5 text-right" style={{ color: "var(--text-muted)" }}>
                    {row.period}
                  </td>
                </tr>
              ))}
              {recentRows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center" style={{ color: "var(--text-muted)" }}>
                    No releases match &ldquo;{tableQuery}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
