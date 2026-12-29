import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT_PUBLIC_FILES = ["manifest.webmanifest", "favicon-64.png", "logo-mark-192.png", "icon-512.png", "icon-maskable-512.png"];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

/** Files the service worker precaches at install: shell, hashed assets, PWA icons and the responsive menu thumbnails. */
export function collectPrecache(distDir) {
  const entries = [];
  const add = (url, file) => {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) entries.push({ url, file });
  };

  add("/", path.join(distDir, "index.html"));
  for (const name of ROOT_PUBLIC_FILES) add(`/${name}`, path.join(distDir, name));

  const assetsDir = path.join(distDir, "assets");
  if (fs.existsSync(assetsDir)) {
    for (const file of walk(assetsDir).sort()) {
      if (/\.(?:js|css|woff2?)$/i.test(file)) {
        add(`/${path.relative(distDir, file).split(path.sep).join("/")}`, file);
      }
    }
  }

  const menuDir = path.join(distDir, "menu");
  if (fs.existsSync(menuDir)) {
    for (const name of fs.readdirSync(menuDir).sort()) {
      if (name === "placeholder.svg" || /-400\.jpe?g$/i.test(name)) add(`/menu/${name}`, path.join(menuDir, name));
    }
  }

  const fontsDir = path.join(distDir, "fonts");
  if (fs.existsSync(fontsDir)) {
    for (const name of fs.readdirSync(fontsDir).sort()) {
      if (/\.woff2?$/i.test(name)) add(`/fonts/${name}`, path.join(fontsDir, name));
    }
  }

  const hash = crypto.createHash("sha256");
  entries.forEach(({ url, file }) => {
    hash.update(url);
    hash.update(fs.readFileSync(file));
  });

  return {
    urls: entries.map((entry) => entry.url),
    version: hash.digest("hex").slice(0, 12),
  };
}

export function renderServiceWorker(template, { version, urls }) {
  return template.replaceAll("__SW_VERSION__", version).replace("__SW_PRECACHE__", JSON.stringify(urls));
}
