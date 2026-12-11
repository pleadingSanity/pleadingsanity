# Pleading Sanity Cloudflare AI Worker

This is a review-only implementation for the existing Cloudflare Worker named `pleadingsanity`. It is not deployed by this change.

## Architecture

- Existing Worker name: `pleadingsanity`.
- Workers AI binding: `AI`.
- Existing dedicated AI Gateway: `pleading-sanity-ai`.
- Inference: `env.AI.run()` with the gateway ID explicitly set.
- Default and only enabled model: `@cf/openai/gpt-oss-20b` (conservative initial cost profile).
- `@cf/openai/gpt-oss-120b` is catalogue-listed but deliberately not enabled until a separately approved, cost-aware response smoke test is complete.
- Cache bypass and per-request log collection are explicitly disabled for chat requests.
- Gateway-level rate limit already present in the account: 60 requests per 60 seconds.

## Routes

- `GET /health` — minimal liveness response; contains no account or binding details.
- `POST /v1/chat/completions` — authenticated JSON chat-completions endpoint.

The chat route requires `Authorization: Bearer <token>`. Configure `PS_AI_API_TOKEN` as a Cloudflare Worker secret after the PR is reviewed and before deployment. Use a randomly generated secret of at least 32 characters. Never put it in this repository, a browser bundle, a commit, or a handoff entry. The intended caller is a trusted server-side integration (for example, an existing Netlify function), not public browser JavaScript.

## Safety and privacy controls

- Fail closed if the token is missing or too short.
- Constant-time token comparison for equal-length values.
- No prompt, completion, token, or provider error-body logging.
- AI Gateway cache bypass and `collectLog: false` on every inference call.
- Gateway account setting currently has `collect_logs: false` and cache TTL `0`; preserve those settings.
- Strict single-model allowlist; no arbitrary provider/model routing.
- Message count, content size, body size and output-token limits.
- Only `system`, `user`, and `assistant` text messages are accepted; no tool execution or image payloads.
- No CORS allowlist is provided. Server-to-server callers do not need browser CORS, and adding wildcard CORS would weaken the boundary.
- Generic upstream errors; no provider diagnostics or sensitive content returned to callers.
- Workers Logs and traces remain disabled to avoid persisting prompts or invocation details; Workers Issues detection is enabled for platform-level failure grouping.

## Model notes

`openai/gpt-6.3-astra` is not a verified Cloudflare model identifier. The account catalogue includes both GPT-OSS model IDs. Only 20B is enabled in this first implementation to keep the initial cost profile conservative. The 120B model is not allowlisted until a separately approved, cost-aware response smoke test has completed.

## Deploy checklist — intentionally not performed

1. Review and merge this PR only after tests and owner approval.
2. Confirm the gateway `pleading-sanity-ai` still exists and its privacy/rate-limit settings have not changed.
3. Add the Worker AI binding and `PS_AI_API_TOKEN` secret through the approved deployment workflow. Never commit the token.
4. Deploy the existing Worker only after explicit approval.
5. Run health, unauthorized, invalid-payload, model-response and upstream-failure smoke tests.
6. Connect an existing server-side caller only after its request contract and secret storage are reviewed. Do not expose the bearer token in site JavaScript.
7. Confirm live route/traffic, latency, error rate and billing before enabling any production caller.

## Local tests

The tests use Node's built-in test runner and do not make paid model calls:

```sh
node --test tests/cloudflare-ai-worker.test.mjs
```

The account-level AI inference smoke test is separate because it incurs usage charges.
