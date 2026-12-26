import fs from "node:fs";
import path from "node:path";
import { defaultMenuDoc } from "../src/lib/menuDoc.js";
import { buildSeo, injectSeoIntoHtml } from "../src/lib/seo.js";
import { SITE } from "../src/config/site.js";

/**
 * Post-build: writes static HTML shells with per-route meta, Open Graph and JSON-LD so crawlers
 * (WhatsApp, Facebook, X, Google) see dish previews without running JavaScript.
 * With cleanUrls enabled on Vercel, dist/menu.html serves /menu and dist/dish/1.html serves /dish/1.
 */
const dist = path.resolve("dist");
const indexPath = path.join(dist, "index.html");
if (!fs.existsSync(indexPath)) throw new Error("dist/index.html not found — run vite build first");
const template = fs.readFileSync(indexPath, "utf8");

const doc = defaultMenuDoc();
const items = doc.items.filter((item) => item.isActive !== false);
let built = 0;

function writePage(file, seo) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, injectSeoIntoHtml(template, seo));
  built += 1;
}

writePage(indexPath, buildSeo({ settings: doc.settings }));
writePage(path.join(dist, "menu.html"), buildSeo({ isMenu: true, settings: doc.settings, items }));
for (const item of items) {
  writePage(path.join(dist, "dish", `${item.id}.html`), buildSeo({ item, settings: doc.settings }));
}

const escapeXml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const lastmod = (doc.updatedAt ? String(doc.updatedAt) : new Date().toISOString()).slice(0, 10);
const urls = [
  { loc: `${SITE.url}/`, priority: "1.0" },
  { loc: `${SITE.url}/menu`, priority: "0.9" },
  ...items.map((item) => ({ loc: `${SITE.url}/dish/${item.id}`, priority: "0.7" })),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), sitemap);

console.log(`prerendered ${built} HTML pages (home, menu, ${items.length} dishes) + sitemap.xml`);
