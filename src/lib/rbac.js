/**
 * Roles and permissions shared by /api, the browser console and the demo backend.
 * Pure functions only, so the same rules decide access in every environment.
 */
export const ROLES = Object.freeze(["client", "staff", "supervisor", "accountant", "manager", "jay"]);
export const INTERNAL_ROLES = Object.freeze(["staff", "supervisor", "accountant", "manager", "jay"]);

export const ROLE_LABELS = Object.freeze({
  client: "Client",
  staff: "Staff",
  supervisor: "Supervisor",
  accountant: "Accountant",
  manager: "Manager",
  jay: "Jay (Superadmin)",
});

export const ROLE_SUMMARIES = Object.freeze({
  client: "Order, track receipts and earn loyalty points.",
  staff: "Kitchen queue, status changes, sold-out toggles, shopping requests and their own profile QR.",
  supervisor: "Staff accounts, salaries, duties, deployments, fines, customer feedback and the kitchen queue.",
  accountant: "Read-only orders, full Books and expenditure posting.",
  manager: "Menu, settings, orders, shopping approvals and purchases.",
  jay: "Everything, including users, integrations and system alerts.",
});

const GRANTS = {
  client: ["profile.self"],
  staff: [
    "console.access", "orders.view", "orders.updateStatus",
    "menu.view", "menu.soldOut", "shopping.view", "shopping.request", "profile.self", "staff.photo",
  ],
  supervisor: [
    "console.access", "orders.view", "orders.updateStatus",
    "menu.view", "menu.soldOut", "shopping.view", "shopping.request", "profile.self", "staff.photo",
    "users.manageStaff", "feedback.view",
  ],
  accountant: [
    "console.access", "orders.view", "orders.viewMoney",
    "menu.view", "menu.viewPrices", "shopping.view", "shopping.request",
    "books.view", "books.viewDrafts", "books.post", "profile.self",
  ],
  manager: [
    "console.access", "overview.view", "orders.view", "orders.viewMoney", "orders.updateStatus",
    "menu.view", "menu.viewPrices", "menu.edit", "menu.soldOut",
    "shopping.view", "shopping.request", "shopping.moderate", "shopping.purchase",
    "books.view", "books.viewDrafts", "settings.view", "settings.edit", "users.manageStaff", "feedback.view", "staff.photo", "profile.self",
  ],
  jay: [
    "console.access", "overview.view", "orders.view", "orders.viewMoney", "orders.updateStatus",
    "menu.view", "menu.viewPrices", "menu.edit", "menu.soldOut",
    "shopping.view", "shopping.request", "shopping.moderate", "shopping.purchase",
    "books.view", "books.viewDrafts", "books.post", "settings.view", "settings.edit",
    "settings.integrations", "users.manageStaff", "users.manageAll", "feedback.view", "staff.photo", "audit.view", "profile.self",
  ],
};

export const PERMISSIONS = Object.freeze(GRANTS);

export const isRole = (role) => ROLES.includes(role);
export const isInternalRole = (role) => INTERNAL_ROLES.includes(role);

/**
 * @param {string} role
 * @param {string} permission
 * @param {{canPurchase?: boolean}} [actor] profile flag granted by Jay
 */
export function can(role, permission, actor = {}) {
  if (permission === "shopping.purchase") {
    const base = GRANTS[role] ?? [];
    return base.includes(permission) || Boolean(actor?.canPurchase && isInternalRole(role));
  }
  return (GRANTS[role] ?? []).includes(permission);
}

/** Console navigation entries for a role, in display order. */
export const CONSOLE_TABS = Object.freeze([
  { key: "overview", label: "Overview", permission: "overview.view" },
  { key: "menu", label: "Menu", permission: "menu.view" },
  { key: "home", label: "Home", permission: "menu.edit" },
  { key: "orders", label: "Orders", permission: "orders.view" },
  { key: "shopping", label: "Shopping", permission: "shopping.view" },
  { key: "books", label: "Books", permission: "books.view" },
  { key: "team", label: "Team", permission: "users.manageStaff" },
  { key: "profile", label: "Profile", permission: "console.access" },
  { key: "settings", label: "Settings", permission: "settings.view" },
]);

export function tabsForRole(role, actor) {
  return CONSOLE_TABS.filter((tab) => can(role, tab.permission, actor));
}

/** Staff see what's sold out and toggle it, never prices or fees. */
export function redactMenuForRole(doc, role) {
  if (!doc || can(role, "menu.viewPrices")) return doc;
  return {
    ...doc,
    items: (doc.items ?? []).map((item) => ({ ...item, price: null })),
    settings: null,
  };
}

/** Staff see the kitchen ticket (first name, items, notes), not customer phone, prices or payment references. */
export function redactOrderForRole(order, role) {
  if (!order || can(role, "orders.viewMoney")) return order;
  return {
    ...order,
    customer: {
      ...order.customer,
      name: String(order.customer?.name ?? "").split(" ")[0],
      phone: "",
    },
    payment: { ...order.payment, reference: "" },
    items: (order.items ?? []).map((item) => ({ ...item, lineTotal: null })),
    subtotal: null,
    deliveryFee: null,
    serviceFee: null,
    total: null,
  };
}

/** Order list payload for a role: staff get the queue only, without sales KPIs or charts. */
export function shapeOrdersResponse(data, role) {
  if (can(role, "orders.viewMoney")) return data;
  return {
    days: data.days,
    includeTest: false,
    testOrders: 0,
    kpis: { revenue: null, orders: data.orders?.length ?? 0, averageOrder: null },
    daily: [],
    topItems: [],
    orders: (data.orders ?? []).map((o) => redactOrderForRole(o, role)),
  };
}
