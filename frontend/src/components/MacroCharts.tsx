import {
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
import type { Indicator } from "../types";

interface Props {
  indicators: Indicator[];
  theme: ResolvedTheme;
}

function buildSeries(indicators: Indicator[], codes: string[]) {
  const byPeriod = new Map<string, Record<string, string | number>>();
  for (const row of indicators) {
    if (!codes.includes(row.indicator_code)) continue;
    const entry = byPeriod.get(row.period) || { period: row.period };
    if (row.source === "World Bank") entry.worldBank = row.value;
    if (row.source === "IMF") entry.imf = row.value;
    if (row.source === "HCP") entry.hcp = row.value;
    byPeriod.set(row.period, entry);
  }
  return Array.from(byPeriod.values()).sort((a, b) => String(a.period).localeCompare(String(b.period)));
}

export function MacroCharts({ indicators, theme }: Props) {
  const palette = getChartTokens(theme);
  const growthData = buildSeries(indicators, ["NY.GDP.MKTP.KD.ZG", "NGDP_RPCH", "HCP_GDP_GROWTH"]);
  const inflationData = buildSeries(indicators, ["FP.CPI.TOTL.ZG", "PCPIPCH", "HCP_CPI_YOY"]);

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    color: palette.tooltipText,
    borderRadius: "0.5rem",
    fontSize: "12px",
  };

  return (
    <section aria-label="Macroeconomic trends" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="panel-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Real GDP Growth (%)
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            World Bank vs IMF WEO vs HCP Morocco
          </p>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={growthData}>
              <CartesianGrid vertical={false} stroke={palette.grid} />
              <XAxis dataKey="period" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={palette.axis} fontSize={11} unit="%" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line type="monotone" dataKey="worldBank" name="World Bank" stroke={palette.secondaryLine} strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="imf" name="IMF WEO" stroke={palette.primaryLine} strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              <Line type="monotone" dataKey="hcp" name="HCP" stroke={palette.seriesEmerald} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            CPI Inflation Rate (%)
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Annual consumer price variation across institutions
          </p>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={inflationData}>
              <CartesianGrid vertical={false} stroke={palette.grid} />
              <XAxis dataKey="period" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={palette.axis} fontSize={11} unit="%" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line type="monotone" dataKey="worldBank" name="World Bank" stroke={palette.secondaryLine} strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="imf" name="IMF WEO" stroke={palette.primaryLine} strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              <Line type="monotone" dataKey="hcp" name="HCP" stroke={palette.seriesAmber} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
