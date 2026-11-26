import { useEffect, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import type { Indicator } from "../types";

interface Props {
  indicators: Indicator[];
  externalSourceFilter?: string;
  externalSearchQuery?: string;
}

export function DataExplorerPanel({
  indicators,
  externalSourceFilter = "ALL",
  externalSearchQuery = "",
}: Props) {
  const [sourceFilter, setSourceFilter] = useState(externalSourceFilter);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [query, setQuery] = useState(externalSearchQuery);

  useEffect(() => {
    setSourceFilter(externalSourceFilter);
  }, [externalSourceFilter]);

  useEffect(() => {
    setQuery(externalSearchQuery);
  }, [externalSearchQuery]);

  const sources = useMemo(
    () => Array.from(new Set(indicators.map((i) => i.source))).sort(),
    [indicators],
  );
  const categories = useMemo(
    () => Array.from(new Set(indicators.map((i) => i.category))).sort(),
    [indicators],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indicators
      .filter((row) => (sourceFilter === "ALL" ? true : row.source === sourceFilter))
      .filter((row) => (categoryFilter === "ALL" ? true : row.category === categoryFilter))
      .filter((row) =>
        q
          ? row.indicator_name.toLowerCase().includes(q) ||
            row.indicator_code.toLowerCase().includes(q) ||
            row.source.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => b.period.localeCompare(a.period) || a.source.localeCompare(b.source));
  }, [indicators, sourceFilter, categoryFilter, query]);

  const handleExportCsv = () => {
    const header = ["source", "indicator_code", "indicator_name", "category", "period", "value", "unit", "data_origin"];
    const rows = filtered.map((r) =>
      [r.source, r.indicator_code, `"${r.indicator_name.replace(/"/g, '""')}"`, r.category, r.period, r.value, r.unit, r.data_origin].join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "morocco-data-pulse-indicators.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Indicator explorer" className="panel-card overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Cleaned Indicators Explorer
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            {filtered.length} normalized records stored in PostgreSQL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Filter indicators"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter indicator or code..."
              className="min-h-[36px] rounded-lg pl-8 pr-3 text-xs"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="ALL">All Institutions</option>
            {sources.map((src) => (
              <option key={src} value={src}>{src}</option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
            No indicators match the active filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSourceFilter("ALL");
              setCategoryFilter("ALL");
              setQuery("");
            }}
            className="btn-primary mt-3 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0" style={{ backgroundColor: "var(--bg-surface-subtle)" }}>
              <tr className="border-b uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Indicator</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Period</th>
                <th className="px-4 py-2.5 text-right">Value</th>
                <th className="px-4 py-2.5">Unit</th>
                <th className="px-4 py-2.5">Origin</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {filtered.slice(0, 100).map((row, idx) => (
                <tr key={`${row.source}-${row.indicator_code}-${row.period}-${idx}`}>
                  <td className="px-4 py-2.5 font-medium" style={{ color: "var(--text-primary)" }}>{row.source}</td>
                  <td className="px-4 py-2.5" style={{ color: "var(--text-secondary)" }}>
                    <div>{row.indicator_name}</div>
                    <div className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>{row.indicator_code}</div>
                  </td>
                  <td className="px-4 py-2.5" style={{ color: "var(--text-muted)" }}>{row.category}</td>
                  <td className="tabular-nums px-4 py-2.5 font-medium" style={{ color: "var(--text-primary)" }}>{row.period}</td>
                  <td className="tabular-nums px-4 py-2.5 text-right font-semibold" style={{ color: "var(--text-primary)" }}>
                    {row.value.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                  </td>
                  <td className="px-4 py-2.5" style={{ color: "var(--text-muted)" }}>{row.unit}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className="rounded px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: row.data_origin === "live_api" || row.data_origin === "live_scrape"
                          ? "var(--status-success-bg)"
                          : "var(--status-warn-bg)",
                        color: row.data_origin === "live_api" || row.data_origin === "live_scrape"
                          ? "var(--status-success-text)"
                          : "var(--status-warn-text)",
                      }}
                    >
                      {row.data_origin}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
