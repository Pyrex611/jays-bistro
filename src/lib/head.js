import { SITE } from "../config/site.js";

const DEFAULT_THEME_COLOR = "#286334";

const upsertMeta = (attr, key, content) => {
  const existing = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (content == null || content === "") {
    existing?.remove();
    return;
  }
  const el = existing || document.createElement("meta");
  if (!existing) {
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", String(content));
};

/**
 * Apply the shared buildSeo() output to the live document head without a runtime dependency.
 * Updates the prerendered tags in place so SPA navigation never accumulates duplicates.
 */
export function applySeo(seo) {
  if (typeof document === "undefined") return;
  document.title = seo.title;

  upsertMeta("name", "description", seo.description);
  upsertMeta("name", "robots", "index, follow");
  upsertMeta("name", "theme-color", DEFAULT_THEME_COLOR);

  const existingCanonical = document.head.querySelector('link[rel="canonical"]');
  const canonical = existingCanonical || document.createElement("link");
  if (!existingCanonical) {
    canonical.setAttribute("rel", "canonical");
    document.head.appendChild(canonical);
  }
  canonical.setAttribute("href", seo.canonical);

  upsertMeta("property", "og:type", seo.ogType);
  upsertMeta("property", "og:site_name", SITE.name);
  upsertMeta("property", "og:title", seo.ogTitle);
  upsertMeta("property", "og:description", seo.ogDescription);
  upsertMeta("property", "og:url", seo.canonical);
  upsertMeta("property", "og:image", seo.ogImage);
  upsertMeta("property", "og:image:alt", seo.ogImageAlt);
  upsertMeta("property", "og:image:width", seo.ogImageWidth ? String(seo.ogImageWidth) : null);
  upsertMeta("property", "og:image:height", seo.ogImageHeight ? String(seo.ogImageHeight) : null);
  upsertMeta("property", "product:price:amount", seo.priceAmount);
  upsertMeta("property", "product:price:currency", seo.priceCurrency);

  upsertMeta("name", "twitter:card", seo.twitterCard);
  upsertMeta("name", "twitter:title", seo.ogTitle);
  upsertMeta("name", "twitter:description", seo.ogDescription);
  upsertMeta("name", "twitter:image", seo.ogImage);

  let ld = document.head.querySelector('script[type="application/ld+json"]');
  if (!ld) {
    ld = document.createElement("script");
    ld.setAttribute("type", "application/ld+json");
    document.head.appendChild(ld);
  }
  ld.textContent = JSON.stringify(seo.jsonLd);
}

/** Simple per-page title / robots / theme-color for non-storefront pages (console, invoice, demo payment). */
export function applyPageHead({ title, robots, themeColor = DEFAULT_THEME_COLOR } = {}) {
  if (typeof document === "undefined") return;
  if (title) document.title = title;
  const robotsValue = robots || "index, follow";
  upsertMeta("name", "robots", robotsValue);
  if (robotsValue.includes("noindex")) document.head.querySelector('link[rel="canonical"]')?.remove();
  upsertMeta("name", "theme-color", themeColor);
}
