import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import ProfileView from "../components/storefront/ProfileView.jsx";
import BottomNav from "../components/layout/BottomNav.jsx";
import ProductCard from "../components/storefront/ProductCard.jsx";
import { loadFavorites, saveFavorites } from "../lib/favorites.js";

const stubStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear(),
  };
  return data;
};

afterEach(() => {
  delete globalThis.localStorage;
});

describe("ProfileView", () => {
  it("prefills the saved customer details from this device", () => {
    stubStorage({
      "jb:customer:v1": JSON.stringify({ name: "Ada Obi", phone: "08060000000", email: "ada@example.com", address: "12 High Level" }),
    });
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain('value="Ada Obi"');
    expect(html).toContain('value="08060000000"');
    expect(html).toContain('value="ada@example.com"');
    expect(html).toContain("12 High Level");
  });

  it("shows the level ladder with the personal jug at Level 3", () => {
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain("Level 1 · Regular");
    expect(html).toContain("Personal jug");
    expect(html).toContain("Level 10 · Black Card");
    expect(html).toContain("Save details");
    expect(html).toContain("paid orders");
  });

  it("reflects paid-order spend in the member level", () => {
    const html = renderToStaticMarkup(<ProfileView spend={250_000} />);
    expect(html).toContain("Level 3 · Jug Club");
    expect(html).toContain("₦250,000 spent");
    expect(html).toContain("Next: Level 4 · Priority");
  });
});

describe("BottomNav", () => {
  it("offers Home, Favorites and Profile links with the current tab marked", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/favorites"]}>
        <BottomNav />
      </MemoryRouter>,
    );
    expect(html).toContain('aria-label="Primary"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/favorites"');
    expect(html).toContain('href="/profile"');
    expect(html).toContain('aria-label="Favorites"');
    expect(html).toMatch(/aria-label="Favorites"[^>]*aria-current="page"|aria-current="page"[^>]*aria-label="Favorites"/);
    expect(html).toContain('aria-label="Home"');
    expect(html).toContain('aria-label="Profile"');
  });
});

describe("ProductCard favorite toggle", () => {
  const item = { id: 1, name: "Party Jollof Rice", price: 1500, category: "Meals", image: "menu/party-jollof-rice.png", isAvailable: true };
  const html = (favorite) =>
    renderToStaticMarkup(
      <ProductCard item={item} icon="meals" quantity={0} favorite={favorite} onToggleFavorite={() => {}} onOpen={() => {}} onAdd={() => {}} onDecrement={() => {}} />,
    );

  it("shows a heart toggle reflecting favorite state", () => {
    expect(html(false)).toContain('aria-label="Add Party Jollof Rice to favorites"');
    expect(html(false)).toContain('aria-pressed="false"');
    expect(html(true)).toContain('aria-label="Remove Party Jollof Rice from favorites"');
    expect(html(true)).toContain('aria-pressed="true"');
  });
});

describe("favorites storage", () => {
  it("saves unique positive integer ids and reads them back safely", () => {
    stubStorage();
    saveFavorites([3, 3, -1, "x", 7, 2.5]);
    expect(loadFavorites()).toEqual([3, 7]);
  });
});
