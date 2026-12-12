import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import worker, { validatePayload, extractAssistantText, constantTimeEqual } from "../cloudflare/pleadingsanity/src/index.js";

const TOKEN = "test-token-that-is-at-least-thirty-two-characters";
const auth = { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" };

function request(path, { method = "POST", headers = auth, body } = {}) {
  return new Request(`https://pleadingsanity.example${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test("health is a minimal liveness response", async () => {
  const response = await worker.fetch(request("/health", { method: "GET", headers: {} }), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json().then(({ ok, service }) => ({ ok, service })), { ok: true, service: "pleading-sanity-ai" });
});

test("unknown paths and methods are rejected", async () => {
  assert.equal((await worker.fetch(request("/unknown", { method: "GET", headers: {} }), {})).status, 404);
  assert.equal((await worker.fetch(request("/v1/chat/completions", { method: "GET", headers: {} }), {})).status, 405);
});

test("chat route requires configured bearer authentication", async () => {
  const noSecret = await worker.fetch(request("/v1/chat/completions", { body: { messages: [{ role: "user", content: "hi" }] } }), { AI: { run: async () => ({ response: "ok" }) } });
  assert.equal(noSecret.status, 503);
  const unauthorized = await worker.fetch(request("/v1/chat/completions", { headers: { "content-type": "application/json" }, body: { messages: [{ role: "user", content: "hi" }] } }), { PS_AI_API_TOKEN: TOKEN, AI: { run: async () => ({ response: "ok" }) } });
  assert.equal(unauthorized.status, 401);
});

test("chat route rejects non-JSON requests and malformed payloads", async () => {
  const env = { PS_AI_API_TOKEN: TOKEN, AI: { run: async () => ({ response: "ok" }) } };
  const media = await worker.fetch(request("/v1/chat/completions", { headers: { authorization: `Bearer ${TOKEN}`, "content-type": "text/plain" }, body: "hello" }), env);
  assert.equal(media.status, 415);
  const invalid = await worker.fetch(request("/v1/chat/completions", { body: { messages: [] } }), env);
  assert.equal(invalid.status, 400);
});

test("valid chat request uses the dedicated gateway and disables cache/log collection", async () => {
  let observed;
  const env = {
    PS_AI_API_TOKEN: TOKEN,
    AI: { run: async (...args) => { observed = args; return { choices: [{ message: { content: "validated" }, finish_reason: "stop" }], usage: { total_tokens: 7 } }; } },
  };
  const response = await worker.fetch(request("/v1/chat/completions", { body: { messages: [{ role: "user", content: "hello" }], reasoning_effort: "high" } }), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.choices[0].message.content, "validated");
  assert.equal(observed[0], "@cf/openai/gpt-oss-20b");
  assert.equal(observed[1].reasoning_effort, "high");
  assert.deepEqual(observed[2], { gateway: { id: "pleading-sanity-ai", skipCache: true, collectLog: false } });
});

test("provider errors are sanitized", async () => {
  const env = { PS_AI_API_TOKEN: TOKEN, AI: { run: async () => { throw new Error("sensitive upstream details"); } } };
  const response = await worker.fetch(request("/v1/chat/completions", { body: { messages: [{ role: "user", content: "hello" }] } }), env);
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.error.code, "upstream_unavailable");
  assert.equal(JSON.stringify(body).includes("sensitive upstream details"), false);
});

test("payload validation enforces model, role, length and reasoning bounds", () => {
  assert.equal(validatePayload({ model: "openai/gpt-6.3-astra", messages: [{ role: "user", content: "hi" }] }).error, "unsupported_model");
  assert.equal(validatePayload({ model: "@cf/openai/gpt-oss-120b", messages: [{ role: "user", content: "hi" }] }).error, "unsupported_model");
  assert.equal(validatePayload({ messages: [{ role: "tool", content: "hi" }] }).error, "invalid_messages");
  assert.equal(validatePayload({ messages: [{ role: "user", content: "hi" }], max_tokens: 99999 }).error, "invalid_max_tokens");
  assert.equal(validatePayload({ messages: [{ role: "user", content: "hi" }], reasoning_effort: "extreme" }).error, "invalid_reasoning_effort");
});

test("helper functions do not expose reasoning fields", () => {
  assert.equal(extractAssistantText({ choices: [{ message: { content: "answer", reasoning: "private" } }] }), "answer");
  assert.equal(constantTimeEqual("same-token", "same-token"), true);
  assert.equal(constantTimeEqual("same-token", "different"), false);
});

test("Wrangler configuration explicitly enables Cloudflare Worker Previews", () => {
  const config = readFileSync(new URL("../cloudflare/pleadingsanity/wrangler.toml", import.meta.url), "utf8");
  assert.match(config, /^\[previews\]\s*$/m);
});
