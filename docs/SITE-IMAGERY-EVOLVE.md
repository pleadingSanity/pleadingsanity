# Site imagery evolve — 30 Dec 2026

Shane: whole live main site imagery, in space, NASA parallax, round, any
amazing colours, purple-pink not required, not shite.

Audit (main 6e49ffb): 94 root pages, imagery already strong on homepage
(round click cards, space SVGs/WebP, NASA-style images/space carina/lagoon/
orion/pillars), but the in-space feel was page-by-page, not site-wide.

Built, additive only, nothing deleted:
- css/ps-in-space.css — near-black space, fixed NASA pillars layer + stars,
  dark readability veil, round images site-wide, hover glow any colours,
  reduced-motion and mobile rules.
- js/ps-in-space.js — rAF parallax on the space layer + [data-parallax],
  passive scroll, reduced-motion off.
- Wired into every root page (link before </head>, defer script before
  </body>); crisis footer wording/numbers untouched, verified by diff.

Roll-up: card games draft #528 substance included (cards.html, card-evolve
js/css/tests/docs). #527 glob lockfile-accurate roll-up still owed (patch
removes optional libsql entries — do not half-apply). #522/#521/#506/#504
substance already on main per 26–30 Dec records, branches kept, #506 never
wholesale. CI billing-lock red, not claimed green.

Gates: Claude has seen all of it and agrees (games rule, card part),
Shane phone verdict (not shite check), Shane merges. Draft only.
