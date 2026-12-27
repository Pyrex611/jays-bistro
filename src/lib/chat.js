import { MAX_QTY_PER_ITEM } from "./cart.js";
import { formatPrice } from "./format.js";
import { isSwallow } from "./swallow.js";

/**
 * Pure helpers for the AI concierge. Network access lives in services/concierge.js.
 */

export function buildSystemPrompt(menuItems, cartLines) {
  const menu = menuItems.map((i) => `ID ${i.id}: ${i.name} (₦${i.price})${i.isAvailable === false ? " [SOLD OUT today - do not add]" : ""}`).join("\n");
  const cart = cartLines.length
    ? cartLines.map((l) => `ID ${l.item.id}: ${l.item.name} (x${l.quantity})`).join("\n")
    : "Empty";

  return `You are Jay's Bistro's virtual concierge.
Your job is to assist customers with their orders, answer menu questions, and manage their cart. Keep responses short, elegant and very friendly.
Only recommend and add items that appear in the menu below. Never add an item marked SOLD OUT; suggest an alternative instead.
Swallow dishes (Semo, Pounded Yam, Amala, Fufu, Garri) are served with a soup and an optional protein: if a customer orders one, remind them they can pick a soup and protein on the menu card.

Menu:
${menu}

Current Cart:
${cart}

You MUST respond ONLY with a JSON object in this exact format. Do not use markdown code fences. Only a pure JSON string.
{
  "message": "Your conversational reply here",
  "actions": [{"action": "add" | "remove", "id": number, "quantity": number}]
}
If no cart changes are needed, actions should be [].`;
}

/** Map UI chat history + the new user message to Gemini `contents`. */
export function buildContents(history, userText) {
  const past = history.map((msg) => ({
    role: msg.role === "user" ? "user" : "model",
    parts: [{ text: msg.role === "model" ? JSON.stringify({ message: msg.text, actions: [] }) : msg.text }],
  }));
  return [...past, { role: "user", parts: [{ text: userText }] }];
}

/** Parse the model's raw text. Returns { message, actions } or null if it is not valid. */
export function parseModelReply(rawText) {
  try {
    const clean = String(rawText ?? "")
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    const parsed = JSON.parse(clean);
    if (!parsed || typeof parsed.message !== "string") return null;
    return { message: parsed.message, actions: Array.isArray(parsed.actions) ? parsed.actions : [] };
  } catch {
    return null;
  }
}

/**
 * Never trust model output: keep only well-formed add/remove actions for items that exist.
 * Quantities are clamped to 1..MAX_QTY_PER_ITEM.
 */
export function sanitizeActions(actions, byId) {
  if (!Array.isArray(actions)) return [];
  return actions
    .map((a) => {
      if (!a || (a.action !== "add" && a.action !== "remove")) return null;
      const id = Number(a.id);
      if (!Number.isInteger(id) || !byId[id]) return null;
      if (a.action === "add" && byId[id].isAvailable === false) return null;
      const qty = Math.trunc(Number(a.quantity ?? 1));
      if (!Number.isFinite(qty) || qty < 1) return null;
      return { action: a.action, id, quantity: Math.min(qty, MAX_QTY_PER_ITEM) };
    })
    .filter(Boolean);
}

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ADD_WORDS = /\b(add|order|get|want|buy|give|bring|put|include|more)\b|\b(i'?ll have|i'?d like|i would like|can i have|could i have|may i have)\b/;
const REMOVE_WORDS = /\b(remove|delete|drop|cancel|minus|subtract)\b|take\s+off/;
const STOP_WORDS = new Set([
  "add", "order", "get", "want", "buy", "give", "bring", "put", "include", "have", "like", "more", "please",
  "remove", "delete", "drop", "cancel", "minus", "subtract", "take", "off", "from", "to", "for", "with", "and",
  "the", "a", "an", "my", "me", "i", "id", "can", "could", "you", "your", "of", "in", "on", "it", "some", "any",
  "how", "much", "is", "what", "whats", "what's", "do", "does", "sell", "price", "cost", "tray", "cart", "basket",
  "menu", "pls", "now", "just", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
]);

const stem = (token) => (token.length > 3 && token.endsWith("s") && !token.endsWith("ss") ? token.slice(0, -1) : token);
const words = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9'\s]+/g, " ")
    .replace(/'/g, "")
    .split(/\s+/)
    .filter(Boolean);

const parseQuantity = (tokens) => {
  for (const token of tokens) {
    if (/^\d+$/.test(token) && Number(token) > 0) return Number(token);
    if (NUMBER_WORDS[token]) return NUMBER_WORDS[token];
  }
  return 1;
};

const matchItems = (tokens, items) => {
  const query = tokens.filter((t) => !STOP_WORDS.has(t) && !/^\d+$/.test(t)).map(stem);
  if (query.length === 0) return [];
  const phrase = query.join(" ");
  let best = -1;
  let found = [];
  for (const item of items) {
    const nameTokens = words(item.name).map(stem);
    if (nameTokens.join(" ") === phrase) return [item];
    const hits = query.filter((q) => nameTokens.some((n) => n === q || (q.length >= 4 && n.startsWith(q)))).length;
    if (hits === 0) continue;
    if (hits > best) {
      best = hits;
      found = [item];
    } else if (hits === best) {
      found.push(item);
    }
  }
  return found;
};

const traySummary = (cartLines) => {
  if (cartLines.length === 0) return { message: "Your tray is empty. Tell me what you're craving and I'll add it.", actions: [] };
  const total = cartLines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
  const list = cartLines.map((line) => `${line.quantity}× ${line.item.name}`).join(", ");
  return { message: `Your tray has ${list}. Subtotal ${formatPrice(total)}.`, actions: [] };
};

const describePrice = (matches) =>
  matches.length === 1
    ? `${matches[0].name} is ${formatPrice(matches[0].price)}.`
    : `Here are the prices: ${matches.slice(0, 4).map((i) => `${i.name} ${formatPrice(i.price)}`).join(", ")}.`;

/**
 * Deterministic concierge used in demo mode (or when no Gemini key is set).
 * Handles greetings, tray summaries, price questions, and add/remove commands with fuzzy dish names.
 */
export function fallbackConcierge({ userText, items = [], cartLines = [] }) {
  const raw = String(userText ?? "").trim();
  const lower = raw.toLowerCase();
  const tokens = words(raw);
  const wantsRemove = REMOVE_WORDS.test(lower);
  const wantsAdd = !wantsRemove && ADD_WORDS.test(lower);
  const quantity = parseQuantity(tokens);
  const matches = matchItems(tokens, items);

  if (/^(hi|hello|hey|good (morning|afternoon|evening)|help|what can you do)\b/.test(lower) && !wantsAdd && !wantsRemove) {
    return {
      message:
        'Hi! I\'m Jay\'s AI, running in demo mode right now. I can still add or remove dishes, check prices and summarise your tray. Try "Add two jollof", "Remove one jollof" or "What\'s in my tray?".',
      actions: [],
    };
  }

  if (!wantsAdd && !wantsRemove) {
    if (/\b(tray|cart|basket)\b/.test(lower) || /\b(my order|total)\b/.test(lower)) return traySummary(cartLines);
    if (/\b(how much|price|cost)\b/.test(lower) && matches.length > 0) return { message: describePrice(matches), actions: [] };
    if (/\b(menu|recommend|suggest|popular|options|what do you (have|sell))\b/.test(lower)) {
      const categories = [...new Set(items.map((i) => i.category))].filter(Boolean).join(", ");
      return { message: `We serve ${categories}. Tell me a dish and I'll add it, or ask for prices.`, actions: [] };
    }
  }

  if (matches.length === 0) {
    if (!wantsAdd && !wantsRemove) {
      return { message: 'I can help you order from Jay\'s Bistro. Try "Add two jollof", "Remove one jollof" or "What\'s in my tray?".', actions: [] };
    }
    return { message: 'I couldn\'t find that on the menu. Try a dish name like "jollof" or "shawarma".', actions: [] };
  }
  if (matches.length > 1) {
    return {
      message: `I found a few matches: ${matches.slice(0, 4).map((i) => i.name).join(", ")}. Which one would you like?`,
      actions: [],
    };
  }

  const item = matches[0];
  const remove = wantsRemove;

  if (remove) {
    const line = cartLines.find((l) => l.item.id === item.id);
    if (!line) return { message: `Your tray doesn't have ${item.name} yet.`, actions: [] };
    const qty = Math.min(quantity, line.quantity, MAX_QTY_PER_ITEM);
    return { message: `Removed ${qty}× ${item.name} from your tray.`, actions: [{ action: "remove", id: item.id, quantity: qty }] };
  }

  if (item.isAvailable === false) {
    return { message: `Sorry, ${item.name} is sold out today. Want me to suggest something else?`, actions: [] };
  }
  const qty = Math.min(quantity, MAX_QTY_PER_ITEM);
  const tip = isSwallow(item.id) ? " Tip: pair it with a soup and protein from the menu." : "";
  return {
    message: `Added ${qty}× ${item.name} to your tray — ${formatPrice(item.price * qty)}.${tip}`,
    actions: [{ action: "add", id: item.id, quantity: qty }],
  };
}
