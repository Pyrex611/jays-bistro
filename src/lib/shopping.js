/**
 * Shopping list domain: internal teams request stock, managers approve, purchasers tick items off with an
 * optional price that becomes a draft expense in the Books journal. Pure and shared by /api and the demo backend.
 */
import { can } from "./rbac.js";
import { DEFAULT_ACCOUNTS, resolveAccount } from "./books.js";

export const SHOPPING_STATUSES = Object.freeze(["requested", "approved", "ordered", "purchased", "cancelled"]);
export const SHOPPING_STATUS_LABEL = Object.freeze({
  requested: "Requested",
  approved: "Approved",
  ordered: "Ordered",
  purchased: "Purchased",
  cancelled: "Cancelled",
});

export const PRIORITIES = Object.freeze(["normal", "urgent"]);
export const UNITS = Object.freeze(["pcs", "kg", "g", "litre", "ml", "pack", "crate", "bag", "carton", "bottle", "dozen", "other"]);

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const round = (n) => Math.round(Number(n) * 100) / 100;

/** Validate a new request from any internal role. */
export function validateShoppingRequest(input = {}) {
  const errors = {};
  const name = text(input.name, 100);
  if (!name) errors.name = "Add an item name.";

  const rawQty = input.quantity ?? input.qty ?? 1;
  const quantity = Number(rawQty);
  if (!Number.isFinite(quantity) || quantity <= 0) errors.quantity = "Quantity must be more than zero.";
  else if (quantity > 9999) errors.quantity = "That quantity looks too large.";

  const unit = UNITS.includes(input.unit) ? input.unit : "pcs";
  const priority = input.priority === "urgent" ? "urgent" : "normal";
  const note = text(input.note, 300);

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, item: { name, quantity: round(quantity), unit, note, priority } };
}

/** Naira amount obtained for an item (explicit total, else unit price × quantity), or null when no price was entered. */
export function purchaseAmount(item = {}) {
  const total = Number(item.totalPrice ?? item.amount);
  if (Number.isFinite(total) && total > 0) return Math.round(total);
  const unit = Number(item.unitPrice);
  const qty = Number(item.quantity);
  if (Number.isFinite(unit) && unit > 0 && Number.isFinite(qty) && qty > 0) return Math.round(unit * qty);
  return null;
}

/** Purchased without a price → accountant "missing price" queue. */
export function isMissingPrice(item) {
  return item?.status === "purchased" && purchaseAmount(item) == null;
}

/** Draft expense entry (books.js shape) produced when a purchased item has a price. */
export function buildExpenseDraft(item, { date, account = "cash", now = new Date().toISOString() } = {}) {
  const amount = purchaseAmount(item);
  if (!amount) return null;
  const resolvedAccount = DEFAULT_ACCOUNTS.includes(account) ? account : resolveAccount(account);
  const qty = Number(item.quantity) || 1;
  return {
    kind: "expense",
    date: date || now.slice(0, 10),
    description: `${item.name} × ${qty}${item.unit ? ` ${item.unit}` : ""}`.slice(0, 120),
    qty,
    unitAmount: item.unitPrice != null && Number(item.unitPrice) > 0 ? Math.round(Number(item.unitPrice)) : Math.round(amount / qty),
    amount,
    account: resolvedAccount,
    toAccount: null,
    itemId: null,
    itemName: null,
    expectedAmount: null,
    priceVariance: null,
    confidence: null,
    source: "shopping",
    sourceId: item.id ?? null,
    status: "draft",
  };
}

const fail = (status, error, extra = {}) => ({ ok: false, status, error, ...extra });

/**
 * Validate and compute the patch for a shopping-list action.
 * Actions: approve · prioritise · order · purchase · cancel.
 * Returns `{ ok: true, patch, expense? }` or `{ ok: false, status, error }`.
 */
export function transitionShoppingItem(item, action, actor = {}, { amount, account, date, priority, now = new Date().toISOString() } = {}) {
  if (!item) return fail(404, "That item no longer exists.");
  const status = item.status;
  if (status === "cancelled") return fail(409, "That request was cancelled.");
  const isRequester = actor.id != null && actor.id === item.requestedBy;
  const moderate = can(actor.role, "shopping.moderate", actor);
  const purchase = can(actor.role, "shopping.purchase", actor);

  if (action === "approve") {
    if (!moderate) return fail(403, "Only a manager can approve requests.");
    if (status !== "requested") return fail(409, "Only new requests can be approved.");
    return { ok: true, patch: { status: "approved", approvedBy: actor.id ?? null, approvedByName: actor.name ?? "", approvedAt: now } };
  }

  if (action === "prioritise") {
    if (!moderate) return fail(403, "Only a manager can change priority.");
    if (!PRIORITIES.includes(priority)) return fail(400, "Unknown priority.");
    if (status === "purchased") return fail(409, "That item was already purchased.");
    return { ok: true, patch: { priority } };
  }

  if (action === "order") {
    if (!purchase) return fail(403, "You don't have permission to purchase items.");
    if (status !== "approved") return fail(409, "Approve the request before ordering it.");
    return { ok: true, patch: { status: "ordered", orderedBy: actor.id ?? null, orderedAt: now } };
  }

  if (action === "purchase") {
    if (!purchase) return fail(403, "You don't have permission to purchase items.");
    if (status !== "approved" && status !== "ordered") return fail(409, "This item isn't ready to be purchased.");
    const qty = Number(item.quantity) || 1;
    const totalPrice = purchasePrice(amount);
    if (amount !== undefined && amount !== null && String(amount).trim() !== "" && totalPrice == null) {
      return fail(400, "Enter a valid price in naira, or leave it blank.");
    }
    const patch = {
      status: "purchased",
      purchasedBy: actor.id ?? null,
      purchasedByName: actor.name ?? "",
      purchasedAt: now,
      unitPrice: totalPrice != null ? Math.round(totalPrice / qty) : null,
      totalPrice,
      expenseAccount: totalPrice != null ? (DEFAULT_ACCOUNTS.includes(account) ? account : "cash") : null,
    };
    const draft = { ...item, ...patch };
    const expense = totalPrice != null ? buildExpenseDraft(draft, { date, account: patch.expenseAccount, now }) : null;
    return { ok: true, patch, expense };
  }

  if (action === "price") {
    if (!(can(actor.role, "books.post", actor) || purchase)) return fail(403, "Only an accountant or manager can add a missing price.");
    if (status !== "purchased") return fail(409, "Only purchased items can be priced.");
    if (purchaseAmount(item) != null) return fail(409, "This item already has a price.");
    const totalPrice = purchasePrice(amount);
    if (totalPrice == null) return fail(400, "Enter a valid price in naira.");
    const qty = Number(item.quantity) || 1;
    const patch = {
      totalPrice,
      unitPrice: Math.round(totalPrice / qty),
      expenseAccount: DEFAULT_ACCOUNTS.includes(account) ? account : "cash",
    };
    const expense = buildExpenseDraft({ ...item, ...patch }, { date, account: patch.expenseAccount, now });
    return { ok: true, patch, expense };
  }

  if (action === "cancel") {
    if (!moderate && !isRequester) return fail(403, "You can only cancel your own request.");
    if (status === "purchased" || status === "ordered") return fail(409, "Items already ordered or purchased can't be cancelled.");
    return { ok: true, patch: { status: "cancelled", cancelledBy: actor.id ?? null, cancelledAt: now } };
  }

  return fail(400, "Unknown action.");
}

function purchasePrice(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/** Shopping list grouped by status, newest first, plus the missing-price queue for accountants. */
export function groupShoppingItems(items = []) {
  const sorted = [...items].sort((a, b) => {
    if (a.status !== b.status) return SHOPPING_STATUSES.indexOf(a.status) - SHOPPING_STATUSES.indexOf(b.status);
    if (a.priority !== b.priority) return a.priority === "urgent" ? -1 : 1;
    return String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
  });
  return {
    groups: SHOPPING_STATUSES.map((status) => ({ status, label: SHOPPING_STATUS_LABEL[status], items: sorted.filter((i) => i.status === status) })),
    missingPrice: sorted.filter(isMissingPrice),
  };
}
