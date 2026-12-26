import { describe, expect, it } from "vitest";
import { SITE } from "../config/site.js";
import { defaultMenuDoc } from "../lib/menuDoc.js";
import { absoluteImage, buildSeo, injectSeoIntoHtml, renderSeoHtml } from "../lib/seo.js";

const doc = defaultMenuDoc();
const items = doc.items.filter((item) => item.isActive !== false);
const dish = {
  id: 7,
  name: "Test Dish",
  price: 2500,
  category: "Meals",
  description: "Tasty <script> dish",
  image: "menu/party-jollof-rice.png",
  isAvailable: false,
};

describe("shared SEO builder", () => {
  it("builds home metadata with the branded 1200x630 fallback and Restaurant schema", () => {
    const seo = buildSeo({ settings: doc.settings });
    expect(seo.canonical).toBe(`${SITE.url}/`);
    expect(seo.ogImage).toBe(`${SITE.url}/og-default.jpg`);
    expect(seo).toMatchObject({ ogImageWidth: 1200, ogImageHeight: 630, ogType: "website", twitterCard: "summary_large_image" });
    expect(seo.jsonLd).toHaveLength(1);
    expect(seo.jsonLd[0]["@type"]).toBe("Restaurant");
    expect(seo.jsonLd[0].hasMenu).toBe(`${SITE.url}/menu`);
  });

  it("adds a Menu schema with sections and absolute dish URLs on /menu", () => {
    const seo = buildSeo({ isMenu: true, settings: doc.settings, items });
    expect(seo.canonical).toBe(`${SITE.url}/menu`);
    expect(seo.jsonLd.map((entry) => entry["@type"])).toEqual(["Restaurant", "Menu"]);
    const menu = seo.jsonLd[1];
    expect(menu.hasMenuSection.length).toBeGreaterThan(0);
    const first = menu.hasMenuSection[0].hasMenuItem[0];
    expect(first.offers.priceCurrency).toBe("NGN");
    expect(first.offers.url).toMatch(/^https:\/\/jays-bistro\.vercel\.app\/dish\/\d+$/);
    expect(first.image).toBe(`${SITE.url}/${items[0].image}`);
  });

  it("builds product metadata and redirects legacy query links to the /dish/:id canonical", () => {
    const seo = buildSeo({ path: "/menu?dish=7", item: dish, settings: doc.settings });
    expect(seo.canonical).toBe(`${SITE.url}/dish/7`);
    expect(seo.ogType).toBe("product");
    expect(seo.ogImage).toBe(`${SITE.url}/menu/party-jollof-rice.png`);
    expect(seo.ogImageWidth).toBeUndefined();
    expect(seo.priceAmount).toBe("2500");
    expect(seo.priceCurrency).toBe("NGN");
    expect(seo.jsonLd.map((entry) => entry["@type"])).toEqual(["Restaurant", "Product"]);
    expect(seo.jsonLd[1].offers.availability).toBe("https://schema.org/SoldOut");
  });

  it("truncates long descriptions to meta length", () => {
    const seo = buildSeo({ item: { ...dish, description: "word ".repeat(100) } });
    expect(seo.description.length).toBeLessThanOrEqual(160);
    expect(seo.description.endsWith("…")).toBe(true);
  });

  it("keeps only crawler-usable absolute image URLs", () => {
    expect(absoluteImage("https://cdn.example/a.jpg")).toBe("https://cdn.example/a.jpg");
    expect(absoluteImage("menu/a.jpg")).toBe(`${SITE.url}/menu/a.jpg`);
    expect(absoluteImage("uploads/a.jpg")).toBe("");
    expect(absoluteImage("")).toBe("");
  });

  it("renders escaped static tags and replaces the index.html SEO block", () => {
    const seo = buildSeo({ item: dish, settings: doc.settings });
    const rendered = renderSeoHtml(seo);
    expect(rendered).toContain('<meta property="og:type" content="product" />');
    expect(rendered).toContain("&lt;script&gt;");
    expect(rendered).toContain("\\u003cscript>");

    const template = "<head><!--seo--><title>old</title><!--/seo--></head>";
    const html = injectSeoIntoHtml(template, seo);
    expect(html).not.toContain("<title>old</title>");
    expect(html).toContain(`<link rel="canonical" href="${SITE.url}/dish/7" />`);
    expect(html).toContain("<!--seo-->");
    expect(html).toContain("<!--/seo-->");
    expect(() => injectSeoIntoHtml("<head></head>", seo)).toThrow(/markers/);
  });
});
