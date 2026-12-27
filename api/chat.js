import { allow, clientIp, fail, ok, parseBody } from "./_lib/http.js";
import { loadMenuDoc } from "./_lib/menuStore.js";
import { buildContents, buildSystemPrompt, fallbackConcierge, parseModelReply, sanitizeActions } from "../src/lib/chat.js";
import { MAX_QTY_PER_ITEM } from "../src/lib/cart.js";
import { CHATBOT } from "../src/config/site.js";

const MAX_MESSAGE_CHARS = 500;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_TEXT = 1000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;

// shortcut: in-memory rate limit is per serverless instance; move to shared storage if abuse appears.
const hits = new Map();
let lastSweep = 0;

function rateLimited(ip) {
  const now = Date.now();
  if (now - lastSweep > RATE_WINDOW_MS) {
    for (const [key, entry] of hits) if (now - entry.start >= RATE_WINDOW_MS) hits.delete(key);
    lastSweep = now;
  }
  const entry = hits.get(ip);
  if (!entry || now - entry.start >= RATE_WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX;
}

function cleanHistory(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((m) => m && (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, MAX_HISTORY_TEXT) }))
    .slice(-MAX_HISTORY_TURNS);
}

function cleanCart(input, byId) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 30)
    .map((line) => {
      const item = byId[Number(line?.id)];
      const quantity = Math.min(Math.trunc(Number(line?.quantity ?? 0)), MAX_QTY_PER_ITEM);
      return item && Number.isFinite(quantity) && quantity > 0 ? { item, quantity } : null;
    })
    .filter(Boolean);
}

/**
 * POST /api/chat — server-side AI concierge.
 *   { userText, history:[{role,text}], cart:[{id,quantity}] }
 * The Gemini key and menu stay on the server; model output is parsed and actions are sanitised here.
 */
export default async function handler(req, res) {
  if (!allow(req, res, ["POST"])) return;
  if (rateLimited(clientIp(req))) return fail(res, 429, "Too many messages. Please wait a moment.");

  const body = parseBody(req);
  const userText = typeof body.userText === "string" ? body.userText.trim() : "";
  if (!userText) return fail(res, 400, "Message is empty.");
  if (userText.length > MAX_MESSAGE_CHARS) return fail(res, 400, `Message is too long (${MAX_MESSAGE_CHARS} characters max).`);

  const doc = await loadMenuDoc();
  const items = doc.items.filter((item) => item.isActive !== false);
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  const cartLines = cleanCart(body.cart, byId);

  const apiKey = process.env.GEMINI_API_KEY;
  if (process.env.DEMO_MODE === "1" || !apiKey || apiKey.includes("PLACEHOLDER")) {
    // No key: use the deterministic parser so adding/removing from the tray still works in demo mode.
    const reply = fallbackConcierge({ userText, items, cartLines });
    return ok(res, { demo: true, message: reply.message, actions: sanitizeActions(reply.actions, byId) });
  }

  const history = cleanHistory(body.history);
  const model = CHATBOT.model;

  let data;
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(items, cartLines) }] },
        contents: buildContents(history, userText),
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(15_000) : undefined,
    });
    if (!response.ok) {
      console.error("Concierge upstream error:", response.status);
      return fail(res, 502, "The concierge is unavailable right now.");
    }
    data = await response.json();
  } catch (error) {
    console.error("Concierge request failed:", error?.name ?? "Error");
    return fail(res, 502, "The concierge is unavailable right now.");
  }

  const parsed = parseModelReply(data?.candidates?.[0]?.content?.parts?.[0]?.text);
  if (!parsed) return fail(res, 502, "The concierge returned an unreadable reply.");

  return ok(res, {
    message: parsed.message.slice(0, 1000),
    actions: sanitizeActions(parsed.actions, byId),
  });
}
