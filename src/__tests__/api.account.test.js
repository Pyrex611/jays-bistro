import { beforeEach, describe, expect, it } from "vitest";
import { memoryDb, setDbForTests } from "../../api/_lib/db.js";
import { setActorResolverForTests } from "../../api/_lib/rbac.js";
import me from "../../api/me.js";
import checkout from "../../api/checkout.js";
import { AJAX, call, freshEnv, signIn } from "./apiHelpers.js";
import auth from "../../api/merchant/auth.js";
import { getStorage } from "../../api/_lib/storage.js";

const PROFILES = [
  { id: "u-client", email: "ada@example.com", full_name: "Ada Obi", role: "client", active: true, phone: "", address: "", favoriteIds: [] },
  { id: "u-other", email: "bob@example.com", full_name: "Bob", role: "client", active: true, phone: "", address: "", favoriteIds: [] },
];
const byId = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const as = (id) => ({ "x-test-actor": id });

async function seed() {
  const db = memoryDb();
  setDbForTests(db);
  setActorResolverForTests((req) => {
    const id = req.headers?.["x-test-actor"];
    if (!id || !byId[id]) return null;
    return { id, email: byId[id].email, name: byId[id].full_name, role: byId[id].role, canPurchase: false, via: "supabase" };
  });
  await db.insert("profiles", PROFILES);
  return db;
}

const receipt = (id, userId, overrides = {}) => ({
  id, code: `JB-${id.slice(-5)}`, total: 3553, subtotal: 3000, deliveryFee: 500, serviceFee: 53,
  fulfilment: "delivery", zone: { id: "high-level", name: "High Level" }, fulfilmentStatus: "new",
  items: [{ id: 1, name: "Party Jollof Rice", quantity: 2, lineTotal: 3000 }],
  customer: { name: "Ada Obi", phone: "2348062624447", address: "12 High Level" },
  userId,
  payment: { reference: "r-1", channel: "card", paidAt: "2026-12-29T10:00:00.000Z", mode: "live" },
  ...overrides,
});

beforeEach(() => {
  freshEnv();
});

describe("client account API (/api/me)", () => {
  let db;
  beforeEach(async () => {
    db = await seed();
  });

  it("returns the signed-in profile with synced favourites", async () => {
    await db.update("profiles", { id: "u-client" }, { favoriteIds: [1, 4] });
    const r = await call(me, { headers: as("u-client") });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({
      authenticated: true,
      user: { id: "u-client", role: "client" },
      profile: { id: "u-client", email: "ada@example.com", fullName: "Ada Obi", favoriteIds: [1, 4] },
    });
    expect((await call(me)).json).toMatchObject({ authenticated: false, user: null, profile: null });
  });

  it("updates saved details and favourites, with validation and CSRF protection", async () => {
    const r = await call(me, {
      method: "PATCH",
      headers: { ...AJAX, ...as("u-client") },
      body: { fullName: "Ada O.", phone: "0806 123 4567", address: "12 High Level", favoriteIds: [2, 2, 9] },
    });
    expect(r.status).toBe(200);
    expect(r.json.profile).toMatchObject({ fullName: "Ada O.", phone: "2348061234567", address: "12 High Level", favoriteIds: [2, 9] });
    const [row] = await db.list("profiles", { where: { id: "u-client" } });
    expect(row).toMatchObject({ full_name: "Ada O.", phone: "2348061234567", favoriteIds: [2, 9] });

    const bad = await call(me, { method: "PATCH", headers: { ...AJAX, ...as("u-client") }, body: { fullName: "A", phone: "1" } });
    expect(bad.status).toBe(422);
    expect(bad.json.fields).toMatchObject({ fullName: expect.any(String), phone: expect.any(String) });
    expect((await call(me, { method: "PATCH", headers: as("u-client"), body: { fullName: "Ada O." } })).status).toBe(403);
    expect((await call(me, { method: "PATCH", headers: AJAX, body: { fullName: "Ada O." } })).status).toBe(401);
  });

  it("refuses profile edits from the owner password break-glass session", async () => {
    setActorResolverForTests(null);
    const { cookie } = await signIn(auth);
    const r = await call(me, { method: "PATCH", headers: { ...AJAX, cookie }, body: { fullName: "Jay" } });
    expect(r.status).toBe(403);
  });

  it("lists only the caller's own receipts with loyalty spend excluding test-key orders", async () => {
    const storage = getStorage();
    const now = new Date();
    const monthKey = (back = 0) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
      return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    };
    await storage.putJSON(`receipts/${monthKey(0)}/own1.json`, receipt("own1", "u-client"));
    await storage.putJSON(`receipts/${monthKey(1)}/own2.json`, receipt("own2", "u-client", { total: 9999, payment: { reference: "r-2", channel: "card", paidAt: "2026-11-29T10:00:00.000Z", mode: "test" } }));
    await storage.putJSON(`receipts/${monthKey(0)}/other1.json`, receipt("other1", "u-other"));

    const r = await call(me, { query: { orders: "1" }, headers: as("u-client") });
    expect(r.status).toBe(200);
    expect(r.json.orders.map((o) => o.id).sort()).toEqual(["own1", "own2"]);
    expect(r.json.orders.every((o) => !JSON.stringify(o).includes("2348062624447"))).toBe(true);
    // test-key receipt is listed in history but does not count toward loyalty spend
    expect(r.json.spend).toBe(3553);

    const unauth = await call(me, { query: { orders: "1" } });
    expect(unauth.json).toMatchObject({ authenticated: false });
    expect(unauth.json.orders).toBeUndefined();
  });

  it("checkout attaches the verified account id so the paid receipt becomes their order", async () => {
    const r = await call(checkout, {
      method: "POST",
      headers: { ...as("u-client"), authorization: "Bearer test-token" },
      body: { items: [{ id: 1, quantity: 1 }], fulfilment: "pickup", intent: "invoice" },
    });
    expect(r.status).toBe(200);
    const pending = await getStorage().getJSON(`invoices/pending/${r.json.invoiceId}.json`);
    expect(pending.userId).toBe("u-client");

    // guest checkout has no account attached
    const guest = await call(checkout, { method: "POST", body: { items: [{ id: 1, quantity: 1 }], fulfilment: "pickup", intent: "invoice" } });
    expect((await getStorage().getJSON(`invoices/pending/${guest.json.invoiceId}.json`)).userId).toBeNull();
  });
});
