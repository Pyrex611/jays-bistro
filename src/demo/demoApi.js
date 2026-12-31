import { demoStore, DEMO_PASSWORD } from "./demoStore.js";
import { demoStorage } from "./storage.js";
import { applyAttempt, buildInvoiceRecord, buildReceipt, isExpired } from "../lib/invoiceModel.js";
import { resolveOrderLines } from "../lib/orderLines.js";
import { validateCustomer } from "../lib/customer.js";
import { computeTotals } from "../lib/pricing.js";
import { getOpenStatus } from "../lib/hours.js";
import { normalizeSettings } from "../lib/settings.js";
import { validateNewPassword } from "../lib/password.js";
import { summarize } from "../lib/orderStats.js";
import { renderOrderPaidAlert } from "../lib/alertTemplate.js";
import { STATUSES } from "../lib/orderStatus.js";
import { can, redactMenuForRole, shapeOrdersResponse } from "../lib/rbac.js";
import { validateShoppingRequest, transitionShoppingItem } from "../lib/shopping.js";
import { validateProfileUpdate, publicProfile, orderHistoryEntry, loyaltySpendFromOrders } from "../lib/account.js";
import { OUTSTATIONS, validateStaffCreate, validateStaffPatch, validateFine, validateFeedback, publicStaff, staffForActor } from "../lib/staff.js";

/**
 * The DEMO backend. Mirrors the real API's shapes and error semantics (status + data.code/fields), so the UI has a
 * single code path. Used only while `capabilities.storage` is false; when storage is connected the real API takes over.
 */
const latency = () => (typeof import.meta !== "undefined" && import.meta.env?.MODE === "test" ? 0 : 160);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const httpError = (status, message, data = {}) => Object.assign(new Error(message), { status, data: { error: message, ...data } });
const origin = () => globalThis.location?.origin ?? "https://demo.invalid";
const SESSION = "jb:demo:session";

/** The demo accounts so every role can be tried before Supabase is connected. */
export const DEMO_USERS = {
  client: { id: "demo-client", name: "Ada Obi", email: "ada@demo.local", role: "client", canPurchase: false },
  staff: { id: "demo-staff", name: "Bala Musa", email: "bala@demo.local", role: "staff", canPurchase: false },
  supervisor: { id: "demo-supervisor", name: "Grace Onoja", email: "grace@demo.local", role: "supervisor", canPurchase: false },
  accountant: { id: "demo-accountant", name: "Chidi Eze", email: "chidi@demo.local", role: "accountant", canPurchase: false },
  manager: { id: "demo-manager", name: "Ngozi Adamu", email: "ngozi@demo.local", role: "manager", canPurchase: false },
  jay: { id: "demo-jay", name: "Jay", email: "jay@demo.local", role: "jay", canPurchase: true },
};

let memorySession = null; // fallback when sessionStorage is unavailable (private mode, tests)
const session = {
  get: () => {
    try {
      return typeof sessionStorage !== "undefined" ? sessionStorage.getItem(SESSION) : memorySession;
    } catch {
      return memorySession;
    }
  },
  set(role) {
    memorySession = role || null;
    try {
      if (typeof sessionStorage === "undefined") return;
      if (role) sessionStorage.setItem(SESSION, role);
      else sessionStorage.removeItem(SESSION);
    } catch {
      /* ignore */
    }
  },
};

const actorNow = () => {
  const role = session.get();
  return role && DEMO_USERS[role] ? DEMO_USERS[role] : null;
};

const requireSession = () => {
  const actor = actorNow();
  if (!actor) throw httpError(401, "Please sign in.");
  return actor;
};

const requirePerm = (permission) => {
  const actor = requireSession();
  if (!can(actor.role, permission, actor)) throw httpError(403, "You don't have access to that.");
  return actor;
};

const profileFor = (actor) => {
  const saved = demoStore.profiles.get(actor.id);
  return publicProfile({
    id: actor.id,
    email: actor.email,
    full_name: saved.fullName ?? actor.name,
    phone: saved.phone ?? "",
    address: saved.address ?? "",
    favoriteIds: saved.favoriteIds ?? [],
    role: actor.role,
  });
};

async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const randomId = () => `demo${Array.from({ length: 12 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("")}`;
const codeOf = (id) => `JB-${id.slice(-5).toUpperCase()}`;
const settingsOf = () => normalizeSettings(demoStore.menu.get().settings);

function log(entry) {
  demoStore.alerts.add({ id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), ...entry });
}

const demoUserForStaff = (row) => {
  if (!row) return null;
  return Object.values(DEMO_USERS).find((u) => u && (u.id === row.profileId || (row.email && u.email === String(row.email).toLowerCase()))) ?? null;
};

const noteUser = (userId, type, title, bodyText, link, now) => {
  if (!userId) return;
  demoStore.notifications.addMany([{ id: `ntf_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, userId, type, title, body: bodyText, link, read: false, emailStatus: "simulated", createdAt: now }]);
};

/** What the (not yet connected) alert channels would do for this order. Returns the summary stored on the order. */
function dispatchOrderAlert(order) {
  const cfg = demoStore.notify.get();
  const rendered = renderOrderPaidAlert(order, { consoleUrl: `${origin()}/merchant` });
  let entry;
  if (!cfg.events.orderPaid) entry = { status: "skipped", reason: "Paid-order alerts are switched off" };
  else if (!cfg.email.enabled) entry = { status: "skipped", reason: "Email channel is off" };
  else if (cfg.email.recipients.length === 0) entry = { status: "skipped", reason: "No recipients set" };
  else entry = { status: "simulated", reason: "Email isn't connected yet: this is what would be sent" };
  log({ type: "order.paid", channel: "email", orderCode: order.code, to: cfg.email.recipients, subject: rendered.subject, ...entry });
  return { channel: "email", status: entry.status, at: new Date().toISOString() };
}

export const demoApi = {
  // ───────────── auth / roles ─────────────
  auth: {
    async me() {
      await sleep(latency() / 2);
      const actor = actorNow();
      return { authenticated: Boolean(actor), user: actor, profile: actor ? profileFor(actor) : null, auth: { demo: true } };
    },
    /** Demo role switch: sign in as one of the demo accounts. */
    async demoSignIn(role) {
      await sleep(latency() / 2);
      const actor = DEMO_USERS[role];
      if (!actor) throw httpError(400, "Unknown role.");
      session.set(role);
      return { authenticated: true, user: actor, profile: profileFor(actor) };
    },
    async signOut() {
      session.set(null);
      return { authenticated: false };
    },
  },

  // ───────────── client account (in-browser demo) ─────────────
  account: {
    async update(patch) {
      const actor = requireSession();
      await sleep(latency() / 2);
      const v = validateProfileUpdate(patch);
      if (!v.ok) throw httpError(422, "Please check your details.", { fields: v.errors });
      demoStore.profiles.save(actor.id, v.patch);
      return { authenticated: true, user: actor, profile: profileFor(actor) };
    },
    async orders() {
      const actor = requireSession();
      await sleep(latency() / 2);
      const mine = demoStore.orders
        .list()
        .filter((o) => o.userId === actor.id)
        .sort((a, b) => new Date(b.payment.paidAt) - new Date(a.payment.paidAt));
      const orders = mine.map(orderHistoryEntry);
      return { authenticated: true, user: actor, profile: profileFor(actor), orders, spend: loyaltySpendFromOrders(orders) };
    },
  },

  // ───────────── shopping list + notifications (in-browser demo) ─────────────
  shopping: {
    async list() {
      const actor = requirePerm("shopping.view");
      await sleep(latency() / 2);
      const items = demoStore.shopping.list();
      if (!can(actor.role, "books.view", actor)) return { items };
      return { items, entries: [...demoStore.bookEntries.list()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) };
    },
    async create(input) {
      const actor = requirePerm("shopping.request");
      await sleep(latency() / 2);
      const v = validateShoppingRequest(input);
      if (!v.ok) throw httpError(422, "Please check the item.", { fields: v.errors });
      const now = new Date().toISOString();
      const item = {
        id: `shop_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        ...v.item, status: "requested", requestedBy: actor.id, requestedByName: actor.name,
        unitPrice: null, totalPrice: null, expenseEntryId: null, createdAt: now, updatedAt: now,
      };
      demoStore.shopping.add(item);
      const urgent = item.priority === "urgent";
      const managers = [DEMO_USERS.manager, DEMO_USERS.jay];
      const summary = `${actor.name} asked for ${item.quantity} ${item.unit} of ${item.name}${item.note ? ` — ${item.note}` : ""}.`;
      demoStore.notifications.addMany(
        managers.map((m) => ({
          id: `ntf_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          userId: m.id, type: "shopping.requested",
          title: urgent ? `Urgent request: ${item.name}` : `New shopping request: ${item.name}`,
          body: summary, link: "/merchant?tab=shopping", read: false, emailStatus: "simulated", createdAt: now,
        })),
      );
      return { item, notified: managers.length };
    },
    async update(body) {
      const actor = requirePerm("shopping.view");
      await sleep(latency() / 2);
      const item = demoStore.shopping.find(String(body.id ?? ""));
      if (!item) throw httpError(404, "That item no longer exists.");
      const now = new Date().toISOString();
      const result = transitionShoppingItem(item, String(body.action ?? ""), actor, {
        amount: body.amount, account: body.account, date: body.date, priority: body.priority, now,
      });
      if (!result.ok) throw httpError(result.status, result.error);
      const patch = { ...result.patch, updatedAt: now };
      let expense = null;
      if (result.expense) {
        expense = { id: `book_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, month: result.expense.date.slice(0, 7), ...result.expense, createdBy: actor.id, createdAt: now };
        patch.expenseEntryId = expense.id;
        demoStore.bookEntries.add(expense);
      }
      const updated = demoStore.shopping.update(item.id, patch);
      const note = (userId, type, title, bodyText, link) =>
        demoStore.notifications.addMany([{ id: `ntf_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, userId: userId, type, title, body: bodyText, link, read: false, emailStatus: "none", createdAt: now }]);
      if (item.requestedBy && item.requestedBy !== actor.id) note(item.requestedBy, "shopping.status", `Update: ${updated.name}`, `${updated.name} is now ${updated.status}${updated.purchasedByName ? ` (by ${updated.purchasedByName})` : ""}.`, "/merchant?tab=shopping");
      if (updated.status === "purchased" && patch.totalPrice == null) note(DEMO_USERS.accountant.id, "shopping.missing_price", `Price needed: ${updated.name}`, `${updated.name} was marked purchased without a price. Add it to the books.`, "/merchant?tab=books");
      return { item: updated, expense };
    },
  },

  notifications: {
    async list() {      const actor = requirePerm("console.access");
      await sleep(latency() / 2);
      const rows = demoStore.notifications.list().filter((n) => n.userId === actor.id).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 50);
      return { notifications: rows, unread: rows.filter((n) => !n.read).length };
    },
    async markRead(id) {
      const actor = requirePerm("console.access");
      await sleep(latency() / 2);
      demoStore.notifications.markRead((n) => n.userId === actor.id && (!id || n.id === id));
      return demoApi.notifications.list();
    },
  },

  // ───────────── staff roster, fines + customer feedback (in-browser demo) ─────────────
  staff: {
    async publicProfile(id) {
      await sleep(latency() / 2);
      const row = demoStore.staff.find(String(id ?? ""));
      if (!row || row.active === false) throw httpError(404, "That staff profile is no longer available.");
      return { staff: publicStaff(row) };
    },
    async myProfile() {
      const actor = requirePerm("profile.self");
      await sleep(latency() / 2);
      const rows = demoStore.staff.list();
      const mine = staffForActor(rows, actor);
      const fines = mine ? demoStore.fines.list().filter((f) => f.staffId === mine.id) : [];
      return { staff: mine, fines, outstations: OUTSTATIONS };
    },
    async team() {
      requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      return {
        staff: demoStore.staff.list(),
        fines: [...demoStore.fines.list()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
        feedback: [...demoStore.feedback.list()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
        outstations: OUTSTATIONS,
      };
    },
    async create(input) {
      requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const v = validateStaffCreate(input);
      if (!v.ok) throw httpError(422, "Please check the staff details.", { fields: v.errors });
      if (demoStore.staff.list().some((s) => s.active && String(s.email).toLowerCase() === v.value.email)) {
        throw httpError(409, "Someone already uses that email.", { fields: { email: "Already on the team." } });
      }
      const row = { id: `staff_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, profileId: null, ...v.value, active: true, createdAt: new Date().toISOString(), closedAt: null };
      demoStore.staff.add(row);
      return { staff: row };
    },
    async update(body) {
      requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const row = demoStore.staff.find(String(body.staffId ?? ""));
      if (!row) throw httpError(404, "That staff member no longer exists.");
      const v = validateStaffPatch(body);
      if (!v.ok) throw httpError(422, "Please check the staff details.", { fields: v.errors });
      return { staff: demoStore.staff.update(row.id, v.patch) };
    },
    async close(id) {
      requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const row = demoStore.staff.find(String(id ?? ""));
      if (!row) throw httpError(404, "That staff member no longer exists.");
      return { staff: demoStore.staff.update(row.id, { active: false, closedAt: new Date().toISOString() }) };
    },
    async reopen(id) {
      requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const row = demoStore.staff.find(String(id ?? ""));
      if (!row) throw httpError(404, "That staff member no longer exists.");
      return { staff: demoStore.staff.update(row.id, { active: true, closedAt: null }) };
    },
    async fine(body) {
      const actor = requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const row = demoStore.staff.find(String(body.staffId ?? ""));
      if (!row) throw httpError(404, "That staff member no longer exists.");
      const v = validateFine(body);
      if (!v.ok) throw httpError(422, "Please check the fine.", { fields: v.errors });
      const now = new Date().toISOString();
      const fine = { id: `fine_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, staffId: row.id, amount: v.value.amount, reason: v.value.reason, date: v.value.date || now.slice(0, 10), createdBy: actor.id, createdAt: now };
      demoStore.fines.add(fine);
      const target = demoUserForStaff(row);
      if (target) noteUser(target.id, "staff.fine", `Fine recorded: ₦${fine.amount.toLocaleString("en-NG")}`, `${fine.reason} — deducted from your salary.`, "/merchant?tab=profile", now);
      return { fine };
    },
    async review(id) {
      const actor = requirePerm("users.manageStaff");
      await sleep(latency() / 2);
      const row = demoStore.feedback.find(String(id ?? ""));
      if (!row) throw httpError(404, "That feedback no longer exists.");
      return { feedback: demoStore.feedback.update(row.id, { status: "reviewed", reviewedBy: actor.id, reviewedAt: new Date().toISOString() }) };
    },
    async setSelfPhoto(photo) {
      requirePerm("profile.self");
      await sleep(latency() / 2);
      const clean = String(photo ?? "").trim();
      if (clean && !/^(https?:\/\/|\/|uploads\/|images\/)/.test(clean)) throw httpError(422, "That picture link isn't valid.");
      const mine = staffForActor(demoStore.staff.list(), actorNow());
      if (!mine) throw httpError(404, "Your supervisor hasn't created your staff profile yet.");
      return { staff: demoStore.staff.update(mine.id, { photo: clean }) };
    },
  },

  feedback: {
    async submit(body) {
      await sleep(latency() / 2);
      const v = validateFeedback(body);
      if (!v.ok) throw httpError(422, "Please check your feedback.", { fields: v.errors });
      const staff = demoStore.staff.find(v.value.staffId);
      if (!staff || staff.active === false) throw httpError(404, "That staff profile is no longer available.");
      const now = new Date().toISOString();
      const fb = { id: `fb_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...v.value, status: "new", reviewedBy: null, reviewedAt: null, createdAt: now };
      demoStore.feedback.add(fb);
      const supRow = staff.supervisorId ? demoStore.staff.find(staff.supervisorId) : null;
      const target = demoUserForStaff(supRow) ?? DEMO_USERS.supervisor;
      const title = fb.kind === "complaint" ? `New complaint about ${staff.name}` : `New ${fb.rating}-star rating for ${staff.name}`;
      noteUser(target.id, "staff.feedback", title, fb.message || `${fb.rating}-star rating received from a customer.`, "/merchant?tab=team", now);
      return { feedback: { id: fb.id, status: fb.status, createdAt: fb.createdAt } };
    },
  },

  // ───────────── merchant ─────────────
  merchant: {
    async session() {
      await sleep(latency());
      const actor = actorNow();
      return { authenticated: Boolean(actor), mustChangePassword: false, mode: "demo", role: actor?.role ?? null };
    },
    async login(password) {
      await sleep(latency());
      const stored = demoStore.password.get();
      const ok = stored ? (await sha256(password)) === stored : password === DEMO_PASSWORD;
      if (!ok) throw httpError(401, "That password isn't right.");
      session.set("jay");
      return { authenticated: true, mustChangePassword: false, mode: "demo", role: "jay" };
    },
    async logout() {
      session.set(null);
      return { authenticated: false };
    },
    async changePassword(currentPassword, newPassword) {
      requireSession();
      await sleep(latency());
      const stored = demoStore.password.get();
      const ok = stored ? (await sha256(currentPassword)) === stored : currentPassword === DEMO_PASSWORD;
      if (!ok) throw httpError(401, "Your current password isn't right.");
      const problem = validateNewPassword(newPassword);
      if (problem) throw httpError(400, problem);
      if (newPassword === currentPassword) throw httpError(400, "Choose a password you haven't used.");
      demoStore.password.set(await sha256(newPassword));
      return { authenticated: true, mustChangePassword: false };
    },
    async getMenu() {
      const actor = requirePerm("menu.view");
      await sleep(latency());
      return redactMenuForRole(demoStore.menu.get(), actor.role);
    },
    async saveMenu(doc, baseVersion) {
      requirePerm("menu.edit");
      await sleep(latency());
      return demoStore.menu.save(doc, baseVersion);
    },
    async setSoldOut(id, isAvailable) {
      requirePerm("menu.soldOut");
      await sleep(latency() / 2);
      const doc = demoStore.menu.setAvailability(Number(id), isAvailable);
      return { id: Number(id), isAvailable: Boolean(isAvailable), version: doc.version };
    },
    /** Keeps the (already compressed) image in this browser and returns a path the menu validator accepts. */
    async uploadImage(dataUrl) {
      const actor = requireSession();
      if (!can(actor.role, "menu.edit", actor) && !can(actor.role, "staff.photo", actor)) throw httpError(403, "You don't have access to that.");
      await sleep(latency());
      const clean = String(dataUrl ?? "").trim();
      if (!/^data:image\/(?:webp|png|jpe?g);base64,/.test(clean)) throw httpError(400, "Upload a WebP, PNG or JPEG image.");
      const id = `demo-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      demoStorage.set(`jb:demo:img:${id}`, clean);
      return { url: `uploads/${id}` };
    },
    async orders(days = 7) {
      const actor = requirePerm("orders.view");
      await sleep(latency());
      const since = Date.now() - days * 86_400_000;
      const all = demoStore.orders.list().filter((o) => new Date(o.payment.paidAt).getTime() >= since).sort((a, b) => new Date(b.payment.paidAt) - new Date(a.payment.paidAt));
      const data = { days, includeTest: true, testOrders: 0, ...summarize(all, days), orders: all.slice(0, 100) };
      return shapeOrdersResponse(data, actor.role);
    },
    async setOrderStatus(id, status) {
      requirePerm("orders.updateStatus");
      await sleep(latency() / 2);
      if (!STATUSES.includes(status)) throw httpError(400, "Unknown status.");
      const updated = demoStore.orders.update(id, { fulfilmentStatus: status });
      if (!updated) throw httpError(404, "Order not found.");
      return updated;
    },
    async getNotifications() {
      requirePerm("settings.edit");
      await sleep(latency() / 2);
      return { config: demoStore.notify.get(), alerts: demoStore.alerts.list() };
    },
    async saveNotifications(config) {
      requirePerm("settings.edit");
      await sleep(latency() / 2);
      const recipients = [...new Set((config.email?.recipients ?? []).map((e) => String(e).trim().toLowerCase()))];
      if (recipients.some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))) throw httpError(400, "One of the email addresses isn't valid.");
      if (recipients.length > 5) throw httpError(400, "Up to 5 recipients.");
      const next = { ...demoStore.notify.get(), ...config, email: { ...config.email, recipients } };
      demoStore.notify.save(next);
      return { config: next, alerts: demoStore.alerts.list() };
    },
    /** Renders the alert exactly as the email channel will, logs it as simulated, and returns it for preview. */
    async sendTestAlert() {
      requirePerm("settings.edit");
      await sleep(latency());
      const sample = demoStore.orders.list().at(-1);
      const order = { ...sample, code: "JB-TEST1", payment: { ...sample.payment, paidAt: new Date().toISOString() } };
      const cfg = demoStore.notify.get();
      const rendered = renderOrderPaidAlert(order, { consoleUrl: `${origin()}/merchant` });
      log({ type: "test", channel: "email", orderCode: "JB-TEST1", to: cfg.email.recipients, subject: rendered.subject, status: "simulated", reason: "Test alert: email isn't connected yet" });
      return { rendered, to: cfg.email.recipients, alerts: demoStore.alerts.list() };
    },
    reset() {
      demoStore.reset();
      session.set("jay");
    },
  },

  // ───────────── customer ─────────────
  menu: () => demoStore.menu.get(),

  async checkout(body) {
    await sleep(latency());
    const doc = demoStore.menu.get();
    const settings = normalizeSettings(doc.settings);
    if (!settings.acceptingOrders) throw httpError(403, "We're not taking orders right now. Please check back soon.", { code: "closed" });
    if (settings.autoPauseOutsideHours && !getOpenStatus(settings.hours, new Date(), settings.closures).open) throw httpError(403, "We're closed right now. Please order during opening hours.", { code: "closed" });

    const fulfilment = body.fulfilment === "delivery" ? "delivery" : "pickup";
    const zoneId = typeof body.zoneId === "string" ? body.zoneId : null;
    if (fulfilment === "delivery" && !settings.deliveryEnabled) throw httpError(400, "Delivery isn't available right now. Choose pickup instead.", { code: "no_delivery" });

    const resolved = resolveOrderLines(body.items, doc);
    if (!resolved.ok) throw httpError(resolved.code === "sold_out" || resolved.code === "unknown_item" ? 409 : 400, resolved.error, { code: resolved.code, soldOut: resolved.soldOut });

    const intent = body.intent === "pay" ? "pay" : "invoice";
    const totals = computeTotals(resolved.lines.map((l) => ({ unitPrice: l.item.price, quantity: l.quantity })), fulfilment, settings, { zoneId, payOnline: intent === "pay" });
    if (totals.zoneRequired) throw httpError(422, "Please choose your delivery area.", { fields: { zone: "Choose your delivery area." } });
    if (totals.belowMinimum) throw httpError(400, `The minimum order is ₦${totals.minOrder.toLocaleString("en-NG")}. Add ₦${totals.shortBy.toLocaleString("en-NG")} more.`, { code: "below_minimum" });

    let customer = {};
    if (intent === "pay") {
      const v = validateCustomer(body.customer, fulfilment);
      if (!v.ok) throw httpError(422, "Please check your details.", { fields: v.errors });
      customer = v.customer;
    }

    const id = randomId();
    const record = buildInvoiceRecord({ id, code: codeOf(id), lines: resolved.lines, fulfilment, channel: intent === "pay" ? "web" : "whatsapp", settings, zoneId, customer, userId: actorNow()?.id ?? null });
    const invoiceUrl = `${origin()}/invoice/${id}`;

    if (intent === "invoice") {
      demoStore.invoices.save(record);
      return { invoiceId: id, invoiceUrl, code: record.code, expiresAt: record.expiresAt, total: record.total };
    }
    applyAttempt(record, { reference: `${id}-1`, fulfilment, zoneId, settings, customer });
    demoStore.invoices.save(record);
    return { invoiceId: id, invoiceUrl, authorizationUrl: `/pay/demo/${id}` };
  },

  async invoice(id) {
    await sleep(latency());
    const order = demoStore.orders.find(id);
    if (order) return { status: "paid", receipt: order, mode: "demo" };
    const record = demoStore.invoices.get(id);
    if (!record) throw httpError(404, "We couldn't find that invoice. It may have expired (demo invoices live in the browser that created them).", { status: "missing" });
    if (isExpired(record)) throw httpError(410, "This invoice has expired.", { status: "expired", code: record.code });
    return { status: "pending", invoice: record, checking: false };
  },

  async payInvoice(id, { fulfilment, zoneId = null, customer }) {
    await sleep(latency());
    const record = demoStore.invoices.get(id);
    if (!record) throw httpError(404, "We couldn't find that invoice.", { status: "missing" });
    if (isExpired(record)) throw httpError(410, "This invoice has expired. Please place a new order.", { status: "expired" });
    const settings = settingsOf();
    if (!settings.acceptingOrders) throw httpError(403, "We're not taking orders right now.", { code: "closed" });
    const f = fulfilment === "delivery" ? "delivery" : "pickup";
    if (f === "delivery" && !settings.deliveryEnabled) throw httpError(400, "Delivery isn't available right now. Choose pickup instead.");
    const preview = computeTotals(record.items, f, settings, { zoneId, payOnline: true });
    if (preview.zoneRequired) throw httpError(422, "Please choose your delivery area.", { fields: { zone: "Choose your delivery area." } });
    if (preview.belowMinimum) throw httpError(400, `The minimum order is ₦${preview.minOrder.toLocaleString("en-NG")}.`, { code: "below_minimum" });
    const v = validateCustomer(customer, f);
    if (!v.ok) throw httpError(422, "Please check your details.", { fields: v.errors });
    if (!record.userId) record.userId = actorNow()?.id ?? null;
    applyAttempt(record, { reference: `${id}-${record.attempts.length + 1}`, fulfilment: f, zoneId, settings, customer: v.customer });
    demoStore.invoices.save(record);
    return { authorizationUrl: `/pay/demo/${id}` };
  },

  /** Powers the mock payment page (stand-in for Paystack's hosted page). */
  mockPayment: {
    async load(id) {
      await sleep(latency() / 2);
      const record = demoStore.invoices.get(id);
      if (record) {
        if (isExpired(record)) throw httpError(410, "This invoice has expired.");
        return record;
      }
      if (demoStore.orders.find(id)) throw httpError(409, "This invoice has already been paid.", { status: "paid" });
      throw httpError(404, "We couldn't find that invoice.");
    },
    /** @param {"success"|"failed"} outcome @param {string} channel card | bank_transfer | ussd */
    async complete(id, outcome, channel = "card") {
      await sleep(latency());
      const record = demoStore.invoices.get(id);
      if (!record) throw httpError(404, "We couldn't find that invoice.");
      if (outcome !== "success") return { status: "failed" };
      const attempt = record.attempts.at(-1);
      const receipt = buildReceipt(record, attempt.reference, { status: "success", amountKobo: attempt.amountKobo, currency: "NGN", channel, paidAt: new Date().toISOString() }, "demo");
      const order = { ...receipt, fulfilmentStatus: "new", alert: null };
      order.alert = dispatchOrderAlert(order);
      demoStore.orders.add(order);
      demoStore.invoices.remove(id);
      return { status: "paid" };
    },
  },
};