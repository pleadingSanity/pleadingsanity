/* Pleading Sanity — Card Evolve (additive, ethical engagement)
   Play chips / points only. No real money, no buy-in, no cash-out,
   no paid loot, no ads, no timed pressure, no streak punishment.
   Panel + quest/XP wired into cards.html, poker.html, sanity-solitaire.html
   and shed-card-game.html; games report real events via recordEvent(). */
(function (global) {
  "use strict";
  var KEY = "ps-card-evolve-v1";

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dailySeed(dateStr, game) { return hashSeed("ps-card:" + game + ":" + dateStr); }
  function shuffledDeck(seed) {
    var suits = ["S", "H", "D", "C"], deck = [], r = rng(seed);
    suits.forEach(function (s) { for (var v = 2; v <= 14; v++) deck.push({ r: v, s: s }); });
    for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    return deck;
  }
  /* Chen formula — honest starting-hand strength coach for Hold'em. */
  function chenScore(a, b) {
    var hi = Math.max(a.r, b.r), lo = Math.min(a.r, b.r);
    var base = hi === 14 ? 10 : hi === 13 ? 8 : hi === 12 ? 7 : hi === 11 ? 6 : hi / 2;
    if (a.r === b.r) return Math.max(5, base * 2);
    var score = base + (a.s === b.s ? 2 : 0);
    var gap = hi - lo - 1;
    score -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
    if (gap <= 1 && hi < 12) score += 1;
    return Math.ceil(score);
  }
  function handLabel(score) {
    return score >= 9 ? "Premium — raise with confidence" :
      score >= 7 ? "Strong — play it, watch the flop" :
      score >= 5 ? "Playable — cheap flops only" :
      score >= 3 ? "Marginal — position matters" : "Weak — folding is a skill too";
  }
  function potOdds(call, pot) {
    if (!(call > 0) || !(pot >= 0)) return null;
    var pct = (call / (pot + call)) * 100;
    return { pct: Math.round(pct * 10) / 10, text: "You need to win about " + Math.round(pct) + "% of the time to break even (play chips)." };
  }
  var QUESTS = [
    { game: "poker", need: 3, text: "Win one Night Table hand (3 pts), or fold three weak hands like a pro (1 pt each)." },
    { game: "solitaire", need: 1, text: "Clear any Sanity Solitaire game — TriPeaks, Klondike, FreeCell or Pyramid." },
    { game: "shed", need: 1, text: "Get out (shed every card), or burn a pile with a 10 or four of a kind." },
    { game: "any", need: 1, text: "Finish any card hand or game. Stopping afterwards counts as winning." }
  ];
  function dailyQuest(dateStr) { return QUESTS[hashSeed("quest:" + dateStr) % QUESTS.length]; }
  function levelFor(xp) { return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1; }
  var ACHIEVEMENTS = [
    { id: "first-hand", name: "First Hand", xp: 10, test: function (s) { return s.hands >= 1; } },
    { id: "ten-hands", name: "Table Regular", xp: 50, test: function (s) { return s.hands >= 10; } },
    { id: "first-win", name: "First Win", xp: 25, test: function (s) { return s.wins >= 1; } },
    { id: "calm-streak", name: "Calm Week", xp: 100, test: function (s) { return s.days >= 7; } },
    { id: "all-games", name: "Full Deck", xp: 75, test: function (s) { return ["poker","solitaire","shed"].filter(function(g){return s.games && s.games[g];}).length >= 3; } },
    { id: "good-fold", name: "Good Fold Club", xp: 30, test: function (s) { return (s.folds || 0) >= 10; } }
  ];
  function fresh() { return { xp: 0, hands: 0, wins: 0, folds: 0, days: 0, lastDay: "", questDay: "", questProgress: 0, questDoneDay: "", games: {}, unlocked: {} }; }
  function load(store) {
    try { var raw = (store || global.localStorage).getItem(KEY); return raw ? Object.assign(fresh(), JSON.parse(raw)) : fresh(); }
    catch (e) { return fresh(); }
  }
  function save(state, store) { try { (store || global.localStorage).setItem(KEY, JSON.stringify(state)); } catch (e) {} return state; }
  /* Rest days never punish: days only ever counts up, nothing expires. */
  function record(state, event, today) {
    state.hands += event.hands || 0; state.wins += event.wins || 0; state.folds += event.folds || 0;
    if (event.game) state.games[event.game] = (state.games[event.game] || 0) + 1;
    if (today && state.lastDay !== today) { state.days += 1; state.lastDay = today; state.xp += 15; }
    state.xp += (event.hands || 0) * 2 + (event.wins || 0) * 20 + (event.folds || 0) * 3;
    var newly = [];
    ACHIEVEMENTS.forEach(function (a) {
      if (!state.unlocked[a.id] && a.test(state)) { state.unlocked[a.id] = true; state.xp += a.xp; newly.push(a.name); }
    });
    return { state: state, newly: newly, level: levelFor(state.xp) };
  }
  function breakDue(startedAt, now) { return now - startedAt >= 20 * 60 * 1000; }
  function todayKey(d) { d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); }
  /* Real game events only. Quest XP (+25) awarded once per day, proven by play. */
  function recordEvent(event, today, store) {
    today = today || todayKey();
    var state = load(store), quest = dailyQuest(today), questAwarded = false;
    var out = record(state, event, today); state = out.state;
    if (state.questDoneDay !== today && event.questPoints > 0 &&
        (quest.game === "any" || quest.game === event.game)) {
      if (state.questDay !== today) { state.questDay = today; state.questProgress = 0; }
      state.questProgress += event.questPoints;
      if (state.questProgress >= (quest.need || 1)) {
        state.questDoneDay = today; state.xp += 25; questAwarded = true;
      }
    }
    save(state, store);
    if (typeof document !== "undefined") document.dispatchEvent(
      new CustomEvent("ps-card-evolve", { detail: { questAwarded: questAwarded, newly: out.newly } }));
    return { state: state, newly: out.newly, questAwarded: questAwarded, level: levelFor(state.xp) };
  }

  var api = { KEY: KEY, hashSeed: hashSeed, dailySeed: dailySeed, shuffledDeck: shuffledDeck,
    chenScore: chenScore, handLabel: handLabel, potOdds: potOdds, dailyQuest: dailyQuest,
    levelFor: levelFor, ACHIEVEMENTS: ACHIEVEMENTS, fresh: fresh, load: load, save: save,
    record: record, breakDue: breakDue, recordEvent: recordEvent, todayKey: todayKey };
  global.PSCardEvolve = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  /* Browser panel — only where a mount point exists. */
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      var mount = document.getElementById("ps-card-evolve");
      if (!mount) return;
      var today = todayKey();
      var state = load(); var quest = dailyQuest(today);
      var started = Date.now();
      function paint(msg) {
        mount.innerHTML =
          "<h2>Today at the table</h2><p><strong>Daily quest:</strong> " + quest.text + " " +
          (state.questDoneDay === today ? "<strong>Done today ✓ (+25 XP)</strong>" :
           "(" + (state.questDay === today ? state.questProgress : 0) + "/" + (quest.need || 1) + " — progress comes from real play in the games)") + "</p>" +
          "<p>Level " + levelFor(state.xp) + " · " + state.xp + " XP · " + state.days +
          " calm day" + (state.days === 1 ? "" : "s") + " · " + state.wins + " wins · " + state.hands + " hands</p>" +
          "<p class=\"ps-ce-note\">Play chips and points only. No real money, no buy-in, no cash-out, " +
          "no paid loot, no countdowns. Rest days never punish you — progress only grows.</p>" +
          (msg ? "<p role=\"status\">" + msg + "</p>" : "") +
          "<button type=\"button\" id=\"ps-ce-break\">Take a breather</button>";
        document.getElementById("ps-ce-break").addEventListener("click", function () {
          paint("Good call. Stretch, water, fresh air — the table will keep your seat, no timer running.");
        });
      }
      paint("");
      document.addEventListener("ps-card-evolve", function (e) { state = load(); paint(e.detail && e.detail.questAwarded ? "Quest complete — +25 XP. Lovely work." : ""); });
      setInterval(function () {
        if (breakDue(started, Date.now())) { started = Date.now(); paint("Twenty calm minutes in. Fancy a breather? Stopping counts as winning."); }
      }, 60000);
    });
  }
})(typeof window !== "undefined" ? window : globalThis);
