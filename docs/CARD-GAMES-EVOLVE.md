# Card games evolve — audit, build, AI Studio brief (30 Dec 2026)

## Audit of what already exists on main (6e49ffb)
- `poker.html` Night Table: Texas Hold'em, you + 3 bots, live friend room,
  play-chip bank (1000, hourly top-up under 200), hand rankings, themes,
  sound toggle, character/table-world expansion cards (several honestly
  labelled COMING SOON), crisis footer.
- `sanity-solitaire.html`: TriPeaks + Klondike (draw 1/3) + FreeCell +
  Pyramid, undo/hint, daily "Today" deal, stats book (cleared/left/redeals/
  best per mode), themes, sound/music, worlds plan honestly labelled,
  Spider listed as coming soon (no engine yet).
- `shed-card-game.html`: Shed vs 3 AI opponents, overlays, sound, HUD wins.
- `games.html` links all three. Shared: `js/game-brains.js`,
  `js/holdem-eval.js`, `js/game-scores.js`.

Gaps vs best-in-class card apps: no shared progression across games, no
achievements engine (labelled coming soon), no daily quest, no poker coach
(hand strength / pot odds), no Spider, no Blackjack, hourly chip top-up is
timed pressure that fights the calm ethos, "coming soon" cards dilute trust.

## This draft PR (additive only, nothing overwritten or deleted)
- `cards.html` — one Card Table hub linking poker / solitaire / Shed,
  daily quest panel, ethical-engagement rules in plain words, crisis
  footer small at bottom with exact numbers.
- `js/card-evolve.js` — seeded daily quest (same quest for everyone; seeded-deck API ready, not yet dealing in games),
  daily quest rotation, XP/levels, achievements, calm-day counter that
  only grows (rest days never punish), Chen-formula hand coach + labels,
  pot-odds in plain words, 20-minute breather nudge. Drop-in: one script
  tag + `<section id="ps-card-evolve">` on each existing game page.
- `css/card-evolve.css` — in-space near-black, round orbs, any amazing
  colours, 48px targets, focus rings, reduced-motion respected.
- `tests/card-evolve.test.mjs` — 7 tests: seed stability, unique 52-card
  seeded deck, coach ranking, pot odds, progress-only-grows, achievements
  unlock once, breather timing.

Ethical line (never bend): play chips/points only, no real money, no
buy-in/cash-out, no paid loot or unlocks, no ads, no countdowns, no streak
loss. Addictive = daily ritual + mastery + coach + shared quest, not
gambling mechanics. Poker stays clearly a game, not a clinic, not a casino.

## Next steps (follow-up PRs, Shane verdict + Claude gate each)
1. Wire the panel into poker/solitaire/Shed pages; record real events
   (hands/wins/folds/clears) instead of quest-button logging.
2. Replace hourly chip top-up with instant calm refill (no waiting, no
   pressure) — Shane decision, changes existing behaviour.
3. Spider solitaire engine (1/2/4 suits) reusing seeded deck + undo/hint.
4. Calm Blackjack, play chips, basic-strategy coach card, no side bets.
5. Link cards.html from games.html hub and sitemap.
6. Phone test by Shane; controller/keyboard pass; then merge decision.

## AI Studio brief (paste-ready for Google AI Studio, free lane)
"You are levelling up Pleading Sanity's card games (pleadingsanity.co.uk):
Texas Hold'em vs bots, TriPeaks/Klondike/FreeCell/Pyramid solitaire, and
Shed vs AI. Rules that never bend: play chips/points only, NO real money,
buy-in, cash-out, paid loot, ads or timed pressure; crisis footer exact
and small at the bottom of every page (999, Samaritans 116 123, SHOUT
85258, NHS 111, Childline 0800 1111, Domestic Abuse 0808 2000 247);
in-space near-black design, round images, any amazing colours; free
forever, no paywall; never delete existing games or fallback. Deliver
code, not advice: (1) a Spider solitaire engine in vanilla JS matching
js/card-evolve.js seeded-deck API, (2) a calm Blackjack with basic-
strategy coach, (3) event hooks so poker/solitaire/Shed report
hands/wins/folds/clears to PSCardEvolve.record, (4) tests for each.
Ethical engagement only: daily shared deal/quest, progress that only
grows, rest days never punish, breather nudges. Output complete files
with paths, ready for a draft PR. Do not invent live features that do
not exist; label anything unbuilt as coming soon."

## Roll-up audit for this PR
Open PRs checked 30 Dec 2026: #527 Dependabot glob 15.0.13→15.0.16
(lockfile; NOT rolled into this draft — needs lockfile-accurate roll-up,
do not half-apply package.json alone), #522/#521 drafts and #506/#504
(substance already on main per 26–30 Dec records; branches kept, nothing
deleted, never merge #506 wholesale). This draft is additive on main
6e49ffb, crisis untouched, no secrets/private data, CI billing-lock red
is not claimed green. Games merge gate: fuller/better + Claude has seen
all of it and agrees + Shane merges. Draft only.


Update 2026-12-30 (Claude FIXES): quest XP once daily (claimQuest), panel wired into poker/solitaire/Shed, coach (Chen + pot odds) live on cards.html, seeded deals/good-fold XP relabelled not-yet-connected, canonical crisis footer on cards.html.
