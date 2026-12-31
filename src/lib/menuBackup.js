import { validateMenuDoc } from "./menuDoc.js";

/** Portable menu backup: dishes, photos references, sections and public settings (no orders/payments data). */
export const menuBackupFilename = (date = new Date()) => `jays-bistro-menu-${new Date(date).toISOString().slice(0, 10)}.json`;

const content = (doc = {}) => ({ categories: doc.categories, items: doc.items, layout: doc.layout, settings: doc.settings });

export function buildMenuBackup(doc = {}, now = new Date()) {
  return JSON.stringify(
    { app: "jays-bistro", kind: "menu-backup", exportedAt: new Date(now).toISOString(), version: doc.version ?? null, doc: content(doc) },
    null,
    2,
  );
}

/** Accepts either our wrapper file or a raw menu document; validates with the same rules as publish. */
export function parseMenuBackup(text) {
  let raw;
  try {
    raw = JSON.parse(String(text ?? ""));
  } catch {
    return { ok: false, errors: ["That file isn't valid JSON."] };
  }
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["That file isn't a menu backup."] };
  const candidate = raw.kind === "menu-backup" && raw.doc ? raw.doc : raw;
  const v = validateMenuDoc(candidate);
  if (!v.ok) return { ok: false, errors: v.errors?.length ? v.errors : ["That file isn't a valid menu backup."] };
  return { ok: true, doc: content(v.doc), exportedAt: raw.exportedAt ?? null, version: raw.version ?? null };
}
