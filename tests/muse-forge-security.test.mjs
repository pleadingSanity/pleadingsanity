import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const app = readFileSync(new URL('../muse-forge/app.js', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../muse-forge/sw.js', import.meta.url), 'utf8');

test('Muse Forge persists only non-credential preferences', () => {
  const match = app.match(/function safeCfg\(source\) \{[\s\S]*?\n  \}/);
  assert.ok(match, 'safeCfg allowlist exists');
  const safeCfg = runInNewContext('(' + match[0] + ')', { DEFAULT_CFG: {
    cloudUrl: '', printerIp: '', bridgeHost: '', printerId: 'flashforge-ad5x',
    serialNumber: '', checkCode: '', profile: 'ad5x-pla', demo: false
  }});
  const safe = safeCfg({
    cloudUrl: 'https://worker.example', printerIp: '192.168.1.20',
    bridgeHost: '192.168.1.10:8787', printerId: 'flashforge-ad5x',
    serialNumber: 'PRIVATE-SERIAL', checkCode: 'PRIVATE-CODE',
    profile: 'ad5x-pla', demo: true
  });
  assert.deepEqual({ ...safe }, {
    cloudUrl: 'https://worker.example', printerIp: '192.168.1.20',
    bridgeHost: '192.168.1.10:8787', printerId: 'flashforge-ad5x',
    serialNumber: '', checkCode: '', profile: 'ad5x-pla', demo: false
  });
  assert.match(app, /localStorage\.setItem\(CFG_KEY, JSON\.stringify\(safeCfg\(cfg\)\)\)/);
});

test('legacy stored printer credentials are discarded and the record is rewritten safely', () => {
  assert.match(app, /var safe = safeCfg\(JSON\.parse\(raw\)\)/);
  assert.match(app, /localStorage\.setItem\(CFG_KEY, JSON\.stringify\(safe\)\)/);
  assert.doesNotMatch(app, /localStorage\.setItem\(CFG_KEY, JSON\.stringify\(cfg\)\)/);
});

test('Muse Forge activation deletes only its own previous cache versions', async () => {
  const handlers = {};
  const deleted = [];
  const caches = {
    keys: async () => ['pleading-sanity-static-v125', 'arron-shell-v1', 'muse-forge-v4'],
    delete: async (key) => { deleted.push(key); return true; },
    open: async () => ({ addAll: async () => [] })
  };
  const self = {
    location: { origin: 'https://example.test' },
    registration: { scope: 'https://example.test/muse-forge/' },
    clients: { claim: async () => true },
    addEventListener: (name, fn) => { handlers[name] = fn; },
    skipWaiting: () => true
  };
  runInNewContext(serviceWorker, { self, caches, URL, Promise });
  let activation;
  handlers.activate({ waitUntil: (promise) => { activation = promise; } });
  await activation;
  assert.deepEqual(deleted, ['muse-forge-v4']);
});

test('service worker ignores paths outside its app scope and never uses global cache matching', () => {
  const handlers = {};
  const self = {
    location: { origin: 'https://example.test' },
    registration: { scope: 'https://example.test/muse-forge/' },
    clients: { claim: async () => true },
    addEventListener: (name, fn) => { handlers[name] = fn; },
    skipWaiting: () => true
  };
  runInNewContext(serviceWorker, { self, caches: { open: async () => ({}) }, URL, Promise });
  let responded = false;
  handlers.fetch({
    request: { method: 'GET', url: 'https://example.test/community.html', mode: 'navigate' },
    respondWith: () => { responded = true; }
  });
  assert.equal(responded, false, 'other site routes are outside the Forge worker scope');
  let logoResponded = false;
  handlers.fetch({
    request: { method: 'GET', url: 'https://example.test/assets/images/brand/crying-brain-logo-clear-256.webp', mode: 'no-cors' },
    respondWith: () => { logoResponded = true; }
  });
  assert.equal(logoResponded, true, 'only the explicit existing logo shell asset is allowed outside the app path');
  assert.doesNotMatch(serviceWorker, /\bcaches\.match\s*\(/);
  assert.match(serviceWorker, /cache\.match\(req\)/);
  assert.match(serviceWorker, /var inAppScope = requestUrl\.pathname\.indexOf\(scopeUrl\.pathname\) === 0/);
});
