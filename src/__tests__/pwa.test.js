import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { collectPrecache, renderServiceWorker } from "../../scripts/lib/swTools.mjs";

const root = process.cwd();
const pngSize = (file) => {
  const bytes = fs.readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

let tempDirs = [];
afterEach(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

describe("PWA manifest and icons", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/manifest.webmanifest"), "utf8"));

  it("points at installable icons whose files exist at the declared sizes", () => {
    expect(manifest.name).toBe("Jay's Bistro");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#286334");
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    for (const icon of manifest.icons) {
      const file = path.join(root, "public", icon.src.replace(/^\//, ""));
      expect(fs.existsSync(file), file).toBe(true);
      const { width, height } = pngSize(file);
      expect(`${width}x${height}`).toBe(icon.sizes);
    }
  });

  it("links the manifest from the HTML shell", () => {
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    expect(html).toContain('rel="manifest"');
    expect(html).toContain("manifest.webmanifest");
  });
});

describe("service worker build", () => {
  it("precaches the shell, hashed assets, PWA icons and 400w menu photos, with a content-hash version", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jb-sw-"));
    tempDirs.push(dir);
    fs.writeFileSync(path.join(dir, "index.html"), "<html>shell</html>");
    fs.writeFileSync(path.join(dir, "manifest.webmanifest"), "{}");
    fs.writeFileSync(path.join(dir, "favicon-64.png"), "icon");
    fs.mkdirSync(path.join(dir, "assets"));
    fs.writeFileSync(path.join(dir, "assets/index-abc123.js"), "console.log(1)");
    fs.writeFileSync(path.join(dir, "assets/index-abc123.css"), "body{}");
    fs.writeFileSync(path.join(dir, "assets/index-abc123.js.map"), "skip");
    fs.mkdirSync(path.join(dir, "menu"));
    fs.writeFileSync(path.join(dir, "menu/jollof-400.jpg"), "small");
    fs.writeFileSync(path.join(dir, "menu/jollof.jpg"), "large");
    fs.writeFileSync(path.join(dir, "menu/placeholder.svg"), "<svg/>");
    fs.mkdirSync(path.join(dir, "fonts"));
    fs.writeFileSync(path.join(dir, "fonts/outfit-latin-var.woff2"), "font");

    const { urls, version } = collectPrecache(dir);
    expect(urls).toEqual([
      "/",
      "/manifest.webmanifest",
      "/favicon-64.png",
      "/assets/index-abc123.css",
      "/assets/index-abc123.js",
      "/menu/jollof-400.jpg",
      "/menu/placeholder.svg",
      "/fonts/outfit-latin-var.woff2",
    ]);
    expect(version).toMatch(/^[0-9a-f]{12}$/);

    const again = collectPrecache(dir);
    expect(again.version).toBe(version);
    fs.writeFileSync(path.join(dir, "index.html"), "<html>new shell</html>");
    expect(collectPrecache(dir).version).not.toBe(version);

    const sw = renderServiceWorker("const V='__SW_VERSION__';const P=__SW_PRECACHE__;", { version, urls });
    expect(sw).toBe(`const V='${version}';const P=${JSON.stringify(urls)};`);
  });

  it("ships a service worker template that never caches /api and falls back to the cached shell offline", () => {
    const template = fs.readFileSync(path.join(root, "scripts/sw.template.js"), "utf8");
    expect(template).toContain('url.pathname.startsWith("/api/")');
    expect(template).toContain('request.mode === "navigate"');
    expect(template).toContain("skipWaiting");
    expect(template).toContain("clients.claim");
  });

  it("configures the production rewrite as a valid SPA catch-all (destination '/' because cleanUrls is on) and no-caches sw.js", () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
    expect(vercel.cleanUrls).toBe(true);
    expect(vercel.rewrites).toContainEqual({ source: "/(.*)", destination: "/" });
    const swHeaders = vercel.headers.find((h) => h.source === "/sw.js");
    expect(swHeaders.headers).toContainEqual({ key: "Cache-Control", value: "public, max-age=0, must-revalidate" });
  });
});
