import { afterEach, describe, expect, it } from "vitest";
import { applyTheme, readTheme, timeTheme } from "../lib/theme.js";

function stubBrowser(initialTheme) {
  const store = new Map(initialTheme ? [["jb:theme", initialTheme]] : []);
  globalThis.document = { documentElement: { dataset: initialTheme ? { theme: initialTheme } : {} } };
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  return store;
}

afterEach(() => {
  delete globalThis.document;
  delete globalThis.localStorage;
});

describe("theme preference", () => {
  it("defaults to light by day and dark at night", () => {
    expect(timeTheme(new Date(2027, 0, 2, 10, 0))).toBe("light");
    expect(timeTheme(new Date(2027, 0, 2, 17, 59))).toBe("light");
    expect(timeTheme(new Date(2027, 0, 2, 18, 0))).toBe("dark");
    expect(timeTheme(new Date(2027, 0, 2, 5, 59))).toBe("dark");
  });

  it("persists an explicit choice over the time default", () => {
    const store = stubBrowser();
    expect(applyTheme("dark")).toBe("dark");
    expect(globalThis.document.documentElement.dataset.theme).toBe("dark");
    expect(store.get("jb:theme")).toBe("dark");
    expect(readTheme()).toBe("dark");
    applyTheme("light");
    expect(store.get("jb:theme")).toBe("light");
  });

  it("falls back to light without a document (SSR)", () => {
    expect(readTheme()).toBe("light");
  });
});
