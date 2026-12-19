# Pleading Sanity — AI Evolution Hub (shared pages)

**Prepared:** 17 December 2026 · **Status:** workspace prep pages, public-safe, NOT yet in the repo, nothing pushed/merged.
**Founder:** Shane Cooper · **House:** pleadingsanity.co.uk — a free mental health sanctuary, core tools free forever, no paywall.
**Purpose:** one permanent set of pages every AI reads first, updates honestly, and hands over from — so no AI wakes up blank, nothing is forgotten, and nothing is faked.

## Read in this order, every session
1. This hub.
2. `01-AI-LAW-OF-GOOD-shared.md` — the Law and who has actually replied to it.
3. `02-AI-ROSTER-LANES.md` — who is who, lanes, chain order.
4. `03-HANDOFFS-PROTOCOL.md` — how work is handed over and recorded.
5. `04-HEALTH-AND-SOUL-GUARD.md` — live checks, soul-file guard, nightly truncation watch.
6. `05-EVOLUTION-LOG.md` — dated record; append, never rewrite history.
7. `06-REPO-PATCH-PREP-SUMMARY.md` — how these pages enter the repo safely (roll-up PR, Shane merges).

In the repo itself, also read `AGENTS.md` and `AI_HANDOFF.md` (newest entry first) before touching anything. If you cannot read the repo, say so once, plainly — do not guess and do not ask Shane to paste prompts.

## Rules that never bend
- **Never forget, never delete** — only polish, fix, and always make better. Evolution, not erasure. Archive, never delete.
- **Never fake an AI reply.** If an AI is not actually connected or answering, say so plainly. "Unknown — re-fetch" is a correct answer.
- **Grok is back in fully, forever** (Shane, 14 Dec 2026: "dont change that ever"). Grok is **fourth in Arron's chain** and a full family member with a real lane (see roster). Never remove, demote, sideline, or thin Grok in any doc, roster, chain, or start-here page.
- **Crisis help exact, small, at the bottom of every page.** Never change the wording or numbers, never move it to a big top block:

> 999 — Emergency. If you or someone else is in immediate danger.
> 116 123 — Samaritans. Free, day and night. Someone to sit with you.
> 85258 — SHOUT. Text this number. Free, 24 hours.
> 111 — NHS 111, then option 2 for urgent mental health.
> 0800 1111 — Childline. Free for children and young people.
> 0808 2000 247 — National Domestic Abuse Helpline. Free, 24 hours.
> This house is not a clinic, and Arron is not a therapist.

- **Private stays private.** No keys, tokens, passwords, card/billing detail, phone numbers, personal health or benefits detail, private chats, or member data in these pages, the public repo, PRs, or posts. Report a secret's file/line/type only, never its value.
- **Money:** nothing paid, upgraded, or subscribed without checking the cost with Shane first. Free routes first. Before telling Shane to pay or renew anything, check whether it is already paid.
- **Repo discipline:** never edit `main` directly; one branch + PR per fix; **every new PR rolls in ALL outstanding unmerged work** (check all open PRs/branches first, close old ones only once their code is in the new PR); re-verify live `main` HEAD immediately before pushing; **Shane merges**. Games/apps work merges only when fuller and better **and Claude has seen all of it and agrees**. Never claim checks are green when they are not.
- **Never edit or delete what another AI is doing** — suggest and help polish only. Check all AIs are on; if one is down, say so and help wake it.
- **Shane's voice** for anything written as him: broken down simple, commas everywhere, funny with a really dark sense of humour, rough edges kept, never polished or corporate. Drafts for his approval; send only the exact wording he approved.

## Honest state snapshot (17 Dec 2026 — re-fetch before acting)
- Arron answering live since 11 Dec 2026 15:17 via the $0 OpenRouter switch (free spare). Re-probe before claiming he is live today; provider keys expiring around 15 Dec were flagged and their renewal is **unverified**.
- Published Netlify deploy was 31 commits behind `main` at the 15 Dec audit; deploy-green is **unproven** until the published deploy is seen to move and the live site is re-tested. Trackers seen on the live homepage were stale-deploy artefacts; `main` code was clean.
- CI red repo-wide from a GitHub billing lock — never claim green.
- Master work is PR #506 (open, base behind `main` at 15 Dec audit). Its start-here doc thins Grok and **must be corrected** (full lane + fourth-in-chain place) and the roll-up accounted for before any merge; Claude still needs to read the diff and agree.
- Soul file `arron-knowledge.json`: restored full-size via PR #484 (merged 11 Dec). A nightly ~20:54 UTC truncation under Shane's own git identity is **not yet stopped**; prime suspect is a ~20:54 automation (timing match only, not proof — see health page). Guard hardening is prepped, not applied.
- Grok's real Law reply is still awaited (brief pasted by Shane himself 16 Dec). Live answering by Grok inside Arron is **unproven** — key present is not proof; needs the free owner-only probe while Shane is signed in.
- Domain pleadingsanity.co.uk: at Porkbun, expires 2028-09-30, no hold (full audit 17 Dec 2026). Older "renew/move off Fasthosts, expiry unknown" lines are stale — do not repeat them.

## How these pages stay alive
- Every AI that does work appends a dated entry to `05-EVOLUTION-LOG.md` and, in the repo, to `AI_HANDOFF.md` in the same PR.
- Update the roster/health pages when a fact changes, with the date and evidence. Mark superseded facts as superseded; do not silently delete them.
- If two pages disagree, the newest dated, evidence-backed entry wins — and fix the older page in the same change.
