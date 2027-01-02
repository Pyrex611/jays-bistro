import { useEffect, useState } from "react";

const STORAGE_KEY = "jb:theme";
const DAY_START_HOUR = 6;
const NIGHT_START_HOUR = 18;
const listeners = new Set();

/** Default when the visitor has not chosen yet: light during the day (06:00–18:00), dark at night. */
export function timeTheme(now = new Date()) {
  const hour = now.getHours();
  return hour >= DAY_START_HOUR && hour < NIGHT_START_HOUR ? "light" : "dark";
}

function savedTheme() {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

export function readTheme() {
  if (typeof document === "undefined") return "light";
  const current = document.documentElement.dataset.theme;
  if (current === "dark" || current === "light") return current;
  return savedTheme() ?? timeTheme();
}

export function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  if (typeof document !== "undefined") document.documentElement.dataset.theme = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn(next));
  return next;
}

export function useTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const listener = (next) => setTheme(next);
    listeners.add(listener);
    // Until the visitor picks a theme explicitly, follow day/night as the clock crosses 06:00 / 18:00.
    const timer = setInterval(() => {
      if (savedTheme() || typeof document === "undefined") return;
      const next = timeTheme();
      if (readTheme() === next) return;
      document.documentElement.dataset.theme = next;
      listeners.forEach((fn) => fn(next));
    }, 60_000);
    return () => {
      listeners.delete(listener);
      clearInterval(timer);
    };
  }, []);
  return { theme, setTheme: applyTheme, toggle: () => applyTheme(readTheme() === "dark" ? "light" : "dark") };
}
