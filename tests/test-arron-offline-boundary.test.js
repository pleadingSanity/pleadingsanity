import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const sources = Object.fromEntries(['companion', 'core'].map(name => [name,
  readFileSync(new URL(`../js/arron-${name}.js`, import.meta.url), 'utf8')]));
const replies = source => vm.runInNewContext(`${source.slice(source.indexOf('const CRISIS_REPLY ='), source.indexOf('const pick ='))}\n({ CRISIS_REPLY, OFFLINE })`);

for (const [name, source] of Object.entries(sources)) {
  test(`${name}: unsupported safety and clinical promises stay absent`, () => {
    assert.doesNotMatch(source, /whole picture|put you in a room|safe here|you['’]re safe|safe with me|not going anywhere|send you to a waiting room|keeping every word safe/i);
  });
  test(`${name}: actual crisis reply includes human help and clinical boundary`, () => {
    const { CRISIS_REPLY } = replies(source);
    for (const number of ['116 123', '85258', '111', '999']) assert.ok(CRISIS_REPLY.includes(number));
    assert.match(CRISIS_REPLY, /not a doctor or therapist/);
    assert.match(CRISIS_REPLY, /cannot replace clinical care/);
    assert.match(CRISIS_REPLY, /https:\/\/findahelpline\.com\//);
    assert.match(CRISIS_REPLY, /Are you in immediate danger right now\?/);
  });
  test(`${name}: rendered offline footer preserves tappable support routes`, () => {
    const start = source.indexOf('const HELP_LINES =');
    const fnStart = source.indexOf('function helpFooter(', start);
    const closeMatch = /\n\s*\}\n/.exec(source.slice(fnStart));
    const end = fnStart + closeMatch.index + closeMatch[0].length;
    const element = () => ({ children: [], append(...items) { this.children.push(...items); } });
    const footer = vm.runInNewContext(`${source.slice(start, end)}\nhelpFooter('p', 'offline')`,
      { document: { createElement: element } });
    assert.match(footer.children[0], /not a doctor or therapist; cannot replace clinical care/);
    const links = footer.children.filter(item => typeof item === 'object');
    for (const href of ['tel:999', 'tel:116123', 'sms:85258', 'tel:111', '/about.html#support', 'https://findahelpline.com/']) {
      assert.ok(links.some(link => link.href === href), href);
    }
  });
}

// The page loads /js/crisis-phrases.js before arron-companion.js, so the sandbox does too.
const sharedCrisis = { window: {} };
vm.runInNewContext(readFileSync(new URL('../js/crisis-phrases.js', import.meta.url), 'utf8'), sharedCrisis);
const companion = vm.runInNewContext(`${sources.companion.slice(sources.companion.indexOf('const MOOD_WORDS ='), sources.companion.indexOf('// ─── STATE'))}\n({ offlineResponse, CRISIS_REPLY, OFFLINE })`, { currentMood: null, window: sharedCrisis.window });
test('web fallback: crisis takes priority over breathing and anxious keywords', () => {
  assert.equal(companion.offlineResponse('I want to die and cannot breathe'), companion.CRISIS_REPLY);
  assert.equal(companion.offlineResponse('I don’t want to live and cannot breathe'), companion.CRISIS_REPLY);
});
test('web fallback: ordinary breathing and unknown messages retain local replies', () => {
  assert.ok(companion.OFFLINE.breathe.includes(companion.offlineResponse('Can we breathe together?')));
  assert.ok(companion.OFFLINE.default.includes(companion.offlineResponse('hello')));
});
test('app fallback: cached crisis override cannot replace the reviewed reply', () => {
  const source = sources.core;
  const start = source.indexOf('local = true;', source.indexOf('const offlineSoul') - 100);
  const end = source.indexOf("setConn('offline');", start);
  assert.ok(start > 0 && end > start);
  const result = vm.runInNewContext(`${source.slice(start, end)}\nreply`, {
    soul: { offlineReplies: { crisis: 'unreviewed override', default: ['ordinary reply'] } },
    crisis: true, text: 'I want to die', mood: null, currentMood: null,
    OFFLINE: replies(source).OFFLINE, CRISIS_REPLY: replies(source).CRISIS_REPLY,
    pick: list => list[0]
  });
  assert.equal(result, replies(source).CRISIS_REPLY);
});

// Honest status: only a recent all-failed health result counts as the minds down.
// Evidence shape is the live /api/arron/health reply of 28 Nov 2026 21:11 UTC:
// every mind ok:false with a timestamp seconds before the check.
const companionStatus = vm.runInNewContext(
  `${sources.companion.slice(sources.companion.indexOf('const MOOD_WORDS ='), sources.companion.indexOf('// ─── STATE'))}\n({ chainProvenDown, chainProvenUp, readinessStatus, CHAIN_READY_STATUS, CHAIN_DOWN_STATUS })`,
  { currentMood: null, window: sharedCrisis.window });
const PROBE_NOW = Date.parse('2026-11-28T21:11:35.000Z');
const downProviders = () => ({
  openai: { ok: false, status: 'HTTP 429 quota', at: '2026-11-28T21:11:34.919Z' },
  anthropic: { ok: false, status: 'HTTP 400', at: '2026-11-28T21:11:35.077Z' },
  gemini: { ok: false, status: 'HTTP 400', at: '2026-11-28T21:11:35.398Z' },
  grok: { ok: false, status: 'HTTP 403 forbidden', at: '2026-11-28T21:11:35.463Z' },
});
test('honest status: recent all-failed providers count as down', () => {
  assert.equal(companionStatus.chainProvenDown(downProviders(), PROBE_NOW), true);
});
test('honest status: "not tried", stale, or one mind up never counts as down', () => {
  assert.equal(companionStatus.chainProvenDown(null, PROBE_NOW), false);
  assert.equal(companionStatus.chainProvenDown({}, PROBE_NOW), false);
  const oneUp = downProviders();
  oneUp.gemini = { ok: true, status: 'ok', at: '2026-11-28T21:11:35.398Z' };
  assert.equal(companionStatus.chainProvenDown(oneUp, PROBE_NOW), false);
  const stale = downProviders();
  for (const mind of Object.keys(stale)) stale[mind].at = '2026-11-28T20:00:00.000Z';
  assert.equal(companionStatus.chainProvenDown(stale, PROBE_NOW), false);
  const notTried = downProviders();
  notTried.grok = { ok: null, status: 'not tried on this instance' };
  assert.equal(companionStatus.chainProvenDown(notTried, PROBE_NOW), false);
});

// Readiness gate (29 Nov 2026): Ready appears only after a passed check —
// at least one mind answered OK recently. One working mind is enough: the
// chain is a failover, so Arron can reply while the other three are down.
test('readiness gate: one recent OK counts as up', () => {
  const oneUp = downProviders();
  oneUp.gemini = { ok: true, status: 'ok', at: '2026-11-28T21:11:35.398Z' };
  assert.equal(companionStatus.chainProvenUp(oneUp, PROBE_NOW), true);
  assert.equal(companionStatus.readinessStatus(oneUp, PROBE_NOW), 'ready');
});
test('readiness gate: all failed, missing, or stale never counts as up', () => {
  assert.equal(companionStatus.chainProvenUp(downProviders(), PROBE_NOW), false);
  assert.equal(companionStatus.chainProvenUp(null, PROBE_NOW), false);
  assert.equal(companionStatus.chainProvenUp({}, PROBE_NOW), false);
  const staleOk = downProviders();
  staleOk.gemini = { ok: true, status: 'ok', at: '2026-11-28T20:00:00.000Z' };
  assert.equal(companionStatus.chainProvenUp(staleOk, PROBE_NOW), false);
  const notTried = downProviders();
  notTried.grok = { ok: null, status: 'not tried on this instance' };
  assert.equal(companionStatus.chainProvenUp(notTried, PROBE_NOW), false);
});
test('readiness gate: decision is down / ready / unknown, never a bare Ready', () => {
  assert.equal(companionStatus.readinessStatus(downProviders(), PROBE_NOW), 'down');
  assert.equal(companionStatus.readinessStatus(null, PROBE_NOW), 'unknown');
  assert.equal(companionStatus.readinessStatus({}, PROBE_NOW), 'unknown');
  const stale = downProviders();
  for (const mind of Object.keys(stale)) stale[mind].at = '2026-11-28T20:00:00.000Z';
  assert.equal(companionStatus.readinessStatus(stale, PROBE_NOW), 'unknown');
});
test('readiness gate: "Ready" is set only in the passed-check branch', () => {
  // Exactly one Ready string in the whole page script, and it is the constant.
  const readyHits = sources.companion.match(/Ready\. Say hello/g) || [];
  assert.equal(readyHits.length, 1);
  assert.equal(companionStatus.CHAIN_READY_STATUS, 'Ready. Say hello. ♥');
  // The health handler sets it only when readinessStatus() returns 'ready'.
  // (Slice the INIT block, not the first HEALTH_API use — the reconnect
  // prober at ~L564 also calls it, and the chat POST lives in between.)
  const handler = sources.companion.slice(sources.companion.indexOf('// ─── INIT ───'), sources.companion.indexOf('window.ArronCompanion'));
  assert.match(handler, /readinessStatus\(data\.chain && data\.chain\.providers\) === 'ready'\) setStatus\(CHAIN_READY_STATUS\)/);
  assert.match(handler, /readinessStatus\(data\.chain && data\.chain\.providers\) === 'down'\) setStatus\(CHAIN_DOWN_STATUS\)/);
  // A failed check (the fetch itself) also lands on the offline message.
  assert.match(handler, /\.catch\(\(\) => \{ setStatus\(CHAIN_DOWN_STATUS\); \}\)/);
});
test('readiness gate: offline wording is plain and never invites a chat', () => {
  assert.equal(companionStatus.CHAIN_DOWN_STATUS, "Arron's minds are down right now — he can't be reached. Crisis help is below.");
  assert.doesNotMatch(companionStatus.CHAIN_DOWN_STATUS, /listen|say hello|here to|talk to me|type|message me/i);
  assert.match(companionStatus.CHAIN_DOWN_STATUS, /Crisis help is below/);
});
test('readiness gate: the check is a plain GET — no chat message, no visitor data', () => {
  const handler = sources.companion.slice(sources.companion.indexOf('// ─── INIT ───'), sources.companion.indexOf('window.ArronCompanion'));
  assert.match(handler, /request\(HEALTH_API, \{ cache: 'no-store', timeout: 8000 \}\)/);
  assert.doesNotMatch(handler, /\/api\/arron\/chat|method: 'POST'|body:/);
});
// Tested preview, both ways: run the actual INIT health-handler code with a
// stubbed fetch and a capturing setStatus, and check the status it sets.
// Payloads use the live 28 Nov 2026 21:11 UTC health shape (all four failed
// within seconds) for the down case, and the same shape with one mind OK
// for the up case.
const handlerStart = sources.companion.lastIndexOf('request(HEALTH_API');
const handlerEnd = sources.companion.indexOf(".catch(() => { setStatus(CHAIN_DOWN_STATUS); });", handlerStart);
const handlerCode = sources.companion.slice(handlerStart, handlerEnd + ".catch(() => { setStatus(CHAIN_DOWN_STATUS); });".length);
const runHandler = async (health) => {
  const seen = [];
  const ctx = {
    currentMood: null,
    window: {},
    HEALTH_API: '/api/arron/health',
    setStatus: (text) => { seen.push(text); },
    updatePresence: () => {},
    request: async () => {
      if (health instanceof Error) throw health;
      return { ok: true, json: async () => health };
    },
  };
  const block = sources.companion.slice(sources.companion.indexOf('const MOOD_WORDS ='), sources.companion.indexOf('// ─── STATE'));
  vm.runInNewContext(`${block}\nlet creatorMode = false, ownerMode = false, member = null;\n__p = ${handlerCode}`, ctx);
  await ctx.__p;
  return seen;
};
// The handler calls readinessStatus() with no explicit time, so it judges
// against the real clock: preview payloads use timestamps seconds ago.
const freshAt = () => new Date(Date.now() - 30 * 1000).toISOString();
const freshDownProviders = () => ({
  openai: { ok: false, status: 'HTTP 429 quota', at: freshAt() },
  anthropic: { ok: false, status: 'HTTP 400', at: freshAt() },
  gemini: { ok: false, status: 'HTTP 400', at: freshAt() },
  grok: { ok: false, status: 'HTTP 403 forbidden', at: freshAt() },
});
test('preview: check passing shows Ready', async () => {
  const oneUp = freshDownProviders();
  oneUp.gemini = { ok: true, status: 'ok', at: freshAt() };
  const seen = await runHandler({ ok: true, chain: { providers: oneUp } });
  assert.deepEqual(seen, ['Ready. Say hello. ♥']);
});
test('preview: check failing shows the plain offline message, never Ready', async () => {
  const seen = await runHandler({ ok: true, chain: { providers: freshDownProviders() } });
  assert.deepEqual(seen, ["Arron's minds are down right now — he can't be reached. Crisis help is below."]);
});
test('preview: check itself failing shows the offline message, never Ready', async () => {
  const seen = await runHandler(new Error('network down'));
  assert.deepEqual(seen, ["Arron's minds are down right now — he can't be reached. Crisis help is below."]);
});
test('preview: inconclusive check claims nothing — no Ready, no offline', async () => {
  const seen = await runHandler({ ok: true, chain: { providers: {} } });
  assert.deepEqual(seen, []);
});
test('readiness gate: crisis numbers stay in the static page footer in both states', () => {
  const page = readFileSync(new URL('../arron.html', import.meta.url), 'utf8');
  const footer = page.slice(page.indexOf('ps-crisis-footer'));
  for (const number of ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247']) {
    assert.ok(footer.includes(number), number);
  }
  // No status code touches the footer: the status element is a separate <p>.
  assert.match(page, /<p id="arron-status" role="status" aria-live="polite"><\/p>/);
});
