import { describe, expect, it } from "vitest";
import { normalizeFavoriteIds, validateProfileUpdate, publicProfile, orderHistoryEntry, loyaltySpendFromOrders } from "../lib/account.js";
import { favoritesOnSignIn } from "../lib/favorites.js";
import { buildInvoiceRecord, buildReceipt } from "../lib/invoiceModel.js";
import { defaultMenuDoc } from "../lib/menuDoc.js";

describe("profile validation and views", () => {
  it("validates a profile patch and normalises phone and favorites", () => {
    const r = validateProfileUpdate({ fullName: "  Ada Obi ", phone: "0806 123 4567", address: " 12 High Level ", favoriteIds: [1, 1, -3, "x", 2] });
    expect(r).toEqual({ ok: true, patch: { fullName: "Ada Obi", phone: "2348061234567", address: "12 High Level", favoriteIds: [1, 2] } });
  });

  it("rejects bad input and ignores unknown fields", () => {
    expect(validateProfileUpdate({ fullName: "A" })).toMatchObject({ ok: false, errors: { fullName: expect.any(String) } });
    expect(validateProfileUpdate({ phone: "123" })).toMatchObject({ ok: false, errors: { phone: expect.any(String) } });
    expect(validateProfileUpdate({ favoriteIds: "not-a-list" })).toMatchObject({ ok: false, errors: { favoriteIds: expect.any(String) } });
    expect(validateProfileUpdate({ role: "jay", favoriteIds: [4] })).toEqual({ ok: true, patch: { favoriteIds: [4] } });
    expect(validateProfileUpdate({ phone: "" })).toEqual({ ok: true, patch: { phone: "" } });
    expect(normalizeFavoriteIds([3, 3, 0, null, "5", 2.5])).toEqual([3, 5]);
  });

  it("publicProfile exposes only customer-safe fields", () => {
    const p = publicProfile({ id: "u1", email: "ada@example.com", full_name: "Ada Obi", phone: "2348061234567", address: "12 High Level", favoriteIds: [1, 2], role: "client", can_purchase: true, active: true });
    expect(p).toEqual({ id: "u1", email: "ada@example.com", fullName: "Ada Obi", phone: "2348061234567", address: "12 High Level", favoriteIds: [1, 2], role: "client" });
    expect(p).not.toHaveProperty("can_purchase");
    expect(publicProfile({ favorite_ids: [7, 7] }).favoriteIds).toEqual([7]);
  });
});

describe("favorites sync rule", () => {
  it("server list wins when present", () => {
    expect(favoritesOnSignIn([1, 2], [3])).toEqual({ ids: [3], upload: false });
  });
  it("first sign-in migrates device favourites when the account list is empty", () => {
    expect(favoritesOnSignIn([1, 2], [])).toEqual({ ids: [1, 2], upload: true });
    expect(favoritesOnSignIn([], [])).toEqual({ ids: [], upload: false });
  });
});

describe("order history and loyalty", () => {
  const receipt = {
    id: "2026122900000000000000000001", code: "JB-00001", total: 3553, subtotal: 3000, deliveryFee: 500, serviceFee: 53,
    fulfilment: "delivery", zone: { id: "high-level", name: "High Level", fee: 500 }, fulfilmentStatus: "preparing",
    items: [{ id: 1, name: "Party Jollof Rice", quantity: 2, lineTotal: 3000 }],
    customer: { phone: "2348062624447", address: "12 High Level" },
    payment: { reference: "r-1", channel: "card", paidAt: "2026-12-29T10:00:00.000Z", mode: "live" },
  };

  it("shapes a safe history entry without customer PII or payment reference", () => {
    const entry = orderHistoryEntry(receipt);
    expect(entry).toMatchObject({ id: receipt.id, code: "JB-00001", total: 3553, fulfilment: "delivery", zone: { id: "high-level", name: "High Level" }, channel: "card", mode: "live" });
    expect(entry.items[0]).toEqual({ id: 1, name: "Party Jollof Rice", quantity: 2, lineTotal: 3000 });
    expect(JSON.stringify(entry)).not.toContain("2348062624447");
    expect(JSON.stringify(entry)).not.toContain("r-1");
  });

  it("counts live/demo/mock spend and excludes Paystack test-key orders", () => {
    expect(loyaltySpendFromOrders([{ total: 1500, mode: "live" }, { total: 800, mode: "demo" }, { total: 5000, mode: "test" }])).toBe(2300);
    expect(loyaltySpendFromOrders([])).toBe(0);
  });

  it("a receipt keeps the account id captured at checkout", () => {
    const doc = defaultMenuDoc();
    const record = buildInvoiceRecord({
      id: "2026122900000000000000000001", code: "JB-00001", lines: [{ item: doc.items[0], quantity: 1 }],
      fulfilment: "pickup", channel: "web", settings: doc.settings, userId: "u-client",
    });
    expect(record.userId).toBe("u-client");
    record.attempts.push({ reference: "r-1", fulfilment: "pickup", zone: null, deliveryFee: 0, serviceFee: 0, total: record.total, amountKobo: record.total * 100 });
    const paid = buildReceipt(record, "r-1", { status: "success", amountKobo: record.total * 100, currency: "NGN", channel: "card", paidAt: "2026-12-29T10:00:00Z" }, "live");
    expect(paid.userId).toBe("u-client");
    expect(orderHistoryEntry(paid).id).toBe(record.id);
  });
});
