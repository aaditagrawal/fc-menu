// Two caches so "Refresh Data" can drop menu data without touching the app
// shell: pages and assets live in STATIC, menu JSON and API answers in DATA.
const STATIC_CACHE = "fc-static-v4";
const DATA_CACHE = "fc-data-v4";
const CACHES = [STATIC_CACHE, DATA_CACHE];
const PRECACHE = ["/", "/favicon.svg", "/icon-192.png", "/icon-512.png", "/manifest.json"];
const ASSET_PRECACHE = ["/favicon.svg", "/icon-192.png", "/icon-512.png", "/manifest.json"];
const BYPASS_ORIGINS = ["https://stat.sys256.com"];

const MENU_DATA_PREFIX = "/data/menu-bundle/";
// The freshness gates: always asked of the network first.
const MENU_INDEXES = ["/data/menu-bundle/manifest.json", "/data/menu-bundle/current.json"];
// Content-hashed build output (Astro) — immutable.
const HASHED_ASSET_PREFIX = "/_astro/";
const HTML_ASSET_RE = /\/_astro\/[^"'\s)>]+/g;
const JS_IMPORT_RE = /(?:from|import\s*\(?)\s*["'](\.\/[^"']+\.js)["']/g;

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

function networkFirst(event, cacheName, key = event.request) {
  const { request } = event;
  return fetch(request)
    .then((response) => cacheResponse(event, cacheName, response, key))
    .catch(async () => (await caches.match(key)) || Response.error());
}

function networkOnlyRefresh(event, cacheName, key) {
  return fetch(event.request).then((response) => cacheResponse(event, cacheName, response, key));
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
 * Cache a page only after every `/_astro/*` asset it references (and any
 * transitive `./*.js` module imports) is in `STATIC_CACHE`. This guarantees
 * an offline launch never pairs a newer build's HTML with missing scripts.
 */
async function stageDocument(response, key) {
  if (!response.ok) return;
  const html = await response.clone().text();
  const cache = await caches.open(STATIC_CACHE);
  const queue = [];
  const seen = new Set();

  const enqueue = (rawUrl, base) => {
    const resolved = new URL(rawUrl, base);
    if (resolved.origin !== self.location.origin) return;
    if (!resolved.pathname.startsWith(HASHED_ASSET_PREFIX)) return;
    if (seen.has(resolved.href)) return;
    seen.add(resolved.href);
    queue.push(resolved.href);
  };

  for (const match of html.match(HTML_ASSET_RE) || []) {
    enqueue(match, self.location.origin);
  }

  while (queue.length > 0) {
    const assetUrl = queue.shift();
    let assetResponse = await caches.match(assetUrl);
    if (!assetResponse) {
      assetResponse = await fetch(assetUrl);
      if (!assetResponse.ok) return;
      await cache.put(assetUrl, assetResponse.clone());
    }
    if (new URL(assetUrl).pathname.endsWith(".js")) {
      const source = await assetResponse.text();
      JS_IMPORT_RE.lastIndex = 0;
      for (
        let match = JS_IMPORT_RE.exec(source);
        match !== null;
        match = JS_IMPORT_RE.exec(source)
      ) {
        enqueue(match[1], assetUrl);
      }
    }
  }

  await cache.put(key, response);
}

/**
 * Pages: stale-while-revalidate. The cached page paints instantly (and works
 * offline); the fresh copy is staged in the background with its build assets
 * before replacing the cached document for next time. Query strings are
 * ignored (`/week/full?id=…` reads its id on the client).
 */
async function navigate(event) {
  const url = new URL(event.request.url);
  const key = url.origin + url.pathname;
  const cached = await caches.match(key);
  if (cached) {
    const refresh = fetch(event.request)
      .then((response) => stageDocument(response, key))
      .catch(() => {});
    event.waitUntil(refresh);
    return cached;
  }
  try {
    const response = await fetch(event.request);
    if (response.ok) {
      event.waitUntil(stageDocument(response.clone(), key).catch(() => {}));
    }
    return response;
  } catch {
    return (await caches.match("/")) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (BYPASS_ORIGINS.includes(url.origin)) return;

  const sameOrigin = url.origin === self.location.origin;

  if (request.mode === "navigate") {
    if (sameOrigin) event.respondWith(navigate(event));
    return;
  }

  // Hard-reset reachability probes must go directly to the network origin.
  if (sameOrigin && url.searchParams.has("_reset")) return;

  // Live API fallback and other cross-origin GETs: fresh when online, the
  // last answer when offline.
  if (!sameOrigin) {
    event.respondWith(networkFirst(event, DATA_CACHE));
    return;
  }

  if (url.pathname.startsWith(MENU_DATA_PREFIX)) {
    // Week files are content-hashed and immutable; the indexes are not.
    if (MENU_INDEXES.includes(url.pathname)) {
      const canonicalKey = url.origin + url.pathname;
      event.respondWith(
        url.searchParams.has("_refresh")
          ? networkOnlyRefresh(event, DATA_CACHE, canonicalKey)
          : networkFirst(event, DATA_CACHE, canonicalKey),
      );
      return;
    }
    event.respondWith(cacheFirst(event, DATA_CACHE));
    return;
  }

  if (url.pathname.startsWith(HASHED_ASSET_PREFIX)) {
    event.respondWith(cacheFirst(event, STATIC_CACHE));
    return;
  }

  const isAsset =
    ASSET_PRECACHE.includes(url.pathname) ||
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
