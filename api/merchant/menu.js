import { allow, fail, ok, parseBody, requireAjax } from "../_lib/http.js";
import { requireStorage } from "../_lib/guard.js";
import { requireRole } from "../_lib/rbac.js";
import { loadMenuDoc, MenuConflict, MenuInvalid, saveMenuDoc, setMenuAvailability } from "../_lib/menuStore.js";
import { redactMenuForRole } from "../../src/lib/rbac.js";

/**
 * /api/merchant/menu
 *   GET   → the current menu document (prices redacted for staff)
 *   PUT   { doc, baseVersion } → validate + publish (manager and Jay). 409 if someone published since baseVersion.
 *   PATCH { id, isAvailable }  → staff sold-out toggle (no prices or menu edits)
 */
export default async function handler(req, res) {
  if (!allow(req, res, ["GET", "PUT", "PATCH"])) return;
  if (!requireStorage(res)) return;

  if (req.method === "GET") {
    const actor = await requireRole(req, res, "menu.view");
    if (!actor) return;
    return ok(res, redactMenuForRole(await loadMenuDoc({ strict: true }), actor.role));
  }

  if (!requireAjax(req, res)) return;

  if (req.method === "PATCH") {
    const actor = await requireRole(req, res, "menu.soldOut");
    if (!actor) return;
    const body = parseBody(req);
    const id = Number(body.id);
    if (!Number.isInteger(id) || typeof body.isAvailable !== "boolean") return fail(res, 400, "Invalid item.");
    try {
      const doc = await setMenuAvailability(id, body.isAvailable);
      return ok(res, { id, isAvailable: body.isAvailable, version: doc.version });
    } catch {
      return fail(res, 404, "That dish no longer exists.");
    }
  }

  const actor = await requireRole(req, res, "menu.edit");
  if (!actor) return;
  const { doc, baseVersion } = parseBody(req);
  try {
    return ok(res, await saveMenuDoc(doc, baseVersion));
  } catch (e) {
    if (e instanceof MenuConflict) return fail(res, 409, e.message, { current: e.current });
    if (e instanceof MenuInvalid) return fail(res, 400, "Some fields need fixing.", { errors: e.errors });
    throw e;
  }
}
