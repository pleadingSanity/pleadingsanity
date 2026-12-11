import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildPendingTask,
  buildRelayEvent,
  coverPendingTasks,
  createMemoryStore,
  markProviderBack,
  queuePendingTask,
  recordRelayEvent,
  relayStatus,
  relaySummary,
  resetRelaySummary,
} from "../netlify/lib/ai-relay.js";

const chainSrc = readFileSync(new URL("../netlify/lib/ai-chain.ts", import.meta.url), "utf8");
const privacySrc = readFileSync(new URL("../privacy.html", import.meta.url), "utf8");
const arronSrc = readFileSync(new URL("../arron.html", import.meta.url), "utf8");

test("relay: a quota failure records an event with no content and no secret", async () => {
  resetRelaySummary();
  const store = createMemoryStore();
  const event = await recordRelayEvent(store, { provider: "gemini", reason: "quota", detail: "HTTP 429 quota" });
  assert.ok(event);
  assert.equal(event.provider, "gemini");
  assert.equal(event.reason, "quota");
  assert.deepEqual(Object.keys(event).sort(), ["at", "detail", "id", "provider", "reason"]);
  assert.equal(JSON.stringify(event).includes("sk-"), false);
  const events = await store.listEvents();
  assert.equal(events.length, 1);
  assert.equal(relaySummary().down.includes("gemini"), true);
});

test("relay: a queued task is covered by the mind that answered instead", async () => {
  resetRelaySummary();
  const store = createMemoryStore();
  await queuePendingTask(store, { provider: "gemini", reason: "quota" });
  await queuePendingTask(store, { provider: "grok", reason: "quota" });
  assert.equal((await relayStatus(store)).queued, 2);
  const covered = await coverPendingTasks(store, "openai");
  assert.equal(covered, 2);
  const status = await relayStatus(store);
  assert.equal(status.queued, 0);
  assert.deepEqual(status.down, []);
  const tasks = await store.listTasks();
  assert.ok(tasks.every((t) => t.status === "covered" && t.coveredBy === "openai" && t.resolvedAt));
});

test("relay: a provider coming back resolves only its own pending tasks", async () => {
  resetRelaySummary();
  const store = createMemoryStore();
  await queuePendingTask(store, { provider: "gemini", reason: "quota" });
  await queuePendingTask(store, { provider: "grok", reason: "quota" });
  assert.equal(await markProviderBack(store, "gemini"), 1);
  const status = await relayStatus(store);
  assert.equal(status.queued, 1);
  assert.deepEqual(status.down, ["grok"]);
  const tasks = await store.listTasks();
  assert.equal(tasks.find((t) => t.provider === "gemini").status, "provider-back");
  assert.equal(tasks.find((t) => t.provider === "grok").status, "pending");
});

test("relay: a failing store never breaks the reply path", async () => {
  const broken = {
    async listEvents() { throw new Error("blobs down"); },
    async saveEvent() { throw new Error("blobs down"); },
    async listTasks() { throw new Error("blobs down"); },
    async saveTask() { throw new Error("blobs down"); },
    async replaceTasks() { throw new Error("blobs down"); },
    async pruneEvents() { throw new Error("blobs down"); },
  };
  assert.equal(await recordRelayEvent(broken, { provider: "openai", reason: "quota", detail: "HTTP 429 quota" }), null);
  assert.equal(await queuePendingTask(broken, { provider: "openai", reason: "quota" }), null);
  assert.equal(await coverPendingTasks(broken, "gemini"), 0);
  assert.equal(await markProviderBack(broken, "openai"), 0);
  const status = await relayStatus(broken);
  assert.equal(typeof status.queued, "number");
  assert.equal(typeof status.handoff, "string");
});

test("relay: the in-memory summary tracks down providers and clears on cover", async () => {
  resetRelaySummary();
  const store = createMemoryStore();
  await queuePendingTask(store, { provider: "gemini", reason: "quota" });
  assert.deepEqual(relaySummary().down, ["gemini"]);
  assert.equal(relaySummary().queued, 1);
  assert.equal(relaySummary().handoff, "AI_HANDOFF.md (newest entry first)");
  await coverPendingTasks(store, "openai");
  assert.deepEqual(relaySummary().down, []);
  assert.equal(relaySummary().queued, 0);
});

test("relay: the module reads no env and holds no key-shaped value", () => {
  const src = readFileSync(new URL("../netlify/lib/ai-relay.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /process\.env/);
  assert.doesNotMatch(src, /sk-|xai-|AIza|ghp_/);
  assert.match(src, /getStore\("ai-relay"\)/);
});

test("spares: only the two verified-live free models remain, first tried is live", () => {
  const start = chainSrc.indexOf("const FREE_SPARES");
  const end = chainSrc.indexOf("];", start);
  const block = chainSrc.slice(start, end);
  const models = [...block.matchAll(/model:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(models, ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free"]);
  assert.ok(models.every((m) => m.endsWith(":free")));
  assert.match(chainSrc, /Verified live 11 Dec 2026/);
});

test("spares: the chain still hands on to the spares after the four labs", () => {
  assert.match(chainSrc, /runSpares\(system, context, maxTokens, deadline\)/);
  assert.match(chainSrc, /personalSparesAllowed\(\)/);
  assert.doesNotMatch(chainSrc, /PS_PAID_SPARES_APPROVED\(\)\)\s*{\s*return true/);
});

test("fallback: the all-quiet reply still carries every crisis line", () => {
  const quiet = chainSrc.slice(chainSrc.indexOf("export const ALL_QUIET_REPLY"));
  for (const number of ["116 123", "85258", "111", "999"]) assert.ok(quiet.includes(number), number);
  assert.match(quiet, /https:\/\/pleadingsanity\.co\.uk\/crisis\.html/);
});

test("docs: the privacy page says the spares are ON, not off", () => {
  assert.doesNotMatch(privacySrc, /Free fallback models routed through OpenRouter are switched off/);
  assert.match(privacySrc, /Free fallback models routed through OpenRouter are switched ON for Arron chats and the finance helper/);
});

test("docs: the Arron page states the relay and its honest limits", () => {
  const section = arronSrc.slice(arronSrc.indexOf('id="arron-can-title"'));
  assert.match(section, /hands your question to another mind that is up/);
  assert.match(section, /cannot restart Muse/);
  assert.match(section, /never pretend they answered when they did not/);
});

test("wiring: the chain records quota, covers on success, and reports the relay", () => {
  assert.match(chainSrc, /recordRelayEvent\(/);
  assert.match(chainSrc, /queuePendingTask\(/);
  assert.match(chainSrc, /coverPendingTasks\(/);
  assert.match(chainSrc, /markProviderBack\(/);
  assert.match(chainSrc, /relay: relaySummary\(\)/);
  const health = readFileSync(new URL("../netlify/functions/arron-health.mts", import.meta.url), "utf8");
  assert.match(health, /relayStatus\(/);
});
