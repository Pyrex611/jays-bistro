import { afterEach, describe, expect, it } from "vitest";
import { applyTheme, readTheme } from "../lib/theme.js";

function stubBrowser() {
  const store = new Map();
  globalThis.document = { documentElement: { dataset: {} } };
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
  it("defaults to light and persists dark across reloads", () => {
    const store = stubBrowser();
    expect(readTheme()).toBe("light");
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
