/**
 * Client account rules shared by /api/me and the demo backend.
 * Pure functions only: validation for profile updates and favourite lists.
 */
import { normalizePhone } from "./customer.js";

export const MAX_FAVORITES = 200;

export function normalizeFavoriteIds(value) {
  if (!Array.isArray(value)) return [];
  const ids = value
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, MAX_FAVORITES);
}

/** Validate a profile patch: name, phone, address and synced favourites. Unknown fields are ignored. */
export function validateProfileUpdate(input = {}) {
  const errors = {};
  const patch = {};

  if (input.fullName !== undefined) {
    const fullName = String(input.fullName ?? "").trim().slice(0, 60);
    if (fullName.length < 2) errors.fullName = "Enter your name.";
    else patch.fullName = fullName;
  }

  if (input.phone !== undefined) {
    const raw = String(input.phone ?? "").trim();
    if (!raw) patch.phone = "";
    else {
      const phone = normalizePhone(raw);
      if (phone.length < 10 || phone.length > 15) errors.phone = "Enter a phone number we can reach.";
      else patch.phone = phone;
    }
  }

  if (input.address !== undefined) {
    const address = String(input.address ?? "").trim().slice(0, 200);
    patch.address = address;
  }

  if (input.favoriteIds !== undefined) {
    if (!Array.isArray(input.favoriteIds)) errors.favoriteIds = "Favorites must be a list.";
    else patch.favoriteIds = normalizeFavoriteIds(input.favoriteIds);
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, patch };
}

/** What the client sees about its own profile (no internal flags beyond role). */
export function publicProfile(row = {}) {
  return {
    id: row.id ?? null,
    email: row.email ?? "",
    fullName: row.full_name ?? row.fullName ?? "",
    phone: row.phone ?? "",
    address: row.address ?? "",
    favoriteIds: normalizeFavoriteIds(row.favoriteIds ?? row.favorite_ids),
    role: row.role ?? "client",
  };
}

/** Safe view of a paid receipt for the customer's order history. */
export function orderHistoryEntry(receipt = {}) {
  return {
    id: receipt.id,
    code: receipt.code,
    paidAt: receipt.payment?.paidAt ?? null,
    total: Math.round(Number(receipt.total) || 0),
    subtotal: Math.round(Number(receipt.subtotal) || 0),
    deliveryFee: Math.round(Number(receipt.deliveryFee) || 0),
    serviceFee: Math.round(Number(receipt.serviceFee) || 0),
    fulfilment: receipt.fulfilment === "delivery" ? "delivery" : "pickup",
    zone: receipt.zone ? { id: receipt.zone.id, name: receipt.zone.name } : null,
    items: (receipt.items ?? []).map((it) => ({
      id: it.id,
      name: it.name,
      quantity: it.quantity,
      lineTotal: Number(it.lineTotal) || 0,
    })),
    channel: receipt.payment?.channel ?? "",
    mode: receipt.payment?.mode ?? "",
    status: receipt.fulfilmentStatus ?? "new",
  };
}

/** Loyalty spend counts live/demo/mock paid orders, never Paystack test-key orders (same rule as device loyalty). */
export function loyaltySpendFromOrders(orders = []) {
  return orders.reduce((sum, o) => (o?.mode === "test" ? sum : sum + Math.max(0, Math.round(Number(o.total) || 0))), 0);
}
