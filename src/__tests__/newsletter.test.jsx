import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import checkout from "../../api/checkout.js";
import NewsletterOptIn from "../components/ui/NewsletterOptIn.jsx";
import { call, freshEnv } from "./apiHelpers.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("newsletter subscribe API", () => {
  it("subscribes through Midas with the configured Gong and validates email", async () => {
    freshEnv();
    process.env.MIDAS_API_KEY = "midas_live_test";
    process.env.MIDAS_GONG_SLUG = "jays-bistro-insider";
    const fetchMock = vi.fn(async () => ({ ok: true, status: 201, json: async () => ({ success: true }) }));
    vi.stubGlobal("fetch", fetchMock);

    const r = await call(checkout, { method: "POST", body: { action: "newsletter_subscribe", email: "Ada@Example.com", name: "Ada", source: "checkout" } });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ subscribed: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://midas.pyrexxai.com/api/public/town-crier/subscribe");
    expect(init.headers.Authorization).toBe("Bearer midas_live_test");
    expect(JSON.parse(init.body)).toMatchObject({ email: "ada@example.com", name: "Ada", gong: "jays-bistro-insider", source: "checkout" });

    const bad = await call(checkout, { method: "POST", body: { action: "newsletter_subscribe", email: "nope" } });
    expect(bad.status).toBe(422);
  });

  it("reports skipped honestly when Midas is not configured", async () => {
    freshEnv();
    const r = await call(checkout, { method: "POST", body: { action: "newsletter_subscribe", email: "ada@example.com" } });
    expect(r.json).toMatchObject({ subscribed: false, skipped: true, reason: "not_configured" });
  });
});

describe("NewsletterOptIn", () => {
  it("renders an unchecked, consent-labelled checkbox with conversion copy", () => {
    const html = renderToStaticMarkup(<NewsletterOptIn id="nl-test" checked={false} onChange={() => {}} />);
    expect(html).toContain('id="nl-test"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("first dibs on new dishes");
    expect(html).toContain("Unsubscribe anytime");
    expect(html).not.toContain("checked");
  });
});
