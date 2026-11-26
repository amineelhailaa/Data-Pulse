import {
  Bar,
  BarChart,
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

export function TradeEnergyPanel({ indicators, theme }: Props) {
  const palette = getChartTokens(theme);
  const tradeByPeriod = new Map<string, Record<string, string | number>>();
  const energyByPeriod = new Map<string, Record<string, string | number>>();

  for (const row of indicators) {
    if (["OC_EXPORTS_MAD", "OC_IMPORTS_MAD", "OC_MRE_REMITTANCES"].includes(row.indicator_code)) {
      const entry = tradeByPeriod.get(row.period) || { period: row.period };
      if (row.indicator_code === "OC_EXPORTS_MAD") entry.exports = row.value;
      if (row.indicator_code === "OC_IMPORTS_MAD") entry.imports = row.value;
      if (row.indicator_code === "OC_MRE_REMITTANCES") entry.mre = row.value;
      tradeByPeriod.set(row.period, entry);
    }

    if (["MEM_RENEWABLE_SHARE", "MEM_ENERGY_DEPENDENCY"].includes(row.indicator_code)) {
      const entry = energyByPeriod.get(row.period) || { period: row.period };
      if (row.indicator_code === "MEM_RENEWABLE_SHARE") entry.renewables = row.value;
      if (row.indicator_code === "MEM_ENERGY_DEPENDENCY") entry.dependency = row.value;
      energyByPeriod.set(row.period, entry);
    }
  }

  const tradeData = Array.from(tradeByPeriod.values()).sort((a, b) =>
    String(a.period).localeCompare(String(b.period)),
  );
  const energyData = Array.from(energyByPeriod.values()).sort((a, b) =>
    String(a.period).localeCompare(String(b.period)),
  );

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    color: palette.tooltipText,
    borderRadius: "0.5rem",
    fontSize: "12px",
  };

  return (
    <section aria-label="External trade and energy transition" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="panel-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            External Trade & MRE Remittances
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Office des Changes · Exports, imports & transfers (Billion MAD)
          </p>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tradeData}>
              <CartesianGrid vertical={false} stroke={palette.grid} />
              <XAxis dataKey="period" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="exports" name="Exports" fill={palette.primaryLine} radius={[4, 4, 0, 0]} />
              <Bar dataKey="imports" name="Imports" fill={palette.secondaryLine} radius={[4, 4, 0, 0]} />
              <Bar dataKey="mre" name="MRE Remittances" fill={palette.seriesEmerald} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Energy Transition Trajectory
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Ministry of Energy · Renewable share vs import dependency (%)
          </p>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={energyData}>
              <CartesianGrid vertical={false} stroke={palette.grid} />
              <XAxis dataKey="period" stroke={palette.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={palette.axis} fontSize={11} unit="%" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line type="monotone" dataKey="renewables" name="Renewables Share (%)" stroke={palette.seriesEmerald} strokeWidth={2.25} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="dependency" name="Import Dependency (%)" stroke={palette.primaryLine} strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
