const SERVICE_NAME = "pleading-sanity-ai";
const GATEWAY_ID = "pleading-sanity-ai";
const DEFAULT_MODEL = "@cf/openai/gpt-oss-20b";
const ALLOWED_MODELS = new Set([
  "@cf/openai/gpt-oss-120b",
  "@cf/openai/gpt-oss-20b",
]);
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 32;
const MAX_MESSAGE_CHARS = 16 * 1024;
const MAX_TOTAL_CHARS = 32 * 1024;
const MAX_OUTPUT_TOKENS = 2048;

function json(body, status = 200, requestId = "") {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (requestId) headers["x-request-id"] = requestId;
  return new Response(JSON.stringify(body), { status, headers });
}

function makeRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? `ps-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function constantTimeEqual(left, right) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { error: "invalid_request", message: "The request body must be a JSON object." };
  }

  const model = payload.model === undefined ? DEFAULT_MODEL : payload.model;
  if (typeof model !== "string" || !ALLOWED_MODELS.has(model)) {
    return { error: "unsupported_model", message: "The requested model is not enabled for this service." };
  }

  if (!Array.isArray(payload.messages) || payload.messages.length < 1 || payload.messages.length > MAX_MESSAGES) {
    return { error: "invalid_messages", message: `messages must contain between 1 and ${MAX_MESSAGES} items.` };
  }

  let totalChars = 0;
  let hasUserMessage = false;
  for (const message of payload.messages) {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      return { error: "invalid_messages", message: "Each message must be an object." };
    }
    if (!["system", "user", "assistant"].includes(message.role)) {
      return { error: "invalid_messages", message: "Message roles must be system, user or assistant." };
    }
    if (typeof message.content !== "string" || message.content.length > MAX_MESSAGE_CHARS) {
      return { error: "invalid_messages", message: `Each message content must be text up to ${MAX_MESSAGE_CHARS} characters.` };
    }
    totalChars += message.content.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      return { error: "request_too_large", message: `Combined message content must not exceed ${MAX_TOTAL_CHARS} characters.` };
    }
    if (message.role === "user") hasUserMessage = true;
  }
  if (!hasUserMessage) {
    return { error: "invalid_messages", message: "At least one user message is required." };
  }

  const maxTokens = payload.max_tokens === undefined ? 768 : payload.max_tokens;
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > MAX_OUTPUT_TOKENS) {
    return { error: "invalid_max_tokens", message: `max_tokens must be an integer from 1 to ${MAX_OUTPUT_TOKENS}.` };
  }

  const reasoningEffort = payload.reasoning_effort === undefined ? "medium" : payload.reasoning_effort;
  if (!["low", "medium", "high"].includes(reasoningEffort)) {
    return { error: "invalid_reasoning_effort", message: "reasoning_effort must be low, medium or high." };
  }

  return {
    value: {
      model,
      messages: payload.messages.map(({ role, content }) => ({ role, content })),
      max_tokens: maxTokens,
      reasoning_effort: reasoningEffort,
    },
  };
}

function extractAssistantText(result) {
  if (typeof result?.response === "string") return result.response;
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.filter((part) => part && part.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n");
  }
  return null;
}

async function handleChat(request, env, requestId) {
  const configuredToken = env.PS_AI_API_TOKEN;
  if (typeof configuredToken !== "string" || configuredToken.length < 32) {
    return json({ error: { code: "service_not_configured", message: "The AI service is not configured." }, request_id: requestId }, 503, requestId);
  }

  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match || !constantTimeEqual(match[1], configuredToken)) {
    return json({ error: { code: "unauthorized", message: "A valid bearer token is required." }, request_id: requestId }, 401, requestId);
  }

  if (!env.AI || typeof env.AI.run !== "function") {
    return json({ error: { code: "ai_binding_unavailable", message: "The AI service is temporarily unavailable." }, request_id: requestId }, 503, requestId);
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: { code: "request_too_large", message: "The request body is too large." }, request_id: requestId }, 413, requestId);
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return json({ error: { code: "invalid_request", message: "The request body could not be read." }, request_id: requestId }, 400, requestId);
  }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return json({ error: { code: "request_too_large", message: "The request body is too large." }, request_id: requestId }, 413, requestId);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: { code: "invalid_json", message: "The request body must contain valid JSON." }, request_id: requestId }, 400, requestId);
  }

  const validated = validatePayload(payload);
  if (validated.error) {
    return json({ error: { code: validated.error, message: validated.message }, request_id: requestId }, 400, requestId);
  }

  try {
    const result = await env.AI.run(
      validated.value.model,
      {
        messages: validated.value.messages,
        max_tokens: validated.value.max_tokens,
        reasoning_effort: validated.value.reasoning_effort,
      },
      {
        gateway: {
          id: GATEWAY_ID,
          skipCache: true,
          collectLog: false,
        },
      },
    );

    const content = extractAssistantText(result);
    if (content === null) {
      return json({ error: { code: "invalid_model_response", message: "The AI provider returned an unsupported response." }, request_id: requestId }, 502, requestId);
    }

    return json({
      id: requestId,
      object: "chat.completion",
      model: validated.value.model,
      choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: result?.choices?.[0]?.finish_reason ?? "stop" }],
      usage: result?.usage && typeof result.usage === "object" ? result.usage : undefined,
    }, 200, requestId);
  } catch {
    // Do not log prompts, completions, credentials or provider error bodies.
    return json({ error: { code: "upstream_unavailable", message: "The AI provider is temporarily unavailable. Please retry shortly." }, request_id: requestId }, 502, requestId);
  }
}

export default {
  async fetch(request, env) {
    const requestId = makeRequestId();
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: SERVICE_NAME }, 200, requestId);
    }

    if (url.pathname !== "/v1/chat/completions") {
      return json({ error: { code: "not_found", message: "Route not found." }, request_id: requestId }, 404, requestId);
    }

    if (request.method !== "POST") {
      return json({ error: { code: "method_not_allowed", message: "Use POST for this route." }, request_id: requestId }, 405, requestId);
    }

    if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
      return json({ error: { code: "unsupported_media_type", message: "Content-Type must be application/json." }, request_id: requestId }, 415, requestId);
    }

    return handleChat(request, env, requestId);
  },
};

export { validatePayload, extractAssistantText, constantTimeEqual };
