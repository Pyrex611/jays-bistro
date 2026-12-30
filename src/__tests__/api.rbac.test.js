import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, setDbForTests } from "../../api/_lib/db.js";
import { setActorResolverForTests } from "../../api/_lib/rbac.js";
import menuAdmin from "../../api/merchant/menu.js";
import ordersApi from "../../api/merchant/orders.js";
import shopping from "../../api/merchant/shopping.js";
import notifications from "../../api/merchant/notifications.js";
import me from "../../api/me.js";
import { AJAX, call, freshEnv, signIn } from "./apiHelpers.js";
import auth from "../../api/merchant/auth.js";
import { getStorage } from "../../api/_lib/storage.js";

const PROFILES = [
  { id: "u-jay", email: "jay@example.com", full_name: "Jay", role: "jay", active: true },
  { id: "u-mgr", email: "mgr@example.com", full_name: "Ngozi Adamu", role: "manager", active: true },
  { id: "u-acc", email: "acc@example.com", full_name: "Chidi Eze", role: "accountant", active: true },
  { id: "u-staff", email: "staff@example.com", full_name: "Bala Musa", role: "staff", active: true },
  { id: "u-store", email: "store@example.com", full_name: "Store Keeper", role: "staff", active: true, can_purchase: true },
  { id: "u-client", email: "ada@example.com", full_name: "Ada Obi", role: "client", active: true },
  { id: "u-off", email: "off@example.com", full_name: "Left", role: "manager", active: false },
];

const byId = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const actor = (id) => {
  const p = byId[id];
  return { id: p.id, email: p.email, name: p.full_name, role: p.role, canPurchase: Boolean(p.can_purchase), via: "supabase" };
};
const as = (id) => ({ "x-test-actor": id });

async function seed() {
  const db = memoryDb();
  setDbForTests(db);
  setActorResolverForTests((req) => {
    const id = req.headers?.["x-test-actor"];
    if (!id || !byId[id] || byId[id].active === false) return null;
    return actor(id);
  });
  await db.insert("profiles", PROFILES);
  return db;
}

beforeEach(() => {
  freshEnv();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("role guard on existing merchant endpoints", () => {
  beforeEach(seed);

  it("returns the signed-in actor from /api/me", async () => {
    const r = await call(me, { headers: as("u-staff") });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ authenticated: true, user: { id: "u-staff", role: "staff" } });
    expect((await call(me)).json.authenticated).toBe(false);
  });

  it("redacts menu prices for staff, keeps them for accountants, and blocks edits for both", async () => {
    const staffMenu = await call(menuAdmin, { headers: as("u-staff") });
    expect(staffMenu.status).toBe(200);
    expect(staffMenu.json.items[0].price).toBeNull();
    expect(staffMenu.json.settings).toBeNull();

    const accMenu = await call(menuAdmin, { headers: as("u-acc") });
    expect(accMenu.status).toBe(200);
    expect(accMenu.json.items[0].price).toBeGreaterThan(0);

    const doc = accMenu.json;
    expect((await call(menuAdmin, { method: "PUT", headers: { ...AJAX, ...as("u-acc") }, body: { doc, baseVersion: doc.version } })).status).toBe(403);
    expect((await call(menuAdmin, { method: "PUT", headers: { ...AJAX, ...as("u-mgr") }, body: { doc, baseVersion: doc.version } })).status).toBe(200);
    expect((await call(menuAdmin, { headers: as("u-client") })).status).toBe(403);
    expect((await call(menuAdmin)).status).toBe(401);
  });

  it("lets staff toggle sold-out without editing the menu, and refuses clients/accountants", async () => {
    const before = (await call(menuAdmin, { headers: as("u-mgr") })).json;
    const id = before.items[0].id;
    const r = await call(menuAdmin, { method: "PATCH", headers: { ...AJAX, ...as("u-staff") }, body: { id, isAvailable: false } });
    expect(r.status).toBe(200);
    expect(r.json.isAvailable).toBe(false);
    const after = (await call(menuAdmin, { headers: as("u-mgr") })).json;
    expect(after.items.find((i) => i.id === id).isAvailable).toBe(false);
    expect(after.version).toBe(before.version + 1);
    expect((await call(menuAdmin, { method: "PATCH", headers: { ...AJAX, ...as("u-acc") }, body: { id, isAvailable: true } })).status).toBe(403);
    expect((await call(menuAdmin, { method: "PATCH", headers: as("u-staff"), body: { id, isAvailable: true } })).status).toBe(403);
  });

  it("shapes orders for staff (queue only) and leaves accountant/manager responses intact", async () => {
    await getStorage().putJSON("receipts/2026/12/2026122900000000000000000001.json", {
      code: "JB-ABCDE", fulfilment: "delivery", fulfilmentStatus: "new",
      items: [{ id: 1, name: "Party Jollof Rice", quantity: 2, lineTotal: 3000 }],
      subtotal: 3000, deliveryFee: 500, serviceFee: 53, total: 3553,
      customer: { name: "Ada Obi", phone: "2348062624447", address: "12 High Level", note: "" },
      payment: { reference: "r-1", channel: "card", paidAt: new Date().toISOString(), mode: "live" },
    });
    const staff = await call(ordersApi, { headers: as("u-staff") });
    expect(staff.status).toBe(200);
    expect(staff.json.kpis.revenue).toBeNull();
    expect(staff.json.daily).toEqual([]);
    expect(staff.json.orders[0].customer).toMatchObject({ name: "Ada", phone: "" });
    expect(staff.json.orders[0].total).toBeNull();

    const acc = await call(ordersApi, { headers: as("u-acc") });
    expect(acc.json.kpis.orders).toBe(1);
    expect(acc.json.orders[0].total).toBe(3553);
    expect((await call(ordersApi, { headers: as("u-client") })).status).toBe(403);
    expect((await call(ordersApi)).status).toBe(401);
  });

  it("verifies Supabase bearer tokens and loads the role from profiles", async () => {
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.VITE_SUPABASE_ANON_KEY = "anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    setActorResolverForTests(null);
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      if (String(url).includes("/auth/v1/user")) return { ok: true, json: async () => ({ id: "u-staff", email: "staff@example.com" }) };
      throw new Error(`unexpected fetch ${url}`);
    }));
    const ok = await call(menuAdmin, { headers: { authorization: "Bearer good-token" } });
    expect(ok.status).toBe(200);
    expect(ok.json.items[0].price).toBeNull();

    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 401 })));
    expect((await call(menuAdmin, { headers: { authorization: "Bearer bad-token" } })).status).toBe(401);

    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ id: "u-off" }) })));
    expect((await call(menuAdmin, { headers: { authorization: "Bearer inactive-user" } })).status).toBe(401);
  });

  it("keeps the owner password cookie working as Jay (break-glass)", async () => {
    setActorResolverForTests(null);
    const { cookie } = await signIn(auth);
    const r = await call(menuAdmin, { headers: { cookie } });
    expect(r.status).toBe(200);
    expect(r.json.items[0].price).toBeGreaterThan(0);
  });
});

describe("shopping list API", () => {
  let db;
  beforeEach(async () => {
    db = await seed();
  });

  const create = (id, body, headers = {}) =>
    call(shopping, { method: "POST", headers: { ...AJAX, ...as(id), ...headers }, body });

  it("lets staff request stock and notifies managers and Jay (in-app + best-effort email)", async () => {
    const r = await create("u-staff", { name: "Rice", quantity: 2, unit: "bag", note: "Long grain", priority: "urgent" });
    expect(r.status).toBe(200);
    expect(r.json.item).toMatchObject({ name: "Rice", status: "requested", requestedBy: "u-staff", priority: "urgent" });
    expect(r.json.notified).toBe(2);
    const notes = await db.list("notifications", { where: { type: "shopping.requested" } });
    expect(notes.map((n) => n.userId).sort()).toEqual(["u-jay", "u-mgr"]);
    expect(notes[0]).toMatchObject({ read: false, emailStatus: "skipped" });

    // invalid input → 422, client → 403, missing CSRF → 403, unauthenticated → 401
    expect((await create("u-staff", { name: "", quantity: 0 })).status).toBe(422);
    expect((await create("u-client", { name: "Oil" })).status).toBe(403);
    expect((await call(shopping, { method: "POST", headers: as("u-staff"), body: { name: "Oil" } })).status).toBe(403);
    expect((await call(shopping, { method: "POST", headers: { ...AJAX }, body: { name: "Oil" } })).status).toBe(401);
  });

  it("sends a Brevo email when configured and records the outcome", async () => {
    process.env.BREVO_API_KEY = "brevo-test-key";
    process.env.BREVO_FROM_EMAIL = "alerts@jaysbistro.example";
    const fetchMock = vi.fn(async () => ({ ok: true, status: 201, json: async () => ({ messageId: "m-1" }) }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await create("u-staff", { name: "Cooking gas", quantity: 1, unit: "bottle" });
    expect(r.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    const payload = JSON.parse(init.body);
    expect(payload.to.map((x) => x.email).sort()).toEqual(["jay@example.com", "mgr@example.com"]);
    expect(payload.subject).toContain("Cooking gas");
    const notes = await db.list("notifications", { where: { type: "shopping.requested" } });
    expect(notes.every((n) => n.emailStatus === "sent")).toBe(true);
  });

  it("runs request → approve → order → purchase with price → draft expense → books", async () => {
    const created = (await create("u-staff", { name: "Rice", quantity: 2, unit: "bag" })).json.item;
    const patch = (id, body) => call(shopping, { method: "PATCH", headers: { ...AJAX, ...as(id) }, body });

    expect((await patch("u-staff", { id: created.id, action: "approve" })).status).toBe(403);
    expect((await patch("u-mgr", { id: created.id, action: "approve" })).json.item).toMatchObject({ status: "approved", approvedBy: "u-mgr" });
    expect((await patch("u-staff", { id: created.id, action: "order" })).status).toBe(403);
    expect((await patch("u-store", { id: created.id, action: "order" })).json.item.status).toBe("ordered");
    expect((await patch("u-mgr", { id: created.id, action: "purchase", amount: "abc" })).status).toBe(400);

    const bought = await patch("u-store", { id: created.id, action: "purchase", amount: 24000, account: "transfer", date: "2026-12-29" });
    expect(bought.status).toBe(200);
    expect(bought.json.item).toMatchObject({ status: "purchased", totalPrice: 24000, expenseAccount: "transfer" });
    expect(bought.json.expense).toMatchObject({ kind: "expense", amount: 24000, account: "transfer", source: "shopping", sourceId: created.id, status: "draft" });
    expect(bought.json.item.expenseEntryId).toBe(bought.json.expense.id);

    const entries = await db.list("book_entries", { where: { source: "shopping" } });
    expect(entries).toHaveLength(1);

    // accountant sees draft entries on the shopping GET; staff get only the list
    expect((await call(shopping, { headers: as("u-acc") })).json.entries).toHaveLength(1);
    expect((await call(shopping, { headers: as("u-staff") })).json.entries).toBeUndefined();

    // requester got a status notification
    const staffNotes = await call(notifications, { headers: as("u-staff") });
    expect(staffNotes.json.notifications.some((n) => n.type === "shopping.status")).toBe(true);
  });

  it("routes missing prices to the accountant's queue and lets them price it later", async () => {
    const created = (await create("u-staff", { name: "Tomatoes", quantity: 5, unit: "kg" })).json.item;
    const patch = (id, body) => call(shopping, { method: "PATCH", headers: { ...AJAX, ...as(id) }, body });
    await patch("u-mgr", { id: created.id, action: "approve" });
    await patch("u-mgr", { id: created.id, action: "purchase", amount: "" });

    const accNotes = await call(notifications, { headers: as("u-acc") });
    expect(accNotes.json.notifications.some((n) => n.type === "shopping.missing_price")).toBe(true);

    const priced = await patch("u-acc", { id: created.id, action: "price", amount: 7500, account: "pos", date: "2026-12-30" });
    expect(priced.status).toBe(200);
    expect(priced.json.expense).toMatchObject({ amount: 7500, account: "pos", kind: "expense", status: "draft" });
    expect((await db.list("book_entries", {})).length).toBe(1);
  });

  it("lists items for every internal role and marks notifications read per user", async () => {
    await create("u-staff", { name: "Onions", quantity: 3, unit: "kg" });
    expect((await call(shopping, { headers: as("u-acc") })).json.items).toHaveLength(1);
    expect((await call(shopping, { headers: as("u-client") })).status).toBe(403);

    const mgr = await call(notifications, { headers: as("u-mgr") });
    expect(mgr.json.unread).toBe(1);
    const id = mgr.json.notifications[0].id;
    const read = await call(notifications, { method: "PATCH", headers: { ...AJAX, ...as("u-mgr") }, body: { id } });
    expect(read.json.unread).toBe(0);
    // Jay's notification remains unread
    expect((await call(notifications, { headers: as("u-jay") })).json.unread).toBe(1);
  });

  it("refuses shopping/books when the Postgres data store isn't configured", async () => {
    setDbForTests(null);
    setActorResolverForTests(null);
    const { cookie } = await signIn(auth);
    const r = await call(shopping, { headers: { cookie } });
    expect(r.status).toBe(503);
    expect(r.json.code).toBe("db_not_configured");
  });
});
