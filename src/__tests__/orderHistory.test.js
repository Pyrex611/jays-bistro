import { afterEach, describe, expect, it } from "vitest";
import { loadLastOrder, loadLoyalty, recordPaidOrder, saveLastOrder } from "../lib/orderHistory.js";

const stubStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear(),
  };
  return data;
};

afterEach(() => {
  delete globalThis.localStorage;
});

describe("last order storage", () => {
  it("saves clean {id, quantity} lines, merges duplicates, clamps quantities and restores them", () => {
    stubStorage();
    expect(loadLastOrder()).toBeNull();
    saveLastOrder([
      { id: 1, quantity: 2 },
      { id: 1, quantity: "3" },
      { id: 2, quantity: 99 },
      { id: "bad", quantity: 1 },
      { id: 3, quantity: 0 },
    ]);
    expect(loadLastOrder()).toMatchObject({ items: [{ id: 1, quantity: 5 }, { id: 2, quantity: 20 }] });
    expect(loadLastOrder().at).toEqual(expect.any(String));
  });

  it("ignores junk in storage instead of throwing", () => {
    stubStorage({ "jb:last-order:v1": "{not-json" });
    expect(loadLastOrder()).toBeNull();
    stubStorage({ "jb:last-order:v1": JSON.stringify({ items: [{ id: -1, quantity: 2 }] }) });
    expect(loadLastOrder()).toBeNull();
  });
});

describe("local loyalty spend", () => {
  it("credits each paid receipt once and accumulates live/demo/mock spend", () => {
    stubStorage();
    expect(loadLoyalty()).toEqual({ spend: 0, orders: [] });
    expect(recordPaidOrder({ id: "order-1", total: 5000, mode: "live" }).spend).toBe(5000);
    expect(recordPaidOrder({ id: "order-1", total: 5000, mode: "live" }).spend).toBe(5000);
    expect(recordPaidOrder({ id: "demo-2", total: 2500.6, mode: "demo" }).spend).toBe(7501);
    expect(recordPaidOrder({ id: "mock-3", total: 1000, mode: "mock" }).spend).toBe(8501);
    expect(loadLoyalty().orders).toEqual(["order-1", "demo-2", "mock-3"]);
  });

  it("excludes Paystack test-key receipts and invalid inputs", () => {
    stubStorage();
    expect(recordPaidOrder({ id: "test-1", total: 9000, mode: "test" }).spend).toBe(0);
    expect(recordPaidOrder({ id: "", total: 9000, mode: "live" }).spend).toBe(0);
    expect(recordPaidOrder({ id: "bad-total", total: -5, mode: "live" }).spend).toBe(0);
    expect(loadLoyalty().orders).toEqual([]);
  });

  it("sanitises corrupted storage", () => {
    stubStorage({ "jb:loyalty:v1": JSON.stringify({ spend: -100, orders: ["a", "a", 5, ""] }) });
    expect(loadLoyalty()).toEqual({ spend: 0, orders: ["a"] });
    stubStorage({ "jb:loyalty:v1": "oops" });
    expect(loadLoyalty()).toEqual({ spend: 0, orders: [] });
  });
});
