import { describe, expect, it } from "vitest";
import {
  buildBooksContext,
  matchMenuItem,
  nameSimilarity,
  normalizeEntry,
  normalizeVisionResult,
  parseAmount,
  reconcileAccounts,
  resolveAccount,
} from "../lib/books.js";
import { defaultMenuDoc } from "../lib/menuDoc.js";

const context = buildBooksContext(defaultMenuDoc().settings, defaultMenuDoc());

describe("bookkeeping parsing helpers", () => {
  it("parses written naira amounts, including k/m shorthand and rejects junk", () => {
    expect(parseAmount("₦1,500")).toBe(1500);
    expect(parseAmount(" 250k ")).toBe(250000);
    expect(parseAmount("1.5k")).toBe(1500);
    expect(parseAmount(2500.4)).toBe(2500);
    expect(parseAmount("2m")).toBe(2000000);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("-500")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("resolves handwritten account words to standard accounts", () => {
    expect(resolveAccount("Cash in hand")).toBe("cash");
    expect(resolveAccount("Bank Transfer")).toBe("transfer");
    expect(resolveAccount("TRF")).toBe("transfer");
    expect(resolveAccount("POS terminal")).toBe("pos");
    expect(resolveAccount("OPay")).toBe("opay");
    expect(resolveAccount("mystery")).toBe("cash");
  });
});

describe("menu and company context", () => {
  it("builds a menu context with active dishes only", () => {
    expect(context.business.currency).toBe("NGN");
    expect(context.business.name).toBeTruthy();
    expect(context.accounts).toContain("cash");
    expect(context.menu.length).toBeGreaterThan(10);
    expect(context.menu.every((item) => item.name && Number.isInteger(item.price))).toBe(true);
  });

  it("corrects misspelled handwriting against menu names", () => {
    expect(nameSimilarity("jolof", "Party Jollof Rice")).toBeGreaterThan(0.6);
    const match = matchMenuItem("jolof", context.menu);
    expect(match?.item.name).toBe("Party Jollof Rice");
    expect(match?.confidence).toBeGreaterThan(0.6);
    expect(matchMenuItem("zzzz unknown dish", context.menu)).toBeNull();
  });

  it("fills the amount from the menu price and flags mismatches or unmatched items", () => {
    const filled = normalizeEntry({ kind: "sale", description: "jolof", qty: 2 }, context);
    expect(filled).toMatchObject({ itemName: "Party Jollof Rice", qty: 2, amount: 3000, expectedAmount: 3000, needsReview: false });
    expect(filled.account).toBe("cash");

    const mismatch = normalizeEntry({ kind: "sale", description: "Party Jollof Rice", qty: 1, amount: "1,200" }, context);
    expect(mismatch.needsReview).toBe(true);
    expect(mismatch.reasons).toContain("amount_mismatch");
    expect(mismatch.amount).toBe(1200); // never silently overwrite the written amount

    const unknown = normalizeEntry({ kind: "sale", description: "mystery stew", amount: "2k" }, context);
    expect(unknown.needsReview).toBe(true);
    expect(unknown.reasons).toContain("unmatched_item");

    const missing = normalizeEntry({ kind: "sale", description: "mystery stew" }, context);
    expect(missing.reasons).toContain("missing_amount");
    expect(missing.amount).toBeNull();
  });

  it("normalizes a vision response, keeping low-confidence rows for review", () => {
    const rows = normalizeVisionResult(
      [
        { kind: "sale", description: "2 jollof", qty: 2, amount: 3000, account: "cash", confidence: 0.92 },
        { kind: "expense", description: "gas refill", amount: "4.5k", account: "POS", confidence: 0.4 },
      ],
      context,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].needsReview).toBe(false);
    expect(rows[1]).toMatchObject({ kind: "expense", amount: 4500, account: "pos", needsReview: true });
    expect(rows[1].reasons).toContain("low_model_confidence");
  });
});

describe("account balancing", () => {
  it("computes expected balances across sales, expenses, funding and transfers", () => {
    const result = reconcileAccounts({
      opening: { cash: 20000, transfer: 5000, pos: 0 },
      entries: [
        { kind: "sale", amount: 3000, account: "cash" },
        { kind: "sale", amount: 15000, account: "transfer" },
        { kind: "expense", amount: 4500, account: "cash" },
        { kind: "transfer", amount: 10000, account: "cash", toAccount: "transfer" },
        { kind: "funding", amount: 5000, account: "cash" },
      ],
      counted: { cash: 23500, transfer: 30000, pos: 0 },
    });
    const byAccount = Object.fromEntries(result.accounts.map((a) => [a.account, a]));
    expect(byAccount.cash).toMatchObject({ opening: 20000, inflow: 8000, outflow: 14500, expected: 13500, counted: 23500, variance: 10000 });
    expect(byAccount.transfer).toMatchObject({ opening: 5000, inflow: 25000, outflow: 0, expected: 30000, counted: 30000, variance: 0 });
    expect(result.totals).toMatchObject({ expected: 43500, counted: 53500, variance: 10000 });
    expect(result.balanced).toBe(false);
    expect(result.skipped).toEqual([]);
  });

  it("is balanced when every counted account matches expected", () => {
    const result = reconcileAccounts({
      opening: { cash: 1000 },
      entries: [{ kind: "sale", amount: 2000, account: "cash" }],
      counted: { cash: 3000 },
    });
    expect(result.balanced).toBe(true);
    expect(result.totals.variance).toBe(0);
    expect(result.accounts[0]).toMatchObject({ expected: 3000, counted: 3000, variance: 0 });
  });

  it("reports invalid entries instead of corrupting the balance", () => {
    const result = reconcileAccounts({
      opening: { cash: 1000 },
      entries: [
        { kind: "sale", amount: 0, account: "cash" },
        { kind: "sale", amount: 500, account: "ghost" },
        { kind: "transfer", amount: 500, account: "cash", toAccount: "cash" },
        { kind: "weird", amount: 500, account: "cash" },
      ],
    });
    expect(result.totals.expected).toBe(1000);
    expect(result.skipped.map((s) => s.reason)).toEqual([
      "invalid_amount_or_account",
      "invalid_amount_or_account",
      "invalid_transfer",
      "unknown_kind",
    ]);
    expect(result.balanced).toBe(true);
  });
});
