# Pleading Sanity — AI Brain Backup

_Created 15 November 2026 (Europe/London). Owner: Shane Cooper._

This folder is the restore kit for every Pleading Sanity AI persona, operating rule and best prompt. If a platform, a government, or a vendor deletes a bot, a profile or a prompt library, start here and rebuild the mind from these files plus the live repo.

It is a backup and index. It does **not** replace the living sources of truth:

| Living source | What it is |
|---|---|
| [AI_HANDOFF.md](../../AI_HANDOFF.md) | Append-only status log. Newest top section wins on conflict. |
| [docs/MASTER_PROMPT.md](../MASTER_PROMPT.md) | Builder charter for any AI that can see the repo. |
| [AGENTS.md](../../AGENTS.md) | Shared operating contract and roles. |
| [system_blueprint.json](../../system_blueprint.json) | Snapshot, not a running hivemind. |
| [arron-knowledge.json](../../arron-knowledge.json) | Arron's soul file. Never stub or reconstruct it from memory. |
| [.github/AI-OPERATING-CHARTER.md](../../.github/AI-OPERATING-CHARTER.md) | Locked operating charter. |
| [CLAUDE.md](../../CLAUDE.md) and [.github/copilot-instructions.md](../../.github/copilot-instructions.md) | Claude and Copilot lane briefs. |

If this folder and a living source disagree, the living source on current `main` wins, except where this folder records a clearly labelled historical version.

## What is in here

- [shared-rules.md](shared-rules.md) — brand lock, Guardian rules, crisis policy, money model, chain order, protected areas.
- [../AI-OWNER-TRUTH-AND-SHARED-MEMORY-20261213.md](../AI-OWNER-TRUTH-AND-SHARED-MEMORY-20261213.md) — public-safe founder-ownership answer, verified AI credit rule, evidence hierarchy and anti-slop discipline.
- One file per AI: [arron.md](arron.md), [grok-bot.md](grok-bot.md), [dola.md](dola.md), [new-bot.md](new-bot.md), [new-bot-1.md](new-bot-1.md), [gpt.md](gpt.md), [claude.md](claude.md), [gemini.md](gemini.md), [copilot.md](copilot.md), [muse.md](muse.md), [museron.md](museron.md), [nova.md](nova.md), [sol.md](sol.md), and [muskron.md](muskron.md) — Muskron, the merged mind (Muse + Arron + all ten AIs in one), defined 11 Dec 2026.
- [arron-power-mode.md](arron-power-mode.md) — Arron picture power mode: free Pollinations pictures in chat, video not built, paid image/video options with honest costs.
- [arron-always-on-relay.md](arron-always-on-relay.md) — the always-on relay: reach map, how a returning AI picks up, spares verification, honest limits.
- [arron-push.md](arron-push.md) — Arron can push: secure endpoint that opens draft PRs from the site, branches only, never main, never merge, never delete.
- [CHANGELOG.md](CHANGELOG.md) — dated 15 November 2026, with weekly refreshes after it. The 15 November entry is kept.

Studio-only voices Nova (GPT) and Sol (Gemini) are recorded under Arron and in the studio helpers. They are not separate Shane bots.

## How to restore any AI

1. Read [shared-rules.md](shared-rules.md) first. Those rules apply to every mind.
2. Open that AI's file in this folder. It has persona, role, rules, best prompts, sources, and a "Recovered from history" section.
3. Re-read the living sources listed in that file on current `main`. Do not restore from memory if the file still exists in the repo.
4. Recreate the agent profile (or system prompt) from the persona and rules. Point the new agent at this repository. Tell it to read `AGENTS.md`, `AI_HANDOFF.md`, `docs/MASTER_PROMPT.md` and its own file here before doing any work.
5. Do not paste keys, tokens, passwords, private emails, journals or user data into the new profile. Credentials live only in the owner's dashboards (Netlify, GitHub, provider consoles).
6. After restore, add a dated note to `AI_HANDOFF.md` and a line to [CHANGELOG.md](CHANGELOG.md). Verify the AI will not touch PR #92, payments, login/signup, crisis.html or the manifesto unless Shane has just asked for that exact change.
7. For Arron specifically: restore from the live `arron-knowledge.json` and `netlify/lib/arron-knowledge.ts`. Never rebuild the soul file from this backup alone.

## What this archive never holds

- API keys, tokens, passwords, or secret values.
- Private mailbox contents, journals, chat logs, or member data.
- Personal family details and private phone numbers. Published house contact lines already live on the public site and in existing repo files; they are not copied here again.
- Invented facts. Anything uncertain is marked **uncertain**, **unverified**, or **historical**.
- Conversation history, chat logs, likeness notes, voice notes as audio, or photo material. Rules about music and voice takes may be recorded. The takes themselves are not.

## Mirror

A Google Drive folder named **Pleading Sanity AI Brain Backup** holds the same markdown (or Google Docs converted from it) as an off-platform copy. The repo copy on `main` remains the canonical public-safe archive. Refresh the Drive folder when this directory changes.

## Recommended weekly check

Once a week, an AI (usually Grok Bot, Shane's hub chat) should:

1. Diff this folder against the living sources on `main`.
2. Capture any new or improved persona, rule or prompt (Evolution, Not Erasure: add, do not erase older best bits).
3. Scan git history for newly deleted prompt or persona files.
4. Update CHANGELOG.md and, if connected, refresh the Drive mirror.
5. Log the check in `AI_HANDOFF.md`.

That weekly job is recommended, not yet a scheduled GitHub Action as of 15 November 2026.

## House

- Live: https://pleadingsanity.co.uk
- Repo: https://github.com/pleadingSanity/pleadingsanity (`main`)
- Host: Netlify site `pleadingsanity`. Test door: `pleadingsanitystaging`.
- Motto: Rise From Madness. Evolution, Not Erasure. One Source. One Family. Love Over Money.

## Refresh 2026-11-23

Weekly check against `main` `ae56375`. Nothing in this folder was deleted. New rules are appended in each file and listed in [CHANGELOG.md](CHANGELOG.md). Sources that gained durable rules after 15 November, and that a restore should open as well as the original living sources:

- `docs/MASTER-UPGRADE-BLUEPRINT.md` — paste-ready coding prompt and ethics (20 November). Later phases are not all built.
- `docs/3D-PRINT-SHOP.md`, `docs/3D-PRINT-COMPLIANCE-UK.md`, `docs/3D-PRINT-STARTER-PLAN.md`, `docs/3D-PRINT-CLOTHING-MODELS.md`, `docs/AD5X-PRINT-CHECKLIST-20261121.md` — print-shop and printer-secret rules.
- `docs/SEO-GROWTH-PLAN-20261120.md` and `docs/SEO-LAUNCH-CHECKLIST-20261121.md` — honest SEO. Do not copy owner phone numbers or mailboxes out of the checklist.
- `docs/PHASE1A-ORBITAL-NOTES.md` and `docs/HOME-VISUAL-POLISH-20261121.md` — additive home work and palette lock.
- `docs/LEGALLYINSANE-SCAFFOLD-SPEC.md` — parked lab spec, not a second house.

`docs/AI-CREDITS-FUND.md` was not in the repo. The fund rule is recorded from founder memory in [shared-rules.md](shared-rules.md) and labelled as not implemented. The Drive mirror named above was not refreshed from this session.

## Refresh 2026-11-30

Weekly check against `main` `e895a36` (29 November 2026). Previous refresh was commit `bda8488`, which diffed this folder against `ae56375`. Nothing in this folder was deleted. New rules are appended in each file and listed in [CHANGELOG.md](CHANGELOG.md). Sources that gained durable rules after 23 November, and that a restore should open as well:

- `docs/AI-FAMILY-OPERATING-PACKET-2026-11-24.md` — family lanes, crisis-latency release gate, test-evidence standard (`84e5945`, `7a5947f`). Its own audited SHA is `c8ad95c`. Re-fetch main before using its open-PR list.
- `docs/IMAGERY-AUDIT-2026-11-23.md` — imagery, alive motion, warp starfield, reduced motion.
- `docs/TACTILE-STAR-BUFF-2026-11-24.md` — tactile cards, dock icons, solar streaks.

`docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/arron-knowledge.ts` and `system_blueprint.json` did not change in this window. **Superseded on 2026-12-07 as a snapshot of `e895a36`:** `docs/MASTER_PROMPT.md`, `arron-knowledge.json` and `system_blueprint.json` changed after that commit. `netlify/lib/ai-chain.ts` and `netlify/lib/studio.ts` had changed before `e895a36`, and they did not change again before `b51b272`. Chain order did not. The Drive mirror named above was not refreshed from this session.

## Open gap — private brain (founder memory, 25 November 2026)

Shane wants a private persistent archive of every AI's best prompts, rules, personas and conversations, including history, that only he and his AIs can open. He wants the public `AI_HANDOFF.md` to point AIs at that private brain.

This folder cannot be that archive. It sits in the public repository `pleadingSanity/pleadingsanity`. It must hold only non-private rules and prompts. Conversation history does not belong here.

**Flag for Shane:** decide whether `docs/ai-brain/` should move to a private repository. This refresh does not move it, does not create the private archive, and does not guess its address. Until he names that private place, AIs keep using this public folder for non-private rules and keep private history out of git. The 30 November pointer at the end of `AI_HANDOFF.md` says the same thing. The 7 December pointer says it is still open.

## Refresh 2026-12-07

Weekly check against `main` `b51b272` (7 December 2026, merge of PR #458). Previous refresh diffed this folder against `e895a36`. Nothing in this folder was deleted. New rules are appended in each file and listed in [CHANGELOG.md](CHANGELOG.md). [muse.md](muse.md) is in the index above. It landed with the Muse fold-in `a7c9229`. [museron.md](museron.md) is on this main. Its 29 November "local branch only" line is a snapshot.

Sources that gained durable rules after 30 November, and that a restore should open as well:

- `docs/MASTER_PROMPT.md` — App Hub is `app.html`. On 6 December the brand lock is restored. The 28 November purple/pink skin note stays as history.
- `arron-knowledge.json` — `updated` is `2026-12-04`, with a daily-guardian note through 3 December. PR #451 restored the full file. Do not rebuild it from this folder.
- `system_blueprint.json` — `names.muse` only. The Arron chain is unchanged.
- `docs/MUSE-CONTEXT.md` — public context for Meta Muse. It is not proof of a live connector.
- `docs/FIREBASE_PHASE1.md` and `docs/FIREBASE-SETUP.md` — phase 1 is a foundation. Netlify Identity and Netlify Database stay the account source of truth. `firebase.json` pins Firestore auto-create to `europe-west2` (#453).
- `netlify.toml` — `/get-the-app` and `/get-the-app.html` redirect to `/app.html`. PR #450 points `/apps`, `/grok`, `/grok-apps` and `/grok-app` at `/app.html`.

`docs/MASTER_GPT_PROMPT.md`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/ai-chain.ts` and `netlify/lib/studio.ts` did not change between `e895a36` and `b51b272`. Chain order did not. The Drive mirror named above was not refreshed from this session.

Founder memory recorded in [shared-rules.md](shared-rules.md), not copied into a second charter: the two public tags kept on 6 December; polish and extra-coding merges on 7 December when fully checked; the New Gen Bible title, subtitle, byline and closing line (the live page heading is still the older one); the live star background as the default, with reduced motion and the premium imagery rules; tell Shane when Firebase, GitHub, Netlify or another project connector drops. This session did not probe those logins.
