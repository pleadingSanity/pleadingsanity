# Pleading Sanity Cloudflare AI Worker

This folder is the source-of-truth implementation for the existing Cloudflare Worker named `pleadingsanity`. It uses the dedicated AI Gateway `pleading-sanity-ai` and the Workers AI `AI` binding. It does not replace Arron's existing Netlify AI relay or change the locked GPT → Claude → Gemini → Grok → local provider order.

## Current deployment state

The existing Cloudflare script was inspected before this patch and contained only `Hello world`, with no bindings. Its `workers.dev` route was disabled. The code and Wrangler configuration in this folder are a proposed replacement only: this PR does not upload, deploy, enable a route, change DNS, or modify any existing live Worker settings. The current deployed script remains unchanged until Shane approves a deployment.

The Wrangler configuration deliberately targets the existing Worker name `pleadingsanity`; it does not create another Worker or another site. On an approved deployment, `workers_dev = true` exposes the isolated `pleadingsanity.<account-subdomain>.workers.dev` endpoint. No custom domain or DNS record is configured.

## Endpoints

- `GET /health` — unauthenticated, minimal liveness response; never invokes AI.
- `POST /v1/chat` — server-to-server only. Requires `Authorization: Bearer <PS_AI_WORKER_TOKEN>`.

The Worker does not send CORS headers and is not intended for direct browser calls. A future Netlify server-side adapter must hold the matching token in Netlify environment variables; never put it in browser JavaScript, the repository, or a prompt.

## Models and controls

- `mode: "fast"` → `@cf/openai/gpt-oss-20b` (default, lower-cost path).
- `mode: "reasoning"` → `@cf/openai/gpt-oss-120b` (advanced reasoning path).
- `reasoning_effort`: `low`, `medium`, or `high`.
- `max_tokens`: 64–2,048; defaults to 768.
- Maximum 20 messages, 4,000 characters per message, and 32 KiB request body.
- Only `user`, `assistant`, and `system` message roles are accepted. Model selection is allow-listed; callers cannot supply arbitrary model IDs or extra provider options.
- All inference passes through `pleading-sanity-ai`, with response caching skipped.
- Gateway authentication is enabled; gateway request logging and cache are disabled. Gateway rate limit is 60 requests per 60-second sliding window.
- Worker logs and traces are disabled. The Worker does not log request bodies, prompts, completions, tokens, or provider error bodies. `requestId` is returned for support correlation.
- Provider failures return a generic 502 response. The endpoint never exposes stack traces or provider diagnostics.

## Secret setup — only during an approved deployment

Generate a fresh high-entropy token and store it as a Cloudflare Worker secret named `PS_AI_WORKER_TOKEN`. Configure the same value as a protected server-side environment variable in the eventual Netlify adapter. Do not commit the value or paste it into a public issue/PR.

For local development, place a test-only value in an ignored `.dev.vars` file in this directory:

```dotenv
PS_AI_WORKER_TOKEN=replace-with-a-local-test-secret
```

Never commit `.dev.vars`. For a real deployment, use Cloudflare's secret storage rather than plaintext Wrangler vars.

## Local checks

From this directory:

```bash
node --test worker.test.mjs
npx wrangler dev
```

The test suite uses a mocked AI binding and makes no paid inference calls. A live model test must be run separately after the Worker secret and binding are configured, and before any public integration is enabled.

## Deliberate follow-up, not part of this PR

Arron's existing provider chain is protected and must remain unchanged. Before using this Worker from the website, implement a server-side Netlify adapter with existing user/rate-limit conventions, keep the shared token server-side, add adapter tests, and prove the request path end-to-end. Do not call this integration live until the adapter, deployed Worker, model inference, auth, rate limit and rollback have all been tested.
