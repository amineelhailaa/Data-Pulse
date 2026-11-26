import { useEffect, useRef } from "react";
import {
  Activity,
  BarChart3,
  ChevronRight,
  ChevronsUpDown,
  Database,
  FileSpreadsheet,
  Folder,
  Globe,
  LayoutGrid,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

export type NavSection = "overview" | "analytics" | "markets" | "indicators" | "datasets" | "pipeline";

interface Props {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onSelectInstitution: (institution: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  qualityScore: number | null;
  triggering: boolean;
  onTriggerSync: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid }> = [
  { id: "overview", label: "Dashboard", icon: LayoutGrid },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "markets", label: "FX & Bourse", icon: Activity },
  { id: "indicators", label: "Indicators", icon: FileSpreadsheet },
  { id: "datasets", label: "Open Data", icon: Globe },
  { id: "pipeline", label: "Pipeline & Audit", icon: ShieldCheck },
];

const INSTITUTIONS = [
  { label: "Bank Al-Maghrib", filter: "Bank Al-Maghrib" },
  { label: "HCP Morocco", filter: "HCP" },
  { label: "Office des Changes", filter: "Office des Changes" },
  { label: "Ministry of Energy", filter: "Ministry of Energy" },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  onSelectInstitution,
  searchQuery,
  onSearchChange,
  qualityScore,
  triggering,
  onTriggerSync,
  mobileOpen,
  onCloseMobile,
}: Props) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const content = (
    <aside
      aria-label="Primary navigation"
      className="flex h-full w-[248px] flex-col justify-between border-r px-3.5 py-4"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="space-y-4">
        {/* Workspace Header Pill */}
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex flex-1 items-center justify-between rounded-xl px-2.5 py-2"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
                style={{
                  backgroundColor: "var(--action-primary-bg)",
                  color: "var(--action-primary-text)",
                }}
              >
                DP
              </span>
              <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Data Pulse
              </span>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
          </div>

          <button
            type="button"
            aria-label="Close navigation"
            onClick={onCloseMobile}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg lg:hidden"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Input with '/' shortcut */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Search indicators"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (e.target.value.trim() && activeSection !== "indicators") {
                onSelectSection("indicators");
              }
            }}
            placeholder="Search"
            className="w-full rounded-lg py-1.5 pl-8 pr-8 text-xs"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <kbd
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 font-mono text-[10px]"
            style={{
              backgroundColor: "var(--bg-surface-subtle)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            /
          </kbd>
        </div>

        {/* Primary Nav */}
        <nav className="space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  onSelectSection(id);
                  onCloseMobile();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition"
                style={{
                  backgroundColor: active ? "var(--bg-nav-active)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  fontWeight: active ? 600 : 500,
                }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: active ? "var(--text-primary)" : "var(--text-muted)" }}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Secondary Institutional Shortcuts */}
        <div className="border-t pt-3.5" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="space-y-0.5">
            {INSTITUTIONS.map((inst) => (
              <button
                key={inst.filter}
                type="button"
                onClick={() => {
                  onSelectInstitution(inst.filter);
                  onCloseMobile();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition hover:opacity-90"
                style={{ color: "var(--text-secondary)" }}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
                  <span className="truncate">{inst.label}</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Utility Card (Airflow Sync) */}
      <div
        className="mt-6 rounded-xl p-3.5"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div
          className="mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg"
          style={{
            backgroundColor: "var(--bg-surface-subtle)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="text-[13px] font-semibold" style={{ color: "var(--text-primary)" }}>
          Daily Airflow Sync
        </div>
        <p className="mt-0.5 text-xs leading-snug" style={{ color: "var(--text-muted)" }}>
          Quality {qualityScore ?? 100}% across 8 institutional feeds.
        </p>
        <button
          type="button"
          disabled={triggering}
          onClick={onTriggerSync}
          className="btn-primary mt-3 w-full rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50"
        >
          {triggering ? "Syncing ETL..." : "Run ETL Sync"}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
