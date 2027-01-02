import { afterEach, describe, expect, it, vi } from "vitest";
import { memoryDb, setDbForTests } from "../../api/_lib/db.js";
import { setActorResolverForTests } from "../../api/_lib/rbac.js";
import me from "../../api/me.js";
import { AJAX, call, freshEnv } from "./apiHelpers.js";

const PROFILES = [
  { id: "u-first", email: "owner@example.com", full_name: "First Owner", role: "client", active: true, phone: "", address: "", favoriteIds: [] },
  { id: "u-second", email: "second@example.com", full_name: "Second Visitor", role: "client", active: true, phone: "", address: "", favoriteIds: [] },
];
const byId = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const as = (id) => ({ "x-test-actor": id });

async function seed() {
  freshEnv();
  delete process.env.MERCHANT_BOOTSTRAP_PASSWORD;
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

const claim = (id) => call(me, { method: "POST", headers: { ...AJAX, ...as(id) }, body: { action: "claim_owner" } });

afterEach(() => { vi.unstubAllGlobals(); });

describe("first-visitor merchant owner bootstrap", () => {
  it("lets the first merchant visitor claim Jay when no supervisor exists, then closes the gate", async () => {
    const db = await seed();
    const before = await call(me, { query: { setup: "1" } });
    expect(before.json.setup).toMatchObject({ bootstrap: true, password: false });

    const first = await claim("u-first");
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({ claimed: true, user: { role: "jay" } });
    const [row] = await db.list("profiles", { where: { id: "u-first" }, limit: 1 });
    expect(row.role).toBe("jay");

    const after = await call(me, { query: { setup: "1" } });
    expect(after.json.setup.bootstrap).toBe(false);
    const second = await claim("u-second");
    expect(second.json.claimed).toBe(false);
    const [secondRow] = await db.list("profiles", { where: { id: "u-second" }, limit: 1 });
    expect(secondRow.role).toBe("client");
  });

  it("does not claim on a plain storefront sign-in and stays closed when an owner password is configured", async () => {
    const db = await seed();
    const signedIn = await call(me, { headers: as("u-first") });
    expect(signedIn.json.user.role).toBe("client");

    process.env.MERCHANT_BOOTSTRAP_PASSWORD = "bootstrap-pass-123";
    const before = await call(me, { query: { setup: "1" } });
    expect(before.json.setup).toMatchObject({ bootstrap: false, password: true });
    const visitor = await claim("u-first");
    expect(visitor.json.claimed).toBe(false);
    const [row] = await db.list("profiles", { where: { id: "u-first" }, limit: 1 });
    expect(row.role).toBe("client");
  });
});
