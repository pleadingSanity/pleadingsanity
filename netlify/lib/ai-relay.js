// Arron always-on relay — when one AI's data/quota runs out, the work is
// handed to another AI that is up, and the handoff + pending work are held
// so any AI (or Muse when back) can pick up where things stopped.
// Stores NO message content, NO user identifiers, NO keys: only provider
// names, failure reasons, timestamps, counts and statuses. A relay failure
// must never break a reply, so every public function is best-effort and
// never throws (the pure store calls throw; the safe wrappers catch).
// Blobs store ("ai-relay") mirrors netlify/lib/publish.ts's getStore use.

import { getStore } from "@netlify/blobs";

export const RELAY_STORE_NAME = "ai-relay";
const MAX_EVENTS = 200;
const MAX_TASKS = 100;

const nowIso = () => new Date().toISOString();
const randomId = () => Math.random().toString(16).slice(2, 8);
const eventId = (provider, at) => `${at}-${provider}-${randomId()}`;
const taskId = (provider, at) => `${at}-${provider}-${randomId()}`;

// In-memory summary for this function instance, updated synchronously on
// every record/cover call. chainDiagnostics() reads this (sync, no I/O);
// the health handler reads the durable relayStatus() (async, Blobs-backed).
const summary = { lastEvent: null, down: new Set(), queued: 0 };
export function relaySummary() {
  return {
    down: [...summary.down].sort(),
    queued: summary.queued,
    lastEvent: summary.lastEvent,
    handoff: "AI_HANDOFF.md (newest entry first)",
  };
}
export function resetRelaySummary() {
  summary.lastEvent = null;
  summary.down.clear();
  summary.queued = 0;
}

// --- stores ---
export function createMemoryStore() {
  const events = [];
  const tasks = [];
  return {
    async listEvents() { return events.slice(); },
    async saveEvent(e) { events.push(e); },
    async listTasks() { return tasks.slice(); },
    async saveTask(t) { tasks.push(t); },
    async replaceTasks(next) { tasks.length = 0; tasks.push(...next); },
    async pruneEvents(keep) { events.splice(0, Math.max(0, events.length - keep)); },
  };
}

export function createBlobStore() {
  // Literal store name here (not RELAY_STORE_NAME) so the relay test can
  // assert the exact store being opened.
  const store = getStore("ai-relay");
  return {
    async listEvents() {
      const out = [];
      for await (const entry of store.list({ prefix: "events/" })) {
        const value = await store.getJSON(entry.key);
        if (value) out.push(value);
      }
      return out.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    },
    async saveEvent(e) { await store.setJSON(`events/${e.id}.json`, e); },
    async listTasks() {
      const out = [];
      for await (const entry of store.list({ prefix: "tasks/" })) {
        const value = await store.getJSON(entry.key);
        if (value) out.push(value);
      }
      return out.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    },
    async saveTask(t) { await store.setJSON(`tasks/${t.id}.json`, t); },
    async replaceTasks(next) {
      for (const t of next) await store.setJSON(`tasks/${t.id}.json`, t);
    },
    async pruneEvents(keep) {
      const all = await this.listEvents();
      for (const old of all.slice(0, Math.max(0, all.length - keep))) {
        await store.delete(`events/${old.id}.json`);
      }
    },
  };
}

// The store the chain and the health handler share: Blobs when available,
// the memory store when it is not. Lazily created once per instance.
// Never throws — on any error it returns the memory store.
let cachedStore = null;
export function relayStore() {
  if (cachedStore) return cachedStore;
  try {
    cachedStore = createBlobStore();
  } catch {
    cachedStore = createMemoryStore();
  }
  return cachedStore;
}

// --- pure record builders (no I/O; testable) ---
export function buildRelayEvent({ provider, reason, detail }) {
  const at = nowIso();
  return {
    id: eventId(provider, at),
    provider: String(provider || "unknown"),
    reason: String(reason || "unknown"),
    detail: String(detail || "").slice(0, 140),
    at,
  };
}
export function buildPendingTask({ provider, reason }) {
  const at = nowIso();
  return {
    id: taskId(provider, at),
    provider: String(provider || "unknown"),
    reason: String(reason || "unknown"),
    createdAt: at,
    status: "pending",
    coveredBy: null,
    resolvedAt: null,
  };
}

// --- best-effort writes (never throw) ---
export async function recordRelayEvent(store, fields) {
  try {
    const event = buildRelayEvent(fields);
    await store.saveEvent(event);
    await store.pruneEvents(MAX_EVENTS);
    summary.lastEvent = event;
    if (fields?.reason === "quota") summary.down.add(String(fields.provider));
    return event;
  } catch { return null; }
}
export async function queuePendingTask(store, fields) {
  try {
    const task = buildPendingTask(fields);
    await store.saveTask(task);
    summary.down.add(String(fields.provider));
    summary.queued += 1;
    return task;
  } catch { return null; }
}
export async function coverPendingTasks(store, coveredBy) {
  try {
    const tasks = await store.listTasks();
    let covered = 0;
    const next = tasks.map((t) => {
      if (t.status !== "pending") return t;
      covered += 1;
      return { ...t, status: "covered", coveredBy: String(coveredBy), resolvedAt: nowIso() };
    });
    if (covered) {
      await store.replaceTasks(next);
      summary.queued = Math.max(0, summary.queued - covered);
      if (!next.some((t) => t.status === "pending")) summary.down.clear();
    }
    return covered;
  } catch { return 0; }
}
export async function markProviderBack(store, provider) {
  try {
    const tasks = await store.listTasks();
    let resolved = 0;
    const next = tasks.map((t) => {
      if (t.status !== "pending" || t.provider !== provider) return t;
      resolved += 1;
      return { ...t, status: "provider-back", resolvedAt: nowIso() };
    });
    if (resolved) {
      await store.replaceTasks(next);
      summary.queued = Math.max(0, summary.queued - resolved);
      if (!next.some((t) => t.status === "pending" && t.provider === provider)) summary.down.delete(provider);
    }
    return resolved;
  } catch { return 0; }
}

// Durable cross-instance view for the health handler. Never throws.
export async function relayStatus(store) {
  try {
    const [tasks, events] = await Promise.all([store.listTasks(), store.listEvents()]);
    const pending = tasks.filter((t) => t.status === "pending");
    const down = [...new Set(pending.map((t) => t.provider))].sort();
    const lastEvent = events.length ? events[events.length - 1] : summary.lastEvent;
    return {
      down,
      queued: pending.length,
      pending,
      lastEvent: lastEvent || null,
      handoff: "AI_HANDOFF.md (newest entry first)",
    };
  } catch {
    return relaySummary();
  }
}

// ============================================================================
// Model-tier classification + X-PS-Model-Tier header (Gemini, 11 Dec 2026)
// The front end already tells the user the tier in plain words via
// answeredVia() in js/arron-companion.js ("Answered via a free backup
// model" for spares) — this header is the machine-readable form of the
// same fact, for diagnostics and future clients. It costs nothing and
// carries no content, identifiers or keys — just the tier name.
// ----------------------------------------------------------------------------
// NOT included: Gemini's in-memory cooldown helpers (isProviderCoolingDown /
// tripProviderCooldown). netlify/lib/ai-chain.ts ALREADY has a circuit
// breaker (3 consecutive failures -> 60s cooldown, recordHop/isCircuitOpen)
// and adding a second one that trips on the FIRST failure would change
// live failover behaviour and disagree with chainDiagnostics(). If a
// faster trip is ever wanted, change the one breaker in ai-chain.ts.
// ============================================================================

/**
 * Which tier answered: 'primary' (GPT/Claude/Gemini/Grok/council),
 * 'spare' (OpenRouter free spares), or 'local' (no AI answered — the
 * built-in local fallback / crisis reply). Provider 'none' means every
 * mind was quiet, so it is 'local', not 'primary'.
 */
export function classifyModelTier(providerOrModel = '') {
  const id = String(providerOrModel || '').toLowerCase().trim();
  if (!id || id === 'none' || id.includes('local') || id.includes('fallback')) return 'local';
  if (id.startsWith('spare:') || id.includes(':free') || id.includes('gemma') || id.includes('openrouter')) return 'spare';
  return 'primary';
}

/** Builds the non-sensitive tier header for /api/arron responses. */
export function buildTierHeaders(providerOrModel = '') {
  return { 'X-PS-Model-Tier': classifyModelTier(providerOrModel) };
}
