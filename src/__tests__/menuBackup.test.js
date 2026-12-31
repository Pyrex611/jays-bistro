import { describe, expect, it } from "vitest";
import { defaultMenuDoc } from "../lib/menuDoc.js";
import { buildMenuBackup, menuBackupFilename, parseMenuBackup } from "../lib/menuBackup.js";

describe("menu backup export/restore", () => {
  it("names the file with the export date", () => {
    expect(menuBackupFilename(new Date("2026-12-31T10:00:00Z"))).toBe("jays-bistro-menu-2026-12-31.json");
  });

  it("round-trips the live menu document with dishes, layout and settings", () => {
    const doc = defaultMenuDoc();
    doc.version = 7;
    doc.settings = { ...doc.settings, acceptingOrders: false, business: { ...doc.settings.business, announcement: "Open for New Year", announcementEnabled: true } };
    const text = buildMenuBackup(doc, new Date("2026-12-31T10:00:00Z"));
    const parsed = parseMenuBackup(text);
    expect(parsed.ok).toBe(true);
    expect(parsed.version).toBe(7);
    expect(parsed.exportedAt).toBe("2026-12-31T10:00:00.000Z");
    expect(parsed.doc.items).toHaveLength(doc.items.length);
    expect(parsed.doc.categories).toEqual(doc.categories);
    expect(parsed.doc.layout).toEqual(doc.layout);
    expect(parsed.doc.settings).toMatchObject({ acceptingOrders: false, business: { announcement: "Open for New Year", announcementEnabled: true } });
  });

  it("also accepts a raw menu document and rejects bad files with field errors", () => {
    const doc = defaultMenuDoc();
    expect(parseMenuBackup(JSON.stringify(doc)).ok).toBe(true);
    expect(parseMenuBackup("not json")).toMatchObject({ ok: false, errors: ["That file isn't valid JSON."] });
    const broken = { ...doc, categories: [] };
    const bad = parseMenuBackup(JSON.stringify(broken));
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});
