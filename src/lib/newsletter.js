import { api } from "../services/api.js";

const STORAGE_KEY = "jb:newsletter:v1";
const cleanEmail = (email) => String(email ?? "").trim().toLowerCase();

/** True when this device already opted this email in (signup or a previous checkout). */
export function newsletterOptedIn(email) {
  const wanted = cleanEmail(email);
  if (!wanted) return false;
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || "null");
    return Boolean(saved?.email && cleanEmail(saved.email) === wanted);
  } catch {
    return false;
  }
}

function rememberNewsletterOptIn(email) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ email: cleanEmail(email), at: new Date().toISOString() }));
  } catch {
    /* storage unavailable */
  }
}

/** Best-effort Midas subscribe; never throws so it cannot block sign-in or checkout. */
export async function subscribeNewsletter({ email, name = "", source = "website" }) {
  const clean = cleanEmail(email);
  if (!clean.includes("@")) return { subscribed: false, skipped: true };
  try {
    const res = await api.subscribeNewsletter({ email: clean, name, source });
    if (res?.subscribed) rememberNewsletterOptIn(clean);
    return res ?? { subscribed: false };
  } catch {
    return { subscribed: false, skipped: true };
  }
}
