// Level-path checks for js/game-campaign.js. No network, no browser profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/game-campaign.js', import.meta.url), 'utf8');
const forbidden = /purple|pink|indigo|magenta|lime|#[fF]{2}2[eE]93|#7[bB]2[fF]{2}7|#00[fF]{2}88/i;

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

function boot() {
  const context = { localStorage: storage(), console };
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.PSCampaign;
}

test('campaign source stays on brand colours and has no emoji', () => {
  assert.equal(forbidden.test(source), false);
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(source), false);
});

test('the five calm games each have 30 levels in 5 worlds', () => {
  const PS = boot();
  for (const id of ['cosmic-focus', 'number-nebula', 'pattern-galaxy', 'memory-ocean', 'rhythm-resonance']) {
    const camp = PS.open(id, storage());
    assert.equal(camp.total(), 30);
    const names = new Set();
    for (let n = 1; n <= 30; n += 1) names.add(camp.level(n).world.name);
    assert.equal(names.size, 5, id);
    assert.ok(camp.spec().world.guideName);
    assert.match(camp.spec().world.portrait, /\/assets\/games\/characters\/[a-z]+-128\.webp/);
  }
});

test('an old endless level is capped into the new key and never written backwards', () => {
  const PS = boot();
  const box = storage({ cosmicFocus: JSON.stringify({ lvl: 40, score: 12, streak: 3 }) });
  const camp = PS.open('cosmic-focus', box);
  assert.equal(camp.state().frontier, 30);
  assert.equal(camp.state().cleared.length, 30);
  assert.equal(camp.state().migratedFrom, 40);
  assert.equal(JSON.parse(box.getItem('cosmicFocus')).lvl, 40);
  camp.complete();
  assert.equal(JSON.parse(box.getItem('cosmicFocus')).lvl, 40);
  assert.equal(JSON.parse(box.getItem('cosmicFocus')).score, 12);
});

test('an in-progress endless level keeps its place', () => {
  const PS = boot();
  const box = storage({ numberNebula: JSON.stringify({ lvl: 4, score: 9, streak: 1 }) });
  const camp = PS.open('number-nebula', box);
  assert.equal(camp.playing(), 4);
  assert.deepEqual([...camp.state().cleared], [1, 2, 3]);
  const step = camp.complete();
  assert.equal(step.level, 4);
  assert.equal(step.next, 5);
  assert.equal(camp.playing(), 5);
  assert.equal(JSON.parse(box.getItem('numberNebula')).lvl, 5);
  assert.equal(JSON.parse(box.getItem('numberNebula')).score, 9);
});

test('a locked level cannot be selected and a cleared replay does not skip ahead', () => {
  const PS = boot();
  const camp = PS.open('pattern-galaxy', storage());
  assert.equal(camp.select(3).n, 1);
  camp.complete();
  camp.select(1);
  const step = camp.complete();
  assert.equal(step.advanced, false);
  assert.equal(camp.state().frontier, 2);
});

test('solitaire is 70 real deals across the five designed worlds, and a wrong mode does not clear it', () => {
  const PS = boot();
  const camp = PS.open('solitaire', storage());
  assert.equal(camp.total(), 70);
  assert.equal(camp.level(1).world.name, 'Aurora Lakes');
  assert.equal(camp.level(1).mode, 'peaks');
  assert.equal(camp.level(12).world.name, 'Aurora Lakes');
  assert.equal(camp.level(13).world.name, 'Whispering Woods');
  assert.equal(camp.level(26).world.name, 'Crystal Shores');
  assert.equal(camp.level(41).world.name, 'Starlight Peaks');
  assert.equal(camp.level(56).world.name, 'Eternal Sanctuary');
  assert.equal(camp.level(70).world.guide, 'nova');
  assert.equal(camp.noteWin('klondike').matched, false);
  assert.equal(camp.state().frontier, 1);
  assert.equal(camp.level(5).mode, 'spider');
  assert.equal(camp.noteWin('peaks').advanced, true);
  assert.equal(camp.playing(), 2);
  assert.equal(camp.spec().mode, 'klondike');
});

test('shed, night table, constellations and truth packs have their ladders', () => {
  const PS = boot();
  const shed = PS.open('shed', storage());
  assert.equal(shed.total(), 20);
  assert.deepEqual([...shed.level(1).opponents], ['Pip', 'Max', 'Mia']);
  assert.equal(shed.level(1).difficulty, 'easy');
  assert.equal(shed.level(20).difficulty, 'sharp');
  assert.equal(shed.level(20).opponents[0], 'Blinky');
  const night = PS.open('night-table', storage());
  assert.equal(night.total(), 5);
  assert.equal(night.level(1).world.name, 'Forest Table');
  assert.equal(night.level(5).world.name, 'Solar Empire');
  assert.equal(night.level(1).seats.length, 3);
  const sky = PS.open('cosmic-connect', storage());
  assert.equal(sky.total(), 12);
  sky.syncFromPrefix(8);
  assert.equal(sky.state().frontier, 9);
  sky.syncFromPrefix(3);
  assert.equal(sky.state().frontier, 9);
  const truth = PS.open('truth-tag', storage());
  assert.equal(truth.total(), 6);
  for (let n = 1; n <= 6; n += 1) {
    const spec = truth.level(n);
    assert.equal(spec.statements.length, 10);
    const cats = spec.statements.map((row) => row[0]);
    for (const cat of ['known', 'experience', 'thought', 'belief', 'unknown']) {
      assert.equal(cats.filter((c) => c === cat).length, 2, spec.world.name + ' ' + cat);
    }
  }
});

test('memory trench uses the eight characters and rhythm stays short of a timer', () => {
  const PS = boot();
  const ocean = PS.open('memory-ocean', storage());
  const trench = ocean.level(30);
  assert.equal(trench.pairs, 12);
  assert.equal(trench.cards.filter((c) => c.img).length, 8);
  const calm = ocean.level(1);
  assert.equal(calm.pairs, 4);
  const rhythm = PS.open('rhythm-resonance', storage());
  assert.ok(rhythm.level(1).gap >= 420);
  assert.ok(rhythm.level(30).len <= 8);
  assert.equal(rhythm.level(1).pads, 4);
});
