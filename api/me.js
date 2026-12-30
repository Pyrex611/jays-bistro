import { allow, fail, ok, parseBody, requireAjax } from "./_lib/http.js";
import { resolveActor } from "./_lib/rbac.js";
import { getDb, dbReady, dbConfigured } from "./_lib/db.js";
import { getStorage, storageConfigured } from "./_lib/storage.js";
import { validateProfileUpdate, publicProfile, orderHistoryEntry, loyaltySpendFromOrders } from "../src/lib/account.js";

/**
 * /api/me — the signed-in user's account (roles from the server, never the browser).
 *   GET           → { authenticated, user, profile, auth }   (profile = name, phone, address, synced favourites)
 *   GET ?orders=1 → { authenticated, user, profile, orders, spend }  (paid receipts owned by this user + loyalty spend)
 *   PATCH         → update fullName · phone · address · favoriteIds (Supabase accounts only)
 */

const authInfo = () => ({ supabase: dbConfigured(), password: true });

async function loadProfile(actor) {
  if (actor?.via !== "supabase" || !dbReady()) return null;
  try {
    const [row] = await getDb().list("profiles", { where: { id: actor.id }, limit: 1 });
    return row ? publicProfile(row) : null;
  } catch {
    return null;
  }
}

async function ownOrders(actor) {
  const storage = getStorage();
  const now = new Date();
  const months = new Set();
  for (let i = 0; i < 24; i += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.add(`${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  const keys = (await Promise.all([...months].map((m) => storage.list(`receipts/${m}/`, 300)))).flat();
  const receipts = [];
  for (let i = 0; i < keys.length; i += 20) {
    const batch = await Promise.all(keys.slice(i, i + 20).map((k) => storage.getJSON(k)));
    receipts.push(...batch.filter((r) => r?.payment && r.userId === actor.id));
  }
  receipts.sort((a, b) => new Date(b.payment.paidAt) - new Date(a.payment.paidAt));
  const orders = receipts.map(orderHistoryEntry);
  return { orders, spend: loyaltySpendFromOrders(orders) };
}

export default async function handler(req, res) {
  if (!allow(req, res, ["GET", "PATCH"])) return;
  const actor = await resolveActor(req);

  if (req.method === "GET") {
    const url = new URL(req.url, "http://x");
    const wantsOrders = (req.query?.orders ?? url.searchParams.get("orders")) === "1";
    if (!actor) return ok(res, { authenticated: false, user: null, profile: null, auth: authInfo() });
    const profile = await loadProfile(actor);
    if (wantsOrders) {
      if (!storageConfigured()) return fail(res, 503, "Storage isn't connected yet.", { code: "storage_not_configured" });
      const { orders, spend } = await ownOrders(actor);
      return ok(res, { authenticated: true, user: actor, profile, orders, spend });
    }
    return ok(res, { authenticated: true, user: actor, profile, auth: authInfo() });
  }

  if (!requireAjax(req, res)) return;
  if (!actor) return fail(res, 401, "Please sign in.");
  if (actor.via !== "supabase") return fail(res, 403, "Sign in with Google or an email code to save your profile.");
  if (!dbReady()) return fail(res, 503, "Connect Supabase to save your profile.", { code: "db_not_configured" });

  const v = validateProfileUpdate(parseBody(req));
  if (!v.ok) return fail(res, 422, "Please check your details.", { fields: v.errors });

  const dbPatch = {};
  if (v.patch.fullName !== undefined) dbPatch.full_name = v.patch.fullName;
  if (v.patch.phone !== undefined) dbPatch.phone = v.patch.phone;
  if (v.patch.address !== undefined) dbPatch.address = v.patch.address;
  if (v.patch.favoriteIds !== undefined) dbPatch.favoriteIds = v.patch.favoriteIds;

  let row = null;
  if (Object.keys(dbPatch).length) {
    const [updated] = await getDb().update("profiles", { id: actor.id }, dbPatch);
    row = updated ?? null;
  }
  const profile = row ? publicProfile(row) : await loadProfile(actor);
  if (!profile) return fail(res, 404, "Profile not found.");
  return ok(res, { authenticated: true, user: actor, profile });
}
