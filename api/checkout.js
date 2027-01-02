import crypto from "node:crypto";
import { allow, baseUrl, fail, ok, parseBody } from "./_lib/http.js";
import { requireStorage } from "./_lib/guard.js";
import { loadMenuDoc } from "./_lib/menuStore.js";
import { optionalUserId } from "./_lib/rbac.js";
import { getDb, dbReady } from "./_lib/db.js";
import { notifyActors } from "./_lib/notify.js";
import { validateFeedback } from "../src/lib/staff.js";
import { resolveOrderLines } from "../src/lib/orderLines.js";
import { addAttempt, buildInvoice, saveInvoice, validateCustomer } from "./_lib/invoices.js";
import { initializeTransaction, paystackMode } from "./_lib/paystack.js";
import { computeTotals } from "../src/lib/pricing.js";
import { getOpenStatus } from "../src/lib/hours.js";

/**
 * POST /api/checkout
 *   { items:[{id,quantity}], fulfilment:"pickup"|"delivery", intent:"pay"|"invoice", customer? }
 *
 *   intent "pay"     → needs full customer details → { invoiceId, invoiceUrl, authorizationUrl }   (Paystack)
 *   intent "invoice" → no details needed           → { invoiceId, invoiceUrl, code, expiresAt, total } (WhatsApp)
 *
 * Prices, availability, delivery fee and minimum order are all decided HERE from the live menu.
 */
async function submitStaffFeedback(req, res, body) {
  if (!dbReady()) return fail(res, 503, "Feedback isn't connected yet.", { code: "db_not_configured" });
  const v = validateFeedback(body);
  if (!v.ok) return fail(res, 422, "Please check your feedback.", { fields: v.errors });
  const db = getDb();
  const [staff] = await db.list("staff_members", { where: { id: v.value.staffId }, limit: 1 });
  if (!staff || staff.active === false) return fail(res, 404, "That staff profile is no longer available.");
  const now = new Date().toISOString();
  const row = { id: `fb_${crypto.randomUUID()}`, ...v.value, status: "new", reviewedBy: null, reviewedAt: null, createdAt: now };
  await db.insert("staff_feedback", row);

  let targets = { userIds: [] };
  if (staff.supervisorId) {
    const rows = await db.list("staff_members", {});
    const supervisor = rows.find((r) => r.id === staff.supervisorId);
    if (supervisor) {
      if (supervisor.profileId) targets = { userIds: [supervisor.profileId] };
      else if (supervisor.email) {
        const found = await db.list("profiles", { where: { email: supervisor.email.toLowerCase() }, limit: 1 }).catch(() => []);
        if (found[0]) targets = { userIds: [found[0].id] };
      }
    }
  }
  if (!targets.userIds.length) {
    const supervisors = await db.list("profiles", { where: { role: "supervisor" } }).catch(() => []);
    targets = supervisors.some((p) => p && p.active !== false) ? { roles: ["supervisor"] } : { roles: ["manager", "jay"] };
  }
  const title = row.kind === "complaint" ? `New complaint about ${staff.name}` : `New ${row.rating}-star rating for ${staff.name}`;
  const message = row.message || `${row.rating}-star rating received from a customer.`;
  await notifyActors({
    ...targets,
    type: "staff.feedback",
    title,
    body: message,
    link: "/merchant?tab=team",
    email: { subject: title, text: `${message}\n\nOpen the console: ${baseUrl(req)}/merchant?tab=team` },
  }).catch(() => {});
  return ok(res, { feedback: { id: row.id, status: row.status, createdAt: row.createdAt } });
}

async function subscribeNewsletter(req, res, body) {
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return fail(res, 422, "Enter a valid email to join the list.", { fields: { email: "Enter a valid email." } });
  }
  const apiKey = process.env.MIDAS_API_KEY?.trim();
  if (!apiKey) return ok(res, { subscribed: false, skipped: true, reason: "not_configured" });
  const gong = process.env.MIDAS_GONG_SLUG?.trim() || "jays-bistro-insider";
  const base = (process.env.MIDAS_BASE_URL?.trim() || "https://midas.pyrexxai.com").replace(/\/$/, "");
  const source = ["signup_google", "signup_email", "checkout"].includes(body.source) ? body.source : "website";
  const name = String(body.name ?? "").trim().slice(0, 80);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(`${base}/api/public/town-crier/subscribe`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, name: name || undefined, gong, source, tags: ["jays-bistro", source], metadata: { site: "jays-bistro", source } }),
      signal: controller.signal,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("Midas newsletter subscribe failed:", r.status, data?.error || "");
      return fail(res, 502, "We couldn't add you to the list right now.");
    }
    return ok(res, { subscribed: true });
  } catch (e) {
    console.error("Midas newsletter subscribe error:", e?.message || e);
    return fail(res, 502, "We couldn't add you to the list right now.");
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (!allow(req, res, ["POST"])) return;
  const body = parseBody(req);
  if (body.action === "staff_feedback") return submitStaffFeedback(req, res, body);
  if (body.action === "newsletter_subscribe") return subscribeNewsletter(req, res, body);
  if (!requireStorage(res)) return;

  const doc = await loadMenuDoc();
  const settings = doc.settings;
  if (!settings.acceptingOrders) return fail(res, 403, "We're not taking orders right now. Please check back soon.", { code: "closed" });

  if (settings.autoPauseOutsideHours && !getOpenStatus(settings.hours, new Date(), settings.closures).open) {
    return fail(res, 403, "We're closed right now. Please order during opening hours.", { code: "closed" });
  }

  const fulfilment = body.fulfilment === "delivery" ? "delivery" : "pickup";
  const zoneId = typeof body.zoneId === "string" ? body.zoneId : null;
  if (fulfilment === "delivery" && !settings.deliveryEnabled) return fail(res, 400, "Delivery isn't available right now. Choose pickup instead.", { code: "no_delivery" });

  const resolved = resolveOrderLines(body.items, doc);
  if (!resolved.ok) return fail(res, resolved.code === "sold_out" || resolved.code === "unknown_item" ? 409 : 400, resolved.error, { code: resolved.code, soldOut: resolved.soldOut });

  const intent = body.intent === "pay" ? "pay" : "invoice";
  const method = body.method === "opay" ? "opay" : "card";
  const totals = computeTotals(resolved.lines.map((l) => ({ unitPrice: l.item.price, quantity: l.quantity })), fulfilment, settings, { zoneId, payOnline: intent === "pay" });
  if (totals.zoneRequired) return fail(res, 422, "Please choose your delivery area.", { fields: { zone: "Choose your delivery area." } });
  if (totals.belowMinimum) return fail(res, 400, `The minimum order is ₦${totals.minOrder.toLocaleString("en-NG")}. Add ₦${totals.shortBy.toLocaleString("en-NG")} more.`, { code: "below_minimum" });

  let customer = {};
  if (intent === "pay") {
    const v = validateCustomer(body.customer, fulfilment);
    if (!v.ok) return fail(res, 422, "Please check your details.", { fields: v.errors });
    customer = v.customer;
    if (paystackMode() === "off") return fail(res, 503, "Online payment isn't switched on yet. You can still order on WhatsApp.", { code: "payments_off" });
  }

  const record = buildInvoice({ lines: resolved.lines, fulfilment, channel: intent === "pay" ? "web" : "whatsapp", settings, zoneId, customer, userId: await optionalUserId(req) });
  const invoiceUrl = `${baseUrl(req)}/invoice/${record.id}`;

  if (intent === "invoice") {
    await saveInvoice(record);
    return ok(res, { invoiceId: record.id, invoiceUrl, code: record.code, expiresAt: record.expiresAt, total: record.total });
  }

  const { reference, amountKobo } = addAttempt(record, { fulfilment, zoneId, settings, customer });
  try {
    const init = await initializeTransaction({
      email: customer.email,
      amountKobo,
      reference,
      callbackUrl: invoiceUrl,
      metadata: { invoiceId: record.id, code: record.code, customer: customer.name, method },
      // Paystack's "Pay with OPay" is the Bank channel on Checkout (merchant enables Bank in Paystack dashboard).
      channels: method === "opay" ? ["bank"] : undefined,
    });
    await saveInvoice(record);
    return ok(res, { invoiceId: record.id, invoiceUrl, authorizationUrl: init.authorizationUrl });
  } catch (e) {
    console.error("Paystack initialize failed:", e.message);
    return fail(res, 502, "We couldn't reach the payment provider. Please try again, or order on WhatsApp.");
  }
}
