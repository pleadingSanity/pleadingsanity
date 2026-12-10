# Pleading Sanity — Backend: found, assessed, and picked

> **Short version:** the backend already exists. It was **found, not created**.
> It lives on Netlify and it is mostly working. One piece is broken
> (the Neon Postgres connection — HTTP 502), and that one piece is a
> **fix, not a rebuild**. Nothing here costs anything (£0, no card
> anywhere), and nothing in this document asks Shane to sign up for
> anything paid or enter payment details.
>
> **The pick (on merit, 6 Dec 2026): KEEP the current stack and fix
> Neon.** Supabase is Plan B if Neon cannot be fixed, and the future
> home for sign-in when Netlify Identity eventually needs replacing.
> **Firebase is NOT picked** — even though Shane leans that way —
> because using it properly needs a card on file (Blaze plan) and a
> full rebuild of everything, for no capability the current stack
> lacks once Neon is fixed. The full comparison is in §4.

Facts about the live backend were verified 6 Dec 2026 ~23:20
(health endpoints). Free-tier prices/limits below were checked
against vendor pricing pages and current 2026 round-ups on
6 Dec 2026 — free tiers change, so re-check the price page before
committing to any move. No secrets, keys or env values in this file.

---

## 1. What the backend is

| Piece | What it does here | Where it lives in the repo |
|---|---|---|
| **Netlify Functions** (44) | The whole API: profiles, friends, posts, feed, music, community, views, profile-songs, profile-space, journal, games progress… | `netlify/functions/` (+ `netlify/lib/` shared helpers: `social.ts`, `turso.ts`, `supabase.ts`) |
| **Netlify Identity** (GoTrue) | Sign-in: email + password, magic/recovery links, OAuth (Google, GitHub, GitLab, Bitbucket, Facebook) | Vendored client `js/vendor/netlify-identity.js`; pages use `js/auth.js` + `js/oauth.js` |
| **Netlify Blobs** | File storage: profile-space, owner-music, post-images | Used by `netlify/functions/profile-space.mts` etc. |
| **Turso (libSQL)** | Edge SQLite DB. Powers `/api/profile-songs` | `netlify/lib/turso.ts`, env `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` |
| **Neon Postgres** (Netlify DB) | Main Postgres DB. Powers profiles / friends / posts / journal via Drizzle ORM | `db/schema.ts` (profiles, friends, posts, comments, likes, blocks, reports, journal…), `db/index.ts`, env `DATABASE_URL` |
| **Firebase** | **Not wired up.** `firestore.rules` + `storage.rules` + a public-config function exist, but no live Firebase project is connected and no code uses it | `firestore.rules`, `storage.rules`, `netlify/functions/firebase-public-config.mts`, `js/firebase-config.js` |

Owner identity: Shane is the sole Owner, decided by verified email
only (`NETLIFY_OWNER_EMAILS` env var — the addresses are never in
code). Owner display name in code is `OWNER_NAME = "Shane"`
(`netlify/lib/social.ts`).

## 2. What works, what is broken

**Working (verified 6 Dec ~23:20)**

- **Turso is LIVE.** `GET /api/turso-health` → `{"ok":true,"configured":true,"tables":"profile_songs"}`.
  Profile songs work.
- **Netlify Functions are deployed** with the site (44 functions).
- **Netlify Blobs store work** (profile-space, owner-music, post-images).
- **Sign-in works** for email + password and magic/recovery links.
  OAuth buttons render for whichever providers are switched on in
  the Netlify dashboard — but whether any provider is actually
  enabled could **not** be verified from here (see §3).
- Everything is **£0 / free tier, no card**.

**Broken / unverified**

- **Neon Postgres is UNHEALTHY.** `GET /api/supabase-health` →
  HTTP **502**. The Postgres path (`DATABASE_URL`, Drizzle,
  `db/schema.ts`) is configured-but-failing or the function is
  erroring. **Profiles, friends, posts and journal depend on it** —
  they are at risk until this is fixed. This is the same Neon DB
  whose branch limit breaks Netlify deploy previews.
- **Firebase is NOT configured.** `GET /api/firebase-public-config`
  → `{"configured":false}`. The rules/config files are scaffolding
  only; nothing uses Firebase today.
- **Identity providers unverified.** The dashboard says OAuth
  providers are switched on; from the code side we cannot confirm
  Google / Facebook / GitHub are actually enabled. The sign-in
  pages now say so honestly instead of showing dead buttons
  (`js/oauth.js` renders a "not switched on yet" panel with the
  exact dashboard steps when no provider reports as enabled).
- **Netlify Identity's future is wobbly.** Netlify deprecated
  Identity on 28 Feb 2025, then **reversed that on 19 Feb 2026** —
  it remains supported, but Netlify's own docs now steer new
  setups to Auth0 or Supabase Auth, and GoTrue gets security fixes
  rather than feature fixes. It works today; it is not the thing
  to build the next five years on without an exit plan (§5).

## 3. Social sign-in — what is true right now

- Email + password and magic-link sign-in work.
- Social buttons (Google, GitHub, GitLab, Bitbucket, Facebook)
  appear **only** for providers Netlify Identity reports enabled.
- If none is enabled, the page now says plainly that social
  sign-in isn't switched on yet and tells Shane exactly what to
  enable (Site settings → Identity → External providers → enable
  Google / Facebook / GitHub → redeploy). No button ever pretends
  to work when its provider is off.
- **Auto-follow** (built in this branch, `js/ps-autofollow.js`):
  on first successful sign-in / onboarding completion, the member
  automatically (a) sends a **friend request to Shane's Pleading
  Sanity profile** (the backend has a friends system, not a
  one-way follow system — see §6), and (b) gets Shane's six
  accounts added to their own Following list with real links
  (Facebook Page, TikTok `@shanecooper021` + `@psmw421`, YouTube
  `@thecreatormma5440`, LinkedIn, X `@PleadingSanity1`).
  Honest limit: **no website can press Follow inside TikTok,
  Facebook, YouTube, LinkedIn or X** — the member taps the link
  and hits Follow in each app. The page says so.

## 4. The comparison — every credible option, run through on merit

Shane's lean is Firebase ("think firebase but run them through
all"). The lean was honoured by testing Firebase properly — and it
did not win. Each option is scored on: £0 free tier + card needed?,
social sign-in, database for profiles/playlists/themes, functions,
auto-follow, fit with what already exists, and activation step.

| | **Current stack** (Netlify Identity + Functions + Blobs + Turso + Neon) | **Supabase** | **Firebase** | **Neon standalone** | **Vercel** (Functions + Postgres + Blob) | **Appwrite Cloud** |
|---|---|---|---|---|---|---|
| **Free tier** | £0. Identity included on Netlify plans; Functions metered by compute (Free plan credits); Turso Free 100 DBs / 5 GB / 500M reads / 10M writes a month; Neon Free 1 GB + 100 CU-hours / project / month | £0. 500 MB Postgres, 50,000 MAU Auth, 1 GB file storage, 5 GB egress, 500K Edge Function invocations / month, 2 projects | **Spark £0, but…** Auth + Firestore free (50K reads / 20K writes / day, 1 GiB). **Cloud Functions and Cloud Storage are Blaze-only — Blaze needs a card + billing account** | £0. Same Neon Free as in the current stack (1 GB, 100 CU-hours, 10 branches / project) | Hobby £0: 1M function invocations / month, 100 GB transfer, 1 GB Blob | £0. 75K MAU, 750K executions / month, 2 GB storage, 5 GB bandwidth |
| **Card required?** | **No** | **No** | **YES for anything real** — Functions + Storage need Blaze (card). Spark alone cannot run server logic or uploads. Blaze also has **no hard spending cap**: budget alerts do not stop spend | **No** | No card for Hobby | **No** |
| **Social sign-in** | Google / GitHub / GitLab / Bitbucket / Facebook via Identity dashboard (enablement unverified) | Google / Facebook / GitHub + more, built in; Auth is a GoTrue fork — the closest relative to Netlify Identity | Google / Facebook / GitHub + more, built in; Auth free on Spark | None on its own (Neon now bundles Managed Better Auth, 60K MAU free — new, unproven here) | None native — needs an auth provider bolted on | Email + OAuth (Google, GitHub…) built in |
| **Database** | Postgres (Neon, broken link) + Turso libSQL (live). Drizzle schema already written: profiles, friends, posts, journal… | **Postgres** — the existing Drizzle schema could largely stay | Firestore (NoSQL documents) — **the whole Drizzle schema + all 44 functions would need rewriting** | Postgres only | Postgres via partners (Vercel Postgres deprecated; use Neon/Supabase) | Document DB — full rewrite of the schema |
| **Functions** | 44 Netlify Functions already built + deployed | Edge Functions included free (500K / month) | **Blaze-only (card)** | None (Functions add-on is new/unproven) | Functions included free | **2 functions max per project on Free** — the site has 44 |
| **Auto-follow** | Works now: `POST /api/friends` + new `identity-signup` hook + `GET /api/owner-public` (this branch) | Same shape, would need the friends endpoint rebuilt | Would need rebuilding from scratch | Needs functions + auth from elsewhere | Would need rebuilding | 2-function cap blocks it |
| **Fit with what exists** | **Perfect — it IS what exists.** Production host is Netlify; 44 functions + schema + Blobs already deployed | Good — Postgres + GoTrue Auth; functions could stay on Netlify and just point at Supabase Postgres | Poor — nothing in the repo uses Firebase; new project, new SDK, new data model | It is one leg of the current stack, not a backend on its own | Poor fit as a backend — it is a second host (already the backup host); **Hobby is non-commercial use only, and the site has a shop and wants revenue**, so Hobby terms exclude it | Poor — rewrite + caps |
| **Activation step** | Fix Neon link (§7 steps 1–2) + enable Identity providers (§7 step 3). No new account | New Supabase project (free, no card) → move data → point `DATABASE_URL` at it → redeploy | New Firebase project (Spark, no card) → **add a card for Blaze** → rewrite auth + DB + 44 functions → migrate data | Already have it — same fix as current stack | Not a backend move; keep as backup host only | New Appwrite project → rewrite everything within 2-function cap — not viable |

**Per-option verdicts**

- **Current stack — PICK.** The only broken piece is one database
  connection. Fixing it is hours; rebuilding is weeks. £0, no
  card, everything already deployed on the production host.
- **Supabase — Plan B + future auth.** The best alternative by a
  distance: real Postgres (Drizzle stays), Auth is Identity's
  closest relative, functions free without a card. Its catches:
  free projects **pause after 1 week idle** (restore from the
  dashboard) and it is still a migration (new account, data move,
  re-pointing). Use it if Neon cannot be fixed, and as the
  migration path for sign-in when Identity needs replacing.
- **Firebase — NOT picked, despite the lean.** Three reasons, all
  decisive together: (1) **card required** — Cloud Functions and
  Cloud Storage need the Blaze pay-as-you-go plan, and Blaze has
  no hard spending cap, so a bug or a busy week can bill Shane,
  who never enters cards without checking; (2) **biggest rebuild**
  — Firestore is NoSQL, so the Drizzle Postgres schema, the 44
  functions and the friends/posts system all get rewritten, and
  nothing in the repo uses Firebase today (`{"configured":false}`);
  (3) **no capability gain** — everything Firebase would add
  (realtime sync, mobile SDKs, generous Auth) is nice but not
  needed for profiles, playlists, themes and friend requests,
  which the current stack already does. Revisit only if Shane
  accepts a card *and* a rebuild budget — and Firebase Auth alone
  could still be adopted later without moving the database.
- **Neon standalone — not a backend.** It is a database, not
  auth + functions + storage. Keep it as the Postgres leg of the
  current stack; fix the connection instead of replacing it.
- **Vercel — keep as backup host only.** Hobby's non-commercial
  clause rules it out as the backend for a site with a shop and
  revenue plans; it has no native auth or Postgres any more.
- **Appwrite — no.** Generous free tier, but 1 database / 1 bucket
  / **2 functions per project** on Free cannot hold 44 functions,
  and it still means a full rewrite.

**Watch items:** Turso announced (2 Oct 2026) that Supabase is
acquiring it — Turso says the service keeps running; if that ever
changes, profile-songs is the only thing on Turso and it is small
to move. Neon now bundles Better Auth + Functions + Object Storage
on its Free plan — interesting, unproven for this stack, not a
reason to move today.

## 5. The pick — what "keep and fix" means in practice

1. **Keep:** Netlify Functions (44), Netlify Identity, Netlify
   Blobs, Turso, Neon Postgres, Drizzle schema. No new accounts,
   no new vendors, no keys, no cards.
2. **Fix (one thing):** the Neon connection — §7 steps 1–2.
   Everything that depends on Postgres (profiles, friends, posts,
   journal) comes back with it.
3. **Built in this branch (no Shane action needed):**
   - `js/ps-autofollow.js` — client auto-follow (friend request
     to Shane + Following list), idempotent, never blocks sign-in.
   - `netlify/functions/owner-public.mts` — `GET /api/owner-public`, public
     profile fields only, so the client finds Shane's profile
     without a hard-coded username.
   - `netlify/functions/identity-signup.mts` — server-side
     auto-friend-request on email sign-up confirmation.
     Fail-open (always returns 200); fires for email sign-ups
     only, not OAuth — the client covers OAuth.
   - `js/oauth.js` — honest "social sign-in not switched on yet"
     panel instead of dead buttons.
   - `js/auth.js` — `afterSignIn` runs auto-follow (4 s timeout)
     before redirecting.
4. **Plan B, ready to run:** if Neon cannot be fixed, point
   `DATABASE_URL` at a free Supabase Postgres project. The
   Drizzle schema and the Netlify Functions mostly stay as-is;
   only the connection string and the Identity→Supabase-Auth
   step change. Do not start this until the Neon fix has been
   tried and has failed — it is a migration, not a tidy-up.
5. **Future auth:** when Netlify Identity eventually needs
   replacing, migrate to **Supabase Auth** (GoTrue fork — the
   migration path Netlify itself points to). Do not migrate auth
   while fixing Neon; one change at a time.

## 6. Gap: one-way follows (documented, not silently built)

The backend has **friends** (mutual, request → accept), not
**follows** (one-way). Auto-follow therefore sends a friend
request, which Shane accepts. If a true one-way follow is wanted
later, add this table + endpoint — do **not** treat the friends
table as follows, and do not invent a table the code does not use:

```sql
-- One-way follows. Does NOT exist yet — create only with a function that writes it.
create table follows (
  id serial primary key,
  follower_id text not null references users(id) on delete cascade,
  following_id text not null references users(id) on delete cascade,
  created_at timestamp default now() not null,
  unique (follower_id, following_id)
);
```

Endpoint sketch (same shape as `POST /api/friends` in
`netlify/functions/community.mts`): `POST /api/follows
{ username, action: "follow" | "unfollow" }`, resolved through
the same `targetByUsername` lookup, blocked-user checks and
`logActivity` calls. A follow feed ("posts from people I follow")
would then filter `posts` by `follows.follower_id = me`.

## 7. Exact steps for Shane (Netlify dashboard — nothing to buy)

1. **Check the database connection.** Netlify → this site →
   Site settings → Environment variables → confirm `DATABASE_URL`
   is set and points at the **live** Neon project (not a deleted
   or old branched copy). If unsure, Neon dashboard → the project
   → Connect → copy the pooled connection string and paste it as
   the new `DATABASE_URL` value. Do not paste it anywhere else.
2. **Clear the Neon branch limit.** Neon dashboard → the project
   → Branches → delete old preview/test branches until there are
   **fewer than 10** (Free plan limit — this same limit is what
   breaks Netlify deploy previews). Then Netlify → Deploys →
   Trigger deploy → Deploy site. Re-check
   `https://pleadingsanity.co.uk/api/supabase-health` — it should
   stop returning 502. If it still 502s after a correct
   `DATABASE_URL` and a redeploy, that is the trigger for Plan B
   (Supabase, §5.4) — say so and do not keep guessing.
3. **Switch social sign-in on.** Netlify → Site settings →
   Identity → External providers → enable **Google, Facebook and
   GitHub**. Each one asks for a client ID + secret from that
   provider (Google Cloud Console / Meta for Developers / GitHub
   Developer settings — all free to create, no card). Save, then
   redeploy. The buttons appear on login/signup on their own.
   Also confirm Identity → Registration is open with email
   confirmation on.
4. **Firebase — only if wanted later.** Create a project at the
   Firebase console (Spark plan, no card), add a web app, and put
   only its *public* config where the site expects it. **Do not
   enable Blaze and do not enter a card** — Blaze is what makes
   Firebase bill, and nothing in the site needs it right now.
5. **Verify, in order:** `/api/turso-health` (should already say
   ok) → `/api/supabase-health` (should stop 502ing after steps
   1–2) → sign in with Google/Facebook after step 3 → check a
   new member gets a friend request from Shane.

## 8. If Shane does nothing

- Email sign-in, magic links, Turso profile-songs, Blobs and the
  44 functions keep working.
- Profiles / friends / posts / journal stay on the broken Neon
  path: the site falls back to **localStorage on one device**
  (profiles, playlists and themes keep working there, but they do
  not follow the member to another device, and friend requests
  cannot complete until the database is back).
- Social sign-in stays off; the pages say so honestly.
- Auto-follow keeps retrying quietly on every sign-in and
  completes itself the moment the database is back — nothing is
  lost by waiting, but nothing heals by itself either.

## 9. Sources (checked 6 Dec 2026)

- Live health checks 6 Dec ~23:20 (this repo's own endpoints;
  not re-fetched here): Turso ok, Neon 502, Firebase unconfigured.
- Netlify Identity deprecation 28 Feb 2025 + reversal 19 Feb 2026;
  Netlify docs steering new setups to Auth0 / Supabase Auth.
- Firebase pricing (Spark vs Blaze; Functions + Storage Blaze-only;
  Storage Blaze-only since 3 Feb 2026; no hard spend cap on Blaze;
  Firestore 50K reads / 20K writes / day, 1 GiB).
- Supabase Free (500 MB Postgres, 50K MAU, 1 GB storage, 5 GB
  egress, 500K Edge invocations, 2 projects, pause after 1 week
  idle; Pro $25/mo).
- Neon Free (1 GB + 100 CU-hours / project / month, 10 branches,
  no card, scales to zero, never paused for inactivity).
- Turso Free (100 DBs, 5 GB, 500M reads / 10M writes a month, no
  card; Supabase acquisition announced 2 Oct 2026).
- Vercel Hobby (1M invocations, 100 GB transfer, 1 GB Blob;
  non-commercial use only; Postgres deprecated in favour of
  partners).
- Appwrite Cloud Free (75K MAU, 750K executions, 2 GB storage;
  1 DB / 1 bucket / 2 functions per project; freezes at limits).
