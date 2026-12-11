// AI Law of Good: design, honesty, privacy and crisis-visual guards.
// This does not enforce the Law over external systems; it keeps this lane honest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('Law source: 12 rules, approved marker, exact crisis digits, no secret placeholders', () => {
  const law = read('AI_LAW_OF_GOOD.md');
  assert.equal((law.match(/^### \d+\./gm) || []).length, 12);
  assert.match(law, /APPROVED by Shane Cooper/i);
  for (const number of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247']) {
    assert.ok(law.includes(number), `missing ${number}`);
  }
  for (const forbidden of ['ghp_', 'github_pat_', 'sk-', 'AIza', 'xai-', '0e35a229', '192.168.0.240', '12345678']) {
    assert.doesNotMatch(law, new RegExp(escapeRegExp(forbidden), 'g'));
  }
});

test('independent review frames the Law as an invitation, not control, and records no assumed reply', () => {
  const review = read('docs/AI-LAW-OF-GOOD-INDEPENDENT-REVIEW.md');
  assert.match(review, /invitation, not a claim of control/i);
  assert.match(review, /No response should be assumed/i);
  assert.match(review, /no such universal access or authority/i);
});

test('design brief records accepted principles, safety boundaries, honest statuses and privacy rules', () => {
  const brief = read('docs/AI-LAW-DESIGN-BRIEF-20261211.md');
  for (const phrase of [
    'prevent harm',
    'No invented live answer',
    'local-only',
    'crisis',
    'least privilege',
    'Not set up yet',
    'Demo printer',
    'Contrast',
    'Shane merges'
  ]) {
    assert.ok(brief.toLowerCase().includes(phrase.toLowerCase()), phrase);
  }
});

function channel(value) {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test('16 member themes have unique ids, three colours, readable accent contrast and no autoplay', () => {
  const space = read('js/ps-space.js');
  const block = space.match(/var THEMES = \[([\s\S]*?)\n  \];/)[1];
  const themes = [...block.matchAll(/id: '([^']+)', name: '([^']+)', s: \[([^\]]+)\]/g)]
    .map((match) => ({ id: match[1], name: match[2], colors: match[3].match(/#[0-9A-Fa-f]{6}/g) || [] }));

  assert.equal(themes.length, 16);
  assert.equal(new Set(themes.map((theme) => theme.id)).size, 16);
  assert.equal(new Set(themes.map((theme) => theme.name)).size, 16);
  for (const theme of themes) {
    assert.equal(theme.colors.length, 3, theme.id);
    assert.ok(contrast(theme.colors[2], theme.colors[1]) >= 4.5, `${theme.id} accent/panel contrast`);
    assert.ok(contrast(theme.colors[2], theme.colors[0]) >= 4.5, `${theme.id} accent/base contrast`);
  }
  assert.match(space, /Nothing autoplays/i);
  assert.doesNotMatch(space, /\.autoplay\s*=\s*true/i);
  assert.doesNotMatch(space, /<(?:audio|video)\b[^>]*\bautoplay\b/i);
  assert.doesNotMatch(space, /fetch\(\s*['"]https?:/i);
  assert.match(read('css/ps-space.css'), /prefers-reduced-motion/);
});

test('crisis digits remain present in theme, music and Forge surfaces; theme code cannot call a remote host', () => {
  for (const page of ['my-space.html', 'music/index.html', 'muse-forge/index.html']) {
    const html = read(page);
    for (const number of ['999', '116123', '85258', '111']) {
      assert.ok(html.includes(number), `${page} missing ${number}`);
    }
  }
});

test('Forge status starts honest and contains no printer secret placeholders', () => {
  const forge = read('muse-forge/index.html');
  assert.match(forge, /Not set up yet/);
  assert.match(forge, /Demo mode/);
  assert.doesNotMatch(forge, /0e35a229/);
  assert.doesNotMatch(forge, /192\.168\.0\.240/);
  assert.doesNotMatch(forge, /hotspot\s*password\s*12345678/i);
});

test('installed app chrome keeps the dark brand background while member themes stay local', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.theme_color.toLowerCase(), '#0b0f19');
  const home = read('index.html');
  assert.match(home, /name="theme-color" content="#0b0f19"/);
  const space = read('js/ps-space.js');
  assert.match(space, /ps-space-local-v1/);
});
