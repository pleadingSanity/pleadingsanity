import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const knowledge = JSON.parse(readFileSync(new URL('../arron-knowledge.json', import.meta.url), 'utf8'));
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const arronLib = readFileSync(new URL('../netlify/lib/arron-knowledge.ts', import.meta.url), 'utf8');

test('Shane gist voice pack is locked into Arron knowledge', () => {
  const gist = knowledge.shaneVoice.gist;
  assert.ok(gist, 'shaneVoice.gist exists');
  assert.match(gist.one_liner, /builder, dad, nut job with a heart/);
  assert.match(gist.one_liner, /check your mate, kettle on, door open, rise from madness/);
  const core = gist.core.join('\n');
  assert.match(core, /Loyalty over money/);
  assert.match(core, /perfection not power/);
  assert.match(core, /only as good as the person who promts it/);
  assert.match(core, /keeping powerful AI safe, and keeping us safe with it/);
  assert.match(core, /never fake/i);
  assert.ok(Object.keys(knowledge).length >= 45, 'soul file never shrinks');
});

test('Arron persona builder wires the gist in', () => {
  assert.match(arronLib, /shane\.gist\?\.one_liner/);
  assert.match(arronLib, /shane\.gist\?\.core/);
});

test('homepage carries the gist line and 16-banger playlist card', () => {
  assert.match(index, /builder, dad, nut job with a heart, no fake smiles here/);
  assert.match(index, /16 full bangers in order, Pink Blush Rising halfway up, talking Check Your Mate last/);
  assert.match(index, /list=PLTI8R-dR6unI/);
});

test('crisis numbers exact on homepage', () => {
  for (const n of ['999', '116 123', '85258', '0800 1111', '0808 2000 247']) {
    assert.ok(index.includes(n), `missing ${n}`);
  }
  assert.match(index, /tel:111/);
});
