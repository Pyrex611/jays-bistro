/* Generated into dist/sw.js by scripts/build-sw.mjs. Bump the content hash there, never edit dist by hand. */
/* global __SW_PRECACHE__ */
const VERSION = "__SW_VERSION__";
const PRECACHE = __SW_PRECACHE__;
const PRECACHE_CACHE = `jb-${VERSION}-precache`;
const ASSET_CACHE = `jb-${VERSION}-assets`;
const IMAGE_CACHE = `jb-${VERSION}-images`;
const FONT_CACHE = `jb-${VERSION}-fonts`;
const MAX_IMAGE_ENTRIES = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PRECACHE_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("jb-") && !key.startsWith(`jb-${VERSION}-`)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
}

async function cacheFirst(request, cacheName, usePrecache = false) {
  if (usePrecache) {
    const pre = await caches.open(PRECACHE_CACHE);
    const hit = await pre.match(request);
    if (hit) return hit;
  }
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
  return response;
}

async function staleWhileRevalidate(request, cacheName, networkRequest = request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(networkRequest)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
      return response;
    })
    .catch(() => cached || Response.error());
  if (cached) return { cached, network };
  return { cached: null, network };
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!url.protocol.startsWith("http")) return;

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(async () => {
          const pre = await caches.open(PRECACHE_CACHE);
          const shell = (await pre.match("/")) || (await pre.match("/index.html"));
          if (shell) return shell;
          return new Response(
            "<!doctype html><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Offline · Jay's Bistro</title><body style='font-family:system-ui;background:#FBF8EE;color:#143219;text-align:center;padding:3rem 1rem'><h1>You're offline</h1><p>Reconnect to load Jay's Bistro.</p></body>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }),
      );
      return;
    }

    if (url.pathname.startsWith("/assets/")) {
      event.respondWith(cacheFirst(request, ASSET_CACHE, true));
      return;
    }

    if (/\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname)) {
      event.respondWith(
        cacheFirst(request, IMAGE_CACHE, true).then((response) => {
          if (response && response.ok) event.waitUntil(trimCache(IMAGE_CACHE, MAX_IMAGE_ENTRIES));
          return response;
        }),
      );
      return;
    }

    event.respondWith(
      staleWhileRevalidate(request, PRECACHE_CACHE).then(async ({ cached, network }) => {
        event.waitUntil(network.catch(() => {}));
        if (cached) return cached;
        try {
          return await network;
        } catch {
          return Response.error();
        }
      }),
    );
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    const corsRequest = new Request(request.url, { mode: "cors", credentials: "omit" });
    event.respondWith(
      staleWhileRevalidate(request, FONT_CACHE, corsRequest).then(async ({ cached, network }) => {
        event.waitUntil(network.catch(() => {}));
        if (cached) return cached;
        try {
          return await network;
        } catch {
          return Response.error();
        }
      }),
    );
  }
});
