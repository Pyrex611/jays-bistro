import { sanitizeActions } from "../lib/chat.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Ask the server-side concierge. Resolves to { message, actions } where `actions` are already sanitised.
 * Throws on network / API / parsing failure — the caller shows a friendly fallback message.
 */
export async function askConcierge({ byId, cartLines = [], history = [], userText, signal }) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      history: history.map((msg) => ({ role: msg.role === "user" ? "user" : "model", text: String(msg.text ?? "") })),
      userText,
      cart: cartLines.map((line) => ({ id: line.item?.id, quantity: line.quantity })),
    }),
    signal,
  });

  if (!response.ok) throw new Error(`Concierge API error: ${response.status}`);

  const data = await response.json();
  if (data?.demo) await sleep(600);
  const message = typeof data?.message === "string" ? data.message.trim() : "";
  if (!message) throw new Error("Concierge returned an unreadable reply");

  return { message, actions: sanitizeActions(data.actions, byId) };
}
