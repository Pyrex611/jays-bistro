import crypto from "node:crypto";
import { allow, fail, ok, parseBody, requireAjax } from "./_lib/http.js";
import { resolveActor } from "./_lib/rbac.js";
import { getDb, dbReady, dbConfigured } from "./_lib/db.js";
import { notifyActors } from "./_lib/notify.js";
import { getStorage, storageConfigured } from "./_lib/storage.js";
import { can } from "../src/lib/rbac.js";
import { validateProfileUpdate, publicProfile, orderHistoryEntry, loyaltySpendFromOrders } from "../src/lib/account.js";
import {
  OUTSTATIONS, validateStaffCreate, validateStaffPatch, validateFine, publicStaff, staffForActor,
} from "../src/lib/staff.js";

/**
 * /api/me — the signed-in user's account + internal staff/team management (kept on this function to stay within the
 * Vercel 12-function cap).
 *   GET                      → { authenticated, user, profile, auth }
 *   GET ?orders=1            → paid receipts owned by this user + loyalty spend
 *   GET ?staff=1             → the caller's own staff roster row + fines (for the Profile tab QR)
 *   GET ?team=1              → full roster, fines and customer feedback (supervisor+)
 *   GET ?staff_public=<id>   → public staff card shown on the customer feedback page (name/photo/outstation)
 *   PATCH                    → update fullName · phone · address · favoriteIds (Supabase accounts only)
 *   POST (ajax)              → team actions: create · update · close · reopen · fine · review · self_photo
 */

const MANAGEABLE_PROFILE_ROLES = ["client", "staff", "supervisor"];
const OWNER_ROLES = ["supervisor", "manager", "jay"];

/** True while the owner password is usable (stored hash or bootstrap env). */
async function ownerPasswordConfigured() {
  if (process.env.MERCHANT_BOOTSTRAP_PASSWORD?.trim()) return true;
  if (!storageConfigured()) return false;
  return Boolean(await getStorage().getJSON("config/merchant.json").catch(() => null));
}

/**
 * First-run claim: a brand-new install has no supervisor/manager/jay profile and no owner password yet.
 * The first signed-in visitor to /merchant becomes Jay so the console isn't locked from within.
 */
async function ownerBootstrapOpen() {
  if (!dbReady() || process.env.MERCHANT_BOOTSTRAP_PASSWORD?.trim()) return false;
  const managers = await getDb().list("profiles", { where: { role: { in: OWNER_ROLES } } }).catch(() => []);
  if (managers.some((p) => p && p.active !== false)) return false;
  if (await ownerPasswordConfigured()) return false;
  return true;
}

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

async function profileByEmail(email) {
  if (!email) return null;
  const rows = await getDb().list("profiles", { where: { email: email.toLowerCase() }, limit: 1 }).catch(() => []);
  return rows[0] ?? null;
}

async function teamData() {
  const db = getDb();
  const [staff, fines, feedback] = await Promise.all([
    db.list("staff_members", { order: "createdAt.asc" }),
    db.list("staff_fines", { order: "createdAt.desc", limit: 500 }),
    db.list("staff_feedback", { order: "createdAt.desc", limit: 200 }),
  ]);
  return { staff, fines, feedback, outstations: OUTSTATIONS };
}

/** Public feedback submission lives in /api/checkout; this handles the supervisor-side actions. */
async function handleTeamPost(req, res, actor) {
  if (!requireAjax(req, res)) return;
  if (!actor) return fail(res, 401, "Please sign in.");
  const body = parseBody(req);
  const action = String(body.action ?? "");

  if (action === "claim_owner") {
    if (actor.via !== "supabase") return fail(res, 403, "Sign in with Google or an email code to claim the console.");
    if (!dbReady()) return fail(res, 503, "Connect Supabase to claim the console.", { code: "db_not_configured" });
    if (!(await ownerBootstrapOpen())) return ok(res, { claimed: false });
    const [updated] = await getDb().update("profiles", { id: actor.id }, { role: "jay" });
    if (!updated) return fail(res, 500, "Couldn't claim the console.");
    return ok(res, { claimed: true, user: { ...actor, role: "jay" } });
  }

  if (action === "self_photo") {
    if (!can(actor.role, "profile.self", actor)) return fail(res, 403, "You don't have access to that.");
    if (!dbReady()) return fail(res, 503, "Connect Supabase to update your picture.", { code: "db_not_configured" });
    const db = getDb();
    const rows = await db.list("staff_members", {});
    const mine = staffForActor(rows, actor);
    if (!mine) return fail(res, 404, "Your supervisor hasn't created your staff profile yet.");
    const photo = String(body.photo ?? "").trim();
    if (photo && !/^(https?:\/\/|\/|uploads\/|images\/)/.test(photo)) return fail(res, 422, "That picture link isn't valid.");
    if (photo.length > 600) return fail(res, 422, "That picture link is too long.");
    const [updated] = await db.update("staff_members", { id: mine.id }, { photo });
    return ok(res, { staff: updated ?? { ...mine, photo } });
  }

  if (!can(actor.role, "users.manageStaff", actor)) return fail(res, 403, "You don't have access to that.");
  if (!dbReady()) return fail(res, 503, "Connect Supabase to manage staff.", { code: "db_not_configured" });
  const db = getDb();
  const now = new Date().toISOString();
  const staffId = String(body.staffId ?? "");

  if (action === "create") {
    const v = validateStaffCreate(body);
    if (!v.ok) return fail(res, 422, "Please check the staff details.", { fields: v.errors });
    const team = await db.list("staff_members", {});
    if (team.some((s) => s.active !== false && String(s.email ?? "").toLowerCase() === v.value.email)) {
      return fail(res, 409, "Someone already uses that email.", { fields: { email: "Already on the team." } });
    }
    const profile = await profileByEmail(v.value.email);
    if (profile && !MANAGEABLE_PROFILE_ROLES.includes(profile.role)) {
      return fail(res, 409, "That email belongs to another account.", { fields: { email: "Use a different email." } });
    }
    const row = {
      id: `staff_${crypto.randomUUID()}`,
      profileId: profile?.id ?? null,
      ...v.value,
      active: true,
      createdAt: now,
      closedAt: null,
    };
    await db.insert("staff_members", row);
    if (profile) await db.update("profiles", { id: profile.id }, { role: row.role, active: true });
    return ok(res, { staff: row });
  }

  if (action === "review") {
    const feedbackId = String(body.id ?? "");
    if (!feedbackId) return fail(res, 400, "Missing feedback id.");
    const [updated] = await db.update("staff_feedback", { id: feedbackId }, { status: "reviewed", reviewedBy: actor.id, reviewedAt: now });
    if (!updated) return fail(res, 404, "That feedback no longer exists.");
    return ok(res, { feedback: updated });
  }

  if (!staffId) return fail(res, 400, "Missing staff member.");
  const [current] = await db.list("staff_members", { where: { id: staffId }, limit: 1 });
  if (!current) return fail(res, 404, "That staff member no longer exists.");
  const currentProfile = current.profileId
    ? (await db.list("profiles", { where: { id: current.profileId }, limit: 1 }))[0] ?? null
    : await profileByEmail(current.email);
  const linkedProfileId = currentProfile?.id ?? null;

  if (action === "update") {
    const v = validateStaffPatch(body);
    if (!v.ok) return fail(res, 422, "Please check the staff details.", { fields: v.errors });
    const patch = { ...v.patch };
    let profile = currentProfile;
    if (patch.email !== undefined && patch.email !== current.email) {
      profile = await profileByEmail(patch.email);
      if (profile && !MANAGEABLE_PROFILE_ROLES.includes(profile.role)) {
        return fail(res, 409, "That email belongs to another account.", { fields: { email: "Use a different email." } });
      }
      patch.profileId = profile?.id ?? null;
    } else if (profile && !current.profileId) {
      patch.profileId = profile.id;
    }
    const [updated] = await db.update("staff_members", { id: staffId }, patch);
    if (patch.email !== undefined && patch.email !== current.email && currentProfile && currentProfile.id !== profile?.id && ["staff", "supervisor"].includes(currentProfile.role)) {
      await db.update("profiles", { id: currentProfile.id }, { role: "client" });
    }
    if (profile && MANAGEABLE_PROFILE_ROLES.includes(profile.role)) {
      await db.update("profiles", { id: profile.id }, { role: patch.role ?? current.role });
    }
    return ok(res, { staff: updated ?? { ...current, ...patch } });
  }

  if (action === "close") {
    if (linkedProfileId && linkedProfileId === actor.id) return fail(res, 400, "You can't close your own account.");
    const [updated] = await db.update("staff_members", { id: staffId }, { active: false, closedAt: now });
    if (currentProfile && MANAGEABLE_PROFILE_ROLES.includes(currentProfile.role)) await db.update("profiles", { id: currentProfile.id }, { active: false });
    return ok(res, { staff: updated ?? { ...current, active: false, closedAt: now } });
  }

  if (action === "reopen") {
    const [updated] = await db.update("staff_members", { id: staffId }, { active: true, closedAt: null });
    if (currentProfile && MANAGEABLE_PROFILE_ROLES.includes(currentProfile.role)) await db.update("profiles", { id: currentProfile.id }, { active: true, role: current.role });
    return ok(res, { staff: updated ?? { ...current, active: true, closedAt: null } });
  }

  if (action === "fine") {
    const v = validateFine(body);
    if (!v.ok) return fail(res, 422, "Please check the fine.", { fields: v.errors });
    const fine = {
      id: `fine_${crypto.randomUUID()}`,
      staffId,
      amount: v.value.amount,
      reason: v.value.reason,
      date: v.value.date || now.slice(0, 10),
      createdBy: actor.id,
      createdAt: now,
    };
    await db.insert("staff_fines", fine);
    if (linkedProfileId) {
      await notifyActors({
        userIds: [linkedProfileId],
        type: "staff.fine",
        title: `Fine recorded: ₦${fine.amount.toLocaleString("en-NG")}`,
        body: `${fine.reason} — deducted from your salary.`,
        link: "/merchant?tab=profile",
        now,
      }).catch(() => {});
    }
    return ok(res, { fine });
  }

  return fail(res, 400, "Unknown action.");
}

export default async function handler(req, res) {
  if (!allow(req, res, ["GET", "PATCH", "POST"])) return;
  const body = parseBody(req);

  const actor = await resolveActor(req);

  if (req.method === "GET") {
    const url = new URL(req.url, "http://x");
    const flag = (key) => (req.query?.[key] ?? url.searchParams.get(key)) === "1";
    const wantsOrders = flag("orders");
    const wantsTeam = flag("team");
    const wantsStaff = flag("staff");
    const publicId = req.query?.staff_public ?? url.searchParams.get("staff_public");
    if (flag("setup")) return ok(res, { setup: { bootstrap: await ownerBootstrapOpen(), password: await ownerPasswordConfigured() } });

    if (publicId) {
      if (!dbReady()) return fail(res, 503, "Feedback isn't connected yet.", { code: "db_not_configured" });
      const [row] = await getDb().list("staff_members", { where: { id: String(publicId) }, limit: 1 });
      if (!row || row.active === false) return fail(res, 404, "That staff profile is no longer available.");
      return ok(res, { staff: publicStaff(row) });
    }

    if (wantsTeam) {
      if (!actor) return fail(res, 401, "Please sign in.");
      if (!can(actor.role, "users.manageStaff", actor)) return fail(res, 403, "You don't have access to that.");
      if (!dbReady()) return fail(res, 503, "Connect Supabase to manage staff.", { code: "db_not_configured" });
      return ok(res, await teamData());
    }

    if (wantsStaff) {
      if (!actor) return fail(res, 401, "Please sign in.");
      if (!dbReady()) return ok(res, { staff: null, fines: [], outstations: OUTSTATIONS });
      const db = getDb();
      const rows = await db.list("staff_members", {});
      const mine = staffForActor(rows, actor);
      const fines = mine ? await db.list("staff_fines", { where: { staffId: mine.id }, order: "createdAt.desc", limit: 100 }) : [];
      return ok(res, { staff: mine, fines, outstations: OUTSTATIONS });
    }

    const auth = { supabase: dbConfigured(), password: true };
    if (!actor) return ok(res, { authenticated: false, user: null, profile: null, auth });
    const profile = await loadProfile(actor);
    if (wantsOrders) {
      if (!storageConfigured()) return fail(res, 503, "Storage isn't connected yet.", { code: "storage_not_configured" });
      const { orders, spend } = await ownOrders(actor);
      return ok(res, { authenticated: true, user: actor, profile, orders, spend });
    }
    return ok(res, { authenticated: true, user: actor, profile, auth });
  }

  if (req.method === "POST") return handleTeamPost(req, res, actor);

  if (!requireAjax(req, res)) return;
  if (!actor) return fail(res, 401, "Please sign in.");
  if (actor.via !== "supabase") return fail(res, 403, "Sign in with Google or an email code to save your profile.");
  if (!dbReady()) return fail(res, 503, "Connect Supabase to save your profile.", { code: "db_not_configured" });

  const v = validateProfileUpdate(body);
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
