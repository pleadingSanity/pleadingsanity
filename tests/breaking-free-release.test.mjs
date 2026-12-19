import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('Breaking Free release page exists with real YouTube embed, no autoplay', () => {
  const html = read('music/breaking-free.html');
  assert.match(html, /data-youtube-id="Pq3lMhSGsS4"/);
  assert.ok(html.includes('https://youtu.be/Pq3lMhSGsS4'));
  assert.doesNotMatch(html, /data-youtube-id=""/);
  assert.doesNotMatch(html, /autoplay=1/);
  assert.match(html, /youtube-nocookie\.com\/embed/);
});

test('Breaking Free page has like/save/share/playlist and AI label', () => {
  const html = read('music/breaking-free.html');
  for (const id of ['bf-like', 'bf-save', 'bf-share', 'bf-playlist']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /AI-assisted/);
  assert.match(html, /42\/50/);
});

test('Breaking Free page crisis footer exact numbers', () => {
  const html = read('music/breaking-free.html');
  for (const n of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247']) {
    assert.ok(html.includes(n), n);
  }
});

test('music and creations pages link the release page', () => {
  const music = read('music/index.html');
  assert.ok(music.includes('/music/breaking-free.html'));
  assert.ok(music.includes('https://youtu.be/Pq3lMhSGsS4'));
  assert.ok(!music.includes('awaiting Shane&rsquo;s score and YouTube upload'));
  assert.ok(read('creations.html').includes('/music/breaking-free.html'));
});
