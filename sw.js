// ==============================================================
//  PLEADING SANITY — PWA SERVICE WORKER v4.0
// Offline crisis support • All pages & games cached • Smart updates
// Evolution Not Erasure • One Source • One Consciousness • One Family
// ==============================================================

const VERSION = '5.13.8'; // v5.13.8: precache mobile-a11y-polish.css + plain-messages.js (Gemini 11 Dec 2026). v5.13.7: consolidated PR — precache new theme/playlist/space files.
const STATIC_CACHE = 'pleading-sanity-static-v125'; // v125: + mobile-a11y-polish.css + plain-messages.js. v124: consolidated PR precache.

const DYNAMIC_CACHE = 'pleading-sanity-dynamic-v19';
// Runtime cache stays small on phones: oldest entries go first past this many.
const DYNAMIC_LIMIT = 180;

function putDynamic(request, response) {
    // Never store a partial (206) response: a cached 206 served to a plain
    // request (or a cached full 200 served to a Range request) breaks
    // audio/video seeking and stalls playback on repeat visits.
    if (response && response.status === 206) return Promise.resolve();
    return caches.open(DYNAMIC_CACHE).then(cache => cache.put(request, response).then(() => cache.keys()).then(keys => {
        if (keys.length <= DYNAMIC_LIMIT) return;
        return Promise.all(keys.slice(0, keys.length - DYNAMIC_LIMIT).map(k => cache.delete(k)));
    })).catch(err => {
        console.error('SW: cache put failed', err);
    });
}
const OFFLINE_URL = '/offline.html';

// 502/503/504 from the host (an outage or a paused account) is treated like a
// dropped signal: show the saved copy instead of the host's error page.
// The error itself is never cached.
const hostDown = response => response.status >= 500;

// Profile, member, journal and account pages hold personal data.
// Always from the network. Never written into either cache.
const PRIVATE_PAGES = [
    '/profile.html',
    '/member.html',
    '/journal-vault.html',
    '/journal-vault-viewer.html',
    '/notes.html',
    '/login.html',
    '/signup.html',
    '/reset-password.html',
    '/settings.html',
    '/onboarding.html',
    '/admin.html',
    '/owner.html',
    '/post.html',
    '/community.html',
    '/sanctuary.html',
    '/write.html'
];

function isPrivatePath(pathname) {
    const bare = pathname.replace(/\/$/, '') || '/';
    if (bare.startsWith('/@')) return true;
    if (bare === '/journal' || bare.startsWith('/journal/') || bare.startsWith('/journal.')) return true;
    if (/(^|\/)(profile|member|account)(\/|$|\.)/.test(bare)) return true;
    const page = bare.endsWith('.html') ? bare : `${bare}.html`;
    return PRIVATE_PAGES.includes(page) || PRIVATE_PAGES.includes(bare);
}

// ========================================
//  PRECACHE — every page, style & script the site needs offline
// ========================================
const PRECACHE_URLS = [
    '/css/ai-family.css',
    '/js/ai-family-intro.js',
    '/css/games-phone.css',
    '/js/progress-merge.js',
    '/js/game-scores.js',
    '/css/ps-game-art.css',
  '/css/ps-themes.css',
  '/css/ps-buff.css',
  '/css/ps-space-journey.css',
  '/js/ps-user-playlists.js',
  '/js/ps-profile-playlist.js',
  '/js/ps-autofollow.js',
  '/js/ps-parallax.js',
  '/js/ps-scroll-polish.js',
    '/assets/games/characters/blinky-128.webp',
    '/assets/games/characters/blinky-v2.webp',
    '/assets/games/characters/bruno-128.webp',
    '/assets/games/characters/bruno-v2.webp',
    '/assets/games/characters/max-128.webp',
    '/assets/games/characters/max-v2.webp',
    '/assets/games/characters/mia-128.webp',
    '/assets/games/characters/mia-v2.webp',
    '/assets/games/characters/nova-128.webp',
    '/assets/games/characters/nova-v2.webp',
    '/assets/games/characters/ollie-128.webp',
    '/assets/games/characters/ollie-v2.webp',
    '/assets/games/characters/pip-128.webp',
    '/assets/games/characters/pip-v2.webp',
    '/assets/games/characters/zara-128.webp',
    '/assets/games/characters/zara-v2.webp',
    '/assets/games/worlds/aurora-lakes-v2.webp',
    '/assets/games/worlds/forest-tavern-v2.webp',

    '/',
    '/about.html',
    '/ai-ecosystem.html',
    '/ai-family.html',
    '/ai-stories.html',
    '/ai-studio.html',
    '/arron.html',
    '/arron-app.html',
    '/community-dashboard.html',
    '/cosmic-focus.html',
    '/crisis.html',
    '/tools.html',
    '/feed.html',
    '/frequencies.html',
    '/games.html',
    '/finance.html',
    '/manifest-finance.json',
    '/css/finance.css',
    '/css/finance-promo.css',
    '/js/finance.js',
    '/js/finance-engine.js',
    '/assets/images/finance/sane-finance-mark.svg',
    '/app.html',
    '/sanity-solitaire.html',
    '/shed-card-game.html',
    '/css/shed-utilities.css',
    '/poker.html',
    '/circle.html',
    '/index.html',
    '/kids.html',
    '/meditation.html',
    '/memory-ocean.html',
    '/movement.html',
    '/new-gen-bible.html',
    '/number-nebula.html',
    '/offline.html',
    '/css/mobile-a11y-polish.css',
    '/js/plain-messages.js',
    '/pattern-galaxy.html',
    '/quote-wall.html',
    '/rhythm-resonance.html',
    '/sanityhub.html',
    '/shop.html',
    '/stardust-dash.html',
    '/videos.html',
    '/creations.html',
    '/blueprint.html',
    '/wisdom.html',
    '/mind-mode.html',
    '/cosmic-connect.html',
    '/truth-tag.html',
    '/mood-journey.html',
    '/manifest.json',
    '/manifest-arron.json',
    '/css/styles.css',
    '/css/animations.css',
    '/css/accessibility.css',
    '/css/mobile-responsive.css',
    '/css/site.css',
    '/css/arron.css',
    '/css/arron-styles.css',
    '/css/social.css',
    '/css/ai-studio.css',
    '/css/cosmic-scroll.css',
    '/css/ai-family.css',
    '/css/sanctuary.css',
    '/css/app-library.css',
    '/css/app-hub.css',
    '/js/app-hub.js',
    '/css/games-sanctuary.css',
    '/css/space.css',
    '/assets/theme/game-icons.jpg',
    '/assets/theme/solitaire-board.jpg',
    '/assets/theme/games-board.jpg',
    '/assets/images/brand/meme-tea.jpg',
    '/assets/images/brand/meme-list.jpg',
    '/assets/images/brand/home-rise-sea.jpg',
    '/assets/images/brand/home-city-brain.jpg',
    '/assets/theme/icons/sanity-solitaire.webp',
    '/assets/theme/icons/cosmic-focus.webp',
    '/assets/theme/icons/number-nebula.webp',
    '/assets/theme/icons/pattern-galaxy.webp',
    '/assets/theme/icons/memory-ocean.webp',
    '/assets/theme/icons/rhythm-resonance.webp',
    '/assets/theme/icons/stardust-dash.webp',
    '/assets/theme/icons/healing-hz.webp',
    '/assets/theme/hz/174.jpg',
    '/assets/theme/hz/285.jpg',
    '/assets/theme/hz/432.jpg',
    '/assets/theme/hz/528.jpg',
    '/assets/theme/hz/741.jpg',
    '/assets/theme/hz/963.jpg',
    '/assets/theme/icons/sanity-stories.webp',
    '/assets/theme/icons/mind-mode.webp',
    '/assets/theme/icons/cosmic-connect.webp',
    '/assets/theme/icons/truth-tag.webp',
    '/assets/theme/icons/mood-journey.webp',
    '/assets/theme/suits/heart.jpg',
    '/assets/theme/suits/spade.jpg',
    '/assets/theme/suits/club.jpg',
    '/assets/theme/suits/diamond.jpg',
    '/css/games-sky.css',
    '/css/games-scroll.css',
    '/js/site.js',
    '/js/ps-splash.js',
    '/assets/images/brand/crying-brain-logo-clear-256.webp',
    '/assets/images/brand/crying-brain-logo-clear-512.webp',
    '/js/crisis-phrases.js',
    '/js/arron-companion.js',
    '/js/arron-core.js',
    '/js/auth.js',
    '/js/social.js',
    '/js/ai-studio.js',
    '/js/profile-form.js',
    '/js/progress.js',
    '/js/creations.js',
    '/js/blueprint.js',
    '/js/wisdom.js',
    '/js/mind-mode.js',
    '/js/cosmic-connect.js',
    '/js/truth-tag.js',
    '/js/mood-journey.js',
    '/js/vendor/netlify-identity.js',
    '/js/games.js',
    '/js/game-campaign.js',
    '/js/spider-solitaire.js',
    '/assets/games/worlds/ocean.svg',
    '/assets/games/worlds/nebula.svg',
    '/assets/games/worlds/summit.svg',
    '/assets/games/worlds/shores.svg',
    '/assets/games/worlds/moon.svg',
    '/assets/games/worlds/asteroid.svg',
    '/assets/games/worlds/solar.svg',
    '/js/games-discovery.js',
    '/js/house-voice.js',
    '/js/stardust-dash.js',
    '/js/mindmode.js',
    '/js/scrollFeed.js',
    '/js/video-feed.js',
    '/js/cosmic-scroll.js',
    '/js/ai-stories.js',
    '/js/oauth.js',
    '/js/arron-speak.js',
    '/js/guest-progress.js',
    '/js/holdem-eval.js',
    '/js/offline-note.js',
    '/js/ps-music.js',
    '/css/card-polish.css',
    '/content/content_feed.json',
    '/arron-knowledge.json',
    '/assets/logo.svg',
    '/assets/images/brand/crying-brain-logo-512.webp',
    '/assets/favicon.svg',
    '/assets/favicon.ico',
    '/assets/icons/icon-192x192.png',
    '/assets/icons/icon-512x512.png',
    '/assets/icons/icon-72x72.png',
    '/assets/icons/icon-96x96.png',
    '/assets/icons/icon-maskable-192x192.png',
    '/assets/icons/icon-maskable-512x512.png',
    '/assets/icons/icon.svg',
    '/assets/apple-touch-icon.png'
];

// ========================================
//  INSTALL — cache each file individually so one miss never breaks install
// ========================================
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then(cache => Promise.all(
                PRECACHE_URLS.map(url => cache.add(url).catch(err => console.error('SW: precache skipped', url, err)))
            ))
            .then(() => self.skipWaiting())
    );
});

// ========================================
//  ACTIVATE — clear old caches (only our own; Arron's sw-arron.js keeps its cache)
// ========================================
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(names => Promise.all(
                names.filter(n => n.startsWith('pleading-sanity-') && n !== STATIC_CACHE && n !== DYNAMIC_CACHE).map(n => caches.delete(n))
            ))
            .then(() => self.registration.navigationPreload && self.registration.navigationPreload.enable().catch(err => console.error('SW: navigation preload failed', err)))
            .then(() => self.clients.claim())
    );
});

// ========================================
//  FETCH
// Pages → network first, cached copy or offline page when offline or the host errors (5xx)
// Member pages → network only, offline page when offline or the host errors (5xx)
// Scripts, styles & JSON → network first, cached copy when offline
// Images & audio → cache first, refreshed in the background
// APIs & third parties → straight to network
// ========================================
self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname === '/.netlify/scripts/hud') {
        event.respondWith(new Response('', { status: 200, headers: { 'Content-Type': 'application/javascript; charset=utf-8' } }));
        return;
    }
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;

    // Range requests (audio/video seeking) bypass the cache entirely: a
    // cached full 200 answered to a Range request breaks seeking.
    if (request.headers.get('range')) {
        event.respondWith(fetch(request).catch(err => {
            console.error('SW: range fetch failed', url.pathname, err);
            throw err;
        }));
        return;
    }

    // Profile, member, journal, account: network only. Never stored.
    // Offline, the sanctuary page is /offline.html — not a cached copy of someone's private page.
    if (isPrivatePath(url.pathname)) {
        if (request.mode === 'navigate') {
            // Never a cached copy of a private page: the offline page, with its support lines, instead
            event.respondWith(
                Promise.resolve(event.preloadResponse)
                    .then(preloaded => preloaded || fetch(request))
                    .then(async response => (hostDown(response) && (await caches.match(OFFLINE_URL))) || response)
                    .catch(err => {
                        console.error('SW: private navigation failed', url.pathname, err);
                        return caches.match(OFFLINE_URL);
                    })
            );
        }
        return;
    }

    if (request.mode === 'navigate') {
        event.respondWith(
            Promise.resolve(event.preloadResponse)
                .then(preloaded => preloaded || fetch(request))
                .then(async response => {
                    if (hostDown(response)) {
                        return (await caches.match(request, { ignoreSearch: true })) ||
                            (await caches.match(OFFLINE_URL)) || response;
                    }
                    if (!response.ok) return response;
                    const type = response.headers.get('content-type') || '';
                    if (!type.includes('text/html')) return response;
                    return response.text().then(html => {
                        const cleaned = html.replace(/<script\b[^>]*src=["']\/\.netlify\/scripts\/hud[^"']*["'][^>]*>\s*<\/script>/gi, '');
                        const headers = new Headers(response.headers);
                        headers.delete('content-length');
                        const clean = new Response(cleaned, { status: response.status, statusText: response.statusText, headers });
                        const copy = clean.clone();
                        putDynamic(request, copy);
                        return clean;
                    });
                })
                .catch(async err => {
                    console.error('SW: navigation failed', url.pathname, err);
                    return (await caches.match(request, { ignoreSearch: true })) ||
                        (await caches.match(OFFLINE_URL)) ||
                        fetch(request);
                })
        );
        return;
    }

    // Code and data → network first so a fresh page never runs stale scripts
    if (/\.(?:js|css|json)$/.test(url.pathname)) {
        event.respondWith(
            fetch(request)
                .then(async response => {
                    if (response.ok) {
                        const copy = response.clone();
                        putDynamic(request, copy);
                    }
                    return (hostDown(response) && (await caches.match(request))) || response;
                })
                .catch(async err => {
                    console.error('SW: asset fetch failed', url.pathname, err);
                    const cached = await caches.match(request).catch(cacheErr => {
                        console.error('SW: cache match failed', url.pathname, cacheErr);
                        return undefined;
                    });
                    if (cached) return cached;
                    return fetch(request);
                })
        );
        return;
    }

    // Images, icons, audio → cache first, refreshed in the background.
    // A cache miss or a cache error falls through to the network.
    event.respondWith((async () => {
        let cached = null;
        try {
            cached = await caches.match(request);
        } catch (err) {
            console.error('SW: cache match failed', url.pathname, err);
        }
        if (cached) {
            event.waitUntil(fetch(request).then(response => {
                if (response && response.ok && response.status !== 206) return putDynamic(request, response.clone());
            }).catch(err => console.error('SW: background refresh failed', url.pathname, err)));
            return cached;
        }
        try {
            const response = await fetch(request);
            if (response && response.ok && response.status !== 206) putDynamic(request, response.clone());
            return response;
        } catch (err) {
            console.error('SW: media fetch failed', url.pathname, err);
            return fetch(request);
        }
    })());
});

// ========================================
//  BACKGROUND SYNC — Journal Backup
// ========================================
self.addEventListener('sync', event => {
    if (event.tag === 'journal-backup') {
        event.waitUntil(backupJournalVault());
    }
});

async function backupJournalVault() {
    try {
        const allClients = await self.clients.matchAll();
        allClients.forEach(client => {
            client.postMessage({
                type: 'BACKUP_JOURNAL',
                timestamp: new Date().toISOString(),
                status: 'syncing'
            });
        });
        console.log('SW: Journal backup synced');
    } catch (error) {
        console.error('SW: Journal backup failed:', error);
    }
}

// ========================================
//  PUSH NOTIFICATIONS — Cosmic Alerts
// ========================================
self.addEventListener('push', event => {
    if (!event.data) return;
    
    const data = event.data.json();
    const options = {
        body: data.body || 'New cosmic inspiration awaits you',
        icon: '/assets/icons/icon-192x192.png',
        badge: '/assets/icons/icon-96x96.png',
        vibrate: [100, 50, 100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: data.primaryKey || 1,
            url: data.url || '/'
        },
        actions: [
            { action: 'explore', title: 'Open' },
            { action: 'dismiss', title: 'Later' }
        ],
        requireInteraction: true
    };
    
    event.waitUntil(
        self.registration.showNotification(data.title || 'Pleading Sanity', options)
    );
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    
    if (event.action === 'explore' || !event.action) {
        event.waitUntil(
            clients.openWindow(event.notification.data?.url || '/')
        );
    }
});

// ========================================
//  MESSAGING — Client  SW Communication
// ========================================
self.addEventListener('message', event => {
    const { data } = event;
    
    if (data?.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (data?.type === 'GET_VERSION' && event.ports?.[0]) {
        event.ports[0].postMessage({
            version: VERSION,
            cacheName: STATIC_CACHE,
            gamesCached: 5,
            status: 'active',
            timestamp: new Date().toISOString()
        });
    }
    
    if (data?.type === 'CLEAR_CACHES') {
        event.waitUntil(
            caches.keys().then(names => Promise.all(names.map(n => caches.delete(n))))
        );
    }
});
