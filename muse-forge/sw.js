/* Muse Forge service worker — cache only this app's shell, within this app's scope.
   CacheStorage is shared by every PWA on the origin, so cleanup must stay
   inside the muse-forge namespace. User data is never cached here. */
var CACHE = 'muse-forge-v3';
var CACHE_PREFIX = 'muse-forge-';
var SHELL = ['index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon.svg'];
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
      return Promise.all(keys
        .filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var requestUrl = new URL(e.request.url);
  var scopeUrl = new URL(self.registration.scope);
  if (requestUrl.origin !== scopeUrl.origin || requestUrl.pathname.indexOf(scopeUrl.pathname) !== 0) return;
  var relativePath = requestUrl.pathname.slice(scopeUrl.pathname.length);
  if (SHELL.indexOf(relativePath) === -1) return;

  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(e.request).then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            cache.put(e.request, res.clone()).catch(function () {});
          }
          return res;
        }).catch(function () { return cache.match(APP_HOME); });
      });
    })
  );
});
