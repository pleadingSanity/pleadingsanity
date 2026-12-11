import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const TOKEN = "test-only-token-that-is-long-enough-for-the-suite";
const env = (overrides = {}) => ({
  PS_AI_WORKER_TOKEN: TOKEN,
  AI_GATEWAY_ID: "pleading-sanity-ai",
  AI: { async run() { return { choices: [{ message: { content: "test answer" } }] }; } },
  ...overrides,
});
const req = (path, method = "GET", body, token = TOKEN) => new Request(`https://worker.test${path}`, {
  method,
  headers: {
    ...(body === undefined ? {} : { "content-type": "application/json" }),
    ...(token === null ? {} : { authorization: `Bearer ${token}` }),
  },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const read = async (response) => ({ status: response.status, body: await response.json() });

test("health is read-only and never invokes AI", async () => {
  let called = false;
  const response = await worker.fetch(req("/health"), env({ AI: { run: async () => { called = true; } } }));
  const result = await read(response);
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(called, false);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("chat fails closed without a secret and rejects invalid tokens", async () => {
  const missingSecret = await read(await worker.fetch(req("/v1/chat", "POST"), env({ PS_AI_WORKER_TOKEN: "" })));
  const missingToken = await read(await worker.fetch(req("/v1/chat", "POST", {}, null), env()));
  const wrongToken = await read(await worker.fetch(req("/v1/chat", "POST", {}, "wrong"), env()));
  assert.equal(missingSecret.status, 503);
  assert.equal(missingToken.status, 401);
  assert.equal(wrongToken.status, 401);
});

test("chat rejects malformed or unsafe payloads before inference", async () => {
  const cases = [
    [{ messages: [] }, /messages must contain/],
    [{ messages: [{ role: "tool", content: "no" }] }, /role must be/],
    [{ messages: [{ role: "user", content: "ok" }], model: "@cf/unknown" }, /unsupported field/],
    [{ messages: [{ role: "user", content: "ok" }], max_tokens: 9000 }, /max_tokens/],
  ];
  for (const [body, expected] of cases) {
    const result = await read(await worker.fetch(req("/v1/chat", "POST", body), env()));
    assert.equal(result.status, 400);
    assert.match(result.body.message, expected);
  }
});

test("fast and reasoning modes use only allow-listed models through the dedicated gateway", async () => {
  const calls = [];
  const mocked = env({ AI: { async run(...args) { calls.push(args); return { choices: [{ message: { content: "answer" } }] }; } } });
  const fast = await read(await worker.fetch(req("/v1/chat", "POST", { messages: [{ role: "user", content: "hello" }] }), mocked));
  const reasoning = await read(await worker.fetch(req("/v1/chat", "POST", { messages: [{ role: "user", content: "plan" }], mode: "reasoning", reasoning_effort: "high", max_tokens: 768 }), mocked));
  assert.equal(fast.status, 200);
  assert.equal(fast.body.model, "@cf/openai/gpt-oss-20b");
  assert.equal(reasoning.status, 200);
  assert.equal(reasoning.body.model, "@cf/openai/gpt-oss-120b");
  assert.equal(calls[1][1].reasoning_effort, "high");
  assert.deepEqual(calls[0][2], { gateway: { id: "pleading-sanity-ai", skipCache: true }, rejectIfBusy: true });
});

test("provider errors are generic and unsupported paths/methods are rejected", async () => {
  const failed = await read(await worker.fetch(req("/v1/chat", "POST", { messages: [{ role: "user", content: "hi" }] }), env({ AI: { async run() { throw new Error("private provider detail"); } } })));
  const missing = await read(await worker.fetch(req("/missing"), env()));
  const method = await read(await worker.fetch(req("/v1/chat"), env()));
  assert.equal(failed.status, 502);
  assert.equal(failed.body.error, "model_unavailable");
  assert.doesNotMatch(JSON.stringify(failed.body), /private provider detail/);
  assert.equal(missing.status, 404);
  assert.equal(method.status, 405);
});
