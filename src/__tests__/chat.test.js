import { describe, expect, it } from "vitest";
import { buildContents, buildSystemPrompt, fallbackConcierge, parseModelReply, sanitizeActions } from "../lib/chat.js";
import { MAX_QTY_PER_ITEM } from "../lib/cart.js";

const byId = { 1: { id: 1, name: "Party Jollof Rice", price: 1500 }, 2: { id: 2, name: "Isi-ewu", price: 6000 } };

describe("parseModelReply", () => {
  it("parses plain JSON", () => {
    expect(parseModelReply('{"message":"Hi","actions":[]}')).toEqual({ message: "Hi", actions: [] });
  });

  it("strips markdown fences", () => {
    const raw = '```json\n{"message":"Added!","actions":[{"action":"add","id":1,"quantity":2}]}\n```';
    expect(parseModelReply(raw).actions).toHaveLength(1);
  });

  it("returns null for invalid or malformed replies", () => {
    expect(parseModelReply("not json")).toBeNull();
    expect(parseModelReply('{"actions":[]}')).toBeNull();
    expect(parseModelReply(undefined)).toBeNull();
  });

  it("defaults actions to an empty array when missing", () => {
    expect(parseModelReply('{"message":"Hello"}')).toEqual({ message: "Hello", actions: [] });
  });
});

describe("sanitizeActions", () => {
  it("keeps valid add/remove actions", () => {
    const out = sanitizeActions(
      [{ action: "add", id: 1, quantity: 2 }, { action: "remove", id: 2, quantity: 1 }],
      byId,
    );
    expect(out).toEqual([
      { action: "add", id: 1, quantity: 2 },
      { action: "remove", id: 2, quantity: 1 },
    ]);
  });

  it("drops unknown items, unknown verbs and bad quantities", () => {
    const out = sanitizeActions(
      [
        { action: "add", id: 999, quantity: 1 },
        { action: "delete", id: 1, quantity: 1 },
        { action: "add", id: 1, quantity: 0 },
        { action: "add", id: 1, quantity: -2 },
        { action: "add", id: "abc", quantity: 1 },
        null,
      ],
      byId,
    );
    expect(out).toEqual([]);
  });

  it("clamps absurd quantities and defaults a missing quantity to 1", () => {
    const out = sanitizeActions([{ action: "add", id: 1, quantity: 5000 }, { action: "add", id: 2 }], byId);
    expect(out[0].quantity).toBe(MAX_QTY_PER_ITEM);
    expect(out[1].quantity).toBe(1);
  });

  it("tolerates non-array input", () => {
    expect(sanitizeActions(undefined, byId)).toEqual([]);
    expect(sanitizeActions("add", byId)).toEqual([]);
  });
});

describe("prompt + history", () => {
  it("lists the menu and the current cart in the system prompt", () => {
    const prompt = buildSystemPrompt(Object.values(byId), [{ item: byId[1], quantity: 2 }]);
    expect(prompt).toContain("ID 1: Party Jollof Rice (₦1500)");
    expect(prompt).toContain("ID 1: Party Jollof Rice (x2)");
    expect(buildSystemPrompt(Object.values(byId), [])).toContain("Empty");
  });

  it("maps history to Gemini roles and appends the new user turn", () => {
    const contents = buildContents([{ role: "user", text: "hi" }, { role: "model", text: "hello" }], "add jollof");
    expect(contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(JSON.parse(contents[1].parts[0].text)).toEqual({ message: "hello", actions: [] });
    expect(contents[2].parts[0].text).toBe("add jollof");
  });

  it("marks sold-out dishes in the prompt and never lets the model add them", () => {
    const soldOut = { 1: { ...byId[1], isAvailable: false }, 2: byId[2] };
    expect(buildSystemPrompt(Object.values(soldOut), [])).toContain("ID 1: Party Jollof Rice (₦1500) [SOLD OUT today - do not add]");
    const out = sanitizeActions([{ action: "add", id: 1, quantity: 1 }, { action: "add", id: 2, quantity: 1 }, { action: "remove", id: 1, quantity: 1 }], soldOut);
    expect(out.map((a) => `${a.action}:${a.id}`)).toEqual(["add:2", "remove:1"]);
  });
});

describe("fallbackConcierge (demo mode)", () => {
  const menu = [
    { id: 1, name: "Party Jollof Rice", price: 1500, category: "Meals" },
    { id: 21, name: "Chicken Shawarma", price: 3500, category: "Bites" },
    { id: 22, name: "Chicken Shawarma (DS)", price: 4000, category: "Bites" },
    { id: 43, name: "Semo", price: 1000, category: "Meals" },
    { id: 31, name: "Fried Rice", price: 1500, category: "Meals", isAvailable: false },
  ];
  const ask = (userText, cartLines = []) => fallbackConcierge({ userText, items: menu, cartLines });

  it("adds a dish with the requested quantity", () => {
    const reply = ask("Add two jollof");
    expect(reply.actions).toEqual([{ action: "add", id: 1, quantity: 2 }]);
    expect(reply.message).toContain("2× Party Jollof Rice");
    expect(reply.message).toContain("₦3,000");
  });

  it("treats a bare dish name as an add", () => {
    expect(ask("jollof").actions).toEqual([{ action: "add", id: 1, quantity: 1 }]);
  });

  it("removes from the tray when asked", () => {
    const cart = [{ item: menu[0], quantity: 2 }];
    const reply = ask("Remove one jollof", cart);
    expect(reply.actions).toEqual([{ action: "remove", id: 1, quantity: 1 }]);
    expect(reply.message).toContain("Removed 1× Party Jollof Rice");
    expect(ask("Remove jollof").message).toContain("doesn't have Party Jollof Rice");
  });

  it("asks which dish when the name is ambiguous", () => {
    const reply = ask("Add a shawarma");
    expect(reply.actions).toEqual([]);
    expect(reply.message).toContain("Chicken Shawarma");
  });

  it("refuses sold-out dishes", () => {
    const reply = ask("Add fried rice");
    expect(reply.actions).toEqual([]);
    expect(reply.message).toContain("sold out");
  });

  it("summarises the tray and answers price questions", () => {
    const summary = ask("What's in my tray?", [{ item: menu[0], quantity: 2 }]);
    expect(summary.actions).toEqual([]);
    expect(summary.message).toContain("2× Party Jollof Rice");
    expect(summary.message).toContain("₦3,000");
    expect(ask("What's in my tray?").message).toContain("empty");
    const price = ask("How much is jollof?");
    expect(price.actions).toEqual([]);
    expect(price.message).toContain("Party Jollof Rice is ₦1,500");
  });

  it("notes the soup & protein pairing for swallow", () => {
    const reply = ask("Add semo");
    expect(reply.actions).toEqual([{ action: "add", id: 43, quantity: 1 }]);
    expect(reply.message).toContain("soup and protein");
  });

  it("says it is in demo mode when greeted", () => {
    expect(ask("Hello").message).toContain("demo mode");
  });
});
