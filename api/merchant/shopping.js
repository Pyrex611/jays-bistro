import crypto from "node:crypto";
import { allow, fail, ok, parseBody, requireAjax } from "../_lib/http.js";
import { requireStorage } from "../_lib/guard.js";
import { requireRole } from "../_lib/rbac.js";
import { getDb, dbReady } from "../_lib/db.js";
import { validateShoppingRequest, transitionShoppingItem } from "../../src/lib/shopping.js";
import { notifyActors } from "../_lib/notify.js";
import { can } from "../../src/lib/rbac.js";

/**
 * /api/merchant/shopping  (internal roles only)
 *   GET   → { items } plus `entries` (draft book entries) for roles with Books access
 *   POST  { name, quantity, unit, note, priority } → new request + notifications to managers/Jay
 *   PATCH { id, action, amount?, account?, date?, priority? } → approve · prioritise · order · purchase · price · cancel
 */
export default async function handler(req, res) {
  if (!allow(req, res, ["GET", "POST", "PATCH"])) return;
  if (!requireStorage(res)) return;
  if (!dbReady()) return fail(res, 503, "Connect Supabase to use the shopping list.", { code: "db_not_configured" });
  const db = getDb();

  if (req.method === "GET") {
    const actor = await requireRole(req, res, "shopping.view");
    if (!actor) return;
    const items = await db.list("shopping_items", { order: "createdAt.desc", limit: 200 });
    if (!can(actor.role, "books.view", actor)) return ok(res, { items });
    const entries = await db.list("book_entries", { order: "createdAt.desc", limit: 100 });
    return ok(res, { items, entries });
  }

  if (!requireAjax(req, res)) return;
  const now = new Date().toISOString();

  if (req.method === "POST") {
    const actor = await requireRole(req, res, "shopping.request");
    if (!actor) return;
    const v = validateShoppingRequest(parseBody(req));
    if (!v.ok) return fail(res, 422, "Please check the item.", { fields: v.errors });

    const item = {
      id: `shop_${crypto.randomUUID()}`,
      ...v.item,
      status: "requested",
      requestedBy: actor.id,
      requestedByName: actor.name,
      totalPrice: null,
      unitPrice: null,
      expenseEntryId: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert("shopping_items", item);

    const urgent = item.priority === "urgent";
    const summary = `${actor.name} asked for ${item.quantity} ${item.unit} of ${item.name}${item.note ? ` — ${item.note}` : ""}.`;
    const notified = await notifyActors({
      roles: ["manager", "jay"],
      type: "shopping.requested",
      title: urgent ? `Urgent request: ${item.name}` : `New shopping request: ${item.name}`,
      body: summary,
      link: "/merchant?tab=shopping",
      email: { subject: urgent ? `[Urgent] Shopping request: ${item.name}` : `Shopping request: ${item.name}`, text: `${summary}\n\nOpen the console: ${process.env.PUBLIC_BASE_URL ?? ""}/merchant?tab=shopping` },
      now,
    });
    return ok(res, { item, notified: notified.notified });
  }

  const actor = await requireRole(req, res, "shopping.view");
  if (!actor) return;
  const body = parseBody(req);
  const id = String(body.id ?? "");
  const [item] = await db.list("shopping_items", { where: { id }, limit: 1 });
  if (!item) return fail(res, 404, "That item no longer exists.");

  const result = transitionShoppingItem(item, String(body.action ?? ""), actor, {
    amount: body.amount,
    account: body.account,
    date: body.date,
    priority: body.priority,
    now,
  });
  if (!result.ok) return fail(res, result.status, result.error);

  const patch = { ...result.patch, updatedAt: now };
  let expense = null;
  if (result.expense) {
    expense = {
      id: `book_${crypto.randomUUID()}`,
      month: result.expense.date.slice(0, 7),
      ...result.expense,
      createdBy: actor.id,
      createdAt: now,
    };
    patch.expenseEntryId = expense.id;
  }
  const [updated] = await db.update("shopping_items", { id }, patch);
  if (expense) await db.insert("book_entries", expense);

  if (item.requestedBy && item.requestedBy !== actor.id) {
    const title = item.name;
    const message = `${updated.name} is now ${updated.status}${updated.purchasedByName ? ` (by ${updated.purchasedByName})` : ""}.`;
    await notifyActors({ userIds: [item.requestedBy], type: "shopping.status", title: `Update: ${title}`, body: message, link: "/merchant?tab=shopping", now });
  }
  if (updated.status === "purchased" && patch.totalPrice == null) {
    await notifyActors({
      roles: ["accountant"],
      type: "shopping.missing_price",
      title: `Price needed: ${updated.name}`,
      body: `${updated.name} was marked purchased without a price. Add it to the books.`,
      link: "/merchant?tab=books",
      now,
    });
  }

  return ok(res, { item: updated, expense });
}
