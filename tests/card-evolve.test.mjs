import test from "node:test";
import assert from "node:assert/strict";
await import("../js/card-evolve.js");
const CE = globalThis.PSCardEvolve;

test("daily seed is stable and game-specific", () => {
  assert.equal(CE.dailySeed("2026-12-30", "poker"), CE.dailySeed("2026-12-30", "poker"));
  assert.notEqual(CE.dailySeed("2026-12-30", "poker"), CE.dailySeed("2026-12-30", "shed"));
});
test("seeded deck is a full unique 52", () => {
  const deck = CE.shuffledDeck(CE.dailySeed("2026-12-30", "solitaire"));
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((c) => c.r + c.s)).size, 52);
  assert.deepEqual(deck, CE.shuffledDeck(CE.dailySeed("2026-12-30", "solitaire")));
});
test("Chen coach ranks aces above rags", () => {
  const aces = CE.chenScore({ r: 14, s: "S" }, { r: 14, s: "H" });
  const rags = CE.chenScore({ r: 7, s: "S" }, { r: 2, s: "H" });
  assert.ok(aces > rags);
  assert.match(CE.handLabel(aces), /Premium/);
});
test("pot odds maths", () => {
  assert.equal(CE.potOdds(50, 150).pct, 25);
  assert.equal(CE.potOdds(0, 150), null);
});
test("progress only grows; rest days never punish", () => {
  let s = CE.fresh();
  s = CE.record(s, { game: "poker", hands: 1, wins: 1 }, "2026-12-30").state;
  const xp = s.xp, days = s.days;
  s = CE.record(s, { game: "shed", hands: 1 }, "2027-01-15").state; // long rest
  assert.ok(s.xp > xp && s.days === days + 1);
});
test("achievements unlock once", () => {
  const out = CE.record(CE.fresh(), { game: "poker", hands: 1, wins: 1 }, "2026-12-30");
  assert.ok(out.newly.includes("First Hand"));
  const again = CE.record(out.state, { game: "poker", hands: 1 }, "2026-12-30");
  assert.ok(!again.newly.includes("First Hand"));
});
test("break reminder after twenty minutes", () => {
  assert.equal(CE.breakDue(0, 19 * 60 * 1000), false);
  assert.equal(CE.breakDue(0, 20 * 60 * 1000), true);
});
test("quest XP awarded once per day from real events", () => {
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  // find a poker-quest date deterministically
  let day = null;
  for (let i = 1; i <= 28 && !day; i++) { const d = "2026-12-" + String(i).padStart(2, "0"); if (CE.dailyQuest(d).game === "poker") day = d; }
  assert.ok(day, "poker quest day exists");
  const wrong = CE.recordEvent({ game: "shed", questPoints: 9 }, day, store);
  assert.equal(wrong.questAwarded, false);
  const f1 = CE.recordEvent({ game: "poker", folds: 1, questPoints: 1 }, day, store);
  assert.equal(f1.questAwarded, false);
  const win = CE.recordEvent({ game: "poker", hands: 1, wins: 1, questPoints: 3 }, day, store);
  assert.equal(win.questAwarded, true);
  const xp = win.state.xp;
  const again = CE.recordEvent({ game: "poker", questPoints: 3 }, day, store);
  assert.equal(again.questAwarded, false);
  assert.equal(again.state.xp, xp);
});
test("todayKey is local-date shaped", () => {
  assert.match(CE.todayKey(new Date(2026, 11, 30)), /^2026-12-30$/);
});
