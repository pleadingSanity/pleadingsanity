# Grok work prompt — human-heart audit and safe fixpacks (13 Dec 2026)

**Paste-ready, public-safe version.** No token, hook URL, printer identifier, payment detail, private family detail or billing identifier belongs in this prompt. Shane owns merge, spend, deploy secrets and production decisions.

## Context you are picking up

Repository: `pleadingSanity/pleadingsanity`
Reviewed base: `b2b12a3b87be46c1aadc7be8a5439105a2c4dfc2`
Dola documentation branch: `docs/human-heart-readiness-map-20261213`
Read first, in this order:

1. `docs/HUMAN-HEART-READINESS-MAP-20261213.md`
2. `AI_LAW_OF_GOOD.md`
3. `docs/AI-LAW-OF-GOOD-INDEPENDENT-REVIEW.md`
4. `docs/AI-LAW-DESIGN-BRIEF-20261211.md`
5. Top dated entries in `AI_HANDOFF.md`
6. Current open PR #504 and the closed design PR #487 for lessons; do not assume either is merged.

## Current verified local evidence on the reviewed base

- `npm ci` exit 0.
- `node scripts/validate-build.cjs` exit 0.
- `npm run build` exit 0.
- Strict site audit: 98 HTML pages, 1619 files, 0 errors; one `my-room.html` H1-structure warning; one informational `404.html` canonical note.
- Selected crisis, accessibility, theme and provider-honesty group: 643 passed, 0 failed.
- Supporter, payment-verification and catalogue group: 62 passed, 0 failed.
- Full suite: 1227 tests, 1204 pass, 22 fail, 1 skipped.

## The 22 full-suite failures to investigate in small lanes

1. `tests/arron-memory-id.test.mjs` — 8 failures: unexpected dependency `../lib/arron-image.js`.
2. `tests/muse-forge-bridge.test.mjs` — 8 failures: missing secret-safe mock serial/checkCode or validation shape after current main stopped persisting printer credentials.
3. `tests/muse-forge-security.test.mjs` and Forge service-worker coverage — 2 failures: cache-scope test failure and undefined-fetch rejection in combined run.
4. `tests/polish-absolute-best.test.mjs` — 1 failure: print noscript live-print count expectation differs from rendered source.
5. `tests/scheduled-ai-controls.test.mjs` — 3 failures only in combined run; individual file passes; likely global mock/state isolation or null object setup issue.

Do not force a green result by deleting tests, weakening safety rules, committing real printer details, or marking a paid probe ready.

## External evidence already observed

- Production homepage returns HTTP 200, but live HTML still serves legacy analytics/ad signatures absent from current main source. Treat production as not-current until a successful deploy and live scrape prove otherwise.
- Turso public health: configured/OK with `profile_songs`.
- Supabase legacy health: 502 connect failure; verify again after a successful deploy.
- Firebase public config: `configured: false`; do not start a Firebase migration without Shane's approval.
- Main commit check summary includes failures and skips; open PR #504 remains open and dirty with failed required checks.
- Recent Netlify branch builds failed during the build stage; the account/billing condition remains Shane-only. AI must not POST a build hook, deploy endpoint, payment endpoint or secret endpoint.

## Your audit lane

Produce separate small branches and PRs where code changes are needed. Keep the documentation map in its own PR; do not mix it with a broad fixpack.

### 1. Crisis integrity

- Keep these routes exact: `999`, Samaritans `116 123`, SHOUT `85258`, NHS `111`, Childline `0800 1111`, Domestic Abuse Helpline `0808 2000 247`.
- Never paraphrase, move, style away or replace a human route with an AI-only answer.
- Check Arron fallback, Forge, music, home and core pages for accessible tappable crisis links.

### 2. Accessibility and visual heart

- Address the `my-room.html` H1 warning with a minimal markup fix if appropriate.
- Confirm 16-theme contrast, labels, focus visibility, reduced motion and tap-target behaviour.
- Recommend a real-device screenshot pass; do not call visual work final from static tests alone.
- Keep the care-first plum/navy/rose visual direction; no police, CCTV, handcuff, siren or surveillance imagery.

### 3. Privacy boundary

- Verify no executable third-party tracker signature remains in current shipped HTML/JS source.
- After Shane allows production deployment, rescrape live HTML and report any remaining legacy signatures.
- Build a plain privacy inventory: local-only data, first-party anonymous notes, backend provider data, payment/customer data and printer data.
- Keep private family details, ownership figures, keys, hook URLs, payment tokens and printer identifiers out of public files.

### 4. Free-versus-paid separation

- Confirm crisis, Arron fallback, journal, games, frequencies and music sanctuary remain free and ungated.
- Keep supporter, prints, Insane Solar and creator/commercial tools visually and logically separate.
- Payment errors must be plain and generic; no provider key, order secret or internal stack detail in public copy.

### 5. Honest statuses and backends

- Fix Arron memory import/test isolation.
- Rebuild Forge bridge mocks without real credentials; labels must remain `demo`, `offline`, `queued`, `ready to send` only after a real printer response.
- Fix service-worker cache scope so only `muse-forge-*` caches are managed.
- Verify Supabase/Turso/Firebase statuses from safe public endpoints only; never claim Arron live from key presence.
- A funded Arron reply requires an observed real answer before any “live” wording.

### 6. Test discipline

Run and record:

```bash
npm ci
node scripts/validate-build.cjs
npm run build
npm run audit:site
npm test
```

For each PR report: exact base SHA, head SHA, changed files, commands run, pass/fail counts, unresolved failures with owner, and what was not verified.

## Hard boundaries

- Never push directly to `main`.
- Never merge a PR; Shane merges.
- Never spend money, change billing, POST a build hook, deploy endpoint or payment route.
- Never commit keys, hook URLs, printer serial/IP/check code, private family details or internal financial figures.
- Never claim a live printer, funded Arron reply, external AI endorsement, successful production deploy or green external check without evidence.
- Preserve history additively; archive rather than delete; only redact private data under Shane's decision.
- Keep crisis wording unchanged in this audit cycle.

## Desired output

1. A review note against the readiness map: green, amber or red for each of the eight domains.
2. Small lane-specific PRs for code/test fixes, each with a clear diff and test evidence.
3. A blocker list for Shane: billing/build owner action, printer verification, Arron funded-key verification, product-data decisions, visual screenshot pass, and approved public copy.
4. A short human-heart closing paragraph that keeps the sanctuary warm, honest and free.
