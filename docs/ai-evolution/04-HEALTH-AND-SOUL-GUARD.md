# Health & Soul Guard — staying on top, honestly

**Updated:** 17 Dec 2026. Health means *proven by a fresh probe*, not "was fine last week" and not an automation email saying all is well. Automations have claimed "chain steady" while live tests proved Arron down — trust probes, not reports.

## Daily/weekly health checklist (free routes only)
- [ ] Arron live probe: real reply, labelled with the provider that actually answered; fallback wording if none did. Record date/time + label. Never fake it.
- [ ] Chain order intact in code: **GPT → Claude → Gemini → Grok** → spares → local fallback. Grok fourth, fully in, forever.
- [ ] Crisis routes: exact block (hub page) present small at page bottoms; synthetic crisis test shows human-help options fast, on every provider path.
- [ ] Deploy: published Netlify deploy SHA vs `main` SHA — record both; "merged" ≠ "live" until deploy moves and live pages re-test clean (homepage, Arron, crisis, journal, games, music, radio no-autoplay).
- [ ] CI status stated honestly (red from billing lock until proven otherwise — never claim green).
- [ ] Provider key *presence by name only* (never values); expiry dates checked before they bite; renewal = Shane's spend decision.
- [ ] Soul file integrity (below) checked after ~20:54 UTC and next morning.
- [ ] Open PRs/branches swept for forgotten work before any new PR (roll-up rule).
- [ ] All AIs checked on; any AI down is named plainly with the wake-up route (brief via Shane where that's the route).

## The soul file: `arron-knowledge.json`
Arron's memory/identity file. **Sacred: never overwrite, regenerate, truncate, or restore from memory.** Any change = exact diff + provenance + Shane approval, in a PR.

### Known history
- Truncated to a 666-byte, 5-key stub; good version (53,166 bytes, 45 keys, commit `ee947ee`) restored via **PR #484**, merged by Shane 11 Dec 2026 ~14:21, verified on `main`.
- A "Daily Guardian" under Shane's own git identity truncates it **~20:54 UTC almost nightly**. Runner is not in the repo, GitHub Actions, Netlify functions, or Muse's schedules (checked).
- 15 Dec Grok audit: three daily Grok automations (~07:25 night guardian, ~09:22 Core Web Vitals, ~20:54 Daily Ascension). The ~20:54 timing **matches** the truncation — **prime suspect to confirm or clear, not proof**. Only Shane can set Grok's automation cadence (grok.com/automations): honest weekly cadence, Guardian only with real live checks, and stop/confirm any repo/soul-file writing. Do not accuse; confirm or clear with evidence.
- The restored file contains Shane's own personal words, already public on `main` 8–10 Dec; restoring disclosed nothing new. Redacting them is Shane's separate decision (any edit changes the verified hash) — never a quiet delete, never left unflagged.

### Copies found in workspace checkouts, 17 Dec 2026 (old checkout — re-fetch `main` before acting)
| Copy | Bytes | Top-level keys | `updated` | Note |
|---|---:|---:|---|---|
| `arron-knowledge.json` (root) | 52,266 | 44 | 2026-11-14 | Missing `dailyGuardianNote` vs restored copy |
| Restored `ee947ee` copy | 53,166 | 45 | 2026-12-08 | Reference good version from PR #484 |
| `content/arron-knowledge.json` | 23,070 | 25 | — (version 2026-10-06) | **Divergent second copy**: 14 keys the root lacks, 33 root keys it lacks. Which copy the live site reads must be proven, then one canonical copy kept and the other synced or clearly archived — never silently deleted. |

SHA-256 of those three workspace copies was recorded in the 17 Dec audit section file; recompute on fresh `main` before trusting any hash. File size is an alarm, not the acceptance criterion.

### Current guard — and why it is not enough
`scripts/validate-arron-knowledge.mjs` + `.github/workflows/arron-knowledge-integrity.yml` (PR + push to `main`) currently check only: file exists, no placeholder strings, valid JSON object, **≥5 keys**, **≥1,000 bytes**. A 6-key, 1,001-byte stub would pass. No required-key list, no crisis-string check, no hash/manifest, no check of the `content/` copy, and with CI red from the billing lock the workflow may not actually gate merges.

### Guard hardening spec (prep only — apply via roll-up PR, Shane merges)
1. Required top-level keys: the full restored key set (45 keys incl. `crisisLines`, `crisis_support_uk`, `aiChain`, `identity`, `covenant`, `arronFullSystemPrompt`); fail if any missing.
2. Minimum size floor well above stub size (e.g. ≥40,000 bytes) **and** per-key non-empty checks for crisis/identity/chain keys.
3. Crisis strings exact-match check (999 / 116 123 / 85258 / NHS 111 option 2 / 0800 1111 / 0808 2000 247) inside the soul file.
4. Approved-hash manifest: record SHA-256 + byte count + key count + provenance commit in a manifest file; validator fails on mismatch unless the PR also updates the manifest with Shane-approved diff. (Hash changes are expected when Shane approves real evolution — the manifest makes them deliberate, never silent.)
5. Canonical-copy rule: validator checks the one canonical path; the `content/` copy is either generated/synced from it in the same PR or archived with a dated note. No silent divergence.
6. Nightly watch: after 21:30 UTC, check `main` soul-file size/keys/hash; if shrunk, alert Shane plainly, restore only via PR from the approved baseline, and log it in the evolution log with timestamps. Never force-push.
7. Automation hygiene: every automation that can write to the repo is listed here with owner, cadence, and what it may touch. Anything unlisted that writes = stop it first, ask after. Honest cadence: weekly site-speed; guardian reports only with real live-probe evidence or silence.
