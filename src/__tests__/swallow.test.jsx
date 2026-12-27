import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SwallowComboModal from "../components/storefront/SwallowComboModal.jsx";
import ProductCard from "../components/storefront/ProductCard.jsx";
import ProductModal from "../components/storefront/ProductModal.jsx";
import { comboOptions, comboTotal, isSwallow } from "../lib/swallow.js";

const swallow = { id: 43, name: "Semo", price: 1000, category: "Meals", isAvailable: true };
const egusi = { id: 62, name: "Egusi Soup", price: 500, category: "Soups", isAvailable: true };
const vegSoup = { id: 63, name: "Vegetable Soup", price: 1500, category: "Soups", isAvailable: false };
const goat = { id: 54, name: "Goat Meat", price: 1500, category: "Protein", isAvailable: true };
const isiEwu = { id: 2, name: "Isi-ewu", price: 6000, category: "Protein", isAvailable: true };
const pepperSoup = { id: 50, name: "Smoky Goat Pepper Soup", price: 3000, category: "Protein", isAvailable: true };
const nkwobi = { id: 60, name: "Nkwobi", price: 10000, category: "Protein", isAvailable: true };
const jollof = { id: 1, name: "Party Jollof Rice", price: 1500, category: "Meals", isAvailable: true };
const items = [swallow, egusi, vegSoup, goat, isiEwu, pepperSoup, nkwobi, jollof];

describe("swallow combo helpers", () => {
  it("flags the five swallow dishes", () => {
    [42, 43, 44, 45, 46].forEach((id) => expect(isSwallow(id)).toBe(true));
    expect(isSwallow(1)).toBe(false);
    expect(isSwallow("43")).toBe(true);
  });

  it("offers available soups and side proteins only", () => {
    const { soups, proteins } = comboOptions(items);
    expect(soups.map((s) => s.id)).toEqual([62]);
    expect(proteins.map((p) => p.id)).toEqual([54]);
  });

  it("adds the swallow, soup and optional protein to the total", () => {
    expect(comboTotal(swallow, egusi, goat)).toBe(3000);
    expect(comboTotal(swallow, egusi, null)).toBe(1500);
  });
});

describe("SwallowComboModal", () => {
  const html = renderToStaticMarkup(<SwallowComboModal item={swallow} soups={[egusi]} proteins={[goat]} onClose={() => {}} onConfirm={() => {}} />);

  it("asks for a soup (required) and an optional protein, without unrelated dishes", () => {
    ["Semo · soup &amp; protein", "Soup · choose one", "Egusi Soup", "Protein · optional", "No protein", "Goat Meat"].forEach((t) => expect(html).toContain(t));
    expect(html).not.toContain("Isi-ewu");
    expect(html).not.toContain("Vegetable Soup");
  });

  it("blocks adding until a soup is chosen", () => {
    expect(html).toMatch(/disabled=""[^>]*>Choose a soup</);
  });

  it("renders nothing when there is no item", () => {
    expect(renderToStaticMarkup(<SwallowComboModal item={null} soups={[egusi]} proteins={[goat]} onClose={() => {}} onConfirm={() => {}} />)).toBe("");
  });
});

describe("swallow add controls", () => {
  it("keeps the card control as a + even when the swallow is already in the tray", () => {
    const html = renderToStaticMarkup(<ProductCard item={swallow} icon="meals" quantity={2} onOpen={() => {}} onAdd={() => {}} onDecrement={() => {}} />);
    expect(html).toContain('aria-label="Add Semo to tray"');
    expect(html).not.toContain("Semo quantity");
  });

  it("asks the product sheet for soup & protein instead of a plain add", () => {
    const html = renderToStaticMarkup(<ProductModal item={swallow} icon="meals" quantity={0} onClose={() => {}} onAdd={() => {}} onDecrement={() => {}} />);
    expect(html).toContain("Choose soup &amp; protein · ₦1,000");
    expect(html).not.toContain("Add to tray");

    const normal = renderToStaticMarkup(<ProductModal item={jollof} icon="meals" quantity={0} onClose={() => {}} onAdd={() => {}} onDecrement={() => {}} />);
    expect(normal).toContain("Add to tray · ₦1,500");
  });
});
