import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

// Every public page, root and subfolders, except node_modules.
function listHtml(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listHtml(full));
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out;
}

const pages = listHtml(root).map((f) => f.slice(root.length + 1));
// The 4 core numbers every page must carry in its footer, small, tappable.
const CORE = ['999', '116 123', '85258', '111'];
const CORE_LINKS = ['tel:999', 'tel:116123', 'sms:85258', 'tel:111'];

function footerOf(html) {
  // Prefer the <footer class="ps-crisis-footer"> element (the real footer
  // bar at the bottom of the page). The four calm pages (frequencies,
  // meditation, mind-mode, mood-journey) carry the same bar as a
  // <div class="ps-crisis-footer"> instead — accept that form too.
  // (games.html also has a mid-page <div class="ps-crisis-footer"> in the
  // hub; the footer element is the one that counts.)
  let i = html.indexOf('<footer class="ps-crisis-footer"');
  let closeTag = '</footer>';
  if (i < 0) {
    i = html.indexOf('<div class="ps-crisis-footer"');
    closeTag = '</div>';
  }
  assert.ok(i >= 0, 'page has a ps-crisis-footer');
  const j = html.indexOf(closeTag, i);
  assert.ok(j > i, 'ps-crisis-footer closes');
  return html.slice(i, j);
}

test('crisis numbers live in the footer, small, on every page', () => {
  assert.ok(pages.length > 80, `expected 80+ pages, got ${pages.length}`);
  for (const p of pages) {
    const html = read(p);
    const footer = footerOf(html);
    for (const n of CORE) assert.ok(footer.includes(n), `${p}: footer missing ${n}`);
    for (const href of CORE_LINKS) assert.ok(footer.includes(href), `${p}: footer missing ${href}`);
  }
});

test('homepage hero carries no crisis numbers — only a small link, numbers are in the footer', () => {
  const html = read('index.html');
  const before = html.slice(0, html.indexOf('ps-crisis-footer'));
  assert.ok(!before.includes('116 123'), 'no Samaritans number above the footer');
  assert.ok(!before.includes('85258'), 'no SHOUT number above the footer');
  assert.ok(!before.includes('tel:999'), 'no 999 tel link above the footer');
  assert.ok(!before.includes('tel:116123'), 'no Samaritans tel link above the footer');
  // The small links to the full help page stay.
  assert.match(before, /href="\/crisis\.html"/);
});

test('arron top block is one small link, no crisis numbers — the numbers are in the footer', () => {
  const html = read('arron.html');
  const m = html.match(/<p class="arron-crisis"[^>]*>([\s\S]*?)<\/p>/);
  assert.ok(m, 'arron-crisis line present');
  assert.ok(!m[1].includes('116 123') && !m[1].includes('85258') && !m[1].includes('tel:'),
    'arron top block has no numbers');
  assert.match(m[1], /href="\/crisis\.html"/);
  const footer = footerOf(html);
  for (const n of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247']) {
    assert.ok(footer.includes(n), `arron footer missing ${n}`);
  }
});

test('crisis.html stays the full help page — all six numbers, first', () => {
  const html = read('crisis.html');
  const numbersAt = html.indexOf('116 123');
  const essayAt = html.indexOf('The first loss is loneliness');
  assert.ok(numbersAt > 0 && essayAt > numbersAt, 'numbers come before the essay on crisis.html');
  for (const n of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247']) {
    assert.ok(html.includes(n), `crisis.html missing ${n}`);
  }
});
