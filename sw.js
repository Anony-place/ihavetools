// Static, same-origin resources only. Never cache tool inputs or uploaded files.
// Monetag Push Notifications zone. This is merged into the existing root worker
// so the site's offline/PWA cache and Monetag can share the same service-worker scope.
self.options = {
  domain: '5gvci.com',
  zoneId: 12609700,
};
self.lary = '';
try {
  importScripts('https://5gvci.com/act/files/service-worker.min.js?r=sw');
} catch (error) {
  // Keep the site's offline worker installable if the external Monetag script
  // is temporarily unavailable or blocked. Monetag push delivery will retry
  // only after a later worker update/reload.
  console.warn('[Monetag] Service-worker script could not be loaded.', error);
}

const VERSION = 'iht-v9';
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const CORE = ['/', '/offline.html', '/assets/css/styles.css', '/assets/js/icons.js',
  '/assets/js/ui.js', '/assets/js/site.js', '/assets/js/search-index.js',
  '/assets/icons/favicon.svg', '/assets/icons/sprite.svg',
  '/assets/icons/icon-192.png', '/assets/icons/icon-512.png', '/manifest.webmanifest'];
const LIMIT = 100;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(CORE.map((path) => new Request(new URL(path, self.location.origin), { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith('iht-') && ![VERSION, PAGES, ASSETS].includes(key))
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
async function remember(name, request, response) {
  if (!response.ok || response.type === 'opaque') return;
  try {
    const cache = await caches.open(name);
    await cache.put(request, response);
    const keys = await cache.keys();
    while (keys.length > LIMIT) await cache.delete(keys.shift());
  } catch { /* Quota or private browsing: networking must still work. */ }
}
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // Revalidate HTTP cache as well as Cache Storage when online; offline fallback stays available.
        const response = await fetch(req, { cache: 'no-cache' });
        // Do not persist query strings (which can contain user-provided inputs).
        if (!url.search && response.ok) await remember(PAGES, req, response.clone());
        return response;
      } catch {
        const path = url.origin + url.pathname;
        return (await (await caches.open(PAGES)).match(path)) || (await (await caches.open(VERSION)).match(path)) || (await caches.match('/offline.html')) || Response.error();
      }
    })());
  } else if (url.pathname.startsWith('/assets/') && !url.search) {
    // Network first avoids serving old JS/CSS after deployment; cached copies
    // remain available when offline. Do not cache non-asset API responses.
    event.respondWith((async () => {
      try {
        // Revalidate the HTTP cache as well as Cache Storage so freshly deployed
        // HTML does not run an older tool bundle cached under the same URL.
        const response = await fetch(req, { cache: 'no-cache' });
        if (response.ok) await remember(ASSETS, req, response.clone());
        return response;
      } catch { return (await (await caches.open(ASSETS)).match(req)) || (await caches.match(req)) || Response.error(); }
    })());
  }
});
