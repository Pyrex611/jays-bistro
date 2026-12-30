import { describe, expect, it } from "vitest";
import {
  validateShoppingRequest, transitionShoppingItem, buildExpenseDraft, isMissingPrice,
  groupShoppingItems, purchaseAmount, SHOPPING_STATUSES,
} from "../lib/shopping.js";
import { reconcileAccounts } from "../lib/books.js";

const MANAGER = { id: "u-manager", role: "manager", name: "Ngozi" };
const STAFF = { id: "u-staff", role: "staff", name: "Bala" };
const STAFF_BUYER = { id: "u-store", role: "staff", name: "Store", canPurchase: true };
const ACCOUNTANT = { id: "u-acc", role: "accountant", name: "Chidi" };
const CLIENT = { id: "u-client", role: "client", name: "Ada" };

const baseItem = {
  id: "shop_1", name: "Rice", quantity: 2, unit: "bag", note: "", priority: "normal",
  status: "requested", requestedBy: STAFF.id, requestedByName: STAFF.name, createdAt: "2026-12-29T08:00:00.000Z",
};

describe("shopping request validation", () => {
  it("accepts a valid request and normalises fields", () => {
    const r = validateShoppingRequest({ name: "  Fresh tomatoes ", quantity: "2.5", unit: "kg", note: "Ripe", priority: "urgent" });
    expect(r).toEqual({ ok: true, item: { name: "Fresh tomatoes", quantity: 2.5, unit: "kg", note: "Ripe", priority: "urgent" } });
  });

  it("rejects missing/zero names and quantities, and falls back to safe defaults", () => {
    expect(validateShoppingRequest({ name: "  ", quantity: 1 }).ok).toBe(false);
    expect(validateShoppingRequest({ name: "Rice", quantity: 0 }).ok).toBe(false);
    expect(validateShoppingRequest({ name: "Rice", quantity: "lots" }).ok).toBe(false);
    expect(validateShoppingRequest({ name: "Rice" })).toMatchObject({ ok: true, item: { quantity: 1, unit: "pcs", priority: "normal" } });
    expect(validateShoppingRequest({ name: "Rice", unit: "spoons" }).item.unit).toBe("pcs");
  });
});

describe("shopping list transitions and permissions", () => {
  it("lets any internal role request, but not clients", () => {
    expect(validateShoppingRequest({ name: "Oil", quantity: 1 }).ok).toBe(true);
    expect(transitionShoppingItem(baseItem, "approve", CLIENT).status).toBe(403);
  });

  it("only managers approve and prioritise; staff cannot", () => {
    expect(transitionShoppingItem(baseItem, "approve", STAFF)).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem(baseItem, "approve", MANAGER)).toMatchObject({ ok: true, patch: { status: "approved" } });
    expect(transitionShoppingItem(baseItem, "prioritise", MANAGER, { priority: "urgent" })).toMatchObject({ ok: true, patch: { priority: "urgent" } });
    expect(transitionShoppingItem(baseItem, "prioritise", STAFF, { priority: "urgent" }).status).toBe(403);
  });

  it("purchasing needs purchase permission: manager+ or staff granted can_purchase", () => {
    const approved = { ...baseItem, status: "approved" };
    expect(transitionShoppingItem(approved, "purchase", STAFF, { amount: 1000 })).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem(approved, "purchase", ACCOUNTANT, { amount: 1000 })).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem(approved, "order", STAFF)).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem(approved, "order", STAFF_BUYER)).toMatchObject({ ok: true, patch: { status: "ordered" } });
    expect(transitionShoppingItem(approved, "purchase", MANAGER, { amount: 1000 })).toMatchObject({ ok: true, patch: { status: "purchased", totalPrice: 1000 } });
    expect(transitionShoppingItem(approved, "purchase", STAFF_BUYER, { amount: 1000 })).toMatchObject({ ok: true });
  });

  it("lets requesters cancel their own request, but not after ordering", () => {
    expect(transitionShoppingItem(baseItem, "cancel", STAFF)).toMatchObject({ ok: true, patch: { status: "cancelled" } });
    expect(transitionShoppingItem(baseItem, "cancel", { id: "someone-else", role: "staff" })).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem({ ...baseItem, status: "approved" }, "cancel", MANAGER)).toMatchObject({ ok: true });
    expect(transitionShoppingItem({ ...baseItem, status: "ordered" }, "cancel", MANAGER)).toMatchObject({ ok: false, status: 409 });
  });

  it("rejects invalid purchase prices and enforces status flow", () => {
    const approved = { ...baseItem, status: "approved" };
    expect(transitionShoppingItem(approved, "purchase", MANAGER, { amount: "abc" })).toMatchObject({ ok: false, status: 400 });
    expect(transitionShoppingItem(approved, "purchase", MANAGER, { amount: -5 })).toMatchObject({ ok: false, status: 400 });
    expect(transitionShoppingItem(baseItem, "purchase", MANAGER, { amount: 100 })).toMatchObject({ ok: false, status: 409 });
    expect(transitionShoppingItem({ ...baseItem, status: "cancelled" }, "approve", MANAGER)).toMatchObject({ ok: false, status: 409 });
    expect(transitionShoppingItem(baseItem, "nope", MANAGER)).toMatchObject({ ok: false, status: 400 });
  });
});

describe("price → draft expense → missing price queue", () => {
  it("a purchase with a price builds a draft expense entry that reconciles in the books", () => {
    const approved = { ...baseItem, status: "approved" };
    const result = transitionShoppingItem(approved, "purchase", MANAGER, { amount: 24000, account: "transfer", date: "2026-12-29", now: "2026-12-29T09:00:00.000Z" });
    expect(result.patch).toMatchObject({ status: "purchased", totalPrice: 24000, unitPrice: 12000, expenseAccount: "transfer" });
    expect(result.expense).toMatchObject({
      kind: "expense", date: "2026-12-29", description: "Rice × 2 bag",
      qty: 2, unitAmount: 12000, amount: 24000, account: "transfer", source: "shopping", sourceId: "shop_1", status: "draft",
    });
    const rec = reconcileAccounts({ opening: { transfer: 50000 }, entries: [result.expense], counted: { transfer: 26000 } });
    expect(rec.accounts.find((a) => a.account === "transfer")).toMatchObject({ expected: 26000, counted: 26000, variance: 0 });
    expect(rec.balanced).toBe(true);
  });

  it("a purchase without a price is flagged for the accountant queue", () => {
    const approved = { ...baseItem, status: "approved" };
    const result = transitionShoppingItem(approved, "purchase", MANAGER, { amount: "" });
    expect(result.patch).toMatchObject({ status: "purchased", totalPrice: null, expenseAccount: null });
    expect(result.expense).toBeNull();
    const item = { ...approved, ...result.patch };
    expect(isMissingPrice(item)).toBe(true);
    expect(purchaseAmount(item)).toBeNull();
    expect(groupShoppingItems([item]).missingPrice).toHaveLength(1);
  });

  it("an accountant can fill a missing price later and post the same draft expense", () => {
    const purchased = { ...baseItem, status: "purchased", totalPrice: null, unitPrice: null, purchasedAt: "2026-12-29T09:00:00.000Z" };
    expect(transitionShoppingItem(purchased, "price", STAFF, { amount: 3000 })).toMatchObject({ ok: false, status: 403 });
    expect(transitionShoppingItem({ ...baseItem, status: "approved" }, "price", ACCOUNTANT, { amount: 3000 })).toMatchObject({ ok: false, status: 409 });
    expect(transitionShoppingItem(purchased, "price", ACCOUNTANT, { amount: "" })).toMatchObject({ ok: false, status: 400 });
    const result = transitionShoppingItem(purchased, "price", ACCOUNTANT, { amount: 3000, account: "pos", date: "2026-12-30" });
    expect(result).toMatchObject({ ok: true, patch: { totalPrice: 3000, unitPrice: 1500, expenseAccount: "pos" } });
    expect(result.expense).toMatchObject({ kind: "expense", amount: 3000, account: "pos", source: "shopping", sourceId: "shop_1" });
    expect(purchaseAmount({ ...purchased, ...result.patch })).toBe(3000);
    expect(isMissingPrice({ ...purchased, ...result.patch })).toBe(false);
    // already priced → refused
    expect(transitionShoppingItem({ ...purchased, totalPrice: 3000 }, "price", ACCOUNTANT, { amount: 3000 })).toMatchObject({ ok: false, status: 409 });
  });

  it("falls back to the cash account for an unknown purchase account", () => {
    const draft = buildExpenseDraft({ ...baseItem, unitPrice: 500, totalPrice: null }, { account: "crypto" });
    expect(draft.account).toBe("cash");
    expect(draft.amount).toBe(1000);
    expect(draft.sourceId).toBe("shop_1");
  });

  it("groups items by status and puts urgent items first", () => {
    const items = [
      { ...baseItem, id: "a", status: "requested", priority: "normal", createdAt: "2026-12-29T08:00:00Z" },
      { ...baseItem, id: "b", status: "requested", priority: "urgent", createdAt: "2026-12-29T07:00:00Z" },
      { ...baseItem, id: "c", status: "purchased", totalPrice: null },
    ];
    const { groups, missingPrice } = groupShoppingItems(items);
    expect(groups.map((g) => g.status)).toEqual([...SHOPPING_STATUSES]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["b", "a"]);
    expect(missingPrice.map((i) => i.id)).toEqual(["c"]);
  });
});
