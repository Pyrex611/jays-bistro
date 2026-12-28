/**
 * Device-local order memory (until accounts exist): the last placed order for one-tap reorder,
 * and paid-order spend credited idempotently per receipt id for the loyalty ladder.
 * Live receipts (mode "live") and demo/mock receipts count; Paystack test-key receipts do not.
 */
const LAST_ORDER_KEY = "jb:last-order:v1";
const LOYALTY_KEY = "jb:loyalty:v1";
export const LAST_ORDER_EVENT = "jb:last-order";
export const LOYALTY_EVENT = "jb:loyalty";

const notify = (name) => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(name));
};

const cleanItems = (items) => {
  if (!Array.isArray(items)) return [];
  const merged = new Map();
  for (const line of items.slice(0, 60)) {
    const id = Number(line?.id);
    const quantity = Math.trunc(Number(line?.quantity));
    if (!Number.isInteger(id) || id < 1 || !Number.isFinite(quantity) || quantity < 1) continue;
    merged.set(id, Math.min((merged.get(id) ?? 0) + quantity, 20));
  }
  return [...merged].map(([id, quantity]) => ({ id, quantity }));
};

export function loadLastOrder() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_ORDER_KEY) ?? "null");
    const items = cleanItems(raw?.items);
    return items.length ? { items, at: typeof raw?.at === "string" ? raw.at : null } : null;
  } catch {
    return null;
  }
}

export function saveLastOrder(items) {
  const clean = cleanItems(items);
  if (!clean.length) return;
  try {
    localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ items: clean, at: new Date().toISOString() }));
    notify(LAST_ORDER_EVENT);
  } catch {
    /* private mode / storage full: reorder is a convenience, never blocks checkout */
  }
}

export function loadLoyalty() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOYALTY_KEY) ?? "null");
    const spend = Number(raw?.spend);
    const orders = Array.isArray(raw?.orders) ? [...new Set(raw.orders.filter((id) => typeof id === "string" && id))] : [];
    return { spend: Number.isFinite(spend) && spend > 0 ? Math.round(spend) : 0, orders };
  } catch {
    return { spend: 0, orders: [] };
  }
}

/** Credit a paid receipt once. Returns the state after the (possibly no-op) update. */
export function recordPaidOrder({ id, total, mode } = {}) {
  if (typeof id !== "string" || !id || mode === "test") return loadLoyalty();
  const amount = Math.round(Number(total));
  if (!Number.isFinite(amount) || amount <= 0) return loadLoyalty();
  const state = loadLoyalty();
  if (state.orders.includes(id)) return state;
  const next = { spend: state.spend + amount, orders: [...state.orders, id].slice(-200) };
  try {
    localStorage.setItem(LOYALTY_KEY, JSON.stringify(next));
    notify(LOYALTY_EVENT);
  } catch {
    /* ignore */
  }
  return next;
}
