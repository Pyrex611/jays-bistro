import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MenuProvider from "../context/MenuProvider.jsx";
import StorefrontPage from "../pages/StorefrontPage.jsx";
import ShareSheet from "../components/storefront/ShareSheet.jsx";
import MenuIntro from "../components/storefront/MenuIntro.jsx";
import { nextIntroStage } from "../lib/menuIntro.js";
import { heroTransition } from "../hooks/useHeroRotation.js";

describe("hero blur timings", () => {
  it("uses a brief blur swap for cached images and waits for uncached ones", () => {
    expect(heroTransition({ cached: true, reduced: false })).toEqual({ blurOut: 140, hold: 60, blurIn: 200 });
    expect(heroTransition({ cached: false, reduced: false })).toEqual({ blurOut: 140, hold: null, blurIn: 200 });
    expect(heroTransition({ cached: true, reduced: true })).toEqual({ blurOut: 0, hold: 0, blurIn: 0 });
  });
});

describe("menu intro", () => {
  it("advances through two taps before leaving", () => {
    expect(nextIntroStage(0)).toBe(1);
    expect(nextIntroStage(1)).toBe(2);
    expect(nextIntroStage(2)).toBe(2);
  });

  it("renders the logo/name stage and the welcome copy for assistive tech", () => {
    const html = renderToStaticMarkup(<MenuIntro onFinish={() => {}} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Reveal the welcome message");
    expect(html).toContain("Tap to begin");
    expect(html).toContain("Tap to view the menu");
    expect(html).toContain("Jay&#x27;s Bistro");
  });

  it("opens only for /menu?welcome=1, never on the home page or a dish link", () => {
    const renderAt = (path, routePath, element) =>
      renderToStaticMarkup(
        <MemoryRouter initialEntries={[path]}>
          <MenuProvider>
            <Routes>
              <Route path={routePath} element={element} />
            </Routes>
          </MenuProvider>
        </MemoryRouter>,
      );

    const welcome = renderAt("/menu?welcome=1", "/menu", <StorefrontPage scrollToMenu />);
    expect(welcome).toContain("Reveal the welcome message");
    expect(welcome).toContain("Tap to view the menu");

    const plainMenu = renderAt("/menu", "/menu", <StorefrontPage scrollToMenu />);
    expect(plainMenu).not.toContain("Reveal the welcome message");

    const home = renderAt("/?welcome=1", "/", <StorefrontPage />);
    expect(home).not.toContain("Reveal the welcome message");

    const dishLink = renderAt("/dish/2?welcome=1", "/dish/:id", <StorefrontPage scrollToMenu />);
    expect(dishLink).not.toContain("Reveal the welcome message");
    expect(dishLink).toContain('id="product-modal-title"');
  });
});

describe("share sheet", () => {
  const url = "https://jays-bistro.vercel.app/dish/2";
  const text = "Check out Isi-ewu (₦6,000) at Jay's Bistro!";
  const html = renderToStaticMarkup(<ShareSheet open onClose={() => {}} title="Isi-ewu · Jay's Bistro" text={text} url={url} />);

  it("offers WhatsApp, X, Facebook and Telegram links plus copy link", () => {
    expect(html).toContain("Share dish");
    expect(html).toContain("Share on WhatsApp");
    expect(html).toContain("Share on X");
    expect(html).toContain("Share on Facebook");
    expect(html).toContain("Share on Telegram");
    expect(html).toContain("Copy link");
  });

  it("encodes the dish URL and text into the WhatsApp share link", () => {
    expect(html).toContain("https://wa.me/?text=");
    expect(html).toContain(encodeURIComponent(url));
    expect(html).toContain(encodeURIComponent("Isi-ewu"));
    expect(html).toContain("https://www.facebook.com/sharer/sharer.php?u=");
    expect(html).toContain("https://t.me/share/url?url=");
  });
});
