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
var CACHE = 'muse-forge-v4';
var SHELL = ['index.html', 'styles.css', 'app.js', 'catalogue.json', 'printers.json', 'store-catalogue.json', 'manifest.webmanifest', 'icon.svg', '/assets/images/brand/crying-brain-logo-clear-256.webp', '/assets/images/brand/crying-brain-logo-512.webp'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('muse-forge-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        return req.mode === 'navigate' ? caches.match('index.html') : Response.error();
      });
    })
  );
});
