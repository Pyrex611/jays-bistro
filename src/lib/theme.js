import { useEffect, useState } from "react";

const STORAGE_KEY = "jb:theme";
const listeners = new Set();

export function readTheme() {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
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
    return () => listeners.delete(listener);
  }, []);
  return { theme, setTheme: applyTheme, toggle: () => applyTheme(readTheme() === "dark" ? "light" : "dark") };
}
