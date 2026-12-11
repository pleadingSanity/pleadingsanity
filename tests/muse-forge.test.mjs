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

// Added 11 Dec 2026 with the Store / Library / copies work: the fuller app
// that lived in the workspace failed 7 of the 8 guards above, so these lock
// the fixes in place.
const store = JSON.parse(read('muse-forge/store-catalogue.json'));
const printers = JSON.parse(read('muse-forge/printers.json'));

test('free model store: 35 models, every link a direct model page (never a search or tab)', () => {
  assert.equal(store.count, 35, 'store says 35 models');
  assert.equal(store.models.length, 35, 'store holds 35 models');
  const direct = /^(https:\/\/www\.printables\.com\/model\/\d+-[a-z0-9-]+|https:\/\/www\.thingiverse\.com\/thing:\d+|https:\/\/makerworld\.com\/en\/models\/\d+-[a-z0-9-]+|https:\/\/cults3d\.com\/en\/3d-model\/[a-z0-9-]+\/[a-z0-9-]+)$/;
  for (const m of store.models) {
    assert.ok(direct.test(m.url), '#' + m.rank + ' ' + m.name + ' must link straight to its model page: ' + m.url);
  }
  assert.equal(store.commercial_ok_count, store.models.filter((m) => m.commercial_ok).length, 'commercial count matches the flags');
});

test('printer sign-in is actually wired: Find reads the serial + check code', () => {
  assert.ok(app.includes("$('printerSerial')"), 'find reads the serial field');
  assert.ok(app.includes("$('printerCode')"), 'find reads the check-code field');
  assert.ok(!/Leave blank to auto-find/.test(html), 'no auto-find claim — there is no printer scan');
});

test('the app never claims a print started — in the wizard or the library', () => {
  assert.ok(!/has started printing/.test(app), 'no "has started printing" anywhere');
  assert.ok(!/has started "/.test(app), 'no "has started ..." anywhere');
  assert.ok(app.includes('Check the printer screen to confirm it has started'), 'accepted-command wording tells Shane to check the screen');
});

test('copies picker: 1–6 on one plate, capped at 6, on the wizard and on saved prints', () => {
  for (const n of [1, 2, 3, 4, 6]) assert.ok(html.includes('data-copies="' + n + '"'), 'wizard picker has ' + n);
  assert.ok(!html.includes('data-copies="5"'), 'no 5-copy button — choices are 1, 2, 3, 4, 6');
  assert.ok(/Math\.min\(6/.test(app), 'copies are capped at 6');
  assert.ok(app.includes('copies-select'), 'store and library cards have their own copies picker');
});

test('store and library screens exist and the store never hosts files', () => {
  assert.ok(html.includes('id="screen-store"') && html.includes('id="screen-library"'), 'store + library screens');
  assert.ok(html.includes('id="storeList"') && html.includes('id="savedFiles"'), 'store list + saved files');
  assert.ok(app.includes('never hosts the files') || html.includes('never hosts the files'), 'store says it links out, never hosts');
});

test('printer picker lists the AD5X first and never fakes a send for other printers', () => {
  assert.equal(printers.printers.length, 33, '33 printers listed');
  assert.ok(printers.printers.some((p) => p.id === 'flashforge-ad5x'), 'AD5X is listed');
  assert.ok(app.includes('only the Flashforge AD5X family sends from here'), 'honest limit on direct send');
});

test('service worker caches the store, printer list and catalogue for offline use', () => {
  for (const f of ['store-catalogue.json', 'printers.json', 'catalogue.json']) assert.ok(sw.includes("'" + f + "'"), 'sw shell caches ' + f);
});
