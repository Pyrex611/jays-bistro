import { demoStorage } from "./storage.js";
import { generateSeedOrders } from "./seed.js";
import { defaultMenuDoc, validateMenuDoc } from "../lib/menuDoc.js";
import { normalizeSettings } from "../lib/settings.js";

/** Everything the demo backend persists, in the browser. Keys are namespaced `jb:demo:*`. */
export const DEMO_PASSWORD = "jays-setup";

const KEY = { menu: "jb:demo:menu", orders: "jb:demo:orders", invoices: "jb:demo:invoices", notify: "jb:demo:notify", alerts: "jb:demo:alerts", pw: "jb:demo:pw", shopping: "jb:demo:shopping", notifications: "jb:demo:notifications", books: "jb:demo:books", profiles: "jb:demo:profiles", staff: "jb:demo:staff", fines: "jb:demo:fines", feedback: "jb:demo:feedback" };

export const DEMO_SHOPPING_SEED = [
  { id: "shop_demo_1", name: "Cooking gas refill", quantity: 1, unit: "bottle", note: "Kitchen 15kg cylinder", priority: "urgent", status: "requested", requestedBy: "demo-staff", requestedByName: "Bala Musa", createdAt: "2026-12-29T07:10:00.000Z", updatedAt: "2026-12-29T07:10:00.000Z", unitPrice: null, totalPrice: null, expenseEntryId: null },
  { id: "shop_demo_2", name: "Fresh tomatoes", quantity: 5, unit: "kg", note: "Ripe, for stew", priority: "normal", status: "approved", requestedBy: "demo-accountant", requestedByName: "Chidi Eze", approvedBy: "demo-manager", approvedByName: "Ngozi Adamu", approvedAt: "2026-12-29T07:30:00.000Z", createdAt: "2026-12-28T18:00:00.000Z", updatedAt: "2026-12-29T07:30:00.000Z", unitPrice: null, totalPrice: null, expenseEntryId: null },
];

/** Sample delivery areas so the demo console isn't empty. The merchant edits or deletes them. */
export const DEMO_STAFF_SEED = [
  { id: "staff_demo_sup", profileId: "demo-supervisor", name: "Grace Onoja", email: "grace@demo.local", phone: "0806 111 2222", photo: "", role: "supervisor", salary: 180000, duties: "Floor supervision, staff accounts, customer care", outstation: "OLD SCHOOL", supervisorId: null, active: true, createdAt: "2026-11-02T08:00:00.000Z", closedAt: null },
  { id: "staff_demo_staff", profileId: "demo-staff", name: "Bala Musa", email: "bala@demo.local", phone: "0806 333 4444", photo: "", role: "staff", salary: 90000, duties: "Kitchen prep, grill, packaging", outstation: "TIGER BAR", supervisorId: "staff_demo_sup", active: true, createdAt: "2026-11-10T08:00:00.000Z", closedAt: null },
  { id: "staff_demo_staff2", profileId: null, name: "Amina Danjuma", email: "amina@demo.local", phone: "0806 555 6666", photo: "", role: "staff", salary: 75000, duties: "Service counter, tea bar", outstation: "OLD SCHOOL", supervisorId: "staff_demo_sup", active: true, createdAt: "2026-12-01T08:00:00.000Z", closedAt: null },
];

export const DEMO_FINES_SEED = [
  { id: "fine_demo_1", staffId: "staff_demo_staff", amount: 2000, reason: "Late resumption", date: "2026-12-28", createdBy: "demo-supervisor", createdAt: "2026-12-28T09:00:00.000Z" },
];

export const DEMO_FEEDBACK_SEED = [
  { id: "fb_demo_1", staffId: "staff_demo_staff", kind: "rating", rating: 5, message: "Bala was polite and the food came out hot and fast.", customerName: "Ada Obi", customerContact: "", status: "new", reviewedBy: null, reviewedAt: null, createdAt: "2026-12-30T13:20:00.000Z" },
  { id: "fb_demo_2", staffId: "staff_demo_staff2", kind: "complaint", rating: 2, message: "Waited 25 minutes at the counter before anyone attended to me.", customerName: "Emeka O.", customerContact: "0803 000 1111", status: "reviewed", reviewedBy: "demo-supervisor", reviewedAt: "2026-12-30T18:00:00.000Z", createdAt: "2026-12-30T11:05:00.000Z" },
];

export const DEMO_ZONES = [
  { id: "high-level", name: "High Level", fee: 500, minOrder: 0, etaMins: [20, 35], enabled: true },
  { id: "north-bank", name: "North Bank", fee: 700, minOrder: 3000, etaMins: [25, 40], enabled: true },
  { id: "wurukum", name: "Wurukum", fee: 800, minOrder: 3000, etaMins: [30, 45], enabled: true },
  { id: "wadata", name: "Wadata", fee: 600, minOrder: 0, etaMins: [20, 30], enabled: true },
  { id: "old-gra", name: "Old GRA", fee: 1200, minOrder: 5000, etaMins: [40, 60], enabled: false },
];

export const DEFAULT_NOTIFY = {
  email: { enabled: true, recipients: ["kitchen@jaysbistro.example"] },
  whatsapp: { enabled: false, number: "" },
  sms: { enabled: false, number: "" },
  events: { orderPaid: true, invoiceCreated: false, paymentMismatch: true, dailySummary: false },
  alertOnTest: false,
};

const emit = (name) => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(name));
};

export const demoStore = {
  menu: {
    get() {
      const stored = demoStorage.get(KEY.menu);
      if (stored) return stored;
      const doc = defaultMenuDoc();
      return { ...doc, settings: normalizeSettings({ ...doc.settings, zones: DEMO_ZONES }), version: 0, source: "demo" };
    },
    save(input, baseVersion) {
      const current = demoStore.menu.get();
      if (baseVersion !== current.version) throw Object.assign(new Error("The menu changed since you opened it."), { status: 409, data: { error: "The menu changed since you opened it.", current } });
      const v = validateMenuDoc(input);
      if (!v.ok) throw Object.assign(new Error("Some fields need fixing."), { status: 400, data: { error: "Some fields need fixing.", errors: v.errors } });
      const doc = { ...v.doc, version: current.version + 1, updatedAt: new Date().toISOString(), source: "demo" };
      demoStorage.set(KEY.menu, doc);
      emit("jb:menu-published");
      return doc;
    },
    exists: () => Boolean(demoStorage.get(KEY.menu)),
    /** Staff sold-out switch: changes one item without a version conflict. */
    setAvailability(id, isAvailable) {
      const current = demoStore.menu.get();
      if (!current.items.some((item) => item.id === id)) throw Object.assign(new Error("That dish no longer exists."), { status: 404, data: { error: "That dish no longer exists." } });
      const items = current.items.map((item) => (item.id === id ? { ...item, isAvailable: Boolean(isAvailable) } : item));
      const v = validateMenuDoc({ ...current, items });
      if (!v.ok) throw Object.assign(new Error("That dish no longer exists."), { status: 404, data: { error: "That dish no longer exists." } });
      const doc = { ...v.doc, version: current.version + 1, updatedAt: new Date().toISOString(), source: "demo" };
      demoStorage.set(KEY.menu, doc);
      emit("jb:menu-published");
      return doc;
    },
  },

  shopping: {
    list() {
      let items = demoStorage.get(KEY.shopping);
      if (!items) {
        items = structuredClone(DEMO_SHOPPING_SEED);
        demoStorage.set(KEY.shopping, items);
      }
      return items;
    },
    add(item) {
      demoStorage.set(KEY.shopping, [item, ...demoStore.shopping.list()]);
      return item;
    },
    update(id, patch) {
      const items = demoStore.shopping.list().map((i) => (i.id === id ? { ...i, ...patch } : i));
      demoStorage.set(KEY.shopping, items);
      return items.find((i) => i.id === id) ?? null;
    },
    find: (id) => demoStore.shopping.list().find((i) => i.id === id) ?? null,
  },

  notifications: {
    list: () => demoStorage.get(KEY.notifications, []),
    addMany(rows) {
      demoStorage.set(KEY.notifications, [...rows, ...demoStore.notifications.list()].slice(0, 100));
      return rows;
    },
    markRead(where) {
      const items = demoStore.notifications.list().map((n) => (where(n) ? { ...n, read: true } : n));
      demoStorage.set(KEY.notifications, items);
      return items;
    },
  },

  bookEntries: {
    list: () => demoStorage.get(KEY.books, []),
    add(entry) {
      demoStorage.set(KEY.books, [...demoStore.bookEntries.list(), entry]);
      return entry;
    },
  },

  profiles: {
    get(userId) {
      const all = demoStorage.get(KEY.profiles, {});
      return all[userId] ?? {};
    },
    save(userId, patch) {
      const all = demoStorage.get(KEY.profiles, {});
      const next = { ...all, [userId]: { ...(all[userId] ?? {}), ...patch } };
      demoStorage.set(KEY.profiles, next);
      return next[userId];
    },
  },

  staff: {
    list() {
      let rows = demoStorage.get(KEY.staff);
      if (!rows) {
        rows = structuredClone(DEMO_STAFF_SEED);
        demoStorage.set(KEY.staff, rows);
      }
      return rows;
    },
    add(row) {
      demoStorage.set(KEY.staff, [...demoStore.staff.list(), row]);
      return row;
    },
    update(id, patch) {
      const rows = demoStore.staff.list().map((s) => (s.id === id ? { ...s, ...patch } : s));
      demoStorage.set(KEY.staff, rows);
      return rows.find((s) => s.id === id) ?? null;
    },
    find: (id) => demoStore.staff.list().find((s) => s.id === id) ?? null,
  },

  fines: {
    list: () => demoStorage.get(KEY.fines, DEMO_FINES_SEED),
    add(row) {
      demoStorage.set(KEY.fines, [row, ...demoStore.fines.list()]);
      return row;
    },
  },

  feedback: {
    list: () => demoStorage.get(KEY.feedback, DEMO_FEEDBACK_SEED),
    add(row) {
      demoStorage.set(KEY.feedback, [row, ...demoStore.feedback.list()]);
      return row;
    },
    update(id, patch) {
      const rows = demoStore.feedback.list().map((f) => (f.id === id ? { ...f, ...patch } : f));
      demoStorage.set(KEY.feedback, rows);
      return rows.find((f) => f.id === id) ?? null;
    },
    find: (id) => demoStore.feedback.list().find((f) => f.id === id) ?? null,
  },

  orders: {
    list() {
      let orders = demoStorage.get(KEY.orders);
      if (!orders) {
        const doc = demoStore.menu.get();
        orders = generateSeedOrders({ items: doc.items, settings: normalizeSettings(doc.settings) });
        demoStorage.set(KEY.orders, orders);
      }
      return orders;
    },
    add(order) {
      demoStorage.set(KEY.orders, [...demoStore.orders.list(), order]);
    },
    update(id, patch) {
      const orders = demoStore.orders.list().map((o) => (o.id === id ? { ...o, ...patch } : o));
      demoStorage.set(KEY.orders, orders);
      return orders.find((o) => o.id === id) ?? null;
    },
    find: (id) => demoStore.orders.list().find((o) => o.id === id) ?? null,
  },

  invoices: {
    all: () => demoStorage.get(KEY.invoices, {}),
    get: (id) => demoStorage.get(KEY.invoices, {})[id] ?? null,
    save(record) {
      demoStorage.set(KEY.invoices, { ...demoStore.invoices.all(), [record.id]: record });
    },
    remove(id) {
      const { [id]: _gone, ...rest } = demoStore.invoices.all();
      demoStorage.set(KEY.invoices, rest);
    },
  },

  notify: {
    get: () => ({ ...DEFAULT_NOTIFY, ...demoStorage.get(KEY.notify, {}) }),
    save(cfg) {
      demoStorage.set(KEY.notify, cfg);
      return cfg;
    },
  },

  alerts: {
    list: () => demoStorage.get(KEY.alerts, []),
    add(entry) {
      demoStorage.set(KEY.alerts, [entry, ...demoStore.alerts.list()].slice(0, 50));
    },
  },

  password: {
    get: () => demoStorage.get(KEY.pw),
    set: (hash) => demoStorage.set(KEY.pw, hash),
  },

  reset() {
    demoStorage.clearAll();
    emit("jb:menu-published");
  },
};
