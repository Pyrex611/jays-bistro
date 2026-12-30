import { allow, ok } from "./_lib/http.js";
import { resolveActor } from "./_lib/rbac.js";
import { dbConfigured } from "./_lib/db.js";

/** GET /api/me → who is signed in and what they may do (role comes from the server, never the browser). */
export default async function handler(req, res) {
  if (!allow(req, res, ["GET"])) return;
  const actor = await resolveActor(req);
  return ok(res, { authenticated: Boolean(actor), user: actor ?? null, auth: { supabase: dbConfigured(), password: true } });
}
