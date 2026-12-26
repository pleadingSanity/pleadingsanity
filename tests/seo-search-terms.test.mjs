import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('sitemap is well-formed, current, indexable only', () => {
  const xml = read('sitemap.xml');
  assert.ok(!/<url>\s*<url>/.test(xml), 'no nested url elements');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 70, `expected 70+ urls, got ${locs.length}`);
  assert.equal(new Set(locs).size, locs.length, 'no duplicate urls');
  for (const bad of ['creator-prints', 'insights.html', 'admin.html', 'login.html'])
    assert.ok(!xml.includes(bad), `sitemap excludes ${bad}`);
  assert.ok(xml.includes('https://pleadingsanity.co.uk/music/breaking-free.html'));
});

test('search words people type are in titles, descriptions, keywords, schema', () => {
  const home = read('index.html');
  for (const term of ['Pleading Sanity', 'Pleading Socially', 'ShanAi', 'Sana Vale', 'free mental health sanctuary UK', 'check your mate'])
    assert.ok(home.includes(term), `homepage missing ${term}`);
  const music = read('music/index.html');
  for (const term of ['Big Men Can Cry', 'Pink Blush Crazy Hook', 'Christmas Lights On Till Midnight', 'MusicPlaylist', 'PLMlGy7VeVNek'])
    assert.ok(music.includes(term), `music missing ${term}`);
  assert.ok(read('podcast/index.html').includes('PodcastSeries'));
  assert.ok(read('robots.txt').includes('Sitemap: https://pleadingsanity.co.uk/sitemap.xml'));
});

test('crisis numbers exact in footer, none in homepage head', () => {
  const home = read('index.html');
  const head = home.slice(0, home.indexOf('</head>'));
  assert.ok(!head.includes('116 123') && !head.includes('85258'));
  for (const n of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247'])
    assert.ok(home.includes(n), `homepage missing ${n}`);
});
