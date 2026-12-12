/* Muse Forge service worker — cache the app shell so it opens offline.
   The queue (IndexedDB) holds jobs and messages durably; the service
   worker only caches the app itself. No data leaves the phone except
   through the cloud worker the owner sets.

   Rules this file keeps (review 11 Dec 2026):
   - It only ever touches caches named "muse-forge-*". Caches are shared by
     the whole origin, so it must never delete the main site's caches.
   - It only handles same-origin GETs. Cross-origin requests (the image
     service, the cloud worker, the printer) go straight to the network and
     are never stored.
   - Network first, cache as the offline fallback, so a new release reaches
     people without waiting for a cache name to change. Only OK responses are
     stored, and the home page is only used as the fallback for page loads. */
var CACHE = 'muse-forge-v5';
var CACHE_PREFIX = 'muse-forge-';
var SHELL = ['index.html', 'styles.css', 'app.js', 'catalogue.json', 'printers.json', 'store-catalogue.json', 'manifest.webmanifest', 'icon.svg', '/assets/images/brand/crying-brain-logo-clear-256.webp', '/assets/images/brand/crying-brain-logo-512.webp'];
var APP_HOME = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var requestUrl = new URL(req.url);
  var scopeUrl = new URL(self.registration.scope);
  if (requestUrl.origin !== scopeUrl.origin) return;
  var inAppScope = requestUrl.pathname.indexOf(scopeUrl.pathname) === 0;
  var relativePath = inAppScope ? requestUrl.pathname.slice(scopeUrl.pathname.length) : requestUrl.pathname;
  if (relativePath === '') relativePath = 'index.html';
  // The two existing crying-brain logo files are explicit same-origin shell
  // assets outside /muse-forge/; allow only those exact paths, not other pages.
  if (!inAppScope && SHELL.indexOf(relativePath) === -1) return;
  if (SHELL.indexOf(relativePath) === -1) return;

  // Cache lookups stay inside Muse Forge's own named cache. CacheStorage is
  // shared by every app on this origin; never use origin-wide cache matching.
  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          cache.put(req, res.clone()).catch(function () {});
        }
        return res;
      }).catch(function () {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return req.mode === 'navigate' ? cache.match(APP_HOME) : Response.error();
        });
      });
    })
  );
});
