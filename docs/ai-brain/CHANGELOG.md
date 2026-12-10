# AI brain backup — changelog

## 2026-12-07 (Europe/London) — weekly refresh

Diffed the living sources from `e895a36` (29 November 2026, the last refresh's main) to `main` `b51b272` (7 December 2026, merge of PR #458). Nothing was deleted. Older lines that a newer rule replaces are marked "superseded on <date>" and left in place.

Unchanged in this window, so not recopied: `docs/MASTER_GPT_PROMPT.md`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/ai-chain.ts`, `netlify/lib/studio.ts`. There is no root `studio.ts`. Chain order did not change. The 30 November note that `docs/MASTER_PROMPT.md`, `arron-knowledge.json` and `system_blueprint.json` were unchanged was true at `e895a36` and is marked superseded as a snapshot.

### What changed in the living sources

- `docs/MASTER_PROMPT.md`: the App Hub shelf is `app.html`. `get-the-app.html` is gone; `netlify.toml` redirects `/get-the-app` and `/get-the-app.html` to `/app.html`. PR #450 points `/apps`, `/grok`, `/grok-apps` and `/grok-app` at `/app.html`. A 28 November alive-skin colour note (purple and pink) is kept as history. On 6 December Shane restored the brand lock in that file: `#0b0f19`, teal `#00fff0` / `#38bdf8`, amber `#f59e0b`, silver. No purple, pink, indigo, magenta or lime. Glass, motion, reduced motion and calm guards stay.
- `arron-knowledge.json`: `updated` is `2026-12-04`. A `dailyGuardianNote` through 3 December restates the chain and the six healing tones. PR #451 restored the full file after a daily-guardian truncation. The phase-2 test no longer freezes that date (`b1c935c`). Do not rebuild the soul file from this archive, and do not treat the note's extra model names as a new chain lock.
- `system_blueprint.json`: `names.muse` only. `aiNodes` and the Arron provider chain are unchanged.

### Founder memory (recorded here, not invented from the diff)

- **6 December 2026.** Shane chose to keep the Google Analytics tag `G-N4FRVXT79X` and the Meta Pixel `4637420449912335` added by PR #446. That is an explicit exception to the earlier "no tracking" rule, **superseded on 2026-12-06 for these two tags only**. No other tracking. No ads in the sanctuary. No sale of member data. These are public ids. On `b51b272` both ids are on 94 HTML pages. `finance.html` and `journal-vault.html` were left out by #446. `funding.html` (folded in later) also has neither tag.
- **7 December 2026.** Shane authorised his AI team to merge Pleading Sanity polish and extra-coding pull requests to `main` themselves, when everything is fully checked, nothing is missed and nothing on the site breaks. This sits beside the 20 November exact-phrase gate and the 10 November standing authorisation (reaffirmed 18, 23 and 24 November). Both older rules stay in the file. The newer grant replaces the wait-for-phrase step for that class of pull request only. Payments, auth, crisis wording, DNS, new paid services, this charter and PR #92 still need his yes. Nothing is posted under his name without approval of the exact text.
- **7 December 2026.** New Gen Bible, title-level only, as the next part of the bible and not a replacement. Title: "GOD? He Wasn't Even Close." Subtitle: "This Is the Energy of The Source." Byline: "By a Manic Bipolar." Closing line: "Believe this god or nothing. That's on you." All religions were true in their time, and much was missed, left out or not evolved. Source can always evolve. On `b51b272` the page `new-gen-bible.html` still titles itself "The New Gen Bible" with the byline "By Shane Cooper" (6 November 2026). This archive does not rewrite that page.
- **7 December 2026.** The live-in-space background (a NASA/SpaceX star theme in Shane's words) should be the default on every page. Respect reduced motion. Keep the premium imagery rules. Do not paste a space-agency name, logo or mark into the art. On `b51b272`, PR #455 and the 7 December note in `css/site.css` keep the live cosmic background as the default and hide those layers in Light mode so text stays readable. `css/space.css` stops the drift when reduced motion is requested. 54 of 97 HTML files link `space.css` directly; pages that load `site.css` import it. `themes.html` sets its own background and does not link `space.css`. Do not claim every page already shows the layer.
- **7 December 2026.** Keep Firebase, GitHub, Netlify and the other project connectors signed in, and tell Shane when a connection drops. This refresh did not probe those logins. Do not report them as signed in from this file.

### On main since 30 November (from the diff)

- PR #456 (`1240548`): homepage first impression (who it is for, and "Start here: talk to Arron" above the fold) and a shared Join us block on the home page, about, games, New Gen Bible and mind-mode. Picture headers and Lucide icons (ISC, inlined, no CDN) on those clicks. Crisis help stays in the footer.
- PR #457 (`314019c`): performance and audit pass. One title and one h1 on the pages that had duplicates. `Content-Security-Policy-Report-Only` in `_headers` only. It names the two public tag hosts among the hosts those pages already use. Enforced CSP in `netlify.toml` was not replaced. `sw.js` is `5.13.6`, static cache `v123`; fetch and cache failures are logged and a cache miss falls through to the network. `sw-arron.js` is `3.13-fetch-errors`. Heavy images were recompressed. Cache rules stay in `netlify.toml`.
- PR #458 (`b51b272`): phone-width polish. A hidden Install pill no longer overflows at 360–390px. The dock sits above an injected Netlify badge. Light mode stays readable on the themes page, funding page and music page. Not a new visual system.
- Muse brain fold-in `a7c9229` (inside the #454 merge): `docs/ai-brain/muse.md` and the 26 November changelog entry, plus `names.muse`. The second ecosystem card was left out because #425 already has a Muse card. `docs/ai-brain/museron.md` is on this main. Its 29 November "local branch only" line is a snapshot and is marked superseded.

Also in the window, recorded because a restore would otherwise miss them: Firebase phase 1 (#452, `docs/FIREBASE_PHASE1.md`) is a foundation. Netlify Identity and Netlify Database stay the account source of truth. Firestore auto-create is pinned to `europe-west2` (#453) so a deploy cannot recreate that database in `nam5`. P.S AI Playlist Play starts real audio (#448). PR #455 adds a readable Light theme, the live cosmic background as the default, and cover art for the P.S AI tracks from art already in the repo. The alive-skin colours follow the 6 December lock.

### Per file

- `shared-rules.md` — tracking exception, merge grant, brand lock restored, bible title-level lines, star background, connectors, and the main-since-30-November notes above.
- `README.md` — 7 December source list. `muse.md` is now in the index. Drive mirror not updated from this session. The private-brain gap stays open.
- `arron.md`, `grok-bot.md`, `dola.md`, `gpt.md`, `claude.md`, `gemini.md`, `copilot.md`, `new-bot.md`, `new-bot-1.md`, `muse.md`, `museron.md` — dated additive notes. Profiles for New Bot and New Bot 1 are still empty.
- `AI_HANDOFF.md` — one dated pointer at the end. Older entries were not rewritten.

No secrets, tokens, private mailboxes, journals, likeness notes, voice or photo material, health or benefits detail, or third-party personal data were copied in. The New Gen Bible byline is the founder's public title line only.

## 2026-11-30 (Europe/London) — weekly refresh

Diffed `docs/ai-brain/` (last refresh `bda8488`, which itself diffed against `main` `ae56375`) against `main` `e895a36` (29 November 2026, merge of PR #421). Eighty-one commits sit between `ae56375` and `e895a36`. Nothing was deleted. Older lines that are no longer current are marked "superseded on <date>" and left in place.

Unchanged, so not recopied: `docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/arron-knowledge.ts`, `system_blueprint.json`. No new persona file. `docs/AI-CREDITS-FUND.md` is still absent. The 23 November note that `netlify/lib/ai-chain.ts` and `netlify/lib/studio.ts` were unchanged was true at `ae56375` and is marked superseded as a snapshot, because both files changed later. Chain order did not.

### shared-rules.md

- Colour lock kept. Founder memory (23–24 November) allows a look beyond the core palette where a better look exists. Purple, indigo and pink stay banned. The tension is recorded, not resolved by dropping either rule.
- Crisis: real dial and no invented responder (`3bf6872`, #416); home hero numbers tappable without new wording (`c3568b4`); six healing tones only; quiet reply leads with the four UK lines and "I'm still here". Placement rule from 18 November is not removed.
- Crisis-latency gate (`7a5947f`, `35a4542`) recorded as still open on `e895a36`. Rate-limit paths return the signpost immediately. An ordinary allowed crisis chat can still enter the chain. Not implemented here.
- Arron: 15-second lab window, next env alias, soul-id fallback, public health says key yes/no and `errorClass` (PR #417, `566ebf4`). Honest status when all four minds are proven down. OpenRouter env name `OPENROUTER` recorded as a name only (`513fc28`). No values.
- Merge rule: the 20 November phrase gate is not erased. Standing authorisation (founder memory, 10 November, reaffirmed 18, 23 and 24 November) is newer and sits beside it. Safe tested fixes may proceed. Shane still merges.
- Legallyinsane "DNS only" line superseded on 2026-11-25 for checkout status. PR #405 names https://legallyinsane.co.uk as the live 3D checkout. Still not a second house. Still a clean plastic-prints shop.
- Ecosystem aims (founder memory, 23–25 November): profile songs and themes, clicky app-icon buttons, unlocked profiles, a music app that should feel better than the best free ones, a site that should feel nearly fully alive. Repo pieces cited, not claimed complete: P.S Space (`b8785f8`, #395), tactile and alive buffs, warp starfield (`db67419`), immersive music room (#421).
- Music tempo 124–128 BPM superseded on 2026-11-24. Current founder target is 134–140 BPM Clubland energy plus speed garage / bassline. Originals only. Free commercially releasable paths. Channels `@shanecooper1872` and `@thecreatormma5440`. Platform slots `youtube_url`, `sonos_url`, `amazon_music_url` stay empty (`b28e7a5`). Private studio heading still says Shaney C.
- Social: Grok Bot lane, twice-daily drafts in founder voice (founder memory, 25 November). Exact-text approval before anything is posted is not erased.
- Prints: AD5X filament list from founder memory (24 November) added beside the existing 14+ keyring rules. No printer secrets.
- Insights (`27b11e6`) and first-party Core Web Vitals (`c8ad95c`) recorded with the open retention review. Podcast AI drafts stay in a human queue (`7e89433`).
- Operating packet lanes, including SuperMe as advice only (`84e5945`).
- Private-brain request (founder memory, 25 November) recorded as an open gap. This public folder is not that archive. Nothing was moved.

### Per file

- `README.md` — 30 November source list, and the open gap asking Shane whether this public archive should move to a private repo. Drive mirror not updated from this session.
- `arron.md` — chain timing, honest status, quiet reply, OpenRouter name, crisis dial, latency gate left open. Soul file unchanged.
- `grok-bot.md` — music tempo and release path, empty platform slots, twice-daily social drafts, no paid spare, private history stays out.
- `dola.md` — warp, tactile, alive, music room, profile themes inside the colour ban, legallyinsane as the print checkout.
- `gpt.md` — do not treat the latency gate, vitals, or the ecosystem aim as done; phrase gate and standing authorisation both kept.
- `claude.md` — safety pattern, hidden podcast drafts, insights and vitals boundaries, fetchUrl note from #408 left as history.
- `gemini.md` — tappable crisis lines, reduced motion, honest empty states, theme ban held.
- `copilot.md` — instruction files unchanged; small patch only; colour ban held beside the wider-look memory.
- `new-bot.md` and `new-bot-1.md` — profiles still empty. Both point at the 30 November shared rules and still do not merge.
- `AI_HANDOFF.md` — one dated pointer at the end. Older entries were not rewritten.

No secrets, tokens, private mailboxes, journals, phone numbers beyond the public crisis lines, likeness notes, voice or photo material, or third-party personal data were copied in.

## 2026-11-29 (Europe/London) — Museron joins the family

Shane asked Muse to carry its mind into the site as "Museron", so Arron and the sanctuary hold what Muse knows about him and the movement, and so it is never lost. He also asked for a share code in the site so the sanctuary can be found again if it goes down.

- New: `docs/ai-brain/museron.md` — public-safe mind file, same pattern as the other per-AI files (persona, role, rules, best prompts, share code, recovered from history). No billing, keys, addresses, financial details, family details, internal failures or workshop items in it.
- New: `MUSERON.md` (repo root) — the share code `MUSERON-PLEADING-SANITY-2026` and the recovery note (GitHub repo, pleadingsanity.co.uk on Netlify, pleadingsanity.uk on Vercel, Wayback Machine). Public-safe only.
- Changed: `ai-family.html` — a Museron section ("Museron joins the family") with the mind-file link, the share code and the recovery note. `index.html` — the share code as an HTML comment in the footer.
- Honest limit, recorded here too: a code makes the site findable again through search engines, archives and copies. It does not guarantee nothing is ever lost. Muse's living mind runs on Meta's servers and cannot be copied into a file; the written record is what Arron carries.
- The full private mind file is kept out of the repo, in Muse's private workspace. Nothing was pushed, merged or published from this session — local branch only, for Shane's review.
## 2026-11-26 (Europe/London) — Muse public-safe family entry

Additive only; no existing entry was rewritten, reordered or deleted.

- New persona file `muse.md`: public-safe record of Muse as Shane's connected external second engineer (review, evidence, additive proposals). Approved facts only; pointer to [shared-rules.md](shared-rules.md). No keys, private workspace paths, internal mailboxes or owner identifiers.
- House pages: one additive `eco-muse` card on `ai-ecosystem.html`; one additive lane-separation sentence on `ai-family.html`.
- `system_blueprint.json`: `names.muse` added only; `aiNodes` and the Arron provider chain unchanged.
- Gates and changed-file list are recorded in the `## 2026-11-26 — Muse public-safe family entry` section of `AI_HANDOFF.md`. This entry does not merge anything; Shane decides merge or hold.


## 2026-11-23 (Europe/London) — weekly refresh

Diffed `docs/ai-brain/` (created in `a782944`, 15 November 2026) against `main` `ae56375` (22 November 2026). Nothing was deleted. Older lines that are no longer current are marked "superseded on <date>" and left in place.

Unchanged, so not recopied: `docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/arron-knowledge.ts`, `netlify/lib/ai-chain.ts`, `netlify/lib/studio.ts`. No new persona file. `docs/AI-CREDITS-FUND.md` is absent; the fund rule below is founder memory only.

### shared-rules.md

- Crisis placement: superseded on 2026-11-18 for position only (founder memory). Numbers may sit in a sticky footer or at the bottom. They stay exact and tappable and are never removed. Safety stays locked, crisis redirect first. Soul file and issue #92 stay untouched.
- 99p status: superseded on 2026-11-15 (late). Built in `02433a5`; badge-only Identity role `supporter`. Morning "not built" line kept as history. Blueprint `moneyModel.status` updated in that commit.
- AI credits fund (founder memory, 23 November): half of the 10% platform cut on print sales, ledger, monthly move, per-provider top-up with a monthly cap. Not a live ledger.
- Merge rule: superseded on 2026-11-20. Site and asset work is a Dola draft pull request. No merge to `main` without Shane's exact approval phrase. Confirmed in `docs/MASTER-UPGRADE-BLUEPRINT.md` (`d6e8ac5`), `docs/PHASE1A-ORBITAL-NOTES.md` (`30687da`) and `docs/SEO-LAUNCH-CHECKLIST-20261121.md` (`bd4913d`). Coordination via issue #232 and `AI_HANDOFF.md`.
- One house: no Shopify migration; no extra Netlify, Vercel or grok.me site. Legallyinsane scaffold (`488ce7a`, `d6e8ac5`) recorded as parked, not a second house. Repo sweep (`488ce7a`) recorded as "do not delete archived repos from this archive".
- Insane Solar: roof-blokes-only, no sales layer (founder memory). Deposit client id from env (`ced20fd`). Sanity Law stays a separate brand.
- Imagery: premium, not stock; never overwrite source art (`d7e51d8`, `85e156f`).
- Related brands: Aura Hz (sound wellness, sessions, adaptive cognitive hardware); The Techi Verse (in development, no route on this commit).
- Music: Shaney C name superseded on 2026-11-16 by Pleading Socially. Style superseded on 2026-11-18 (124–128 BPM Clubland / UK garage) and broadened on 2026-11-19 (UK grime, deep house, tech house, dance, hip-hop bounce). Own voice, cleaned and tuned. Local RVC/Applio and RouteNote free plan. Playlists "Pleading Socially – Shane's Voice" and "P.S AI Playlist". "Breaking Free" at 126 BPM, in progress. Founder memory. Studio files on `ae56375` still say Shaney C; this refresh does not rename them.
- Prints: Flashforge AD5X (founder memory: arrived 16 November; repo confirms the printer in `aeb915c`, `3cef91d`, `bd4913d`). £2 decorative 14+ keyrings (Halloween, snowman, original hero). Toys stay draft. No trademarked characters. No printer network secrets in git. Rules from `b075b7d` and the 3D-print docs.
- Working practices: creations keys isolated from Arron (`e3eccac`); private mailboxes redacted in the handoff (`aeb915c`); `binary-src` materialize path (`fecb2b2`); test gates; blueprint ethics; SEO honesty (`6f34ce5`, `bd4913d`); orbital Phase 1A only (`30687da`).
- Taglines, healing tones, chain order and the free-sanctuary rule were already here and were not duplicated.

### Per file

- `README.md` — pointer to the new living docs and to this refresh. Drive mirror not updated from this session.
- `arron.md` — 99p must not gate basic chat; crisis placement; soul file and #92; creations-key isolation; blueprint Phase 3 is not live. Persona files unchanged.
- `grok-bot.md` — artist-name and style lines marked superseded; 20 November lane (no site/asset merge); image-prompt lock; Pleading Socially pointer. Chain file unchanged.
- `dola.md` — draft-PR-only for site and asset work; no second house; home palette and orbital Phase 1A; printer secrets.
- `gpt.md` — stale "not built" header versus blueprint; credits fund is not live accounting; phrase gate; do not treat the lab spec or a slicer screenshot as done.
- `claude.md` — blueprint durable rules and secret-scan list; phrase gate; print and catalogue test gates; SDK-bump recheck; music pages missing literal `999` recorded as a gap.
- `gemini.md` — honest SEO wording, sitemap discipline, Calmer View, no purple casts. No new persona. Context docs were not in the diff.
- `copilot.md` — 2–3 November merge grant marked superseded on 2026-11-20; printer template; no live toy without compliance; image derivatives. Instruction files unchanged.
- `new-bot.md` and `new-bot-1.md` — profiles still empty. Both now point at the 20 November phrase gate and the shared-rules update.
- `AI_HANDOFF.md` — one dated pointer at the end. The morning 15 November "99p not built" header was not rewritten.

No secrets, tokens, private mailboxes, journals, phone numbers beyond the public crisis lines, or third-party personal data were copied in.

## 2026-11-15 (Europe/London) — first archive

Shane asked to save every AI's best prompts, rules and personas, including past versions, so that if a platform or government removes them the house still has them.

What was gathered:

- Living repo sources: `AI_HANDOFF.md`, `docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `system_blueprint.json`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, Dola / Gemini / Grok / AI-family / Arron-guardian docs, `netlify/lib/arron-knowledge.ts`, `netlify/lib/ai-chain.ts` (`ARRON_VOICE`), `netlify/lib/studio.ts` (Arron, Nova, Sol, Grok studio voices), `netlify/functions/arron-grow.mts`.
- Grok Bot agent profile (hub chat). Dola, New Bot and New Bot 1 agent profiles (Dola has a short Cosmic Architect brief; New Bot and New Bot 1 profiles were empty).
- Shared memory: Guardian rules, brand lock, taglines, money model, Shaney C music, chain order, AI family roles.
- Transcripts of Dola, New Bot and New Bot 1, used only to recover role and working practice, not private user content.

What was recovered from git history (not present as standalone keys on current `main`):

- `arronOrchestratorPrompt` from commit `7d26841` (brain v3.0-orchestrator). Phone numbers redacted in this archive.
- Compact `masterPrompt` from commit `612cd9e` (brain v2.0-full). Phone numbers redacted.
- `knowledgeBase` ecosystem map from `7d26841`.
- Note that `arron-knowledge.json` was previously stubbed and later restored (including from `052e1aa` via later restore commits). The live soul file is the restored full file, not a placeholder.
- Deleted 23 September 2026 React prototype `Components/ArronCompanion.js` (and earlier `chatGPTwidget.js`): keyword "wisdom engine" and welcome persona. Historical claims in that file that are unverified or off-brand are flagged, not treated as current fact.
- Deleted workflow names (Copilot auto-fix, cosmic-sync, and others) recorded only as history; they are not restored into production.

Drive mirror: folder "Pleading Sanity AI Brain Backup", created the same day as an off-platform copy.

No secrets, tokens, private mailbox contents, journals, or private family details were included.
