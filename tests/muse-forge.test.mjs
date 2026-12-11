import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Regression guards for the Muse Forge review (11 Dec 2026). Static checks only:
// no new dependency, no network, no printer.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const app = read('muse-forge/app.js');
const sw = read('muse-forge/sw.js');
const html = read('muse-forge/index.html');
const toml = read('netlify.toml');

test('queue database: the index is made on the object store, never on the database', () => {
  // IDBDatabase has no createIndex(); calling it aborts the upgrade and the
  // offline queue never opens.
  assert.ok(!/req\.result\.createIndex/.test(app), 'createIndex must not be called on req.result');
  assert.ok(/store\.createIndex\('byStatus'/.test(app), 'index created on the store');
});

test('service worker only manages its own caches and same-origin requests', () => {
  assert.ok(/indexOf\('muse-forge-'\) === 0/.test(sw), 'only muse-forge-* caches may be deleted');
  assert.ok(!/keys\.filter\(function \(k\) \{ return k !== CACHE; \}\)/.test(sw), 'must not delete every other cache on the origin');
  assert.ok(/url\.origin !== self\.location\.origin/.test(sw), 'cross-origin requests are not intercepted');
  assert.ok(/mode === 'navigate'/.test(sw), 'home page is only the fallback for page loads');
});

test('photo picker is not forced to the camera', () => {
  assert.ok(!/id="photoInput"[^>]*capture=/.test(html), 'no capture attribute on the photo input');
});

test('speak-to-create can use the microphone (page-level Permissions-Policy)', () => {
  assert.ok(/for = "\/muse-forge\/\*"[\s\S]{0,200}microphone=\(self\)/.test(toml), 'netlify.toml allows the microphone on /muse-forge/*');
});

test('printer sign-in fields exist and the demo button never persists demo mode', () => {
  assert.ok(html.includes('id="printerSerial"') && html.includes('id="printerCode"'), 'serial + check code inputs');
  assert.ok(/id="printerCode" type="password"/.test(html), 'check code is masked');
  const demoBtn = app.slice(app.indexOf("$('demoPrinterBtn')"), app.indexOf("$('toStep2').addEventListener"));
  assert.ok(!/cfg\.demo\s*=\s*true/.test(demoBtn), 'demo button must be session-only');
});

test('the app never claims a print started when it was a demo or only accepted', () => {
  assert.ok(!app.includes("'Sent. Your printer has started printing.'"), 'no unverified "has started printing" claim');
  assert.ok(app.includes('nothing actually printed'), 'demo send says nothing printed');
});

test('cloud address is https-only and the Cloud status never says Ready without one', () => {
  assert.ok(/x\.protocol === 'https:'/.test(app), 'cloud URL must be https');
  assert.ok(!/on \? 'Ready'/.test(app), 'status is not hard-coded Ready');
});

test('crisis footer is present with the exact site wording', () => {
  const crisis = read('prints.html').match(/<footer class="ps-crisis-footer"[\s\S]*?<\/footer>/)[0];
  assert.ok(html.includes(crisis), 'muse-forge footer is identical to the site footer');
});
