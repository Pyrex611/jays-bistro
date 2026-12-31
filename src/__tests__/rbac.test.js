import { describe, expect, it } from "vitest";
import {
  ROLES, ROLE_LABELS, can, isInternalRole, tabsForRole,
  redactMenuForRole, redactOrderForRole, shapeOrdersResponse,
} from "../lib/rbac.js";
import { defaultMenuDoc } from "../lib/menuDoc.js";

describe("roles and permissions", () => {
  it("defines the six account types with labels", () => {
    expect(ROLES).toEqual(["client", "staff", "supervisor", "accountant", "manager", "jay"]);
    expect(ROLE_LABELS.jay).toContain("Superadmin");
    expect(ROLES.filter(isInternalRole)).toEqual(["staff", "supervisor", "accountant", "manager", "jay"]);
  });

  it("lets supervisor+ manage staff and read feedback, but not integrations or all users", () => {
    for (const role of ["supervisor", "manager", "jay"]) {
      expect(can(role, "users.manageStaff")).toBe(true);
      expect(can(role, "feedback.view")).toBe(true);
    }
    expect(can("staff", "users.manageStaff")).toBe(false);
    expect(can("accountant", "users.manageStaff")).toBe(false);
    expect(can("supervisor", "settings.integrations")).toBe(false);
    expect(can("supervisor", "users.manageAll")).toBe(false);
    expect(can("supervisor", "menu.edit")).toBe(false);
  });

  it("keeps least privilege: staff have no money, pricing, settings or books access", () => {
    for (const perm of ["orders.viewMoney", "menu.viewPrices", "menu.edit", "settings.view", "settings.edit", "books.view", "shopping.moderate", "shopping.purchase", "users.manageAll"]) {
      expect(can("staff", perm)).toBe(false);
    }
    expect(can("staff", "shopping.request")).toBe(true);
    expect(can("staff", "orders.updateStatus")).toBe(true);
    expect(can("client", "console.access")).toBe(false);
  });

  it("gives accountants read-only orders and full Books, but no status workflow or menu editing", () => {
    expect(can("accountant", "orders.viewMoney")).toBe(true);
    expect(can("accountant", "orders.updateStatus")).toBe(false);
    expect(can("accountant", "books.post")).toBe(true);
    expect(can("accountant", "menu.edit")).toBe(false);
    expect(can("accountant", "shopping.purchase")).toBe(false);
  });

  it("allows manager+ and staff granted can_purchase to purchase items", () => {
    expect(can("manager", "shopping.purchase")).toBe(true);
    expect(can("staff", "shopping.purchase")).toBe(false);
    expect(can("staff", "shopping.purchase", { canPurchase: true })).toBe(true);
    expect(can("client", "shopping.purchase", { canPurchase: true })).toBe(false);
  });

  it("reserves integrations and all-user management for Jay", () => {
    expect(can("jay", "settings.integrations")).toBe(true);
    expect(can("manager", "settings.integrations")).toBe(false);
    expect(can("jay", "users.manageAll")).toBe(true);
    expect(can("manager", "users.manageStaff")).toBe(true);
    expect(can("manager", "users.manageAll")).toBe(false);
  });
});

describe("console tabs by role", () => {
  const keys = (role) => tabsForRole(role).map((t) => t.key);

  it("gives each role only the tabs it may use", () => {
    expect(keys("staff")).toEqual(["menu", "orders", "shopping", "profile"]);
    expect(keys("supervisor")).toEqual(["menu", "orders", "shopping", "team", "profile"]);
    expect(keys("accountant")).toEqual(["menu", "orders", "shopping", "books", "profile"]);
    expect(keys("manager")).toEqual(["overview", "menu", "home", "orders", "shopping", "books", "team", "profile", "settings"]);
    expect(keys("jay")).toContain("settings");
    expect(keys("client")).toEqual([]);
  });
});

describe("role redaction", () => {
  const doc = defaultMenuDoc();

  it("menu prices are hidden from staff but kept for accountant and manager", () => {
    const staffDoc = redactMenuForRole(doc, "staff");
    expect(staffDoc.items.every((i) => i.price === null)).toBe(true);
    expect(staffDoc.settings).toBeNull();
    expect(staffDoc.items[0].name).toBe(doc.items[0].name);
    expect(redactMenuForRole(doc, "accountant").items[0].price).toBe(doc.items[0].price);
    expect(redactMenuForRole(doc, "manager").items[0].price).toBe(doc.items[0].price);
  });

  const order = {
    id: "o1", code: "JB-ABCDE", fulfilment: "delivery", fulfilmentStatus: "new",
    items: [{ id: 1, name: "Party Jollof Rice", quantity: 2, lineTotal: 3000 }],
    subtotal: 3000, deliveryFee: 500, serviceFee: 53, total: 3553,
    customer: { name: "Ada Obi", phone: "2348062624447", address: "12 High Level", note: "" },
    payment: { reference: "r-1", channel: "bank_transfer", paidAt: "2026-10-25T10:00:00Z", mode: "live" },
  };

  it("staff see first name and items but no phone, reference or money", () => {
    const redacted = redactOrderForRole(order, "staff");
    expect(redacted.customer.name).toBe("Ada");
    expect(redacted.customer.phone).toBe("");
    expect(redacted.payment.reference).toBe("");
    expect(redacted.total).toBeNull();
    expect(redacted.deliveryFee).toBeNull();
    expect(redacted.items[0].lineTotal).toBeNull();
    expect(redacted.items[0].name).toBe("Party Jollof Rice");
  });

  it("accountant and manager receive the full order", () => {
    expect(redactOrderForRole(order, "accountant")).toEqual(order);
    expect(redactOrderForRole(order, "manager")).toEqual(order);
  });

  it("shapes the orders response so staff get the queue without sales analytics", () => {
    const data = { days: 7, includeTest: false, testOrders: 2, kpis: { revenue: 3553, orders: 1, averageOrder: 3553 }, daily: [{ date: "2026-10-25", revenue: 3553, orders: 1 }], topItems: [{ id: 1, name: "Party Jollof Rice", units: 2, revenue: 3000 }], orders: [order] };
    const staff = shapeOrdersResponse(data, "staff");
    expect(staff.kpis.revenue).toBeNull();
    expect(staff.daily).toEqual([]);
    expect(staff.topItems).toEqual([]);
    expect(staff.testOrders).toBe(0);
    expect(staff.orders[0].total).toBeNull();
    expect(shapeOrdersResponse(data, "accountant")).toEqual(data);
  });
});
