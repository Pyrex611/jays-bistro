import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import ProfileView, { LevelsLadder } from "../components/storefront/ProfileView.jsx";
import TransactionsView from "../components/storefront/TransactionsView.jsx";
import BottomNav from "../components/layout/BottomNav.jsx";
import ProductCard from "../components/storefront/ProductCard.jsx";
import { loadFavorites, saveFavorites, favoritesOnSignIn } from "../lib/favorites.js";
import { AuthContext } from "../context/AuthContext.js";
import CheckoutForm from "../components/cart/CheckoutForm.jsx";
import { normalizeSettings } from "../lib/settings.js";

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

  it("starts with the details card collapsed", () => {
    stubStorage();
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
  });

  it("shows the current level with a levels button; the full ladder lives in its modal component", () => {
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain("Level 1 · Regular");
    expect(html).toContain('aria-label="View all member levels"');
    expect(html).toContain("Save details");
    expect(html).toContain("paid orders");
    expect(html).not.toContain("Level 10 · Black Card");
    expect(html).not.toContain("Personal jug");

    const ladder = renderToStaticMarkup(<LevelsLadder spend={0} />);
    expect(ladder).toContain("Level 1 · Regular");
    expect(ladder).toContain("Personal jug");
    expect(ladder).toContain("Level 10 · Black Card");
  });

  it("reflects paid-order spend in the member level", () => {
    const html = renderToStaticMarkup(<ProfileView spend={250_000} />);
    expect(html).toContain("Level 3 · Jug Club");
    expect(html).toContain("₦250,000 spent");
    expect(html).toContain("Next: Level 4 · Priority");
  });

  it("guests see a sign-in call to action linking to /login", () => {
    stubStorage();
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain("Sign in to save your details");
    expect(html).toContain('href="/login"');
    expect(html).toContain("Sign in or create an account");
    expect(html).not.toContain("Order history");
    expect(html).toContain("Appearance");
    expect(html).toContain("Light");
    expect(html).toContain("Dark");
  });

  it("signed-in customers see their account, synced details and transaction-history entry", () => {
    stubStorage();
    const authValue = {
      user: { id: "u1", name: "Ada Obi", email: "ada@example.com", role: "client" },
      profile: { id: "u1", email: "ada@example.com", fullName: "Ada Obi", phone: "2348061234567", address: "12 High Level", favoriteIds: [1], role: "client" },
      updateProfile: async () => {}, signOut: async () => {}, refresh: async () => {}, can: () => true,
    };
    const html = renderToStaticMarkup(<AuthContext.Provider value={authValue}><ProfileView /></AuthContext.Provider>);
    ["Signed in", "Ada Obi", "Sign out", "Transaction history", "Loading receipts…"].forEach((t) => expect(html).toContain(t));
    expect(html).toContain('href="/transactions"');
    expect(html).toContain('value="Ada Obi"');
    expect(html).toContain('value="2348061234567"');
    expect(html).toContain("12 High Level");
    expect(html).not.toContain("Sign in or create an account");
    expect(html).not.toContain('href="/merchant"');
    expect(html.indexOf("Sign out")).toBeGreaterThan(html.indexOf("Your details"));
  });

  it("shows staff and supervisors a merchant dashboard card in their profile", () => {
    stubStorage();
    const authValue = {
      user: { id: "u2", name: "Bala Musa", email: "bala@example.com", role: "staff" },
      profile: { id: "u2", email: "bala@example.com", fullName: "Bala Musa", phone: "", address: "", favoriteIds: [], role: "staff" },
      updateProfile: async () => {}, signOut: async () => {}, refresh: async () => {}, can: () => true,
    };
    const html = renderToStaticMarkup(<AuthContext.Provider value={authValue}><ProfileView /></AuthContext.Provider>);
    expect(html).toContain("Merchant dashboard");
    expect(html).toContain('href="/merchant"');
    expect(html).toContain("Staff");
  });

  it("guests see the transaction-history entry that leads to the sign-in prompt", () => {
    stubStorage();
    const html = renderToStaticMarkup(<ProfileView />);
    expect(html).toContain("Transaction history");
    expect(html).toContain('href="/transactions"');
    expect(html).toContain("Sign in to see your receipts");
  });

  it("transaction history prompts guests to sign in and shows a loading state for accounts", () => {
    stubStorage();
    const guest = renderToStaticMarkup(<TransactionsView />);
    expect(guest).toContain("Sign in to see your receipts");
    expect(guest).toContain('href="/login"');

    const authValue = { user: { id: "u1", name: "Ada Obi", role: "client" }, profile: null };
    const account = renderToStaticMarkup(<AuthContext.Provider value={authValue}><TransactionsView /></AuthContext.Provider>);
    expect(account).toContain("Transaction history");
    expect(account).toContain('aria-label="Loading transactions"');
  });
});

describe("CheckoutForm account prefill", () => {
  it("prefers synced account details over device storage when signed in", () => {
    stubStorage({ "jb:customer:v1": JSON.stringify({ name: "Old Name", phone: "08000000000", email: "old@example.com", address: "Old Address" }) });
    const authValue = {
      user: { id: "u1", email: "ada@example.com", role: "client" },
      profile: { fullName: "Ada Obi", phone: "2348061234567", address: "12 High Level", email: "ada@example.com", favoriteIds: [] },
    };
    const settings = normalizeSettings({});
    const item = { id: 1, name: "Party Jollof Rice", price: 1500 };
    const html = renderToStaticMarkup(
      <AuthContext.Provider value={authValue}>
        <CheckoutForm lines={[{ item, quantity: 1 }]} settings={settings} busy={null} error="" fieldErrors={{}} onBack={() => {}} onSubmit={() => {}} />
      </AuthContext.Provider>,
    );
    expect(html).toContain('value="Ada Obi"');
    expect(html).toContain('value="2348061234567"');
    expect(html).toContain('value="ada@example.com"');
    expect(html).toContain('id="nl-checkout"');
    expect(html).toContain("first dibs on new dishes");
    expect(html).not.toContain("Old Name");
    expect(html).not.toContain("Old Address");
  });

  it("OPay mode labels the submit clearly and explains the Paystack handoff", () => {
    const settings = normalizeSettings({});
    const item = { id: 1, name: "Party Jollof Rice", price: 1500 };
    const html = renderToStaticMarkup(<CheckoutForm lines={[{ item, quantity: 1 }]} settings={settings} busy={null} error="" fieldErrors={{}} onBack={() => {}} onSubmit={() => {}} method="opay" />);
    expect(html).toContain("Continue with OPay");
    expect(html).toContain("OPay opens with the amount prefilled");
  });
});

describe("favorites sync rule", () => {
  it("chooses the server list when present and migrates device picks on first sign-in", () => {
    expect(favoritesOnSignIn([1, 2], [3])).toEqual({ ids: [3], upload: false });
    expect(favoritesOnSignIn([1, 2], [])).toEqual({ ids: [1, 2], upload: true });
  });
});

describe("BottomNav", () => {
  it("offers Home, Favourites and Profile links with the current tab marked", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/favorites"]}>
        <BottomNav />
      </MemoryRouter>,
    );
    expect(html).toContain('aria-label="Primary"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/favorites"');
    expect(html).toContain('href="/profile"');
    expect(html).toContain('aria-label="Favourites"');
    expect(html).toMatch(/aria-label="Favourites"[^>]*aria-current="page"|aria-current="page"[^>]*aria-label="Favourites"/);
    expect(html).toContain('aria-label="Home"');
    expect(html).toContain('aria-label="Profile"');
    expect(html.replace(/<[^>]*>/g, "")).not.toMatch(/Home|Favourites|Profile/);
    const tx = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/transactions"]}>
        <BottomNav />
      </MemoryRouter>,
    );
    expect(tx).toMatch(/aria-label="Profile"[^>]*aria-current="page"|aria-current="page"[^>]*aria-label="Profile"/);
  });
});

describe("ProductCard favorite toggle", () => {
  const item = { id: 1, name: "Party Jollof Rice", price: 1500, category: "Meals", image: "menu/party-jollof-rice.png", isAvailable: true };
  const html = (favorite) =>
    renderToStaticMarkup(
      <ProductCard item={item} icon="meals" quantity={0} favorite={favorite} onToggleFavorite={() => {}} onOpen={() => {}} onAdd={() => {}} onDecrement={() => {}} />,
    );

  it("shows a heart toggle reflecting favorite state", () => {
    expect(html(false)).toContain('aria-label="Add Party Jollof Rice to favourites"');
    expect(html(false)).toContain('aria-pressed="false"');
    expect(html(true)).toContain('aria-label="Remove Party Jollof Rice from favourites"');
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
