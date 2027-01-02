import { fail } from "./http.js";
import { getSession } from "./auth.js";
import { getDb, dbConfigured, supabaseUrl, supabaseAnonKey } from "./db.js";
import { can } from "../../src/lib/rbac.js";

/**
 * Server-side role guard.
 *   1. Supabase access token (Authorization: Bearer …) → verified with Supabase, role loaded from `profiles`.
 *   2. Break-glass: the existing owner password cookie is treated as Jay until Google sign-in is verified.
 * Every protected handler starts with `requireRole(req, res, "<permission>")`.
 */
let actorOverride = null;
export const setActorResolverForTests = (fn) => { actorOverride = fn; };
export const resetRbacForTests = () => { actorOverride = null; };

export async function verifySupabaseToken(token) {
  if (!dbConfigured()) return null;
  try {
    const res = await fetch(`${supabaseUrl().replace(/\/$/, "")}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey() ?? "", Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user?.id ? user : null;
  } catch {
    return null;
  }
}

export function actorFromProfile(profile, fallback = {}) {
  return {
    id: profile.id ?? fallback.id ?? null,
    email: profile.email ?? fallback.email ?? null,
    name: profile.full_name || profile.name || profile.email || fallback.name || "Team member",
    role: profile.role,
    canPurchase: Boolean(profile.can_purchase ?? profile.canPurchase),
    via: "supabase",
  };
}

export const BREAK_GLASS = Object.freeze({ id: "break-glass", email: null, name: "Jay", role: "jay", canPurchase: true, via: "password" });

/** New hires sign in as clients; a matching active roster row activates their staff/supervisor role automatically. */
async function linkStaffRole(profile) {
  if (profile.role !== "client" || !profile.email) return profile;
  const email = String(profile.email).toLowerCase();
  const [row] = await getDb().list("staff_members", { where: { email }, limit: 1 }).catch(() => []);
  if (!row || row.active === false || !["staff", "supervisor"].includes(row.role)) return profile;
  await getDb().update("profiles", { id: profile.id }, { role: row.role, active: true }).catch(() => {});
  if (row.profileId !== profile.id) await getDb().update("staff_members", { id: row.id }, { profileId: profile.id }).catch(() => {});
  return { ...profile, role: row.role, active: true };
}

/** Resolve who is calling, or null. Invalid bearer tokens do not fall back to the password cookie. */
export async function resolveActor(req) {
  if (actorOverride) return actorOverride(req);
  const header = String(req.headers?.authorization ?? "");
  if (header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    if (!token) return null;
    const user = await verifySupabaseToken(token);
    if (!user) return null;
    try {
      const profile = await getDb().list("profiles", { where: { id: user.id }, limit: 1 }).then((rows) => rows[0] ?? null);
      if (!profile || profile.active === false || !profile.role) return null;
      return actorFromProfile(await linkStaffRole(profile), user);
    } catch {
      return null;
    }
  }
  const session = await getSession(req);
  if (session) return { ...BREAK_GLASS, mustChangePassword: Boolean(session.bootstrap) };
  return null;
}
/** Use at the top of every protected handler. Sends 401/403 and returns null when refused. */
export async function requireRole(req, res, permission) {
  const actor = await resolveActor(req);
  if (!actor) {
    fail(res, 401, "Please sign in.");
    return null;
  }
  if (!can(actor.role, permission, actor)) {
    fail(res, 403, "You don't have access to that.");
    return null;
  }
  return actor;
}

/** Optional signed-in customer on public endpoints (checkout/pay): returns the profile id for a verified Supabase token, else null. */
export async function optionalUserId(req) {
  const header = String(req.headers?.authorization ?? "");
  if (!header.startsWith("Bearer ")) return null;
  const actor = await resolveActor(req).catch(() => null);
  return actor?.via === "supabase" ? actor.id : null;
}
