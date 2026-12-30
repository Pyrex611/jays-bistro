import crypto from "node:crypto";
import { getDb } from "./db.js";
import { sendEmail } from "./email.js";

/** Active profiles holding any of the given roles. */
export async function profilesByRoles(roles) {
  const rows = await getDb().list("profiles", { where: { role: { in: roles } } });
  return rows.filter((p) => p && p.active !== false);
}

/**
 * In-app notifications (and optional one email to the same people).
 * Email is best-effort: its outcome is recorded on each notification, never thrown.
 */
export async function notifyActors({ roles, userIds, type, title, body, link = "/merchant", email, now = new Date().toISOString() }) {
  const db = getDb();
  const targets = new Map();
  if (roles?.length) {
    for (const p of await profilesByRoles(roles)) targets.set(p.id, p);
  }
  if (userIds?.length) {
    const found = await db.list("profiles", { where: { id: { in: userIds.filter(Boolean) } } });
    for (const p of found) if (p.active !== false) targets.set(p.id, p);
    for (const id of userIds) if (id && !targets.has(id)) targets.set(id, { id, email: null });
  }
  if (!targets.size) return { notified: 0, email: { skipped: true, reason: "no_recipients" } };

  let emailResult = { skipped: true, reason: "not_requested" };
  if (email) {
    const recipients = [...targets.values()].map((t) => t.email).filter(Boolean);
    emailResult = await sendEmail({ to: recipients, subject: email.subject ?? title, text: email.text ?? body });
  }
  const emailStatus = !email ? "none" : emailResult.ok ? "sent" : emailResult.skipped ? "skipped" : "failed";
  const rows = [...targets.values()].map((t) => ({
    id: `ntf_${crypto.randomUUID()}`,
    userId: t.id,
    type,
    title,
    body,
    link,
    read: false,
    emailStatus: emailStatus,
    createdAt: now,
  }));
  await db.insert("notifications", rows);
  return { notified: rows.length, email: emailResult };
}
