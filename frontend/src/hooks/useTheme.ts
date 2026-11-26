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
  return "system";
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
      grid: "#2c3444",
      axis: "#9aa5b8",
      tooltipBg: "#171c26",
      tooltipBorder: "#334155",
      tooltipText: "#f1f5f9",
      emerald: "#34d399",
      cobalt: "#60a5fa",
      ochre: "#fbbf24",
      coral: "#fb7185",
      violet: "#a78bfa",
    };
  }
  return {
    grid: "#e4e2dc",
    axis: "#525e70",
    tooltipBg: "#ffffff",
    tooltipBorder: "#d6d3cb",
    tooltipText: "#18202c",
    emerald: "#047857",
    cobalt: "#1d4ed8",
    ochre: "#b45309",
    coral: "#be123c",
    violet: "#6d28d9",
  };
}
