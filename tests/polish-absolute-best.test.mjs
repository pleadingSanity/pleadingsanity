// Polish pass 1 Dec 2026: the games count on the support page matches the hub,
// and the print shop is readable without JavaScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');

test('games count: support-us matches the 14 games listed on the hub', () => {
  const games = read('games.html');
  const cards = [...games.matchAll(/<article class="game-card/g)];
  assert.equal(cards.length, 14);
  const support = read('support-us.html');
  assert.match(support, /14 free games/);
  assert.match(support, /the 14 games free/);
  assert.match(support, /the 14 games you can play/);
  assert.doesNotMatch(support, /15 games/);
});

test('prints noscript: the 3 live prints are readable without JavaScript', () => {
  const prints = read('prints.html');
  const grid = prints.slice(prints.indexOf('<div id="pr-grid"'), prints.indexOf('</section>', prints.indexOf('<div id="pr-grid"')));
  assert.match(grid, /<noscript/);
  const noscript = grid.slice(grid.indexOf('<noscript'), grid.indexOf('</noscript>'));
  const data = JSON.parse(read('data/prints.json'));
  const live = data.items.filter(i => i.status === 'live');
  assert.equal(live.length, 3);
  for (const item of live) {
    assert.ok(noscript.includes(item.name), item.name);
    assert.ok(noscript.includes(`£${item.price_gbp.toFixed(2)}`), item.name);
    assert.ok(existsSync(new URL('.' + item.photo, root)), item.photo);
    assert.ok(noscript.includes(item.photo), item.photo);
  }
  assert.match(noscript, /WhatsApp|shop@pleadingsanity\.co\.uk/);
});

test('prints noscript: no draft or excluded workshop item is listed', () => {
  const prints = read('prints.html');
  const noscript = prints.slice(prints.indexOf('<noscript'), prints.indexOf('</noscript>'));
  for (const banned of ['Filter Tips', 'Knee Impact Pads', 'Fork Clamp', 'Fidget Dragon', 'Spool Holder']) {
    assert.doesNotMatch(noscript, new RegExp(banned, 'i'), banned);
  }
});
