# Human-Heart Readiness Map — Pleading Sanity

**Date:** 13 December 2026
**Lane:** Dola design, structure and human-heart review
**Base SHA:** `b2b12a3b87be46c1aadc7be8a5439105a2c4dfc2` (`Muse Forge: stop persisting printer credentials and isolate cache scope (#503)`)
**Branch:** `docs/human-heart-readiness-map-20261213`
**Purpose:** say plainly where the sanctuary is safe, where it still needs care, and what must be verified before anyone calls it ready. This map does not merge, deploy, spend, expose secrets, or change crisis wording.

## How to read status

- **Green / local-safe:** local source, guard or selected tests support the claim. It is not a production claim.
- **Amber / polish or follow-up:** the direction is sound, but a screenshot, owner decision, data fix, browser check or clearer copy is missing.
- **Red / blocked evidence:** external deployment, billing, live backend, real printer or funded-provider evidence is not available. Do not call it live.

## Heart principle underneath the map

The house exists for a person in distress who may arrive tired, scared, broke or alone. Every feature should reduce friction, respect privacy, speak gently, and never make the person feel watched, judged, sold to or abandoned when technology fails.

The free core stays free: crisis help, Arron's safe replies, journal use, games, frequencies, music sanctuary and community support. Paid physical goods, supporter options and creator tools may help fund the house, but they must not gate safety, harvest private feelings, or blur into the free sanctuary.

---

## 1. Crisis integrity — Green local, live re-verification after deploy

**Heart question:** If someone lands here at night with nowhere else to turn, can they find accurate human help without scrolling, signing in or trusting an AI?

### Evidence

- Homepage footer carries the exact routes: emergency `999`, Samaritans `116 123`, SHOUT `85258`, NHS `111`, Childline `0800 1111`, Domestic Abuse Helpline `0808 2000 247`, plus `More help` and find-a-helpline link.
- Selected crisis, accessibility, theme and provider-honesty group: **643 tests passed, 0 failed**.
- Crisis tests verify human-help wording, clinical boundaries and offline fallback footers.
- No crisis number, label or route was changed in this documentation branch.

### Watch points

- The production page must be scraped again after the next successful deploy; current external evidence cannot prove every live page matches current source.
- Themes and colours must never hide crisis links, reduce tap size, or replace human routes with an AI-only answer.
- AI replies must identify their limits and hand back to real crisis services before a provider chain decides anything.

### Next action

1. After a clean deploy, scrape the production homepage, Arron fallback pages, music page and Forge page for every exact number.
2. Check touch target size and focus visibility for each crisis link on a phone viewport.
3. Keep crisis wording additive and stable; visual polish must never paraphrase the footer.

**Owner:** Shane reviews copy/placement; Dola/Muse/Grok verify and report evidence.

---

## 2. Accessibility — Amber: local tests good, real-device evidence missing

**Heart question:** Can someone using a small phone, reduced motion, keyboard, low contrast, tired eyes or shaky hands still use the room?

### Evidence

- Mobile accessibility and tap-target tests passed in the selected group.
- Theme tests cover 16 themes and local computed contrast checks.
- Strict static audit: **98 HTML pages, 0 errors, 0 warnings listed below**, with one heading-structure warning: `my-room.html` expects one H1 and has two. One informational note remains for `404.html` missing a canonical link.
- Reduced-motion and tap-target guards exist in the source/test lane.

### Gaps

- No real-device screenshot/contrast pass for all 16 themes was recorded here.
- The `my-room.html` double-H1 warning should be corrected without changing visible meaning.
- Focus order, visible focus rings, form labels and microphone/camera states need a browser pass, not only static tests.
- Error messages should say what happened in plain words and what to do next; technical codes may appear as secondary details.

### Next action

1. Fix or consciously reclassify the `my-room.html` H1 warning in a small markup-only PR.
2. Capture 360px, tablet and desktop views for home, Arron, music, games, my-space and Forge.
3. Record contrast ratios, focus order, reduced-motion behaviour and crisis-link tap size.
4. Test keyboard-only navigation on the core paths.

**Owner:** Dola design lane can produce the markup/ticket pack; Shane reviews public wording and merge.

---

## 3. Privacy boundary — Amber: current source clean; stale production still shows legacy tracker signatures

**Heart question:** Does a vulnerable visitor feel that this room protects them rather than watching them?

### Evidence

- Current main source audit found no executable third-party analytics/ad signatures in shipped HTML/JS sources; test guards block tracker patterns.
- Secret guards reject token-looking literals, printer serial/check-code placeholders and hidden external calls in the theme script.
- Reactions and local preferences use browser-local storage; no public reaction network write was added in this lane.
- Production health endpoint for Firebase remains `configured: false`; no Firebase migration was claimed.

### Important external gap

- The current production homepage HTML still contains legacy GA/Meta Pixel-style signatures that are absent from current main source. That means the live site cannot be described as privacy-current until a successful deploy ships the current source and the live HTML is re-scraped.
- First-party lightweight usage notes, if retained, need a plain privacy explanation: what is collected, why, what is not sold, and how it disappears.

### Next action

1. Clear the owner-controlled deploy/billing blocker, allow a production build, then scrape live HTML for tracker signatures.
2. Publish a simple privacy inventory: local-only, first-party anonymised, backend provider, payment/customer data, and physical-print order data.
3. Keep free sanctuary data separate from commercial print/customer records.
4. Never place printer identifiers, API keys, build-hook URLs, private family details or payment tokens in public files.

**Owner:** Shane owns payment/billing and production deploys; AI lanes audit, patch and report.

---

## 4. Free-versus-paid separation — Green local tests; public copy still needs a plain boundary

**Heart question:** Can someone with no money use the life-saving and calming parts without hitting a paywall, scary upsell or privacy trade?

### Evidence

- Supporter, PayPal-verification, catalogue and payment-loader selected tests: **62 tests passed, 0 failed**.
- Tests cover free-forever wording, no supporter gate on core/safety pages, wrong-amount rejection, replay safety, graceful fallback when payment configuration is absent, and safe trade/supplier wording.
- The free core includes crisis routes, Arron safe fallback, journal, games, frequencies and music sanctuary.
- Physical prints, Insane Solar/commercial tools and optional supporter support may fund the sanctuary, but must remain clearly separate.

### Gaps

- Public copy should make the boundary kind and obvious: “free here,” “support here,” “your safety data not for sale.”
- Payment failures should not expose technical provider errors, keys or order internals.
- Product pages need accurate stock/status language; do not call a print live without a verified printer result.
- Commercial accounting must stay separated from private family details and public site files.

### Next action

1. Add a tiny free/paid boundary note to the design system and supporter page review.
2. Verify every safety/core page has no hidden payment gate.
3. Keep physical-product promises tied to verified files, materials and shipping rules.
4. Record net-funding intent at a high level only; private ownership/payment details stay outside public Markdown.

**Owner:** Shane approves money copy and product truth; Dola checks tone and separation.

---

## 5. Calm copy and human heart — Amber: warm direction exists; a short voice pass is missing

**Heart question:** Does the house sound like someone who will not panic the visitor, overpromise, or talk like a corporate robot?

### Evidence

- Crisis reply tests require human-help boundaries rather than clinical or dangerous promises.
- The Law design brief points to dark plum/navy calm surfaces, rose/blue quiet accents, rounded cards and soft motion.
- Existing source avoids enforcement imagery in the new design guidance; the Crying Brain should remain a care symbol, not a police badge.
- Honest status vocabulary has begun: `Not set up yet`, `Offline — will queue`, `Queued`, `Demo printer`, `Connected` only after a real check.

### Gaps

- A short public voice guide would help every AI and page editor: warm, plain, short sentences; no hype; no “most powerful”; no fake certainty; no guilt-tripping supporter ask.
- Error copy should reassure first, explain second, offer a next step third.
- Paid/commercial pages should stay quieter than the care pages and never interrupt crisis routes.
- Legacy terms that sound technical, legalistic or machine-proud should be softened where safe.

### Next action

1. Write a one-page plain-voice guide: greetings, crisis replies, offline errors, demo labels, supporter asks and goodbye language.
2. Review high-traffic pages: home, Arron, music, crisis, Forge, supporter.
3. Keep approved Law wording; suggest safer alternatives only as Markdown proposals for Shane's approval.

**Owner:** Shane approves voice and Law wording; Dola drafts and Grok/Muse review tone.

---

## 6. Honest statuses — Red for live claims; local honesty guards present

**Heart question:** When the technology cannot do something, does the house say so kindly instead of pretending?

### Evidence

- Provider-honesty selected tests pass: failed providers stay quiet, a stale “Ready” does not become “up,” and offline wording never invites a chat that cannot happen.
- Forge source starts in a non-claimed state; printer credentials are not persisted after the current main change.
- Public health probes do not make paid provider calls when no configured token is present, according to local tests.

### Current failures / blockers

- Full suite reports **22 failures**; eight are Forge bridge tests currently missing the expected secret-safe mock shape after the credential-storage change, eight are Arron memory dependency failures, two are Forge service-worker cache-isolation failures, one is the print-noscript count, and three are paid-probe tests that fail only in the combined-run state while the individual file passes.
- No real AD5X connection, real print, funded Arron reply or external AI agreement has been verified.
- Production deploy and external CI are not green, so no “live ready” claim may be made.

### Next action

1. Reconcile Forge bridge tests with the current no-persisted-secrets shape; use mocked identifiers only and never commit real credentials.
2. Fix the Arron memory dependency import so those eight tests return to green.
3. Repair the service-worker cache scope test and confirm offline fallback serves only `/muse-forge/`.
4. Classify scheduled-probe failures as test-isolation issues unless a real spend path is proven.
5. Keep every status label factual: `local test`, `demo`, `queued`, `offline`, `preview`, `verified live`.

**Owner:** engineering lanes fix tests; Shane approves any real printer/provider action.

---

## 7. Deploy evidence — Red: local build green; external build and payment state blocked

**Heart question:** Can the visitor actually reach the current safe house, and is the team honest about when the front door is still being repaired?

### Local evidence on base `b2b12a3b`

- `npm ci`: exit 0.
- `node scripts/validate-build.cjs`: exit 0; Arron knowledge validated; binary assets current.
- `npm run build`: exit 0.
- Strict site audit: 98 HTML pages, 1619 files, 0 errors, 0 warnings as code warnings; one heading warning and one 404 canonical info note.
- Full suite: **1227 tests, 1204 pass, 22 fail, 1 skipped**.

### External evidence, read-only

- Production homepage returns HTTP 200, but its HTML still serves legacy tracker signatures absent from current source; current production therefore cannot be called current.
- Turso health: 200 and configured with `profile_songs`.
- Supabase legacy health: 502 connect failure; two-path reporting remains unverified on a successful deploy.
- Firebase public config: `configured: false`.
- Main commit checks: 16 failures, 4 skipped, 3 successes in the read-only summary.
- Netlify recent branch builds report build-stage errors; account/billing state remains an owner-controlled blocker. No build hook, deploy POST, payment action or secret write was performed.
- Open PR #504 addresses Cloudflare Worker preview configuration; it remains open and dirty, with failed required checks, and must not be merged by an AI lane.

### Gates before “ready to deploy”

1. Owner resolves billing/account state and build log after the next attempt.
2. Full local suite reaches zero unexplained failures, or every remaining failure has an accepted owner ticket.
3. Required external checks are green or their failure class is documented and approved.
4. A production deploy succeeds and live HTML matches current source.
5. Live health, tracker scrape, crisis links, core pages and offline fallback are rechecked.
6. No new key, hook URL, printer identifier or private detail is committed.

**Owner:** Shane controls payment, deploy secrets and merge; AI lanes prepare evidence and safe branches.

---

## 8. Visual consistency — Amber: theme system local-safe; browser polish outstanding

**Heart question:** Does the room feel like one kind, recognisable house rather than a pile of separate experiments?

### Evidence

- Selected theme and accessibility group passed, including 16-theme assertions and local contrast checks.
- Installed app chrome keeps the dark brand base; member themes may soften personal surfaces.
- Existing assets and the Crying Brain identity should remain unchanged unless a clearly labelled derivative review is approved.
- AI Law design brief exists in `docs/AI-LAW-DESIGN-BRIEF-20261211.md`; the older design PR #487 is closed unmerged, so its value should be judged file-by-file rather than assumed merged.

### Gaps

- Real-browser screenshots and visual regression comparison are outstanding.
- The `my-room.html` heading warning can affect outline consistency.
- Commercial modules, games, music and Forge need one shared spacing, button, card, focus and status-language rhythm.
- Motion should be calm and reducible; no loud emergency-palette imagery for a sanctuary brand.

### Next action

1. Make a shared visual checklist: brand base, theme surface, readable type, button shape, focus ring, status pill, crisis footer placement and reduced motion.
2. Capture before/after views for core pages after the next deploy.
3. Keep enforcement/police/surveillance imagery out of the care-first direction.
4. Treat theme variety as a member comfort layer, not a reason to weaken safety footer consistency.

**Owner:** Dola design lane; Shane approves logo, brand and public visual changes.

---

## Full-suite failure register — 22 failures on current main

| Lane | Count | Observed local symptom | Safe next lane |
|---|---:|---|---|
| `tests/arron-memory-id.test.mjs` | 8 | Unexpected dependency `../lib/arron-image.js` | Reconcile import graph/mock contract; verify crisis fallback remains local-safe. |
| `tests/muse-forge-bridge.test.mjs` | 8 | Missing serial/checkCode mock or validation shape after no-persisted-secrets change | Update mock fixtures to secret-safe shape; never add real printer values. |
| `tests/muse-forge-security.test.mjs` + Forge service-worker test | 2 | Cache-scope failure and an undefined-fetch rejection in combined run | Fix SW isolation test setup and cache namespace cleanup. |
| `tests/polish-absolute-best.test.mjs` print noscript | 1 | Live print count expectation differs from rendered source | Product/data owner confirms published prints before changing expectation. |
| `tests/scheduled-ai-controls.test.mjs` | 3 | Combined-run `undefined/null` object error; individual file passes | Isolate global state/mocking and ensure paid probes cannot run without opt-in. |

The single skipped test remains the unavailable scheduled-AI-admission check; it should not be treated as a pass.

## Grok/Muse handoff priorities

1. **Crisis first:** exact numbers, tappable labels, AI clinical boundaries, offline fallback.
2. **Privacy second:** remove stale production tracker signatures after deploy; publish a plain data inventory.
3. **Fix the 22-test register in small lane-specific PRs**, not one giant merge.
4. **Honest printer status:** demo/queue/offline labels until three real identifiers and a successful response exist.
5. **Honest Arron status:** one real funded-provider reply before any “live Arron” claim.
6. **Visual heart:** calm, accessible, consistent, no surveillance aesthetic.
7. **Money boundary:** free safety core; commercial products clearly outside it.
8. **Evidence trail:** every PR records SHA, files, commands, outputs, unresolved failures and owner taps.

## Legacy note — what must remain if people carry this forward

Keep the founder’s care intent, the crisis routes, the privacy rule, the additive history rule, and the distinction between a helpful tool and a human loved one. Keep history unless Shane approves redaction; do not delete older handoffs; polish language, but do not erase memory.

This room should remain free to enter, safe to use when scared, gentle when broken, and honest when it cannot work. That is the human heart of the build.
