import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, getDb, setDbForTests } from "../../api/_lib/db.js";
import { setActorResolverForTests } from "../../api/_lib/rbac.js";
import me from "../../api/me.js";
import checkout from "../../api/checkout.js";
import { AJAX, call, freshEnv } from "./apiHelpers.js";

const PROFILES = [
  { id: "u-jay", email: "jay@example.com", full_name: "Jay", role: "jay", active: true },
  { id: "u-sup", email: "grace@example.com", full_name: "Grace Onoja", role: "supervisor", active: true },
  { id: "u-staff", email: "bala@example.com", full_name: "Bala Musa", role: "staff", active: true },
  { id: "u-new", email: "amina@example.com", full_name: "Amina Danjuma", role: "client", active: true },
];
const STAFF = [
  { id: "staff_sup", profileId: "u-sup", name: "Grace Onoja", email: "grace@example.com", phone: "", photo: "", role: "supervisor", salary: 180000, duties: "Supervision", outstation: "OLD SCHOOL", supervisorId: null, active: true, createdAt: "2026-11-01T00:00:00.000Z", closedAt: null },
  { id: "staff_1", profileId: "u-staff", name: "Bala Musa", email: "bala@example.com", phone: "", photo: "", role: "staff", salary: 90000, duties: "Grill", outstation: "TIGER BAR", supervisorId: "staff_sup", active: true, createdAt: "2026-11-02T00:00:00.000Z", closedAt: null },
];
const byId = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const as = (id) => ({ "x-test-actor": id });

async function seed() {
  const db = memoryDb();
  setDbForTests(db);
  setActorResolverForTests((req) => {
    const id = req.headers?.["x-test-actor"];
    if (!id || !byId[id] || byId[id].active === false) return null;
    const p = byId[id];
    return { id: p.id, email: p.email, name: p.full_name, role: p.role, canPurchase: false, via: "supabase" };
  });
  await db.insert("profiles", PROFILES);
  await db.insert("staff_members", STAFF);
  await db.insert("staff_fines", [{ id: "fine_0", staffId: "staff_1", amount: 2000, reason: "Late", date: "2026-12-28", createdBy: "u-sup", createdAt: "2026-12-28T09:00:00Z" }]);
  return db;
}

beforeEach(() => { freshEnv(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("staff roster API", () => {
  beforeEach(seed);

  it("gives a staff member their own roster row and fines", async () => {
    const r = await call(me, { url: "/api/me?staff=1", headers: as("u-staff") });
    expect(r.status).toBe(200);
    expect(r.json.staff).toMatchObject({ id: "staff_1", outstation: "TIGER BAR", salary: 90000 });
    expect(r.json.fines).toHaveLength(1);
  });

  it("restricts the team roster and mutations to supervisor+", async () => {
    expect((await call(me, { url: "/api/me?team=1", headers: as("u-staff") })).status).toBe(403);
    const team = await call(me, { url: "/api/me?team=1", headers: as("u-sup") });
    expect(team.status).toBe(200);
    expect(team.json.staff).toHaveLength(2);
    const blocked = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-staff") }, body: { action: "create", name: "X Y", email: "x@y.co", salary: 1000 } });
    expect(blocked.status).toBe(403);
  });

  it("lets a supervisor create, update, close and reopen a staff account", async () => {
    const created = await call(me, {
      method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") },
      body: { action: "create", name: "Amina Danjuma", email: "amina@example.com", salary: 75000, duties: "Counter", outstation: "OLD SCHOOL", supervisorId: "staff_sup" },
    });
    expect(created.status).toBe(200);
    const id = created.json.staff.id;
    expect(created.json.staff.profileId).toBe("u-new"); // linked to the existing profile by email

    const updated = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "update", staffId: id, salary: 82000, duties: "Counter + tea bar" } });
    expect(updated.json.staff).toMatchObject({ salary: 82000, duties: "Counter + tea bar" });

    const closed = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "close", staffId: id } });
    expect(closed.json.staff.active).toBe(false);
    const [linked] = await getDb().list("profiles", { where: { id: "u-new" }, limit: 1 });
    expect(linked.active).toBe(false);
    const reopened = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "reopen", staffId: id } });
    expect(reopened.json.staff.active).toBe(true);
  });

  it("refuses duplicate staff emails and never overwrites a higher-privileged profile", async () => {
    const dup = await call(me, {
      method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") },
      body: { action: "create", name: "Dup Person", email: "BALA@example.com", salary: 1000 },
    });
    expect(dup.status).toBe(409);

    const hijack = await call(me, {
      method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") },
      body: { action: "create", name: "Fake Jay", email: "jay@example.com", salary: 1000 },
    });
    expect(hijack.status).toBe(409);
    const [jay] = await getDb().list("profiles", { where: { id: "u-jay" }, limit: 1 });
    expect(jay.role).toBe("jay");
  });

  it("relinks edited emails and keeps the linked profile role in sync", async () => {
    const created = await call(me, {
      method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") },
      body: { action: "create", name: "Amina Danjuma", email: "amina@example.com", salary: 75000, duties: "Counter", outstation: "OLD SCHOOL" },
    });
    const id = created.json.staff.id;
    const [afterCreate] = await getDb().list("profiles", { where: { id: "u-new" }, limit: 1 });
    expect(afterCreate.role).toBe("staff");

    const promoted = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "update", staffId: id, role: "supervisor" } });
    expect(promoted.status).toBe(200);
    const [afterPromote] = await getDb().list("profiles", { where: { id: "u-new" }, limit: 1 });
    expect(afterPromote.role).toBe("supervisor");

    const hijack = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "update", staffId: "staff_1", email: "jay@example.com" } });
    expect(hijack.status).toBe(409);

    const relinked = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "update", staffId: "staff_1", email: "amina@example.com" } });
    expect(relinked.status).toBe(200);
    expect(relinked.json.staff.profileId).toBe("u-new");
    const [amina] = await getDb().list("profiles", { where: { id: "u-new" }, limit: 1 });
    expect(amina.role).toBe("staff");
    const [old] = await getDb().list("profiles", { where: { id: "u-staff" }, limit: 1 });
    expect(old.role).toBe("client");
  });

  it("prevents a supervisor from closing their own account", async () => {
    const self = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "close", staffId: "staff_sup" } });
    expect(self.status).toBe(400);
    const [row] = await getDb().list("staff_members", { where: { id: "staff_sup" }, limit: 1 });
    expect(row.active).toBe(true);
  });

  it("records fines against a staff member and lets them update their own picture", async () => {
    const fine = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "fine", staffId: "staff_1", amount: 1500, reason: "Late resumption" } });
    expect(fine.status).toBe(200);
    expect(fine.json.fine).toMatchObject({ staffId: "staff_1", amount: 1500, reason: "Late resumption" });
    const team = await call(me, { url: "/api/me?team=1", headers: as("u-sup") });
    expect(team.json.fines.some((f) => f.amount === 1500)).toBe(true);

    const photo = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-staff") }, body: { action: "self_photo", photo: "uploads/demo-abc" } });
    expect(photo.status).toBe(200);
    expect(photo.json.staff.photo).toBe("uploads/demo-abc");
    const bad = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-staff") }, body: { action: "self_photo", photo: "javascript:alert(1)" } });
    expect(bad.status).toBe(422);
  });

  it("saves public feedback, exposes only public staff fields, and notifies the supervisor", async () => {
    const pub = await call(me, { url: "/api/me?staff_public=staff_1" });
    expect(pub.status).toBe(200);
    expect(pub.json.staff).toEqual({ id: "staff_1", name: "Bala Musa", photo: "", role: "staff", outstation: "TIGER BAR" });
    expect(pub.json.staff.salary).toBeUndefined();

    const fb = await call(checkout, { method: "POST", body: { action: "staff_feedback", staffId: "staff_1", kind: "complaint", rating: 2, message: "Waited too long at the counter." } });
    expect(fb.status).toBe(200);
    expect(fb.json.feedback.status).toBe("new");
    const db = getDb();
    const feedbackRows = await db.list("staff_feedback", {});
    expect(feedbackRows).toHaveLength(1);
    expect(feedbackRows[0]).toMatchObject({ staffId: "staff_1", kind: "complaint", rating: 2, status: "new" });
    const notifications = await db.list("notifications", { where: { userId: "u-sup" } });
    expect(notifications.some((n) => n.type === "staff.feedback" && n.link === "/merchant?tab=team")).toBe(true);

    const reviewed = await call(me, { method: "POST", url: "/api/me?team=1", headers: { ...AJAX, ...as("u-sup") }, body: { action: "review", id: fb.json.feedback.id } });
    expect(reviewed.json.feedback.status).toBe("reviewed");

    const bad = await call(checkout, { method: "POST", body: { action: "staff_feedback", staffId: "staff_1", kind: "rating", rating: 0 } });
    expect(bad.status).toBe(422);
    const missing = await call(checkout, { method: "POST", body: { action: "staff_feedback", staffId: "nope", kind: "rating", rating: 4 } });
    expect(missing.status).toBe(404);
  });
});

describe("staff auto-link on first sign-in", () => {
  it("activates the roster role for a matching active staff row", async () => {
    freshEnv();
    const db = memoryDb();
    setDbForTests(db);
    await db.insert("profiles", [{ id: "u-hire", email: "hire@example.com", full_name: "New Hire", role: "client", active: true }]);
    await db.insert("staff_members", [{
      id: "staff_hire", profileId: null, name: "New Hire", email: "hire@example.com", phone: "", photo: "",
      role: "staff", salary: 80000, duties: "Kitchen", outstation: "OLD SCHOOL", supervisorId: null,
      active: true, createdAt: "2026-12-01T00:00:00.000Z", closedAt: null,
    }]);
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.VITE_SUPABASE_ANON_KEY = "anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    setActorResolverForTests(null);
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      if (String(url).includes("/auth/v1/user")) return { ok: true, json: async () => ({ id: "u-hire", email: "hire@example.com" }) };
      throw new Error(`unexpected fetch ${url}`);
    }));

    const r = await call(me, { headers: { authorization: "Bearer good-token" } });
    expect(r.status).toBe(200);
    expect(r.json.user.role).toBe("staff");
    const [profile] = await db.list("profiles", { where: { id: "u-hire" }, limit: 1 });
    expect(profile.role).toBe("staff");
    const [row] = await db.list("staff_members", { where: { id: "staff_hire" }, limit: 1 });
    expect(row.profileId).toBe("u-hire");
  });
});