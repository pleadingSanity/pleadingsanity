const SERVICE = "pleading-sanity-ai";
const GATEWAY_ID = "pleading-sanity-ai";
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 4_000;
const MAX_OUTPUT_TOKENS = 2_048;
const MODELS = Object.freeze({
  fast: "@cf/openai/gpt-oss-20b",
  reasoning: "@cf/openai/gpt-oss-120b",
});

function json(body, status = 200, requestId) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  if (requestId) headers.set("x-request-id", requestId);
  return new Response(JSON.stringify(body), { status, headers });
}

function constantTimeEqual(left, right) {
  const encoder = new TextEncoder();
  const a = encoder.encode(String(left));
  const b = encoder.encode(String(right));
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

function validatePayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Request body must be a JSON object." };
  }

  const allowedKeys = new Set(["messages", "mode", "max_tokens", "reasoning_effort"]);
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    return { error: "Request contains an unsupported field." };
  }

  if (!Array.isArray(value.messages) || value.messages.length < 1 || value.messages.length > MAX_MESSAGES) {
    return { error: `messages must contain between 1 and ${MAX_MESSAGES} entries.` };
  }

  const messages = [];
  for (const item of value.messages) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: "Each message must be an object." };
    }
    if (Object.keys(item).some((key) => key !== "role" && key !== "content")) {
      return { error: "Message objects may contain only role and content." };
    }
    if (item.role !== "user" && item.role !== "assistant" && item.role !== "system") {
      return { error: "Message role must be user, assistant or system." };
    }
    if (typeof item.content !== "string" || !item.content.trim() || item.content.length > MAX_MESSAGE_CHARS) {
      return { error: `Message content must be 1–${MAX_MESSAGE_CHARS} characters.` };
    }
    messages.push({ role: item.role, content: item.content.trim() });
  }

  const mode = value.mode ?? "fast";
  if (mode !== "fast" && mode !== "reasoning") {
    return { error: "mode must be fast or reasoning." };
  }

  const maxTokens = value.max_tokens ?? 768;
  if (!Number.isInteger(maxTokens) || maxTokens < 64 || maxTokens > MAX_OUTPUT_TOKENS) {
    return { error: `max_tokens must be an integer between 64 and ${MAX_OUTPUT_TOKENS}.` };
  }

  const effort = value.reasoning_effort ?? (mode === "reasoning" ? "high" : undefined);
  if (effort !== undefined && !["low", "medium", "high"].includes(effort)) {
    return { error: "reasoning_effort must be low, medium or high." };
  }

  return { value: { messages, mode, maxTokens, effort } };
}

function extractText(result) {
  if (typeof result?.response === "string") return result.response;
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part) => part && part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("\n");
  }
  return null;
}

function safeUsage(usage) {
  if (!usage || typeof usage !== "object") return undefined;
  const allowed = ["prompt_tokens", "completion_tokens", "total_tokens", "input_tokens", "output_tokens"];
  const output = {};
  for (const key of allowed) {
    if (Number.isFinite(usage[key])) output[key] = usage[key];
  }
  return Object.keys(output).length ? output : undefined;
}

export default {
  async fetch(request, env) {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: SERVICE, version: 1 }, 200, requestId);
    }

    if (url.pathname !== "/v1/chat") {
      return json({ ok: false, error: "not_found", requestId }, 404, requestId);
    }
    if (request.method !== "POST") {
      return json({ ok: false, error: "method_not_allowed", requestId }, 405, requestId);
    }

    if (!env.PS_AI_WORKER_TOKEN || typeof env.PS_AI_WORKER_TOKEN !== "string") {
      return json({ ok: false, error: "service_not_configured", requestId }, 503, requestId);
    }
    const authorization = request.headers.get("authorization") || "";
    const suppliedToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!suppliedToken || !constantTimeEqual(suppliedToken, env.PS_AI_WORKER_TOKEN)) {
      return json({ ok: false, error: "unauthorized", requestId }, 401, requestId);
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return json({ ok: false, error: "payload_too_large", requestId }, 413, requestId);
    }

    let raw;
    try {
      raw = await request.text();
    } catch {
      return json({ ok: false, error: "invalid_body", requestId }, 400, requestId);
    }
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ ok: false, error: "payload_too_large", requestId }, 413, requestId);
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return json({ ok: false, error: "invalid_json", requestId }, 400, requestId);
    }

    const validation = validatePayload(parsed);
    if (validation.error) {
      return json({ ok: false, error: "invalid_request", message: validation.error, requestId }, 400, requestId);
    }
    if (!env.AI || typeof env.AI.run !== "function" || env.AI_GATEWAY_ID !== GATEWAY_ID) {
      return json({ ok: false, error: "service_not_configured", requestId }, 503, requestId);
    }

    const { messages, mode, maxTokens, effort } = validation.value;
    const model = MODELS[mode];
    const input = { messages, max_tokens: maxTokens };
    if (effort) input.reasoning_effort = effort;

    try {
      const result = await env.AI.run(
        model,
        input,
        { gateway: { id: env.AI_GATEWAY_ID, skipCache: true }, rejectIfBusy: true },
      );
      const output = extractText(result);
      if (!output) {
        return json({ ok: false, error: "model_response_unavailable", requestId }, 502, requestId);
      }
      const response = { ok: true, requestId, model, output };
      const usage = safeUsage(result?.usage);
      if (usage) response.usage = usage;
      return json(response, 200, requestId);
    } catch {
      // Do not log prompts, completions, tokens or provider error bodies.
      return json({ ok: false, error: "model_unavailable", requestId }, 502, requestId);
    }
  },
};
