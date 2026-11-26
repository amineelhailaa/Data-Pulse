import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "datapulse-theme";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") return val;
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  const resolvedTheme: ResolvedTheme = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.style.colorScheme = resolvedTheme;
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // ignore
    }
  }, [preference, resolvedTheme]);

  return { preference, resolvedTheme, setPreference };
}

export function getChartTokens(theme: ResolvedTheme) {
  if (theme === "dark") {
    return {
      grid: "#252932",
      axis: "#8c92a0",
      tooltipBg: "#171a20",
      tooltipBorder: "#2d323e",
      tooltipText: "#f4f4f6",
      primaryLine: "#f4f4f6",
      secondaryLine: "#7c8393",
      hatchStroke: "#323846",
      seriesEmerald: "#34d399",
      seriesSlate: "#94a3b8",
      seriesAmber: "#fbbf24",
    };
  }
  return {
    grid: "#ededf0",
    axis: "#71747f",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e4e4e7",
    tooltipText: "#111315",
    primaryLine: "#111315",
    secondaryLine: "#9ca3af",
    hatchStroke: "#e4e4e7",
    seriesEmerald: "#059669",
    seriesSlate: "#64748b",
    seriesAmber: "#d97706",
  };
}
