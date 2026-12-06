// Two caches so "Refresh Data" can drop menu data without touching the app
// shell: pages and assets live in STATIC, menu JSON and API answers in DATA.
const STATIC_CACHE = "fc-static-v4";
const DATA_CACHE = "fc-data-v4";
const CACHES = [STATIC_CACHE, DATA_CACHE];
const PRECACHE = ["/", "/favicon.svg", "/icon-192.png", "/icon-512.png", "/manifest.json"];

const MENU_DATA_PREFIX = "/data/menu-bundle/";
// The freshness gates: always asked of the network first.
const MENU_INDEXES = ["/data/menu-bundle/manifest.json", "/data/menu-bundle/current.json"];
// Content-hashed build output (Astro) — immutable.
const HASHED_ASSET_PREFIX = "/_astro/";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Also clears the previous app's single "fc-menu-v3" cache.
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !CACHES.includes(key)).map((key) => caches.delete(key))),
      ),
  );
  self.clients.claim();
});

async function putInCache(cacheName, request, response) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
}

function cacheResponse(event, cacheName, response, key = event.request) {
  if (response.ok) {
    // A quota/storage error must not discard a successful network response.
    event.waitUntil(putInCache(cacheName, key, response.clone()).catch(() => {}));
  }
  return response;
}

function networkFirst(event, cacheName) {
  const { request } = event;
  return fetch(request)
    .then((response) => cacheResponse(event, cacheName, response))
    .catch(async () => (await caches.match(request)) || Response.error());
}

function cacheFirst(event, cacheName) {
  const { request } = event;
  return caches
    .match(request)
    .then(
      (cached) =>
        cached || fetch(request).then((response) => cacheResponse(event, cacheName, response)),
    );
}

function staleWhileRevalidate(event, cacheName, cached, key = event.request) {
  const refresh = fetch(event.request)
    .then((response) => cacheResponse(event, cacheName, response, key))
    .catch(() => cached || Response.error());
  event.waitUntil(refresh.then(() => {}));
  return cached || refresh;
}

/**
 * Pages: stale-while-revalidate. The cached page paints instantly (and works
 * offline); the fresh copy is fetched in the background for next time. Menu
 * data on the page is re-checked by the page itself against `current.json`,
 * so a cached page never shows a stale week for long. Query strings are
 * ignored (`/week/full?id=…` reads its id on the client).
 */
async function navigate(event) {
  const url = new URL(event.request.url);
  const key = url.origin + url.pathname;
  const cached = await caches.match(key);
  if (cached) return staleWhileRevalidate(event, STATIC_CACHE, cached, key);
  try {
    return cacheResponse(event, STATIC_CACHE, await fetch(event.request), key);
  } catch {
    return (await caches.match("/")) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (request.mode === "navigate") {
    if (sameOrigin) event.respondWith(navigate(event));
    return;
  }

  // Live API fallback and other cross-origin GETs: fresh when online, the
  // last answer when offline.
  if (!sameOrigin) {
    event.respondWith(networkFirst(event, DATA_CACHE));
    return;
  }

  if (url.pathname.startsWith(MENU_DATA_PREFIX)) {
    // Week files are content-hashed and immutable; the indexes are not.
    event.respondWith(
      MENU_INDEXES.includes(url.pathname)
        ? networkFirst(event, DATA_CACHE)
        : cacheFirst(event, DATA_CACHE),
    );
    return;
  }

  if (url.pathname.startsWith(HASHED_ASSET_PREFIX)) {
    event.respondWith(cacheFirst(event, STATIC_CACHE));
    return;
  }

  const isAsset =
    PRECACHE.includes(url.pathname) ||
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "image" ||
    request.destination === "font";
  if (!isAsset) return;

  // Mutable assets such as icons serve from cache and refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => staleWhileRevalidate(event, STATIC_CACHE, cached)),
  );
});
