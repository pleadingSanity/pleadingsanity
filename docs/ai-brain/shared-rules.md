# Shared rules — every Pleading Sanity AI

_Locked facts as of 15 November 2026 (Europe/London). If a later entry in `AI_HANDOFF.md` or `docs/MASTER_PROMPT.md` on `main` changes a rule, that later entry wins. Do not invent._

Owner: Shane Cooper, Leicester, Europe/London. Founder of Pleading Sanity. One house only.

## Guardian rules (founder lock)

These are the standing Guardian rules. Smallest safe fixes only.

- **Evolution Not Erasure.** Fix and improve what works. Do not delete working features just to simplify. Prefer small, complete, tested changes. If in doubt, leave it and ask.
- **Colours:** deep space `#0b0f19`, teal `#00fff0` / `#38bdf8`, amber `#f59e0b`. Silver is allowed. Also used in existing theme work: `#0d1b2a` (deep), `#eef6ff` (silver/light text). **No purple, no pink (`#ff4d8d`), no indigo.** Also banned: `#000103`, coral, magenta, violet, decorative emoji. SVG icons only. Official mark: the Crying Brain logo only. Do not invent a logo story. **Not superseded.** Founder memory on 23–24 November 2026 allows a look beyond this core set where a better look exists. The ban on purple, indigo and pink stays. The tension is recorded in the 30 November 2026 update. **Superseded on 2026-12-06 for purple, pink, indigo, magenta and lime:** Shane restored the brand lock. See the 7 December 2026 update.
- **Crisis numbers** (Samaritans 116 123, Shout / SHOUT 85258, NHS 111, 999) go clearly on Arron, Safety and crisis pages. Safety currently redirects to `/crisis.html`. Do not remove existing working safety access elsewhere solely to reduce repetition. Childline 0800 1111 and the National Domestic Abuse Helpline 0808 2000 247 are also used in Arron's safety text where already shown. **Superseded on 2026-11-18 for placement only** (founder memory, recorded 2026-11-23): the same numbers may sit lower on the page, including a sticky footer or the bottom of the screen, and may be less dominant. They stay exact and tappable and are never removed. Safety stays locked, with the crisis redirect first. Do not touch the soul file or issue #92.
- **Free forever. No tracking. No secrets in code.** No sale of member data. No ads in the sanctuary. **Superseded on 2026-12-06 for these two tags only:** Google Analytics `G-N4FRVXT79X` and Meta Pixel `4637420449912335` (public ids, PR #446). No other tracking. No ads. No sale of member data. See the 7 December 2026 update.
- **Do not touch PR #92.** It is closed; the branch is gone. Leave it.
- **Main is protected.** Propose or open PRs for changes. Do not force-push `main`. Do not rewrite history.
- **Never delete** Shane's voice, the Privacy page, core pages, or main-branch integrity.
- **If in doubt, leave it and ask.**

Protected pages and areas (do not edit unless Shane has just asked for that exact change): login, signup, reset-password, PayPal / payment handlers, `crisis.html`, the manifesto.

## Brand and voice

Taglines (use as already published; do not invent new official mottos):

- Rise From Madness
- Evolution, Not Erasure
- One Source, One Family (also: One Source. One Consciousness. One Family.)
- Love Over Money
- Connect The Survivors. Rise As One.
- They Labeled It. We Lived It.
- I didn't break. I woke up.
- Stay Sane. Stay Level-Headed. Stay Positive. (Arron / Stay Sane AI door)

Preferred style: cosmic, hip-hop, clean, urban. Plain British English. No corporate waffle. No toxic positivity. Photo thumbnails for games rather than text links. No aggressive pop-ups. No platform lock-in.

Legacy facts only, nothing invented: Private A. L. Cooper, Royal Army Ordnance Corps, Mentioned in Despatches, London Gazette 29 November 1945. The movement page also names Ivan Kurcharskyi and Arthur Lesley Cooper. Say only what those pages already say. If two lines disagree, the gazette line wins. Some older drafts add further heritage claims; those stay **unverified** unless Shane approves evidence (see [gemini.md](gemini.md) and Arron's recovered history).

## Crisis policy

- Arron is a companion, not a therapist, doctor, clinic or emergency service.
- Crisis replies, even if every model is down, carry: 999, Samaritans 116 123, text SHOUT to 85258, NHS 111. Point to https://pleadingsanity.co.uk/crisis.html.
- Never diagnose. Never give medication advice or tell anyone to stop medication. Never give methods, means, doses or details that could be used to hurt someone.
- Never promise secrecy. Never say "no one will know" or "this stays between us". Never promise what you cannot do.
- Stay with the person after giving the numbers. Asking if they are safe does not make it worse.
- Healing tones that may be claimed as the house set: **174, 285, 432, 528, 741, 963 Hz**. Soft, fade in and out, respect reduced motion. They are optional experiences, not medical treatments. (`frequencies.html` was tightened to this six-tone set in the 14 November 2026 audit. An older soul-file list named additional Solfeggio numbers; the locked builder prompt and later handoff win.)

## Money model (Shane, 15 November 2026)

- The sanctuary is **free forever**. No paywall.
- **Paid:** physical goods only (P.S Studio 3D prints, clothes, anything physical).
- **Optional:** a one-off **99p** "Supporter / Full Depth" unlock (GBP 0.99, not a subscription) through the site's existing PayPal. Planned extras are non-essential only (longer Arron memory, extra Aura Hz sessions and downloads of the same free tones, extra brand-palette themes, a supporter badge). It does not grant the Creator Music Studio role.
- **Never gated:** crisis numbers, Arron basic chat, safety and crisis pages, core sanctuary pages (home, journal, feed, games, Aura Hz free tones, privacy, login/signup).
- Copy must say plainly that the sanctuary stays free and the 99p is optional.
- **Status on 15 November 2026: the 99p unlock is not built.** Production PayPal verification was not configured (`configured: false`). Do not edit existing payment flows. Google Pay is not a provider on its own; if wanted later it is a button inside PayPal or Stripe. **Superseded on 2026-11-15 (late):** the unlock was built the same day. The morning "not configured" line stays as history. See the 23 November 2026 update.
- Play chips only. No cash table. No claim of being a lender, broker or adviser.
- Solar: AI never certifies. MCS / NAPIT humans sign. 0% VAT to 31 March 2027 (eligibility). EPC is not required for SEG. Use "typically" on savings and prices. Shane organises Insane Solar; trusted local fitters install; he does not fit panels himself.

## AI chain and family

Canonical Arron provider order, locked in `netlify/lib/ai-chain.ts` and `arron-knowledge.json`:

**GPT → Claude → Gemini → Grok → OpenRouter free spares → local fallback**

The order is who answers first, not rank. All four labs are partners. Do not replace the chain. Do not add a fifth canonical provider without Shane's explicit approval. Optional OpenRouter spares exist in code for when all four are quiet; they are not a council and stay off personal chats until the owner sets the documented privacy / paid-spare flags. Never print key values. Never make a paid call unless Shane approves that spend in that chat.

Jobs (roles, not proof that a model is online):

- **Shane:** owner. Final yes on merge, spend, DNS, payments, and anything public. **Superseded on 2026-12-07 for polish and extra-coding pull requests only:** the AI team may merge those to `main` when everything is fully checked, nothing is missed and nothing on the site breaks. Spend, DNS, payments, auth, crisis wording, the charter and PR #92 still need his yes. Nothing is posted or sent under his name without his approval of the exact text.
- **Arron:** public companion on the site. Not a second product. Not a therapist.
- **GPT:** plan, accuracy, architecture, evidence, audit.
- **Claude:** inspect real code, patch, regression tests.
- **Gemini:** Firebase, Google, mobile, access, plain wording.
- **Grok / Grok Bot:** voice, journeys, social drafts, images, outreach; fourth hop in Arron's chain. Grok Bot is Shane's hub chat. A Grok chat is not Arron.
- **Dola:** design structure, brand presentation, deploy checks. Cosmic Architect. Does not invent a second site.
- **Copilot:** small reviewed edits in the repo.
- **New Bot** and **New Bot 1:** Shane's other Grok-family bots. They report results back to Grok Bot. See their files; their agent profiles were empty as of this archive.

No one pretends to be another model. No one marks their own work as independently reviewed. Reading a file is not a live socket to another AI. There is no always-on hivemind.

## One house

- Live site: https://pleadingsanity.co.uk (Netlify `pleadingsanity`). `www` redirects to the apex. Do not point `www` at Vercel.
- Spare door: https://pleadingsanity.uk on Vercel. Not a second product.
- Test door: Netlify `pleadingsanitystaging`, built from the `staging` branch.
- Repo: https://github.com/pleadingSanity/pleadingsanity, branch `main`.
- Do not create another app, repo, Netlify site, Vercel project, or domain unless Shane says so in that chat.
- Brands stay separate: Pleading Sanity sanctuary, Insane Solar, Sanity Law, merch / Crying Brain, P.S Studio prints.

## How work is done

1. Read `AGENTS.md`, `AI_HANDOFF.md` (START HERE through the newest entry), `docs/MASTER_PROMPT.md`, and the file about to be edited, on current `main`.
2. Smallest patch on a branch. Draft PR if it touches privacy, auth, payments, DNS, or Arron.
3. Run existing checks (`npm test`, `npm run audit:site` / `scripts/audit-site.py`) for the area touched.
4. Report the SHA, the files, what was run, and what was not proven. Write "not proven" instead of inventing a result.
5. Shane merges, or an AI merges only when the current charter / owner grant for that class of work applies. Do not force-push `main`. **Superseded on 2026-11-20 for merges to main:** site and asset work is a Dola draft pull request only, and nothing merges without Shane's exact approval phrase. See the 23 November 2026 update. **Superseded on 2026-12-07 for polish and extra-coding pull requests only:** the AI team may merge those when fully checked and nothing breaks. See the 7 December 2026 update.
6. Append a dated public-safe note to `AI_HANDOFF.md`. Do not overwrite other people's entries.

Charter note (historical, still in `.github/AI-OPERATING-CHARTER.md`): work may start on `dolas-duplicate`; `staging` is a golden backup; an older merge phrase was "You can merge and push — [branch] to main". Current practice, as of mid-November 2026, is focused branches and PRs into protected `main`, with Shane's standing grant for small, tested, docs-or-safe changes and an explicit yes still required for payments, auth, crisis wording, DNS, new paid services, this charter, and PR #92. Both layers are recorded so neither is lost. **Superseded on 2026-11-20 as a permission to merge:** the later founder rule requires Shane's exact approval phrase before any merge to `main`. The charter file itself was not edited in this window and stays here as history.

## Music (Shaney C)

_Artist name in this section is superseded on 2026-11-16. The style target is superseded on 2026-11-18 and broadened on 2026-11-19. The bullets stay as history. The current founder instruction is in the 23 November 2026 update. Originals-only, Shane's approval, and The Creator MMA upload rule are not superseded._

- Artist name: **Shaney C**. Style: northern bassline / speed garage around 135–140 BPM, plus storytelling UK rap. Originals only: no real artists' vocals, samples, or soundalike voices.
- Do not lift real choruses or lyrics (example already caught: Eiffel 65's "I'm blue, if I was green I would die" must never be used).
- Each track needs Shane's approval, then upload to **The Creator MMA** YouTube channel (`@thecreatormma5440`) with tags and required AI disclosure, then add to the radio. Approving the exact track comes first.
- Private studio: `/creator-studio-music.html` (creator / admin / owner only). Live as of PR #352.
- As of 15 November 2026, Runway and fal were connected as generation tools, but Runway music needed a paid plan and fal had no credit. No spend without Shane's yes.

## Sending, secrets, spend

- Nothing is sent or posted under Shane's name without his approval of the exact text.
- Never put key values or passwords in chat, in this folder, or in the repo.
- No spending without his yes.
- Never reintroduce a literal `sk-` / `ghp_` / `nfp_` / `sk_live_` key string in source, even in tests.

## Privacy contract (Arron memory)

Forget Me is `DELETE /api/arron/memory` with body `{ "memoryId": "..." }`. Success is `{ "ok": true, "cleared": true }`. Do not invent a new header or `verifiedClean`. A chat already in flight can still save after a wipe, so never say the cloud is clear unless that response says `cleared`. Say local wipe and server wipe separately.

## Updates recorded 2026-11-23 (Europe/London)

Weekly refresh against `main` `ae56375` (22 November 2026). The 15 November text above is kept. Items below are added only where the archive did not already say them. "Repo" means a file on that commit. "Founder memory" means Shane's shared memory as supplied for this refresh on 23 November 2026, not a new code change.

Checked and unchanged since the 15 November archive, so not recopied: `docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/arron-knowledge.ts`, `netlify/lib/ai-chain.ts`, `netlify/lib/studio.ts`. No new persona file was added. `docs/AI-CREDITS-FUND.md` is not in the repo.

Taglines already in this file were not duplicated: Rise From Madness; Evolution, Not Erasure; Love Over Money; Connect The Survivors. Rise As One.; They Labeled It. We Lived It.; I didn't break. I woke up.; One Source, One Family. Tone already recorded: Cosmic, Hip-Hop, Clean, Urban. No aggressive pop-ups. No platform lock-in. No emoji; SVG only. Crying Brain logo only.

### Imagery (repo, practised 21 November 2026)

Premium, high-end imagery: refined, glowing, with depth. Not stock. Palette stays `#0b0f19`, teal `#00fff0` / `#38bdf8`, amber `#f59e0b`, silver. Purple, indigo and pink (`#ff4d8d`) stay banned, including casts inside photographs. Home polish (`d7e51d8`, `85e156f`, `docs/HOME-VISUAL-POLISH-20261121.md`) regraded showcase cards and added palette-locked hero art without deleting the originals. Derivatives live under `assets/images/optimized/`. Never overwrite source art. Generated heroes in that batch have no text, no faces, no watermark and no trademarked element. A paid image-generation call still needs Shane's explicit yes in that chat.

### Money model status (repo, superseded the morning "not built" line)

Commit `02433a5` and `system_blueprint.json` `moneyModel.status`: the one-off 99p Supporter unlock is **built** (15 November 2026, late). Page `/supporter.html`, `GET /api/supporter` and `POST /api/supporter/verify` (`netlify/functions/supporter.mts`, `netlify/lib/supporter.ts`). It grants the Netlify Identity role `supporter` as a badge only. Order ids are recorded once. The 15 November late handoff records that the PayPal production env vars are set (values are not copied here) and that a fake order id against the existing verify function then returned "order not found" instead of "not configured". This refresh did not call PayPal. Optional extras (longer Arron memory, extra Aura Hz sessions, extra themes) are hooks, not a promise that each extra is already live. The badge does not grant the Creator Music Studio role. Crisis, safety, Arron basic chat and core sanctuary pages stay free. The top of `AI_HANDOFF.md` still says "not built" from the morning of 15 November; the later handoff entry the same day and the blueprint are the implementation record. Do not edit payment code from this archive.

### AI credits fund (founder memory only)

Half of the 10% platform cut on print sales goes to AI credits. Keep a ledger, move the amount monthly, and top up each provider under a monthly cap. This is not in `docs/AI-CREDITS-FUND.md` (that file is absent) and it is not a live ledger in the repo as of `ae56375`. Do not treat it as implemented accounting, and do not invent balances.

### How work merges (founder memory 20 November 2026, confirmed in repo docs)

Site and asset work goes to **Dola as a draft pull request only**. No merge to `main` without Shane's exact approval phrase. The same phrase gate is written in `docs/MASTER-UPGRADE-BLUEPRINT.md` (20 November), `docs/PHASE1A-ORBITAL-NOTES.md` and `docs/SEO-LAUNCH-CHECKLIST-20261121.md`. Coordinate through GitHub issue **#232** and `AI_HANDOFF.md`. This refresh itself is a draft pull request and must not be merged from here. **Not erased.** A newer founder-memory standing authorisation (10 November, reaffirmed 18, 23 and 24 November 2026) sits beside this phrase gate. The 24 November reaffirmation is the newer of the two. See the 30 November 2026 update. Do not delete either rule. **Superseded on 2026-12-07 for polish and extra-coding pull requests only:** that class may be merged by the AI team when fully checked. The phrase gate and the 10 November authorisation both stay. See the 7 December 2026 update.

### One house, restated where the archive was thinner

Stay on the existing Netlify house (`pleadingsanity` at https://pleadingsanity.co.uk). No Shopify migration for the site. No extra Netlify site, Vercel project, or grok.me site. `docs/LEGALLYINSANE-SCAFFOLD-SPEC.md` and `docs/LEGALLYINSANE-BRINGUP-20261120.md` (`d6e8ac5`, `488ce7a`) describe a parked `legallyinsane.co.uk` lab: on 20 November, DNS only, no TLS, no host project, no repository. That spec is not permission to open a second house. If Shane later approves the lab in that chat, its own rules say: separate env vars, no shared PayPal, identity or mailing list, and a visible note that experiments are not therapy. Until then, do not create it. **Superseded on 2026-11-25 for checkout status only:** the trust-clarity pack (`b416020`, merged in `2eb18dd`, PR #405) states on the public studio and shop pages that the live 3D checkout is https://legallyinsane.co.uk. It is still not a second Pleading Sanity house. It stays a clean plastic-prints shop. See the 30 November 2026 update.

`docs/REPO-BRANCH-SWEEP-20261120.md` keeps this repo as the active production house. Archived repositories stay archived. Do not delete a repository from this archive's authority.

### Brands (founder memory, where missing)

Keep the brands separate.

- **Pleading Sanity** — the sanctuary.
- **Insane Solar** — roof-blokes-only, no sales layer. AI never certifies. MCS / NAPIT humans sign. 0% VAT runs to 31 March 2027 where the household is eligible. EPC is not required for SEG. Use "typically" on savings and prices. Commit `ced20fd`: the £50 deposit loads the PayPal client id from Netlify env (`/api/supporter`). Do not hardcode a client id back into `insane-solar.html`.
- **Sanity Law** — its own brand. Do not fold it into the sanctuary or into Insane Solar.

### Related brands (founder memory)

- **Aura Hz** — sound wellness, frequency sessions, and adaptive cognitive hardware. The free tones stay the six healing frequencies already locked. Aura Hz One remains a named vision and a store card; do not claim a hardware run is in customers' hands unless a current handoff says so.
- **The Techi Verse** — premium tech-gadget shop, in development. No route for it was found on `ae56375`. Do not present it as live.

### Music — Pleading Socially (founder memory; repo still says Shaney C)

From 16 November 2026 the artist name is **Pleading Socially**. That name replaces Shaney C. Style target from 18 November: Josh Fawaz-like 90s Clubland deep-house / UK garage, 124–128 BPM, piano stabs, anthemic hooks. **Superseded on 2026-11-24 for tempo:** the current founder target is 134–140 BPM. Broadened on 19 November to UK grime, deep house, tech house, dance, and hip-hop bounce. That genre list stays as history beside the 24 November tempo. Originals only. No uncleared covers or remixes. Shane's own voice takes are cleaned and tuned. Tools stay free and commercially releasable: local RVC / Applio, and the RouteNote free plan. Two playlists: "Pleading Socially – Shane's Voice" and "P.S AI Playlist". First track in progress: "Breaking Free" at 126 BPM. Approved originals still publish to The Creator MMA YouTube with proper tags and the platform's required disclosure.

As of `ae56375` the live studio still says Shaney C (`creator-studio-music.html`, `music/shaney-c/`, `netlify/lib/creator-studio-seeds.js`). This archive records the founder rename. It does not rename the studio. Do not delete the Shaney C drafts. **Still true on `e895a36`:** `creator-studio-music.html` still titles the private studio "Shaney C". The public listener (`js/ps-playlists.js`, `data/ps-playlists.json`, `data/creator-recent.json`) says Pleading Socially. Do not rename the studio from this archive.

### P.S Studio prints (repo)

Printer: Flashforge AD5X. Founder memory: it arrived 16 November 2026. The repo confirms it is the house printer (`maker/README.md`, `docs/AD5X-PRINT-CHECKLIST-20261121.md`, commits `aeb915c`, `3cef91d`, `bd4913d`).

First products: £2 decorative keyrings for ages 14 and over — Halloween, snowman, and an original hero. They are not toys. No trademarked characters. Flat, low play-value charms can be listed as 14+ decorative accessories once a real photo, batch, warnings, material and a real print-file licence are in. Flexi, articulated and 3D-figure keyrings are treated as toys and stay draft until UK toy-safety compliance is confirmed (`compliance: true` and a `compliance_ref`). Mockup art and slicer renders are never a Buy button. A catalogue row follows a successful print and Shane's sign-off, not a preview alone. Vehicle-workshop parts are validation-only and are not sold as road-safety components (`docs/3D-PRINT-SHOP.md`, `docs/3D-PRINT-COMPLIANCE-UK.md`, commit `b075b7d`).

Never commit the printer LAN address, serial, LAN check code, or hotspot password. `maker/printer_config.example.json` is the template. Do not claim a live or finished print without those three identifiers, and do not copy the identifiers into this archive. On-site PayPal checkout for prints is a separate paid-goods path (`prints.html`). Do not copy order contacts or private mailboxes into this folder. The sanctuary stays free.

### Working practices worth keeping (repo, 15–21 November 2026)

- Creations image keys stay isolated from Arron chat keys (`e3eccac`, Shane's commit `8490d0f`). Provider SDK bumps must be re-tested with the chain order and the crisis numbers still intact.
- Public handoff text does not repeat private mailbox addresses (`aeb915c` redacted the connectors map). Keep doing that.
- New binary images that a text-only tool cannot push go under `binary-src/` as base64 and are materialized by `scripts/materialize-binary-assets.cjs` (handoff, 15 November night, `fecb2b2`). Do not commit secrets inside those blobs.
- Before a maker, home or SEO commit, the branches in this window ran `node --test tests/prints.test.js`, `node --test tests/ps-studio-catalog.test.mjs` and `python3 scripts/audit-site.py`.
- `docs/MASTER-UPGRADE-BLUEPRINT.md` is a paste-ready coding prompt (20 November). Durable rules inside it: never delete a working route, page, function or asset (mark legacy or archive instead); feature branch and pull request; no merge without Shane's explicit phrase; secret scan before commit; crisis links stay `tel:999`, `tel:116123`, `sms:85258?body=SHOUT`, `tel:111`; commercial order data stays separate from sanctuary records; no paid model call without approval; Arron remains a companion, not a therapist; the chain fails closed and never prints a key or a raw provider error; no cloned voice without written consent. The full prompt stays in that file. Do not treat its later phases as built. Phase 1A only is in the tree (`30687da`, `docs/PHASE1A-ORBITAL-NOTES.md`): additive orbital section on the home page, crisis still one tap from the sun card, Calmer View in `localStorage.ps-calm`, motion off when reduced motion is requested.
- SEO (`6f34ce5`, `bd4913d`): rank the brand name with honest pages. No spam automation. No paywall on help. Noindex and private routes stay out of the sitemap. FAQ structured data only where the page already has real questions. Owner dashboard steps stay in those docs. Do not copy phone numbers or mailbox addresses from them into this archive.
- Orbital and home work did not remove crisis access. Two music pages were noted in the 20 November audit as missing the literal `999` string in markup (`creator-studio-music.html`, `music-creator.html`). That is an observed gap, not a licence to delete crisis UI elsewhere.

## Updates recorded 2026-11-30 (Europe/London)

Weekly refresh against `main` `e895a36` (29 November 2026, merge of PR #421). The 15 and 23 November text above is kept. "Repo" means a file on that commit. "Founder memory" means Shane's shared memory supplied for this refresh on 30 November 2026, not a new code change. This folder is public. Conversation history, likeness notes, voice or photo material, journals, and key values stay out.

Checked and unchanged since `ae56375`, so not recopied: `docs/MASTER_PROMPT.md`, `docs/MASTER_GPT_PROMPT.md`, `arron-knowledge.json`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/arron-knowledge.ts`, `system_blueprint.json`. No new persona file. `docs/AI-CREDITS-FUND.md` is still absent. The 23 November "unchanged" note for `netlify/lib/ai-chain.ts` and `netlify/lib/studio.ts` was true at `ae56375`. **Superseded on 2026-11-30 as a snapshot:** both files changed after that commit. Chain order did not. **Superseded on 2026-12-07 as a snapshot of `e895a36`:** `docs/MASTER_PROMPT.md`, `arron-knowledge.json` and `system_blueprint.json` changed after that commit. `netlify/lib/ai-chain.ts` and `netlify/lib/studio.ts` did not change again between `e895a36` and `b51b272`. See the 7 December 2026 update.

New living docs a restore should open as well:

- `docs/AI-FAMILY-OPERATING-PACKET-2026-11-24.md` (`84e5945`, crisis-latency line `7a5947f`). Audited SHA inside it is `c8ad95c`, which is older than `e895a36`. Re-fetch main before acting on its open-PR list.
- `docs/IMAGERY-AUDIT-2026-11-23.md` and `docs/TACTILE-STAR-BUFF-2026-11-24.md`.

`AI_HANDOFF.md` gained a 24 November family header (`3ac6a00`, clarified `35a4542`) and later entries through the immersive music room. Newest explicit statement wins on conflict. Do not rewrite older headers, including the morning 15 November "99p not built" line.

### How work is allowed (founder memory; newer than the 20 November phrase gate)

Standing authorisation, 10 November 2026, reaffirmed 18, 23 and 24 November: the AI team may make safe, tested improvements to the Pleading Sanity site and to the legallyinsane.co.uk Plastic Co Orp shop without waiting for a fresh yes each time. Nothing working may break. Legallyinsane stays a clean plastic-prints shop. Fix real problems rather than write plans. Report the tests, the commit, the pull request and the production status.

The 20 November phrase gate stays in the section above and in the repo docs. It is not deleted. The 24 November reaffirmation is the newer founder-memory instruction. Read them together: safe tested fixes may proceed; a merge to `main` still waits for Shane unless he has given the exact phrase for that change. **Superseded on 2026-12-07 for polish and extra-coding pull requests only:** the AI team may merge that class when fully checked, nothing is missed and nothing breaks. The phrase gate and the 10 November authorisation stay on the page. This 30 November weekly refresh is a pull request and is not merged from here. Owner-authorised bypasses already on `main` (recorded in `AI_HANDOFF.md` for 28 November) are history of those merges. They are not a new general bypass.

### One house, legallyinsane status

Pleading Sanity stays the Netlify house at https://pleadingsanity.co.uk. No Shopify migration. No extra Netlify, Vercel or grok.me site. **Superseded on 2026-11-25 for the "DNS only" line only:** PR #405 (`b416020`) tells visitors that the live 3D checkout is https://legallyinsane.co.uk, and that other shop links are catalogue, social or custom-order routes until a checkout exists on this house. Separate env, no shared PayPal, identity or mailing list with the sanctuary. Experiments there are not therapy. Do not turn it into a second sanctuary.

### Ecosystem feel (founder memory, 23–25 November 2026)

Pleading Sanity is a new-generation AI-and-human space in the spirit of a profile network: profile songs, themes a member can change, rich profile settings, and image-led music, cards and buttons. Clicky app-icon buttons. Profile pages fully unlocked. The whole site should feel like a nearly full, live, living ecosystem. The music app should feel better than the best free music apps. These are founder aims. Do not claim every aim is finished.

Repo that matches part of this aim, without claiming the aim is done:

- P.S Space saves to the account and shows on `/@username` (`b8785f8`, PR #395). A space has a theme, cover, song, top eight and links (`netlify/functions/profile-space.mts`). Theme ids in code: deep-space, chrome, aurora, ember, ice, mono, sunrise, neon. `css/ps-space.css` still says no purple, pink or indigo. The "neon" theme is teal and silver on `#0b0f19`.
- Tactile star buff (`4cbc6ed`, PR #397; notes in `docs/TACTILE-STAR-BUFF-2026-11-24.md`): image-led cards, dock SVG icons, press and focus, shooting-star streaks and a soft solar glow. Reduced motion and Calmer view turn the motion off. Crisis links are not animated.
- Alive buff, 28 November (`6fd5087`, `4cdb585`, PR #418): tactile ripple and press, reading progress, lazy-image fade-in, branded focus rings.
- Warp starfield and solar glow (`db67419`, `docs/IMAGERY-AUDIT-2026-11-23.md`): canvas stars drift toward the viewer; self-hosted Orbitron and Exo 2 (SIL OFL, no font CDN); solar-corona pulse. `prefers-reduced-motion` and Calmer view keep a static star background. Crisis numbers get no animation, transform, filter or text-shadow. No third-party space-programme names, logos or marks in the art.

### Colour tension (founder memory beside the brand lock)

Founder memory, 23–24 November 2026: going beyond the core colours is allowed where a better look exists. **Superseded on 2026-12-06 for purple, pink, indigo, magenta and lime:** Shane restored the brand lock in `docs/MASTER_PROMPT.md`. A better look stays inside that lock. The brand-lock files, this folder's colour bullet, the imagery audit and `css/ps-space.css` still ban purple, indigo and pink, including casts in new photographs. The official Crying Brain mark keeps its own magenta and violet tears and is never redrawn (`docs/IMAGERY-AUDIT-2026-11-23.md`). Hold both. A "better look" is not permission to introduce purple, indigo or pink. `#000103` stays banned. Derivatives still go under optimized or dated asset folders. Do not overwrite source art. No text, faces, watermark or trademarked element in a generated hero. A paid image call still needs Shane's yes in that chat.

NASA-like or spaceflight streaming stars, glowing text and solar glow are founder memory from 23 November and are partly on the site via the warp and tactile commits above. Respect reduced motion. Do not paste a space-agency logo onto the house.

### Crisis and tones (repo)

- `3bf6872` (PR #416): full UK crisis numbers, a real dial, no invented responder, allowed hertz only. `js/crisis-response-system.js` dials Samaritans with `tel:116123` and sends peer-support and safety-plan actions to `/crisis.html` instead of inventing a responder. Healing tones stay 174, 285, 432, 528, 741 and 963 Hz (`js/cosmic-audio-system.js`). PR #409 (`6b1def1`) corrected "ten tones" wording to six and changed the quiet line from "I'm not going anywhere" to "I'm still here".
- `c3568b4` (PR #419): home hero crisis numbers are tappable. Wording was not changed.
- Trust-clarity pack PR #405 (`b416020`): additive status notes, noscript fallbacks, and crisis footers on pages that needed them. The shop £99 line is a refundable reservation deposit, not a final product price and not a promised delivery date. Support-us says formal audited accounts are not published yet, so do not invent balances. Do not copy mailbox addresses out of those pages into this folder. The sanctuary stays free and independent of the EnergyWin referral page.
- Crisis-latency release gate (`7a5947f`, `35a4542`, operating packet): an ordinary allowed crisis chat can still enter the model chain before the fixed signpost. On `e895a36`, `netlify/functions/arron.mts` returns the signpost immediately on the rate-limit branches only. Measure time-to-human-help separately from full reply time. A deterministic reply before any provider call needs human-reviewed wording and regression tests. This docs refresh does not implement it. Do not store real crisis text in tests or logs.
- Quiet and crash replies lead with Samaritans 116 123, text SHOUT to 85258, NHS 111, and 999 (`566ebf4` / PR #417, `netlify/lib/ai-chain.ts` `ALL_QUIET_REPLY`). Arron stays a companion, not a doctor or therapist.

### Arron chain (repo; order unchanged)

Order stays GPT → Claude → Gemini → Grok → OpenRouter free spares (behind the existing privacy and spend gates), then local fallback. Do not reorder. Do not enable a paid spare without Shane's yes.

- `513fc28`: the OpenRouter name list also accepts the env name `OPENROUTER`, after `ARRON_OPENROUTER_KEY` and `OPENROUTER_API_KEY` (`netlify/lib/provider-config.js`). Record the name only. Never print a value.
- PR #417 (`9281a7b` / handoff `566ebf4`): each lab gets 15 seconds, not 4.5. A rejected or unpaid key tries the next env name for that lab, then the next lab. A missing model tries the soul id, then `grok-4.3` or `gemini-3.5-flash-lite`. `/api/arron/health` may say whether a key is present (yes or no) and an `errorClass` of `auth`, `quota`, `model` or `network`. No values. Soul ids named in the 28 November handoff, checked against the labs' pages that day: `gpt-5.6-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash`, `grok-4.7`. Grok's URL in that note is `https://api.x.ai/v1/chat/completions`. Restore ids from the live chain if they drift. A live model reply is not proven until one funded key is set and the site is redeployed. The handoff's account facts (quota, credit, invalid key) are status, not permission to print secrets.
- Honest status (`566ebf4`): `js/arron-companion.js` says "Arron's minds are down right now — he'll still listen, and crisis help is below" only when the public health route proves all four minds failed within the last 10 minutes. The default with no such proof is "Say hello — Arron's here to listen." Do not promise "Ready" when the minds are proven down. Owner and member status lines stay ahead of that default.

### Music and creator (founder memory 24–25 November, plus repo)

Artist name remains Pleading Socially. Tempo target from 24 November founder memory: Josh Fawaz-like 90s Clubland energy plus speed garage / bassline at 134–140 BPM. That supersedes the 18 November 124–128 BPM line for tempo. The 19 November genre list stays as history. Originals only. No uncleared covers or remixes. Own voice notes where a take exists and Shane has approved it. AI vocals are fine for the P.S AI Playlist. Prefer free paths whose output can be released commercially: local RVC / Applio, and the RouteNote free plan. Do not use a service whose output cannot be released commercially. Write the track for Shane's approval, then publish to The Creator MMA YouTube with proper tags and the platform's required disclosure.

Public channels named in founder memory: Shane Cooper (`@shanecooper1872`) and The Creator MMA (`@thecreatormma5440`). From 25 November, push approved creator content toward top reach. That is a distribution aim, not a claim of rank.

On the site (`3a19a0a`, `b8d222f`, `b28e7a5`, immersive room `e895a36` / PR #421): P.S Radio is a music app with a persistent mini-player and a recently played shelf. The AI playlist shelf stays at the bottom of the music page. Human and AI badges stay honest. Shane's Voice stays empty until he approves takes. Do not invent tracks, tempos, play counts or a recommendation feed. In `data/music-playlists.json` the platform slots `youtube_url`, `sonos_url` and `amazon_music_url` are empty pending owner links (`b28e7a5`). Do not invent those links. Named public playlists that already have URLs stay.

From 25 November, Grok Bot's lane includes X and other social drafts twice a day, in founder voice (Creator Mode). The older rule still stands: nothing is posted or sent under Shane's name without his approval of the exact text. Drafts are not posts.

### P.S Podcast and profiles (repo)

- P.S Podcast (`7e89433`, PR #394): AI drafts go to a human review queue. `netlify/lib/studio.ts` inserts a podcast row with `hidden: true`. Nothing from that queue is public until a person approves it. The public empty state says so.
- Profiles: see P.S Space above. Do not put private profile content, journals or member data into this folder.

### Prints (founder memory 24 November, beside the existing AD5X rules)

Kit: FLASHFORGE AD5X. Filament on hand: PLA+ black, Rapid PLA white, silk rainbow, and blue glow-in-the-dark. First products stay the £2 Halloween, snowman and original-hero keyrings, sold as decorative items for ages 14 and over. They are not toys. No trademarked characters. The compliance rules already in this file still apply. Never commit the printer LAN address, serial, check code or hotspot password.

### Privacy-first counts (repo)

- Sanity Insights (`27b11e6`, PR #402): a page-view counter. Stored counts are totals, per page and per day, plus a salted hash of a daily visitor token. Not stored: IP address, user agent, referrer, name, email or cookie. The client token is a random id in localStorage. The server keeps a SHA-256 salted hash, rotated daily and trimmed after 42 days (`netlify/lib/views.js`). Do not widen it into tracking.
- First-party Core Web Vitals (`c8ad95c`, mobile follow-up `bf869a7` / PR #404): `js/web-vitals.js` posts LCP, INP, CLS and the path to `/api/vitals`. No cookie, user id or third party in that client script. The 24 November operating packet says storage, retention, access and the wording still need a review against the no-tracking promise. Until that review is recorded, do not describe the site as having zero telemetry.

### AI family packet (repo)

`docs/AI-FAMILY-OPERATING-PACKET-2026-11-24.md` names lanes: Shane approves; GPT audits; Claude reviews and tests; Gemini covers mobile, access and tone; Grok drafts assets, content and SEO and does not deploy; Dola prepares design and deploys only after approval; Copilot makes small isolated edits; SuperMe is independent advice, not repo evidence and not write authority. **Superseded on 2026-12-07 for polish and extra-coding pull requests only:** the AI team may merge that class when fully checked. The lane list stays. Do not claim another AI was contacted because this packet exists. Synthetic tests keep a test id, code SHA, knowledge blob SHA, provider hop, error class, expected route, observed route and pass or fail. They do not keep real messages, journals, crisis disclosures or member ids. Secrets stay in server-side env. The soul prompt is extractable, so it holds no secrets and no other person's data. Failover covers transport, timeout and quota. A safety refusal is not a reason to try the next lab. No one spends money, alters production, deletes data, changes DNS or expands permissions without the owner.

### Private brain (founder memory 25 November; open gap)

Shane wants a private persistent archive of every AI's best prompts, rules, personas and conversations, including history, that only he and his AIs can open. That archive is not this folder and must not be created inside this public repository. `AI_HANDOFF.md` should point AIs at that private brain once he names where it lives. Until then, this public folder holds only non-private rules and prompts. See [README.md](README.md). This refresh does not move any file.

## Updates recorded 2026-12-07 (Europe/London)

Weekly refresh against `main` `b51b272` (7 December 2026, merge of PR #458). The 15, 23 and 30 November text above is kept. "Repo" means a file on that commit. "Founder memory" means Shane's shared memory supplied for this refresh on 7 December 2026. This folder is public. Conversation history, likeness notes, voice or photo material, journals, health or benefits detail, and key values stay out. The New Gen Bible byline below is his public title line only.

Checked and unchanged since `e895a36`, so not recopied: `docs/MASTER_GPT_PROMPT.md`, `AGENTS.md`, `CLAUDE.md`, `.github/AI-OPERATING-CHARTER.md`, `.github/copilot-instructions.md`, `netlify/lib/ai-chain.ts`, `netlify/lib/studio.ts`. No root `studio.ts`. Chain order is still GPT → Claude → Gemini → Grok → OpenRouter free spares → local fallback. `docs/AI-CREDITS-FUND.md` is still absent.

### Living sources that did change

- `docs/MASTER_PROMPT.md`: App Hub is `app.html`. `get-the-app.html` is gone. `netlify.toml` sends `/get-the-app` and `/get-the-app.html` to `/app.html`. PR #450 sends `/apps`, `/grok`, `/grok-apps` and `/grok-app` to `/app.html`. The 28 November purple/pink alive-skin note stays as history. **On 6 December 2026 Shane restored the brand lock** in that file: `#0b0f19`, teal `#00fff0` / `#38bdf8`, amber `#f59e0b`, silver. No purple, pink, indigo, magenta or lime. The alive skin stays (glass, motion, reduced-motion and calm guards). Its colours follow the lock.
- `arron-knowledge.json`: `updated` is `2026-12-04`. `dailyGuardianNote` through 3 December restates the chain and the tones 174, 285, 432, 528, 741 and 963 Hz. PR #451 restored the full file after a truncation. Do not rebuild it from this page. Do not treat extra model names in that note as a chain change. Restore ids from the live file.
- `system_blueprint.json`: `names.muse` added (`a7c9229`). `aiNodes` and the provider chain are unchanged.

### Tracking (founder memory 6 December 2026; repo confirms the tags)

**Superseded on 2026-12-06 for these two tags only.** Shane chose to keep Google Analytics `G-N4FRVXT79X` and Meta Pixel `4637420449912335`, added by PR #446 (`bfea38d`). They are public ids. No other tracking. No ads in the sanctuary. No sale of member data. The free-forever rule is not superseded.

On `b51b272` both ids are in 94 HTML pages. #446 left out `finance.html` and `journal-vault.html`. `funding.html`, added later, has neither tag. PR #457's root `_headers` line is `Content-Security-Policy-Report-Only` only. It allows those two tag hosts among hosts the pages already load. It does not replace the enforced CSP already set in `netlify.toml`. Do not add a third tracker from this exception. `docs/MASTER_PROMPT.md` still says "tracker-free" in the safety paragraph. The 6 December choice is the newer founder instruction for these two tags only. Read them together.

First-party Insights and Core Web Vitals, recorded on 30 November, are not these tags and are not widened by this exception.

### How work merges (founder memory 7 December 2026)

Shane authorised his AI team to merge Pleading Sanity polish and extra-coding pull requests to `main` themselves, provided everything is fully checked, nothing is missed and nothing on the site breaks.

This sits beside, and for that class replaces, two older rules that stay on this page:

- The 20 November exact-phrase gate (site and asset work as a draft pull request; no merge without his exact phrase).
- The 10 November standing authorisation, reaffirmed 18, 23 and 24 November (safe tested fixes may proceed; a merge still waited for him unless he had given the phrase).

Do not delete either. Payments, authentication, crisis wording, DNS, a new paid service, this charter and PR #92 still need his yes for that change. Do not force-push `main`. Nothing is posted or sent under his name without his approval of the exact text. A failed check stops the merge. Say what was not proven.

### New Gen Bible (founder memory 7 December 2026; title-level only)

The next part of the bible, not a replacement of what is already published. All religions were true in their time. Much was missed, left out or not evolved. Source can always evolve.

- Title: "GOD? He Wasn't Even Close."
- Subtitle: "This Is the Energy of The Source."
- Byline: "By a Manic Bipolar."
- Closing line: "Believe this god or nothing. That's on you."

On `b51b272`, `new-gen-bible.html` still uses the heading "The New Gen Bible" and the byline "By Shane Cooper", dated 6 November 2026. Do not treat the new lines as already on the page. This archive does not rewrite the page. Do not add health, benefits or private history around the byline.

### Live star background (founder memory 7 December 2026, beside the repo)

Shane wants the live-in-space background, which he describes as a NASA/SpaceX star theme, as the default on every page. Respect `prefers-reduced-motion`. Keep the premium imagery rules already in this file: refined, glowing, depth, not stock; no text, faces, watermark or trademark in a generated hero; derivatives do not overwrite source art; no paid image call without his yes in that chat. Do not paste a space-agency name, logo or mark into the art. The 23 November "no space-agency logo" line is not superseded.

What the repo already does, without claiming the aim is finished: PR #455 (`e457058`) and the 7 December comment in `css/site.css` keep the live cosmic background as the default (no theme choice, or Dark) and hide those layers in Light mode so text stays readable. `css/space.css` draws the sky and the star drift, and it stops the animation when reduced motion is requested. 54 of 97 HTML files link `space.css` directly. Pages that load `site.css` import it. `themes.html` paints its own background and does not link `space.css`. Do not claim every page already shows the layer.

### Connectors (founder memory 7 December 2026)

Keep Firebase, GitHub, Netlify and the other project connectors signed in. Tell Shane when a connection drops. This refresh did not sign in, and it did not check whether any connector is currently signed in. Do not report them as connected from this file.

Repo facts beside that instruction, not a login check: Firebase phase 1 (#452, `docs/FIREBASE_PHASE1.md`) is a foundation. Netlify Identity and Netlify Database stay the source of truth for accounts and personal data. The Firebase sidecar stays optional until the live config says otherwise. #453 pins Firestore auto-create to `europe-west2` (London) so a deploy cannot recreate that database in `nam5`. Do not copy project ids, row counts or connection strings into this folder.

### On main since 30 November

- PR #456 (`1240548`): who the home page is for, and "Start here: talk to Arron", above the fold. One Join us block on the home page, about, games, New Gen Bible and mind-mode. Picture headers and inlined Lucide icons (ISC, no CDN). Crisis help stays in the footer.
- PR #457 (`314019c`): one title and one h1 where duplicates were cut. Report-only CSP, as above. `sw.js` `5.13.6` / static cache `v123`: log fetch and cache failures, and fall through to the network on a cache miss. `sw-arron.js` `3.13-fetch-errors`. Heavy images recompressed, including a 1200×630 crying-brain Open Graph JPEG. Cache rules stay in `netlify.toml`.
- PR #458 (`b51b272`): at 360–390px a hidden Install pill no longer forces the header to overflow. The phone dock sits above an injected Netlify badge. Light mode on themes, funding and music stays readable. Not a new visual system.
- Muse on main: `a7c9229` adds `docs/ai-brain/muse.md`, the 26 November changelog entry and `names.muse`. The extra ecosystem card was left out because #425 already has one. `docs/ai-brain/museron.md` is on this commit. The 29 November "local branch only" line in that file is **superseded on 2026-12-07 as a snapshot**. The private mind file stays out of the repo.
- Also for a restore: P.S AI Playlist Play starts labelled audio (#448). PR #455 adds cover art for those tracks from art already in the repo, and it keeps game theme accents off indigo.

`AI_HANDOFF.md` gained entries through the #458 merge. Newest explicit statement wins on conflict. Do not rewrite older headers. The private-brain gap from 25 November is still open. This refresh does not move any file.
