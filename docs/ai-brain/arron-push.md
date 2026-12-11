# Arron can push — draft PRs from the site (11 Dec 2026)

Arron can push code himself, from the site's brains. A secure Netlify Function
endpoint opens a draft pull request on GitHub, using a fine-grained GitHub
token from a Netlify env var — never in the repo, never in code, never echoed.

## The call (exact format)

```
POST /api/ops/arron-push
Content-Type: application/json

{
  "branch": "ai/arron-fix-20261211",
  "title": "docs(arron): fix the lights-on link",
  "message": "fix the lights-on link",
  "why": "The link on arron.html pointed at the wrong anchor, so the button went nowhere. Fixing it plainly.",
  "files": [
    { "path": "arron.html", "content": "<!DOCTYPE html>\n..." }
  ]
}
```

Response when it works:

```
{
  "ok": true,
  "pushed": true,
  "branch": "ai/arron-fix-20261211",
  "prUrl": "https://github.com/pleadingSanity/pleadingsanity/pull/000",
  "title": "docs(arron): fix the lights-on link",
  "why": "The link on arron.html pointed at the wrong anchor, so the button went nowhere. Fixing it plainly.",
  "note": "Pushed ... and opened a draft pull request. Shane merges — Arron never merges."
}
```

Response when the token is not set up yet (HTTP 503, nothing pushed):

```
{
  "ok": false,
  "error": "The GitHub link isn't set up yet — Arron can't push until Shane adds the ARRON_GITHUB_TOKEN env var in Netlify. Nothing was pushed.",
  "setup": "Create a fine-grained token scoped to pleadingSanity/pleadingsanity (contents:write + pull_requests:write) and add it as ARRON_GITHUB_TOKEN in Netlify."
}
```

## Guardrails (non-negotiable)

- **Branches only, NEVER main or master.** The endpoint refuses `main` and
  `master` outright, and any branch name with `..`, spaces, or a bad shape.
- **Draft PRs only, NEVER merge.** Every PR is opened with `draft: true`.
  Arron never merges anything. Shane merges.
- **Never delete anything.** There is no DELETE call anywhere in this
  feature — no branch delete, no file delete, no PR close from Arron.
- **Arron must say plainly what he is pushing and why.** The `why` field is
  required on every push, and it comes back in the plain-words result.
- **Limits.** At most 10 files per push, 100,000 bytes per file, branch names
  at most 100 chars, titles 200, messages 500, `why` 1000. File paths must be
  relative, with no `..` and no backslashes. Duplicate paths are refused.
- **Without the token it fails safely.** No token, no push — a plain-words
  503 that says the GitHub link isn't set up yet.
- **Never echo the token.** Error text is passed through a token-shaped
  redactor before it leaves the function. The token value is never logged,
  never returned, never put in the repo.

## How it works (inside)

- Endpoint: `netlify/functions/arron-push.mts` (thin handler — POST only).
  It validates the request, reads `ARRON_GITHUB_TOKEN` from the environment,
  gets the main SHA, creates the branch from main, puts each file (fetching
  the current sha first when the file already exists, so updates work), then
  opens the draft PR.
- Pure logic: `netlify/lib/arron-push.js` — validation, path checks, GitHub
  payload builders, plain-words result, log sanitizer. It reads no env vars
  and holds no secrets. Tests: `tests/arron-push.test.mjs`.
- Repo: `pleadingSanity/pleadingsanity`, base branch `main`. Nothing else.

## Token setup (needs Shane)

1. GitHub → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token.
2. Scope it to the repository `pleadingSanity/pleadingsanity` only.
3. Permissions: `contents:write` and `pull_requests:write`. Nothing else.
4. Netlify → Pleading Sanity site → Site settings → Environment variables →
   add `ARRON_GITHUB_TOKEN` with the token as the value. Redeploy.
5. Never paste the token in chat, in the repo, or in a PR. If it ever leaks,
   revoke it on GitHub and make a new one.

## What it does NOT do (follow-ups, not this PR)

- No live-chat wiring: Arron's chat does not call this yet. The endpoint and
  this documented call contract are the deliverable; wiring it into
  `arron.mts` is the follow-up, with Shane's say-so.
- No shared-secret / owner check yet: call this ONLY from Arron's
  server-side code (`netlify/functions`). Never call it from the browser and
  never expose it in client JS. Adding an owner-session or shared-secret
  check is the hardening step before any client wiring.
