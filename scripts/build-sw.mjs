import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { collectPrecache, renderServiceWorker } from "./lib/swTools.mjs";

/** Post-build: turn the service-worker template into dist/sw.js with a content-hashed cache version and precache list. */
const dist = path.resolve("dist");
if (!fs.existsSync(path.join(dist, "index.html"))) throw new Error("dist/index.html not found — run vite build first");
const template = fs.readFileSync(path.resolve("scripts/sw.template.js"), "utf8");
const collected = collectPrecache(dist);
const version = crypto.createHash("sha256").update(template).update(collected.version).digest("hex").slice(0, 12);
fs.writeFileSync(path.join(dist, "sw.js"), renderServiceWorker(template, { version, urls: collected.urls }));
console.log(`built service worker: ${collected.urls.length} precached files, cache ${version}`);
