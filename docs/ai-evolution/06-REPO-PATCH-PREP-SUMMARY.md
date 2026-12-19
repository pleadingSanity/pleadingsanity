# Repo Patch Prep Summary — AI evolution pages + soul guard

**Status: PREP ONLY, 17 Dec 2026.** Nothing pushed, merged, deleted, spent, sent, or posted. This page is the exact plan for the next roll-up PR so any AI can execute it without re-deriving it. Shane merges; Claude must read the diff and agree (games/apps rule applied to this master-touching change as good practice).

## Before writing any code
1. Re-fetch live `main` HEAD, all open PRs and branches. **Do not patch from old workspace checkouts** — the checkout inspected 17 Dec was PR #405-era with local modifications; it is evidence about guard/copy divergence only, not a base.
2. Roll-up check: PR #506 (master) + every other open PR/branch. This patch either rolls into #506's successor or becomes the new roll-up PR containing #506's substance. Close old PRs only once their code is in.
3. Confirm which soul-file copy the live site actually reads (root vs `content/`) from current code before touching either.

## Proposed changes (one roll-up PR)
### A. Shared pages into the repo
- Add `docs/ai-evolution/00-README-AI-HUB.md` … `06-REPO-PATCH-PREP-SUMMARY.md` (these workspace pages, public-safe as written).
- Link them from `AGENTS.md` (read-first list) and add a dated `AI_HANDOFF.md` entry in the same PR. Do not create a second competing handoff system — `AI_HANDOFF.md` stays the append-only log; these pages are the stable reference it points to.
- Record Shane's 14 Dec 2026 instruction in-repo: **Grok alive, back in fully, forever, fourth in chain** — in the roster/hub and wherever the start-here doc lives.
- Correct PR #506's start-here Grok line: full lane (voice/social drafts for Shane's approval, X/TikTok reach, SEO/site-speed watch, independent review) + fourth-in-chain place. No thinning anywhere.
- Mark superseded lines as superseded in place (never delete): old "no purple/pink" brand lock (founder direction 28 Nov/10 Dec wins), old domain-expiry/Fasthosts lines (Porkbun, expires 2028-09-30, audited 17 Dec), stale free-spares lists.

### B. Soul-file guard hardening (`scripts/validate-arron-knowledge.mjs`)
Current: exists + no placeholders + valid JSON + ≥5 keys + ≥1,000 bytes. Replace with:
1. Required-key list = restored 45-key set; fail on any missing/empty crisis, identity, chain, covenant keys.
2. Size floor ≥40,000 bytes.
3. Exact crisis-string checks inside the soul file.
4. Approved-hash manifest (`arron-knowledge.manifest.json`: SHA-256, bytes, key count, provenance commit, approver, date); mismatch fails unless manifest updated in same PR with the diff shown.
5. Canonical-copy enforcement: validate the canonical path; `content/` copy synced/generated in same PR or archived with dated note — divergence fails CI.
6. Keep `.github/workflows/arron-knowledge-integrity.yml` triggers (PR + push to `main`); note honestly in PR body that CI is red from the billing lock, so the guard is proven by local runs + tests until billing clears — never claim green.

### C. Tests to add/run
- Validator unit tests: stub (666-byte/5-key) fails; 6-key/1,001-byte stub fails; missing crisis key fails; altered crisis number fails; hash mismatch without manifest update fails; restored baseline passes.
- Existing suite full run; pre-existing failures reported as pre-existing with baseline evidence.
- Synthetic crisis-path tests (provider success/failure/timeout/refusal/rate-limit/all-quiet) — time-to-human-help measured.
- Secret scan of diff (report file:line:type only, never values); private-detail scan (no phone/health/benefits/billing content in added docs).
- Mobile/a11y checks only if pages render on site; docs-only change = state that plainly.

## PR body must contain
Base `main` SHA · roll-up inventory (every open PR/branch checked, what rolled in, what remains and why) · files changed · tests run with results · NOT-verified list (live Grok answering, deploy state, key renewals) · crisis untouched statement · Grok fully-in/fourth statement · £0 spend · rollback (revert PR; soul file itself untouched by this patch unless Shane separately approves a soul diff).

## Explicitly NOT in this patch
- No soul-file content edits (incl. redaction — Shane's separate call).
- No chain reordering, no provider/model swaps from automation emails, no paid calls.
- No crisis wording/label changes (label pick pending with Shane).
- No automation changes (Grok cadence is Shane-only, in grok.com/automations).
- No merges by any AI. Shane merges.
