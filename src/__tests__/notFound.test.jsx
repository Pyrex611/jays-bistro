import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import MenuProvider from "../context/MenuProvider.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import OpaySheet from "../components/cart/OpaySheet.jsx";
import { detectPlatform, hasOpayDetails, opayAccount, opayLaunchHref } from "../lib/opay.js";
import { normalizeSettings } from "../lib/settings.js";

describe("NotFoundPage", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/not-a-page"]}>
      <MenuProvider>
        <NotFoundPage />
      </MenuProvider>
    </MemoryRouter>,
  );

  it("renders a branded 404 with routes back into the storefront", () => {
    expect(html).toContain("404 · Off the menu");
    expect(html).toContain("This dish isn&#x27;t on the menu");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/menu"');
    expect(html).toContain('href="/favorites"');
    expect(html).toContain('href="/profile"');
    expect(html).toContain("https://wa.me/2348062624447");
  });
});

describe("OPay helpers and sheet", () => {
  const settings = normalizeSettings({ business: { opayAccountNumber: "08123456789", opayAccountName: "Jay's Bistro" } });

  it("only activates when a valid account number is configured", () => {
    expect(hasOpayDetails(settings)).toBe(true);
    expect(hasOpayDetails(normalizeSettings({}))).toBe(false);
    expect(hasOpayDetails({ business: { opayAccountNumber: "123" } })).toBe(false);
    expect(opayAccount(settings)).toEqual({ number: "08123456789", name: "Jay's Bistro" });
    expect(opayAccount(normalizeSettings({})).name).toBe("Jay's Bistro");
  });

  it("detects platforms and returns the matching OPay launch link", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14)")).toBe("android");
    expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0)")).toBe("other");
    expect(opayLaunchHref("android")).toContain("team.opay.pay");
    expect(opayLaunchHref("android")).toContain("browser_fallback_url");
    expect(opayLaunchHref("ios")).toContain("apps.apple.com");
    expect(opayLaunchHref("other")).toBeNull();
  });

  it("renders the transfer amount, account details, copy state and WhatsApp handoff", () => {
    const html = renderToStaticMarkup(
      <OpaySheet open onClose={() => {}} amount={3000} settings={settings} copied onCopy={() => {}} onWhatsAppOrder={() => {}} />,
    );
    expect(html).toContain("Pay with OPay");
    expect(html).toContain("08123456789");
    expect(html).toContain("Jay&#x27;s Bistro");
    expect(html).toContain("₦3,000");
    expect(html).toContain("Account number copied");
    expect(html).toContain("Send order on WhatsApp");
    expect(renderToStaticMarkup(<OpaySheet open onClose={() => {}} amount={3000} settings={settings} copied={false} onCopy={() => {}} onWhatsAppOrder={() => {}} />)).not.toContain("Account number copied");
  });
});
