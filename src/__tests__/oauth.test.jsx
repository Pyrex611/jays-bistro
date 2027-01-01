import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { isOAuthMessage, OAUTH_MESSAGE_TYPE } from "../services/supabaseAuth.js";
import OAuthCallbackPage from "../pages/OAuthCallbackPage.jsx";

describe("OAuth popup helpers", () => {
  const origin = "https://jays-bistro.vercel.app";
  it("accepts only same-origin OAuth completion messages", () => {
    expect(isOAuthMessage({ origin, data: { type: OAUTH_MESSAGE_TYPE, ok: true } }, origin)).toBe(true);
    expect(isOAuthMessage({ origin, data: { type: OAUTH_MESSAGE_TYPE, ok: false } }, origin)).toBe(true);
    expect(isOAuthMessage({ origin: "https://evil.example", data: { type: OAUTH_MESSAGE_TYPE, ok: true } }, origin)).toBe(false);
    expect(isOAuthMessage({ origin, data: { type: "other", ok: true } }, origin)).toBe(false);
    expect(isOAuthMessage(null, origin)).toBe(false);
  });
});

describe("OAuthCallbackPage", () => {
  it("renders the signing-in state for the popup callback route", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/auth/callback?code=abc"]}>
        <OAuthCallbackPage />
      </MemoryRouter>,
    );
    expect(html).toContain("Signing in to Jay&#x27;s Bistro");
    expect(html).toContain("Signing you in…");
    expect(html).toContain("Origin by Pyrexx");
    expect(html).toContain('href="https://pyrexx.vercel.app"');
  });
});
