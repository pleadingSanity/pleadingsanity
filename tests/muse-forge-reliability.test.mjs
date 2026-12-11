import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const app = readFileSync(new URL('../muse-forge/app.js', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../muse-forge/sw.js', import.meta.url), 'utf8');

test('Muse Forge IndexedDB upgrade creates the queue store before its index', () => {
  assert.match(app, /indexedDB\.open\(DB,\s*2\)/);
  const match = app.match(/req\.onupgradeneeded\s*=\s*function\s*\(\)\s*\{([\s\S]*?)\n\s*\};/);
  assert.ok(match, 'queue database upgrade handler exists');
  const upgrade = match[1];
  assert.ok(upgrade.indexOf('createObjectStore') !== -1, 'queue object store is created');
  assert.ok(upgrade.indexOf('store.createIndex') > upgrade.indexOf('createObjectStore'), 'index is created on the object store after creation');
  assert.doesNotMatch(upgrade, /req\.result\.createIndex/, 'IDBDatabase must not be used as an object store');
});

test('Muse Forge config never persists printer LAN credentials', () => {
  const match = app.match(/function saveCfg\s*\(\)\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(match, 'saveCfg exists');
  assert.match(match[1], /JSON\.stringify\(\{/);
  assert.match(match[1], /cloudUrl:\s*cfg\.cloudUrl/);
  assert.match(match[1], /printerIp:\s*cfg\.printerIp/);
  assert.doesNotMatch(match[1], /serialNumber|checkCode|JSON\.stringify\(cfg\)/);
});

test('service-worker activation deletes only old Muse Forge caches', async () => {
  const handlers = {};
  const deleted = [];
  const cacheStorage = {
    keys: async () => ['pleading-sanity-static-v124', 'pleading-sanity-dynamic-v19', 'muse-forge-v2', 'arron-shell-v1'],
    delete: async (key) => { deleted.push(key); return true; },
    open: async () => ({ addAll: async () => [], match: async () => null, put: async () => true })
  };
  const self = {
    registration: { scope: 'https://example.test/muse-forge/' },
    clients: { claim: async () => true },
    addEventListener: (name, fn) => { handlers[name] = fn; },
    skipWaiting: () => true
  };
  runInNewContext(serviceWorker, { self, caches: cacheStorage, URL, Promise, fetch: async () => ({ ok: true, type: 'basic', clone() { return this; } }) });
  let activation;
  handlers.activate({ waitUntil: (promise) => { activation = promise; } });
  await activation;
  assert.deepEqual(deleted, ['muse-forge-v2']);
});

test('service worker does not globally match caches or intercept paths outside its app scope', () => {
  assert.doesNotMatch(serviceWorker, /\bcaches\.match\s*\(/);
  assert.match(serviceWorker, /cache\.match\(e\.request\)/);
  assert.match(serviceWorker, /requestUrl\.origin !== scopeUrl\.origin/);
  assert.match(serviceWorker, /requestUrl\.pathname\.indexOf\(scopeUrl\.pathname\) !== 0/);
});
