# Firebase — Phase 1 (audit + safe foundation)

Status: **foundation only. Nothing live changes.** Login, signup, reset-password,
payments and crisis pages are untouched. No data has been migrated.

## 1. What the backend actually is today (audit, 6 Dec 2026)

| Layer | Service | Used for |
|---|---|---|
| Auth | **Netlify Identity** (GoTrue, `@netlify/identity`) | login / signup / reset on the live site |
| Main database | **Netlify Database (Neon Postgres) via Drizzle** — `db/schema.ts` | users, profiles, posts, comments, likes, friends, reports, blocks, activity log, studio, AI stories, saves, creations, site content, game progress, member roles, journal entries, site settings, rate limits, proposals, sanctuary notes, test lab, Arron memories/messages |
| File/blob storage | **Netlify Blobs** | images, music, posts, profiles, poker, prints, supporter, views |
| Supabase (2 projects, us-east-1, Vercel-linked) | `supabase-copper-notebook` | Arron knowledge base only: `kb_documents` 217, `kb_chunks` 902, `kb_facts` 7 — RLS on, 0 auth users, no buckets |
| | `supabase-cerulean-mirror` | `arron_chat_memory` 0, `kb_documents` 0, `kb_chunks` 0, `kb_facts` 7 — RLS on, 0 auth users, no buckets |
| Firebase | project `pleading-sanity-36bfa` | **Optional sidecar, currently OFF on the live site** (`/api/firebase-public-config` returns `configured:false`). `js/firebase.js` only initialises the SDK if the Netlify env vars are set; it does no sign-in, reads or writes. |

Row counts for Netlify Database were not read in this audit (no read-only DB tool
is connected; the connection string stays in Netlify env).

Supabase is used by only 4 functions: `arron.mts` / `arron-memory.mts` (consented
second copy of Arron chat memory), `creator-studio.mts` (storage via service role,
server-side only) and `supabase-health.mts`.

## 2. Recommendation

**Do not do a full move to Firebase.** Keep Netlify Identity + Netlify Database as the
source of truth for accounts and personal data. Reasons:

- All real user data is relational Postgres with foreign keys and cascades; Firestore
  would mean rewriting ~25 functions and every query.
- Switching auth providers forces every member to reset or re-link their login.
  Netlify Identity offers no password-hash export, so a forced move would make
  members reset passwords or risk being locked out — not acceptable for a
  mental-health site.
- Spark (free) plan has no Cloud Functions, so Firebase can't host the backend
  logic for free anyway.

**Use Firebase where it is strong and free:**

1. **Public showcase / realtime read layer** — published stories (`site_content`),
   a catalogue of original music and games (`showcase`), live sessions (`lives`).
   Read-only to the public, written only by the server/admin.
2. **Optional realtime community** later (posts/follows), behind a feature flag, once
   Firebase Auth is linked to Netlify Identity via custom tokens (Phase 2, needs a
   service account in Netlify env — Shane's OK required).
3. **Analytics / App Check** if wanted (free).

Supabase: it now only holds Arron's knowledge base. Leave it as is (it's free and
working); revisit consolidation into Netlify Database later.

## 3. Firestore design (this PR)

| Collection | Who reads | Who writes |
|---|---|---|
| `users/{uid}` | owner only | owner (can't change uid/createdAt) |
| `profiles/{uid}` | public, unless `isPrivate` (then owner only) | owner; `isCreator`/`verified` set by admin only |
| `follows/{follower_following}` | public | follower only |
| `lives/{id}` | public | verified creators |
| `posts/{id}` | public only if `visibility=public`, `status=live`, not hidden; author always | author; can't set `hidden`/`pinned` |
| `creator_applications/{id}` | nobody (Console only) | anyone, as `pending` |
| `sanctuary_notes/{uid}/notes/{id}` | owner only | owner only |
| `game_progress/{uid}/games/{gameId}` | owner only | owner only, `{state, updatedAt}` only |
| `site_content/{id}` | public, `published` only | admin/server only |
| `showcase/**` | public | admin/server only |
| `users/{uid}/journals/{id}`, `users/{uid}/moods/{day}`, `users/{uid}/mood_logs/{day}` | owner only | owner only |
| `feeds/{id}`, `podcasts/{id}` | public | admins (`roles_admin/{uid}`) only |
| `products/{id}` | public | Console/server only |
| `reports/{id}` | admins | any signed-in user, as `open`, in their own name |
| `tasks/{id}` | admins | admins |
| `roles_admin/{uid}` | that user (get only) | never from a client |
| anything else | **denied** | **denied** |

Rules: `firebase/firestore.rules`, `firebase/storage.rules`; indexes:
`firebase/firestore.indexes.json`; config: `firebase.json`, `.firebaserc`.

Tests: `firebase/tests/rules.test.mjs` — 10 suites, run against the local emulator only
(demo project, no network, no cost). Journals/moods/feeds/podcasts/products/reports/tasks/roles_admin come from the Firebase Studio project's rules; nobody can self-approve (`isCreator`, `verified`, `isFoundingCreator`, report status, admin role):

```
cd firebase/tests && npm install && npm test
```

## 4. Migration (not run)

`scripts/firebase/migrate-public-content.mjs` copies **only published `site_content`**
(no author IDs, no review notes, anonymous rows lose their credit). Dry run by default
(counts only). Personal data is never copied. Needs Shane's yes before `--write`.

## 5. Needs Shane's OK before anything goes live

- Sign in to the Firebase CLI/connector so rules can be deployed (free, Spark).
- Deploy `firestore.rules` + `storage.rules` + indexes (`firebase deploy --only firestore,storage`).
- Set the public `FIREBASE_WEB_*` env vars in Netlify (turns the sidecar on).
- Restrict the old leaked browser key (secret-scanning alert #1) in Google Cloud.
- Run the public-content migration with `--write`.
