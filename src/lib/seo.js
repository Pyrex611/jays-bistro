import { SITE } from "../config/site.js";
import { toSlots } from "./hours.js";

export const HOME_SEO = {
  title: "Jay's Bistro | Order Premium Food & Arabian Tea in Makurdi",
  description: "Order Party Jollof, Isi-ewu, Shawarma and Arabian Tea from Jay's Bistro in Makurdi. Pay securely online or order on WhatsApp.",
};

export const MENU_SEO = {
  title: "Jay's Bistro Menu | Explore our Dishes",
  description: "Browse Jay's Bistro menu: Nigerian classics, grills, starters, bites, soups and Arabian Tea. Order online for pickup or delivery in Makurdi.",
};

const DEFAULT_OG_IMAGE = `${SITE.url}/${SITE.ogImagePath}`;
const DEFAULT_OG_WIDTH = 1200;
const DEFAULT_OG_HEIGHT = 630;

/** Turn a menu image path into an absolute HTTPS URL suitable for social crawlers. Browser-local uploads return "". */
export function absoluteImage(src) {
  if (!src) return "";
  if (/^https?:\/\//i.test(src)) return src;
  const clean = String(src).replace(/^\//, "");
  if (clean.startsWith("menu/")) return `${SITE.url}/${clean}`;
  return "";
}

export const ogImageForItem = (item) => absoluteImage(item?.image) || DEFAULT_OG_IMAGE;

const truncate = (text, max = 160) => {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
};

const availability = (item) => (item?.isAvailable === false ? "https://schema.org/SoldOut" : "https://schema.org/InStock");

function restaurantSchema(settings) {
  const hours = settings?.hours ?? SITE.hours;
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: SITE.name,
    image: DEFAULT_OG_IMAGE,
    "@id": SITE.url,
    url: SITE.url,
    telephone: `+${settings?.business?.whatsapp ?? SITE.whatsappNumber}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: SITE.address.street,
      addressLocality: SITE.address.locality,
      addressRegion: SITE.address.region,
      addressCountry: SITE.address.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: SITE.geo.latitude, longitude: SITE.geo.longitude },
    openingHoursSpecification: toSlots(hours).map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h.days,
      opens: h.opens,
      closes: h.closes,
    })),
    servesCuisine: SITE.cuisines,
    priceRange: SITE.priceRange,
    hasMenu: `${SITE.url}/menu`,
  };
}

const offerSchema = (item, url) => ({
  "@type": "Offer",
  url,
  price: String(item.price),
  priceCurrency: "NGN",
  availability: availability(item),
});

function menuSchema(items) {
  const categories = [];
  const byCategory = new Map();
  for (const item of items) {
    if (!byCategory.has(item.category)) {
      const section = { "@type": "MenuSection", name: item.category, hasMenuItem: [] };
      byCategory.set(item.category, section);
      categories.push(section);
    }
    const image = absoluteImage(item.image);
    byCategory.get(item.category).hasMenuItem.push({
      "@type": "MenuItem",
      name: item.name,
      ...(item.description ? { description: item.description } : {}),
      ...(image ? { image } : {}),
      offers: offerSchema(item, `${SITE.url}/dish/${encodeURIComponent(item.id)}`),
    });
  }
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: `${SITE.name} Official Menu`,
    url: `${SITE.url}/menu`,
    mainEntityOfPage: `${SITE.url}/menu`,
    hasMenuSection: categories,
  };
}

function productSchema(item, canonical, image) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: item.name,
    ...(item.description ? { description: item.description } : {}),
    image,
    sku: String(item.id),
    category: item.category,
    brand: { "@type": "Brand", name: SITE.name },
    offers: offerSchema(item, canonical),
  };
}

/**
 * Single source of truth for page metadata, Open Graph tags and JSON-LD.
 * Shared by SeoHead (live document head) and scripts/prerender.mjs so WhatsApp and other crawlers see the same data.
 */
export function buildSeo({ title, description, path, isMenu = false, settings, item = null, items = [] } = {}) {
  const canonicalPath = item ? `/dish/${encodeURIComponent(item.id)}` : path || (isMenu ? "/menu" : "/");
  const canonical = `${SITE.url}${canonicalPath === "/" ? "/" : canonicalPath}`;

  let pageTitle;
  let pageDescription;
  if (item) {
    pageTitle = `${item.name} · ${SITE.name}`;
    pageDescription = truncate(
      item.description || `Order ${item.name} (₦${Number(item.price).toLocaleString("en-NG")}) from ${SITE.name} in Makurdi. Pay online or order on WhatsApp.`,
    );
  } else if (isMenu) {
    pageTitle = MENU_SEO.title;
    pageDescription = MENU_SEO.description;
  } else {
    pageTitle = HOME_SEO.title;
    pageDescription = HOME_SEO.description;
  }
  pageTitle = title || pageTitle;
  pageDescription = description || pageDescription;

  const dishImage = item ? absoluteImage(item.image) : "";
  const ogImage = item ? dishImage || DEFAULT_OG_IMAGE : DEFAULT_OG_IMAGE;
  const isDefaultOg = ogImage === DEFAULT_OG_IMAGE;

  const jsonLd = [restaurantSchema(settings)];
  if (item) jsonLd.push(productSchema(item, canonical, ogImage));
  else if (isMenu && Array.isArray(items) && items.length > 0) jsonLd.push(menuSchema(items));

  return {
    title: pageTitle,
    description: pageDescription,
    path: canonicalPath,
    canonical,
    ogType: item ? "product" : "website",
    ogTitle: pageTitle,
    ogDescription: pageDescription,
    ogImage,
    ogImageAlt: item ? item.name : `${SITE.name} — ${SITE.tagline}`,
    ...(isDefaultOg ? { ogImageWidth: DEFAULT_OG_WIDTH, ogImageHeight: DEFAULT_OG_HEIGHT } : {}),
    twitterCard: "summary_large_image",
    ...(item ? { priceAmount: String(item.price), priceCurrency: "NGN" } : {}),
    jsonLd,
  };
}

/** Render the SEO tags as an HTML head snippet (used by the post-build prerender script). */
export function renderSeoHtml(seo) {
  const esc = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const tags = [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    `<link rel="canonical" href="${esc(seo.canonical)}" />`,
    `<meta property="og:type" content="${esc(seo.ogType)}" />`,
    `<meta property="og:site_name" content="${esc(SITE.name)}" />`,
    `<meta property="og:title" content="${esc(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${esc(seo.ogDescription)}" />`,
    `<meta property="og:url" content="${esc(seo.canonical)}" />`,
    `<meta property="og:image" content="${esc(seo.ogImage)}" />`,
    `<meta property="og:image:alt" content="${esc(seo.ogImageAlt)}" />`,
    ...(seo.ogImageWidth ? [`<meta property="og:image:width" content="${seo.ogImageWidth}" />`, `<meta property="og:image:height" content="${seo.ogImageHeight}" />`] : []),
    ...(seo.priceAmount ? [`<meta property="product:price:amount" content="${esc(seo.priceAmount)}" />`, `<meta property="product:price:currency" content="${esc(seo.priceCurrency)}" />`] : []),
    `<meta name="twitter:card" content="${esc(seo.twitterCard)}" />`,
    `<meta name="twitter:title" content="${esc(seo.ogTitle)}" />`,
    `<meta name="twitter:description" content="${esc(seo.ogDescription)}" />`,
    `<meta name="twitter:image" content="${esc(seo.ogImage)}" />`,
    `<script type="application/ld+json">${JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c")}</script>`,
  ];
  return tags.join("\n    ");
}

/** Replace the SEO block in a built index.html template with the prerendered tags. */
export function injectSeoIntoHtml(html, seo) {
  const start = "<!--seo-->";
  const end = "<!--/seo-->";
  const a = html.indexOf(start);
  const b = html.indexOf(end);
  if (a === -1 || b === -1 || b < a) throw new Error("index.html is missing the <!--seo--> block markers");
  return `${html.slice(0, a + start.length)}\n    ${renderSeoHtml(seo)}\n    ${html.slice(b)}`;
}
