/** Brevo transactional email (server only). Without BREVO_API_KEY the call is skipped honestly, never faked. */

const env = (k) => process.env[k]?.trim();

export const emailConfigured = () => Boolean(env("BREVO_API_KEY") && env("BREVO_FROM_EMAIL"));

export async function sendEmail({ to, subject, text, html }) {
  const recipients = (Array.isArray(to) ? to : [to]).map((e) => String(e ?? "").trim()).filter(Boolean);
  if (!emailConfigured()) return { ok: false, skipped: true, reason: "not_configured" };
  if (!recipients.length) return { ok: false, skipped: true, reason: "no_recipients" };
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env("BREVO_API_KEY"), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: env("BREVO_FROM_NAME") || "Jay's Bistro", email: env("BREVO_FROM_EMAIL") },
        to: [...new Set(recipients)].map((email) => ({ email })),
        subject,
        textContent: text,
        htmlContent: html || undefined,
      }),
    });
    if (!res.ok) return { ok: false, status: res.status, error: "The email provider rejected the message." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't reach the email provider." };
  }
}
