// ==============================================================
// ARRON PICTURE POWER MODE — free picture generation in chat
// Route: Pollinations Classic (image.pollinations.ai), free, no key.
// Verified live 11 Dec 2026: the endpoint returns a real JPEG for
// `https://image.pollinations.ai/prompt/<prompt>` with no sign-up and
// no key. Do NOT use gen.pollinations.ai (needs a secret key and bills
// in Pollen credits) and do NOT use the `nologo` parameter (paid).
//
// Honest limits of the free route (from Pollinations' own docs):
// - One picture at a time, at least 45 seconds apart, per IP. Past the
//   limit the service answers 402 Payment Required (HEAD gets 429).
// - Default size is about 768 px; every picture carries a small
//   Pollinations logo in the corner.
// - Best effort, no uptime guarantee; safety filters refuse some prompts.
// - Pictures are publicly cached by URL — anyone with the link sees it.
//
// This file is plain JS with no SDK, like provider-config.js, so the
// tests can import it directly. It never throws: a picture failure is
// always a result object, never a broken chat.
// ==============================================================

export const POLLINATIONS_ORIGIN = "https://image.pollinations.ai";
export const POLLINATIONS_PROMPT_BASE = `${POLLINATIONS_ORIGIN}/prompt/`;
export const IMAGE_WIDTH = 768;
export const IMAGE_HEIGHT = 768;
// Pollinations Classic pace: one image at a time, 45 seconds apart.
export const IMAGE_PACE_MS = 45_000;
export const IMAGE_TIMEOUT_MS = 20_000;
export const IMAGE_PROMPT_MAX = 300;

// Same ask pattern Arron's chat already uses for the Image Creations
// button: "make me a picture of …", "draw a cat", "paint a sunset".
// Kept here as the single source of truth — arron.mts imports it.
export const IMAGE_ASK = /\b(?:make|create|draw|paint|generate)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|painting|artwork|art)\s*(?:of|about|showing|for)?\s*([\s\S]{3,})/i;

export function isImageAsk(message) {
  return IMAGE_ASK.test(String(message || ""));
}

export function sanitizePrompt(prompt) {
  return String(prompt || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, IMAGE_PROMPT_MAX);
}

// The picture description, or "" when the message is not a picture ask.
export function imagePromptOf(message) {
  const hit = String(message || "").match(IMAGE_ASK);
  return hit ? sanitizePrompt(hit[1]) : "";
}

export function buildImageUrl(prompt, seed = 42) {
  const clean = sanitizePrompt(prompt);
  const params = new URLSearchParams({
    width: String(IMAGE_WIDTH),
    height: String(IMAGE_HEIGHT),
    seed: String(seed),
    safe: "true",
  });
  return `${POLLINATIONS_PROMPT_BASE}${encodeURIComponent(clean)}?${params.toString()}`;
}

// ─── Pace guard (per function instance; the 402 reply is the real backstop) ───
// null = no picture made yet on this instance, so the first ask is always allowed.
let lastImageAt = null;
export function resetImagePace() {
  lastImageAt = null;
}

function retryAfterSeconds(res) {
  const raw = res && res.headers && typeof res.headers.get === "function"
    ? res.headers.get("retry-after")
    : null;
  const n = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(n) && n > 0 ? n : Math.ceil(IMAGE_PACE_MS / 1000);
}

// Ask Pollinations for one picture. Never throws.
// opts (all optional, for tests): { fetchFn, now, randomSeed }
// Returns one of:
//   { ok: true, status: "ready", url, provider: "Pollinations", prompt }
//   { ok: false, status: "cooling-down", retryAfterSeconds }
//   { ok: false, status: "unavailable", reason }
//   { ok: false, status: "refused", reason }  (set by the caller, never here)
export async function generateImage(prompt, opts = {}) {
  const clean = sanitizePrompt(prompt);
  if (!clean) return { ok: false, status: "unavailable", reason: "There was no picture to make." };
  const fetchFn = opts.fetchFn || fetch;
  const now = typeof opts.now === "number" ? opts.now : Date.now();
  const seed = typeof opts.randomSeed === "function"
    ? opts.randomSeed()
    : Math.floor(Math.random() * 1_000_000);

  if (lastImageAt !== null && now - lastImageAt < IMAGE_PACE_MS) {
    const wait = Math.ceil((IMAGE_PACE_MS - (now - lastImageAt)) / 1000);
    return { ok: false, status: "cooling-down", retryAfterSeconds: wait };
  }

  const url = buildImageUrl(clean, seed);
  let res;
  try {
    res = await fetchFn(url, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
  } catch {
    return { ok: false, status: "unavailable", reason: "The picture service didn't answer in time." };
  }
  if (res.status === 402 || res.status === 429) {
    return { ok: false, status: "cooling-down", retryAfterSeconds: retryAfterSeconds(res) };
  }
  const contentType = res.headers && typeof res.headers.get === "function"
    ? String(res.headers.get("content-type") || "")
    : "";
  if (!res.ok || !contentType.toLowerCase().startsWith("image/")) {
    return { ok: false, status: "unavailable", reason: "The picture service didn't answer just now." };
  }
  // The body is the proof the URL serves a real picture. We read it and
  // throw it away — the chat page loads the same cached URL itself.
  try {
    const body = await res.arrayBuffer();
    if (!body || body.byteLength === 0) {
      return { ok: false, status: "unavailable", reason: "The picture came back empty." };
    }
  } catch {
    return { ok: false, status: "unavailable", reason: "The picture service didn't answer just now." };
  }
  lastImageAt = now;
  return { ok: true, status: "ready", url, provider: "Pollinations", prompt: clean };
}

// The honest line Arron appends to his reply for each picture outcome.
// Kept here so the wording is the same everywhere it is used.
export function imageLineFor(result) {
  if (!result) return "";
  if (result.status === "ready") {
    return "\n\nHere's the picture I made for you — it was made by Pollinations, a free picture service, so it carries a small Pollinations logo. If it isn't quite right, ask me again with a few more details.";
  }
  if (result.status === "cooling-down") {
    return "\n\nMy picture machine is cooling down — one picture at a time, about a minute apart. Try again in a moment and I'll make it for you.";
  }
  if (result.status === "refused") {
    return `\n\nI can't make that picture — ${result.reason || "the kindness check stopped it"}. Tell me a little differently and I'll try.`;
  }
  return "\n\nI tried to make that picture, but the picture service didn't answer just now. It's a free service and it can be busy — try again in a moment.";
}
