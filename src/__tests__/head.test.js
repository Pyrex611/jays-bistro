import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPageHead, applySeo } from "../lib/head.js";
import { buildSeo } from "../lib/seo.js";
import { SITE } from "../config/site.js";

const el = (tag, attrs = {}) => ({
  tag,
  attrs: { ...attrs },
  textContent: "",
  removed: false,
  setAttribute(k, v) { this.attrs[k] = String(v); },
  getAttribute(k) { return this.attrs[k]; },
  remove() { this.removed = true; },
});

const fakeDocument = (headChildren = []) => {
  const head = {
    children: headChildren,
    querySelector(selector) {
      for (const node of head.children) {
        if (selector === 'link[rel="canonical"]') { if (node.tag === "link" && node.attrs.rel === "canonical") return node; continue; }
        if (selector === 'script[type="application/ld+json"]') { if (node.tag === "script" && node.attrs.type === "application/ld+json") return node; continue; }
        const m = selector.match(/^meta\[(name|property)="(.+)"\]$/);
        if (m && node.tag === "meta" && node.attrs[m[1]] === m[2]) return node;
      }
      return null;
    },
    appendChild(node) { head.children.push(node); return node; },
  };
  return {
    title: "",
    head,
    createElement(tag) { return el(tag); },
  };
};

afterEach(() => vi.unstubAllGlobals());

describe("applySeo", () => {
  const settings = { business: { whatsapp: "2348062624447" } };
  const item = { id: 7, name: "Test Dish", price: 2500, image: "menu/beans.jpg" };

  it("updates prerendered tags in place and adds missing ones without duplicates", () => {
    const doc = fakeDocument([
      el("meta", { name: "description", content: "old" }),
      el("link", { rel: "canonical", href: `${SITE.url}/` }),
      el("script", { type: "application/ld+json" }),
    ]);
    vi.stubGlobal("document", doc);

    applySeo(buildSeo({ item, settings }));

    expect(doc.title).toBe("Test Dish · Jay's Bistro");
    const descriptions = doc.head.children.filter((n) => n.tag === "meta" && n.attrs.name === "description");
    expect(descriptions).toHaveLength(1);
    expect(descriptions[0].attrs.content).toContain("Test Dish");
    expect(doc.head.children.find((n) => n.attrs.rel === "canonical").attrs.href).toBe(`${SITE.url}/dish/7`);
    expect(doc.head.children.find((n) => n.attrs.property === "og:image").attrs.content).toBe(`${SITE.url}/menu/beans.jpg`);
    expect(doc.head.children.find((n) => n.attrs.property === "product:price:amount").attrs.content).toBe("2500");
    expect(doc.head.children.find((n) => n.attrs.property === "og:image:width")).toBeUndefined();
    expect(doc.head.children.filter((n) => n.tag === "script")).toHaveLength(1);
    expect(JSON.parse(doc.head.children.find((n) => n.tag === "script").textContent)[1]["@type"]).toBe("Product");
  });

  it("removes product-only tags when navigating back to a non-product page and restores robots/theme", () => {
    const doc = fakeDocument([
      el("meta", { property: "product:price:amount", content: "2500" }),
      el("meta", { property: "product:price:currency", content: "NGN" }),
      el("meta", { name: "robots", content: "noindex, nofollow" }),
      el("meta", { name: "theme-color", content: "#B7D0BE" }),
    ]);
    vi.stubGlobal("document", doc);

    applySeo(buildSeo({ settings }));

    expect(doc.head.children.find((n) => n.attrs.property === "product:price:amount")?.removed).toBe(true);
    expect(doc.head.children.find((n) => n.attrs.property === "product:price:currency")?.removed).toBe(true);
    expect(doc.head.children.find((n) => n.attrs.name === "robots").attrs.content).toBe("index, follow");
    expect(doc.head.children.find((n) => n.attrs.name === "theme-color").attrs.content).toBe("#286334");
  });
});

describe("applyPageHead", () => {
  it("sets title, robots and theme colour for non-storefront pages", () => {
    const doc = fakeDocument();
    vi.stubGlobal("document", doc);
    applyPageHead({ title: "Kitchen Console · Jay's Bistro", robots: "noindex, nofollow", themeColor: "#B7D0BE" });
    expect(doc.title).toBe("Kitchen Console · Jay's Bistro");
    expect(doc.head.children.find((n) => n.attrs.name === "robots").attrs.content).toBe("noindex, nofollow");
    expect(doc.head.children.find((n) => n.attrs.name === "theme-color").attrs.content).toBe("#B7D0BE");
  });

  it("drops the canonical tag on noindex pages (404, console, invoices)", () => {
    const doc = fakeDocument([el("link", { rel: "canonical", href: `${SITE.url}/` })]);
    vi.stubGlobal("document", doc);
    applyPageHead({ title: "Page not found · Jay's Bistro", robots: "noindex, nofollow" });
    expect(doc.head.children.find((n) => n.attrs.rel === "canonical").removed).toBe(true);
  });
});
