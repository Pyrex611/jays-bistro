/**
 * Bookkeeping domain for handwriting → ledger extraction (AI vision) and account balancing.
 * Pure functions only (no React, no I/O) so the same rules run in the browser demo and in /api.
 * All amounts are integer naira (see CLAUDE.md § Prices).
 */

export const DEFAULT_ACCOUNTS = Object.freeze(["cash", "transfer", "pos", "opay"]);
export const ENTRY_KINDS = Object.freeze(["sale", "expense", "transfer", "funding"]);

const ACCOUNT_ALIASES = {
  cash: "cash",
  csh: "cash",
  "cash in hand": "cash",
  transfer: "transfer",
  bank: "transfer",
  banktransfer: "transfer",
  trf: "transfer",
  "bank transfer": "transfer",
  pos: "pos",
  card: "pos",
  terminal: "pos",
  opay: "opay",
  "opay transfer": "opay",
};

const norm = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const normalizeText = norm;

/** Resolve a handwritten/OCR account word to a known account key; unknown words fall back to "cash". */
export function resolveAccount(value, fallback = "cash") {
  const normalized = norm(value);
  const compact = normalized.replace(/\s+/g, "");
  if (ACCOUNT_ALIASES[compact]) return ACCOUNT_ALIASES[compact];
  if (ACCOUNT_ALIASES[normalized]) return ACCOUNT_ALIASES[normalized];
  for (const token of normalized.split(" ")) {
    if (ACCOUNT_ALIASES[token]) return ACCOUNT_ALIASES[token];
  }
  return fallback;
}

/**
 * Parse Naira amounts as people write them: "₦1,500", "1500", "1.5k", "250k", "2,000.00".
 * Returns integer naira or null when the value is not a valid positive amount.
 */
export function parseAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return null;
  const match = text.replace(/[₦,\s]/g, "").match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!match) return null;
  const multiplier = match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1;
  const amount = Math.round(Number(match[1]) * multiplier);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function bigrams(value) {
  const s = ` ${value} `;
  const out = [];
  for (let i = 0; i < s.length - 1; i += 1) out.push(s.slice(i, i + 2));
  return out;
}

/** Dice coefficient over character bigrams, 0..1. Handles misspellings like "jolof" vs "jollof". */
function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigrams(a);
  const B = bigrams(b);
  const pool = new Map();
  for (const g of A) pool.set(g, (pool.get(g) ?? 0) + 1);
  let hits = 0;
  for (const g of B) {
    const n = pool.get(g) ?? 0;
    if (n > 0) {
      hits += 1;
      pool.set(g, n - 1);
    }
  }
  return (2 * hits) / (A.length + B.length);
}

/** Similarity between a handwritten/OCR dish name and a menu name (0..1). */
export function nameSimilarity(query, candidate) {
  const a = norm(query);
  const b = norm(candidate);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const aTokens = a.split(" ");
  const bTokens = b.split(" ");
  const tokenScore = Math.max(...aTokens.map((t) => Math.max(...bTokens.map((c) => diceSimilarity(t, c)))));
  const wholeScore = diceSimilarity(a, b);
  // A single distinctive word ("jollof" in "Party Jollof Rice") counts only when it is nearly the same word,
  // so unrelated pairs that share a few letters ("dish" ~ "fish") stay below the match threshold.
  return Math.max(wholeScore, tokenScore >= 0.75 ? tokenScore * 0.94 : 0);
}

/**
 * Menu context for vision extraction: business identity + active dishes with prices.
 * Passed to the model prompt AND used to validate captured lines afterwards.
 */
export function buildBooksContext(settings = {}, menuDoc = {}) {
  const business = settings.business ?? {};
  const items = (Array.isArray(menuDoc.items) ? menuDoc.items : [])
    .filter((item) => item && item.isActive !== false)
    .map((item) => ({
      id: item.id,
      name: String(item.name ?? "").trim(),
      price: Math.round(Number(item.price) || 0),
      category: item.category ?? "",
    }))
    .filter((item) => item.name);
  return {
    business: {
      name: String(business.name ?? "Jay's Bistro").trim(),
      address: String(business.address ?? "").trim(),
      phone: String(business.phone ?? "").trim(),
      currency: "NGN",
    },
    menu: items,
    accounts: [...DEFAULT_ACCOUNTS],
  };
}

/** Best menu match for a captured dish name, or null below the confidence threshold. */
export function matchMenuItem(text, menu, { threshold = 0.5 } = {}) {
  let best = null;
  for (const item of menu ?? []) {
    const confidence = nameSimilarity(text, item.name);
    if (confidence >= threshold && (!best || confidence > best.confidence)) best = { item, confidence };
  }
  return best;
}

/**
 * Clean one raw row from the vision model into a bookkeeping entry.
 * Uses menu context to resolve the dish, fill a missing amount from the menu price, and flag price mismatches or
 * low-confidence matches for human review instead of silently trusting the model.
 */
export function normalizeEntry(raw = {}, context = { business: {}, menu: [], accounts: DEFAULT_ACCOUNTS }, { matchThreshold = 0.5 } = {}) {
  const reasons = [];
  const kind = ENTRY_KINDS.includes(raw.kind) ? raw.kind : "sale";
  const description = String(raw.description ?? raw.itemName ?? "").trim().slice(0, 120);
  const qtyRaw = Math.trunc(Number(raw.qty ?? raw.quantity ?? 1));
  const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(qtyRaw, 999) : 1;
  const statedAmount = parseAmount(raw.amount ?? raw.total);
  const unitAmount = parseAmount(raw.unitAmount ?? raw.unitPrice);
  let amount = statedAmount ?? (unitAmount ? unitAmount * qty : null);
  let itemId = null;
  let itemName = null;
  let expectedAmount = null;

  if (kind === "sale" && description && Array.isArray(context?.menu) && context.menu.length) {
    const match = matchMenuItem(description, context.menu, { threshold: matchThreshold });
    if (match) {
      itemId = match.item.id;
      itemName = match.item.name;
      expectedAmount = match.item.price * qty;
      if (amount == null) amount = expectedAmount;
      else if (expectedAmount > 0 && amount !== expectedAmount) {
        reasons.push("amount_mismatch");
      }
    } else {
      reasons.push("unmatched_item");
    }
  }
  if (amount == null) reasons.push("missing_amount");
  if (typeof raw.confidence === "number" && raw.confidence < matchThreshold) reasons.push("low_model_confidence");

  const account = resolveAccount(raw.account ?? raw.method ?? "cash");
  const toAccount = kind === "transfer" ? resolveAccount(raw.toAccount ?? raw.to ?? "transfer") : null;
  if (kind === "transfer" && toAccount === account) reasons.push("invalid_transfer");

  return {
    kind,
    description,
    qty,
    unitAmount: unitAmount ?? (amount && qty ? Math.round(amount / qty) : null),
    amount,
    account,
    toAccount,
    itemId,
    itemName,
    expectedAmount,
    priceVariance: expectedAmount != null && amount != null ? amount - expectedAmount : null,
    confidence: typeof raw.confidence === "number" ? Math.max(0, Math.min(1, raw.confidence)) : null,
    needsReview: reasons.length > 0,
    reasons,
  };
}

/** Normalize a whole vision response (array of raw rows). */
export function normalizeVisionResult(rows, context, options) {
  return (Array.isArray(rows) ? rows : []).map((row) => normalizeEntry(row, context, options));
}

const zeroAccounts = (keys) => Object.fromEntries(keys.map((key) => [key, 0]));

/**
 * Expected balance per account and variance against counted money.
 *   sale     → +amount to `account`
 *   funding  → +amount to `account` (owner float / capital introduced)
 *   expense  → −amount from `account`
 *   transfer → −amount from `account`, +amount to `toAccount`
 * Invalid entries are skipped and reported so they cannot corrupt the balance.
 */
export function reconcileAccounts({ opening = {}, entries = [], counted = null } = {}) {
  const keys = new Set([...DEFAULT_ACCOUNTS, ...Object.keys(opening), ...Object.keys(counted ?? {})]);

  const book = zeroAccounts([...keys]);
  const inflow = zeroAccounts([...keys]);
  const outflow = zeroAccounts([...keys]);
  const skipped = [];

  entries.forEach((entry, index) => {
    const amount = Math.round(Number(entry?.amount));
    const account = entry?.account;
    if (!Number.isFinite(amount) || amount <= 0 || !account || !keys.has(account)) {
      skipped.push({ index, reason: "invalid_amount_or_account" });
      return;
    }
    if (entry.kind === "transfer") {
      const toAccount = entry.toAccount;
      if (!toAccount || toAccount === account || !keys.has(toAccount)) {
        skipped.push({ index, reason: "invalid_transfer" });
        return;
      }
      outflow[account] += amount;
      inflow[toAccount] += amount;
      book[account] -= amount;
      book[toAccount] += amount;
      return;
    }
    if (entry.kind === "expense") {
      outflow[account] += amount;
      book[account] -= amount;
      return;
    }
    // sale + funding are inflows (unknown kinds are treated as inflow only if explicitly sale/funding)
    if (entry.kind === "sale" || entry.kind === "funding") {
      inflow[account] += amount;
      book[account] += amount;
      return;
    }
    skipped.push({ index, reason: "unknown_kind" });
  });

  const accounts = [...keys].sort().map((account) => {
    const open = Math.round(Number(opening[account]) || 0);
    const expected = open + book[account];
    const hasCount = counted != null && Object.prototype.hasOwnProperty.call(counted, account);
    const actual = hasCount ? Math.round(Number(counted[account]) || 0) : null;
    return {
      account,
      opening: open,
      inflow: inflow[account],
      outflow: outflow[account],
      expected,
      counted: actual,
      variance: hasCount ? actual - expected : null,
    };
  });

  const sum = (field) => accounts.reduce((total, a) => total + (a[field] ?? 0), 0);
  const hasCounts = counted != null;
  return {
    accounts,
    totals: {
      inflow: sum("inflow"),
      outflow: sum("outflow"),
      expected: sum("expected"),
      counted: hasCounts ? sum("counted") : null,
      variance: hasCounts ? sum("variance") : null,
    },
    balanced: hasCounts ? accounts.every((a) => a.variance == null || a.variance === 0) : true,
    skipped,
  };
}
