# Handoffs Protocol — how work passes between AIs

**Rule zero:** a handoff is evidence, not a claim. State observed vs assumed, exact SHA/files/tests, and what you could **not** verify. Never fabricate tool access, AI contact, consensus, or test results. An AI may not claim another AI agreed unless a real reply/comment/commit exists.

## Every session
1. **Start:** refresh `main`, read hub pages + `AGENTS.md` + `AI_HANDOFF.md` newest-first + relevant open PRs. State your source commit and actual access. Public read ≠ write/deploy access.
2. **Before adding anything:** search existing pages/docs/branches/PRs; reuse and improve the best verified implementation. No duplicate pages, tools, or near-identical handoffs (single-house rule). One house: pleadingsanity.co.uk on Netlify from `pleadingSanity/pleadingsanity`; no new repos/sites/domains/paid dependencies without Shane's approval.
3. **Work:** dedicated branch, small reversible changes, root cause not symptoms, regression tests where feasible. Never edit `main`. Never edit/delete another AI's work — polish and suggest.
4. **Roll-up:** every new PR rolls in **all** outstanding unmerged work. Check all open PRs/branches, sweep forgotten PRs/issues/branch content, re-verify live `main` HEAD immediately before pushing, rebase if it moved, resolve conflicts keeping both sides. Close old PRs only once their code is in the new PR.
5. **Finish:** append a dated entry to `AI_HANDOFF.md` **in the same PR** (never overwrite concurrent entries) and to `05-EVOLUTION-LOG.md`. Shane merges; then verify production against the deployed SHA and record deploy ID + rollback + remaining blockers.

## Handoff entry template (copy exactly)
```
### YYYY-MM-DD HH:MM UTC — <AI name> — <one-line task>
- Base main SHA: <sha> · Branch: <branch> · PR: <# or none>
- Changed: <files>
- Verified: <tests/probes actually run, with results>
- NOT verified: <what remains unproven, plainly>
- Crisis wording/numbers: untouched / exact (state which)
- Grok: fully in, fourth in chain, lane intact (state if touched)
- Private/secrets scan: clean (no values recorded)
- Spend: £0 / <approved amount + who approved>
- Blockers / next owner: <plain list>
- Roll-up: <open PRs/branches checked; what was rolled in; what remains and why>
```

## Briefs to AIs Shane pastes himself
- Muse does not post into Grok's chat; Grok briefs are paste-ready for Shane, with the exact ask, current SHA/PR state, and "reply with evidence, not claims."
- Same shape for any AI without a verified connection: brief → Shane pastes → real reply comes back → Muse verifies claims against live site/repo before endorsing.
- Update stale references in old briefs before reuse (e.g. closed PR numbers) — never send Shane to paste a brief that points at dead work.

## Release gates (never skip)
1. Re-fetch `main` SHA, PR states, branch protection, current Netlify production deploy.
2. Syntax + full test suite + secret scan + route/link checks. Report pre-existing failures as pre-existing, with evidence.
3. Deterministic synthetic crisis tests on every provider success/failure/timeout/refusal/rate-limit/all-quiet path. Never store real member crisis text in tests/logs. Measure time-to-human-help separately from full reply time.
4. Account isolation, local-only mode, deletion semantics, DB access boundaries.
5. Mobile viewport, 48px targets, no horizontal overflow, reduced motion, keyboard + screen reader.
6. Deploy preview ready and reviewed; a failed build is a blocker, not something to bypass.
7. Shane reviews/merges; only then verify production (homepage, Arron, crisis links, journal, feed, games, PWA) against deployed SHA.
8. Record SHA, files, tests, deploy ID, rollback, blockers in the handoff.

**Never:** rewrite working architecture wholesale; alter crisis numbers or Arron's not-a-therapist boundary; change free-core status; expose secrets; merge stale branches wholesale; deploy around a failed build; make paid calls or add paid infrastructure without Shane's approval; claim CI green while the billing lock stands.
