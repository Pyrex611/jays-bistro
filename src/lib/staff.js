/**
 * Staff roster domain rules shared by /api, the demo backend and the console UI.
 * Pure functions only: validation, salary/fine arithmetic, public feedback shaping.
 */
export const OUTSTATIONS = Object.freeze(["OLD SCHOOL", "TIGER BAR"]);
export const STAFF_ROLES = Object.freeze(["staff", "supervisor"]);
export const FEEDBACK_KINDS = Object.freeze(["rating", "complaint"]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s-]{5,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MONEY = 10_000_000;

const text = (value, max) => String(value ?? "").trim().slice(0, max);

function money(value, label, errors) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) {
    errors[label] = "Enter a whole naira amount between 0 and 10,000,000.";
    return null;
  }
  return Math.round(n);
}

export function validateStaffCreate(input = {}) {
  const errors = {};
  const name = text(input.name, 80);
  const email = text(input.email, 120).toLowerCase();
  const phone = text(input.phone, 30);
  const role = STAFF_ROLES.includes(input.role) ? input.role : "staff";
  const duties = text(input.duties, 500);
  const outstation = OUTSTATIONS.includes(input.outstation) ? input.outstation : OUTSTATIONS[0];
  const supervisorId = text(input.supervisorId, 80) || null;
  const photo = text(input.photo, 600);
  const salary = money(input.salary, "salary", errors);

  if (name.length < 2) errors.name = "Enter the staff member's full name.";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email (used to link their sign-in).";
  if (phone && !PHONE_RE.test(phone)) errors.phone = "Use digits, spaces or a leading +.";
  if (!OUTSTATIONS.includes(input.outstation ?? OUTSTATIONS[0])) errors.outstation = "Choose one of the outstations.";
  if (duties.length > 500) errors.duties = "Keep duties under 500 characters.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, email, phone, role, salary: salary ?? 0, duties, outstation, supervisorId, photo } };
}

/** Partial update: only the keys present are validated and returned. */
export function validateStaffPatch(patch = {}) {
  const errors = {};
  const out = {};
  if (patch.name !== undefined) {
    out.name = text(patch.name, 80);
    if (out.name.length < 2) errors.name = "Enter the staff member's full name.";
  }
  if (patch.email !== undefined) {
    out.email = text(patch.email, 120).toLowerCase();
    if (!EMAIL_RE.test(out.email)) errors.email = "Enter a valid email (used to link their sign-in).";
  }
  if (patch.phone !== undefined) {
    out.phone = text(patch.phone, 30);
    if (out.phone && !PHONE_RE.test(out.phone)) errors.phone = "Use digits, spaces or a leading +.";
  }
  if (patch.role !== undefined) {
    if (!STAFF_ROLES.includes(patch.role)) errors.role = "Role must be staff or supervisor.";
    else out.role = patch.role;
  }
  if (patch.salary !== undefined) out.salary = money(patch.salary, "salary", errors);
  if (patch.duties !== undefined) out.duties = text(patch.duties, 500);
  if (patch.outstation !== undefined) {
    if (!OUTSTATIONS.includes(patch.outstation)) errors.outstation = "Choose one of the outstations.";
    else out.outstation = patch.outstation;
  }
  if (patch.supervisorId !== undefined) out.supervisorId = text(patch.supervisorId, 80) || null;
  if (patch.photo !== undefined) out.photo = text(patch.photo, 600);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, patch: out };
}

export function validateFine(input = {}) {
  const errors = {};
  const amount = Number(input.amount);
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_MONEY) errors.amount = "Enter a fine amount in whole naira (above 0).";
  const reason = text(input.reason, 200);
  if (reason.length < 2) errors.reason = "Give a short reason for the fine.";
  let date = text(input.date, 10);
  if (date && !DATE_RE.test(date)) errors.date = "Use a valid date.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { amount, reason, date: date || null } };
}

export function validateFeedback(input = {}) {
  const errors = {};
  const staffId = text(input.staffId, 80);
  if (!staffId) errors.staffId = "Missing staff member.";
  const kind = FEEDBACK_KINDS.includes(input.kind) ? input.kind : "rating";
  const rating = Number(input.rating);
  const message = text(input.message, 1000);
  const customerName = text(input.customerName, 60);
  const customerContact = text(input.customerContact, 80);

  if (!Number.isInteger(rating) || rating < 0 || rating > 5) errors.rating = "Choose a rating from 1 to 5 stars.";
  else if (kind === "rating" && rating < 1) errors.rating = "Choose a rating from 1 to 5 stars.";
  if (kind === "complaint" && message.length < 5) errors.message = "Tell us what happened (at least 5 characters).";
  if (String(input.message ?? "").trim().length > 1000) errors.message = "Keep the message under 1000 characters.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { staffId, kind, rating: kind === "complaint" && !rating ? 0 : rating, message, customerName, customerContact } };
}

/** Salary minus every fine recorded against this staff member. */
export function salarySummary(staff, fines = []) {
  const salary = Number(staff?.salary) || 0;
  const totalFines = (fines ?? [])
    .filter((f) => !staff?.id || f.staffId === staff.id)
    .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
  return { salary, fines: totalFines, net: Math.max(0, salary - totalFines) };
}

/** Find the roster row linked to a signed-in account (by explicit link or email). */
export function staffForActor(staff = [], actor) {
  if (!actor) return null;
  const email = String(actor.email ?? "").toLowerCase();
  return (
    staff.find((s) => s.profileId && s.profileId === actor.id) ||
    (email ? staff.find((s) => String(s.email ?? "").toLowerCase() === email) : null) ||
    null
  );
}

/** Public fields shown to a customer who scans a staff QR. */
export function publicStaff(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, photo: row.photo || "", role: row.role, outstation: row.outstation || OUTSTATIONS[0] };
}

export const feedbackPath = (staffId) => `/feedback?staff=${encodeURIComponent(String(staffId ?? ""))}`;
export const feedbackUrl = (staffId, baseUrl) => `${String(baseUrl ?? "").replace(/\/$/, "")}${feedbackPath(staffId)}`;
