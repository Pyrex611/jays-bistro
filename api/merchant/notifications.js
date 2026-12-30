import { allow, fail, ok, parseBody, requireAjax } from "../_lib/http.js";
import { requireStorage } from "../_lib/guard.js";
import { requireRole } from "../_lib/rbac.js";
import { getDb, dbReady } from "../_lib/db.js";

/** /api/merchant/notifications — the signed-in user's in-app notifications. */
async function listFor(actor) {
  const rows = await getDb().list("notifications", { where: { userId: actor.id }, order: "createdAt.desc", limit: 50 });
  return { notifications: rows, unread: rows.filter((n) => !n.read).length };
}

export default async function handler(req, res) {
  if (!allow(req, res, ["GET", "PATCH"])) return;
  if (!requireStorage(res)) return;
  if (!dbReady()) return fail(res, 503, "Connect Supabase to use notifications.", { code: "db_not_configured" });
  const actor = await requireRole(req, res, "console.access");
  if (!actor) return;

  if (req.method === "GET") return ok(res, await listFor(actor));

  if (!requireAjax(req, res)) return;
  const { id, all } = parseBody(req);
  const where = all ? { userId: actor.id, read: false } : { id: String(id ?? ""), userId: actor.id };
  if (!all && !where.id) return fail(res, 400, "Missing notification id.");
  await getDb().update("notifications", where, { read: true });
  return ok(res, await listFor(actor));
}
