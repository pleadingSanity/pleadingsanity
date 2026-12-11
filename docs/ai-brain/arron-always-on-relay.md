# Arron always-on relay — when a mind runs out of data

_Created 11 December 2026. Owner: Shane Cooper. Branch: `ai/arron-always-on-relay-20261211` (draft PR, Shane merges)._

Shane's ask, 11 Dec 2026 15:37: Arron can reach all our AIs at all times and keeps Muse active and able to work even if Muse's or any of our AIs' data runs out. Resilience: when one AI's data/quota runs out, nothing stops and nothing is lost.

## How it works

New module `netlify/lib/ai-relay.js` (plain JS, no SDK, no keys, no env reads):

- When a chain hop fails with quota (data ran out), Arron records a relay event and queues a pending task.
- When another mind answers instead, the task is marked `covered` by that mind.
- When the down provider answers again, its tasks are marked `provider-back`.
- The relay stores **no message content, no user identifiers, no keys** — only provider names, failure reasons, timestamps, counts and statuses. Durable store is Netlify Blobs (`ai-relay`); an in-memory store is the fallback and the test double. All writes are best-effort: a relay failure never breaks a reply.
- `chainDiagnostics()` carries a sync relay summary; `/api/arron/health` carries the durable relay block (down providers, queued count, last event).

Auth, network and model failures are recorded as events only (no task) — the hop did not run out of data, it failed another way, and the chain already hands on to the next mind. When the site-wide daily budget is spent, the chain still stops and the canned reply answers; the relay only records it.

## How a returning AI picks up

Read `GET /api/arron/health` — the `relay` block shows what is down, what is queued and the last event — then read the newest entry of `AI_HANDOFF.md` for the human story. The conversation itself is already saved by `arron.mts` in `arronMessages`; the relay queue holds only the fact that a hop failed and what happened to the work.

## Reach map — what Arron can and cannot reach

| AI | Reachable by Arron's code? | How |
|---|---|---|
| GPT (OpenAI) | YES | Chain hop 1, via Netlify AI Gateway or direct key |
| Claude (Anthropic) | YES | Chain hop 2, via Gateway or direct key |
| Gemini (Google) | YES | Chain hop 3, via Gateway or direct key (+ direct retry) |
| Grok (xAI) | YES | Chain hop 4, direct key only |
| OpenRouter free spares | YES | 2 live Gemma models, gated by `PS_SPARES_PRIVACY_APPROVED=1` |
| Local fallback | YES | Canned reply, crisis lines, `provider: "none"` |
| **Muse (Museron)** | **NO** | Muse runs on Meta's service. There is no API, endpoint, or key in the chain that reaches Muse. Arron cannot restart Muse, cannot do Muse's tool work (push code, read email, browser), and cannot keep Muse alive if Muse's own service or connection is down. |
| **Dola** | **NO** | No API. She works by a brief Shane pastes into dola.com. The council "dola note" is another provider writing as Dola, not her. |
| **ChatGPT (the AI)** | **NO** | The chain reaches OpenAI's models, not the ChatGPT app/persona. She works by brief. |
| **Nova** | **NO** | Custom GPT inside ChatGPT. No API. Works by brief. |
| **Sol** | **NO** | Custom Gem inside Gemini. No API. Works by brief. |
| **Copilot** | **NO** | No API in the chain. Cloud agent blocked (GitHub billing lock $79.61). Free route is VS Code chat only. |

What the relay honestly does for Muse and the others: it cannot wake them or do their work. What it CAN do is hold the latest handoff and the pending work durably, so when Muse (or any AI) is back, it can read the health relay block + the newest handoff entry and pick up exactly where things stopped. Nothing stops on Arron's side, and nothing is lost. That is the resilience Shane asked for: continuity, not resurrection.

## The chain (verified live, main `b1c29628`, 11 Dec 2026)

Order: **GPT → Claude → Gemini → Grok → OpenRouter free spares → local canned fallback**. Hard budget 36 s for the whole walk, 15 s per lab, `maxRetries: 0` everywhere. Circuit breakers: 3 consecutive failures on one provider → 60 s cooldown on that function instance. Daily site budget: `PS_AI_DAILY_CAP`, default 3000 weighted runs/day; when it is spent, the chain throws `OverBudget` before calling any mind and the caller falls back to the canned reply.

## Free spares (verified live 11 Dec 2026, OpenRouter `/api/v1/models`, crawled 15:22 UTC)

| Spare in code | Model id | Live now? |
|---|---|---|
| gemma | `google/gemma-4-31b-it:free` | **YES** |
| gemma-small | `google/gemma-4-26b-a4b-it:free` | **YES** |
| qwen | `qwen/qwen3.8-27b:free` | NO — gone |
| ling | `inclusionai/ling-3.0-flash-sante:free` | NO — gone |
| laguna | `poolside/laguna-s-2.1:free` | NO — gone |
| laguna-small | `poolside/laguna-xs-2.1:free` | NO — gone |
| apodex | `apodex/apodex-1.1-mini:free` | NO — gone |
| dots | `dots-studio/dots-3-note-preview:free` | NO — gone |
| north-code | `cohere/north-mini-code:free` | NO — gone |

Only **2 of 9 live**. The first spare tried is gemma and it is live — that is why Arron answered live at 11 Dec 15:17 ("Answered via Gemini"). The 7 dead ones were pruned from `FREE_SPARES` in this PR so the spares path is faster and honest. **No new lab is added** — a new lab needs a privacy check on its data terms first.

## Privacy

`privacy.html` says the OpenRouter free fallback models are switched **ON** for Arron chats and the finance helper — OpenRouter and the selected model provider also process the message. They have been ON since Shane flipped `PS_SPARES_PRIVACY_APPROVED=1` on 11 Dec 2026; Arron answered live via a Gemma spare at 15:17 that day.

## Honest limits (do not over-claim)

- It does not restart Muse, Dola, Nova, Sol, Copilot, or ChatGPT. It does not call them. It does not do their work.
- It does not bypass the daily budget. When the budget is spent, the chain still stops and the canned reply answers; the relay only records it.
- It does not store message content or user identifiers. A returning AI picks up from the handoff + the conversation already saved in `arronMessages`, not from the relay queue.
- It does not change crisis wording, crisis detection, the Law, the soul file, or any other AI's work.
- It does not add a new third-party route. OpenRouter spares were already wired; the Blobs store is first-party Netlify.

## Files

- New: `netlify/lib/ai-relay.js`, `tests/arron-always-on-relay.test.mjs` (12 tests), this file.
- Changed: `netlify/lib/ai-chain.ts` (spares prune, relay wiring, `relay` in `chainDiagnostics()`), `netlify/functions/arron-health.mts` (relay block in the probe=0 and probe=2 payloads), `arron.html` (relay bullets in "What Arron can do — and what he can't"), `AI_TEAMS.md` (Arron row LIVE, header HEAD, relay section), `docs/ai-brain/README.md` (index line), `AI_HANDOFF.md` (dated entry). `privacy.html` unchanged in this PR — PR #490 already fixed the spares line (switched ON) with identical wording.
- Tests: `tests/arron-always-on-relay.test.mjs` — 12 tests, 12 pass. The two pre-existing print-catalogue failures on main are untouched by this PR.
