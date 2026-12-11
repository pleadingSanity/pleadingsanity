// Arron picture power mode — Pollinations Classic (free, no key).
// No network in these tests: every fetch is a stub.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  IMAGE_ASK,
  IMAGE_PACE_MS,
  IMAGE_PROMPT_MAX,
  POLLINATIONS_PROMPT_BASE,
  buildImageUrl,
  generateImage,
  imageLineFor,
  imagePromptOf,
  isImageAsk,
  resetImagePace,
  sanitizePrompt,
} from "../netlify/lib/arron-image.js";

const root = new URL("..", import.meta.url).pathname;

function stubFetch({ status = 200, contentType = "image/jpeg", body = new ArrayBuffer(10), retryAfter = null } = {}) {
  let calls = 0;
  const fn = async () => {
    calls += 1;
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: new Headers({
        ...(contentType ? { "content-type": contentType } : {}),
        ...(retryAfter ? { "retry-after": String(retryAfter) } : {}),
      }),
      arrayBuffer: async () => body,
    };
  };
  fn.calls = () => calls;
  return fn;
}

test("IMAGE_ASK matches picture asks and ignores other talk", () => {
  for (const ask of [
    "make me a picture of a cat in space",
    "draw a picture of a cat",
    "create an image of a sunset over Leicester",
    "paint a picture of hope",
    "generate artwork of a lighthouse",
    "make an image for my mum",
  ]) assert.equal(isImageAsk(ask), true, ask);
  for (const not of [
    "tell me about pictures",
    "what is a picture",
    "i like pictures of cats",
    "show me the picture page",
  ]) assert.equal(isImageAsk(not), false, not);
});

test("imagePromptOf returns the cleaned picture description", () => {
  assert.equal(imagePromptOf("make me a picture of a cat in space"), "a cat in space");
  assert.equal(imagePromptOf("draw   a   picture   of a cat\tin space"), "a cat in space");
  assert.equal(imagePromptOf("tell me about pictures"), "");
  const long = imagePromptOf(`draw a picture of ${"x".repeat(500)}`);
  assert.equal(long.length, IMAGE_PROMPT_MAX);
});

test("sanitizePrompt trims, collapses and caps", () => {
  assert.equal(sanitizePrompt("  a   cat\nin space  "), "a cat in space");
  assert.equal(sanitizePrompt("a\u0007b"), "a b");
  assert.equal(sanitizePrompt("x".repeat(500)).length, IMAGE_PROMPT_MAX);
  assert.equal(sanitizePrompt(""), "");
});

test("buildImageUrl is Pollinations, encoded, sized, safe, keyless", () => {
  const url = buildImageUrl("a cat in space", 7);
  assert.ok(url.startsWith(POLLINATIONS_PROMPT_BASE), url);
  assert.ok(url.includes("a%20cat%20in%20space"), url);
  assert.ok(url.includes("width=768"), url);
  assert.ok(url.includes("height=768"), url);
  assert.ok(url.includes("seed=7"), url);
  assert.ok(url.includes("safe=true"), url);
  assert.ok(!/key|token|nologo/i.test(url), url);
});

test("generateImage returns a real picture result on 200 + image", async () => {
  resetImagePace();
  const fetchFn = stubFetch();
  const result = await generateImage("a cat in space", { fetchFn, now: 1000, randomSeed: () => 7 });
  assert.equal(result.ok, true);
  assert.equal(result.status, "ready");
  assert.equal(result.provider, "Pollinations");
  assert.equal(result.prompt, "a cat in space");
  assert.ok(result.url.startsWith(POLLINATIONS_PROMPT_BASE));
  assert.equal(fetchFn.calls(), 1);
});

test("generateImage cools down inside the 45-second pace", async () => {
  resetImagePace();
  const fetchFn = stubFetch();
  const first = await generateImage("a cat", { fetchFn, now: 1000, randomSeed: () => 1 });
  assert.equal(first.ok, true);
  const second = await generateImage("a dog", { fetchFn, now: 1000 + 1000, randomSeed: () => 2 });
  assert.equal(second.ok, false);
  assert.equal(second.status, "cooling-down");
  assert.ok(second.retryAfterSeconds > 0 && second.retryAfterSeconds <= 45);
  assert.equal(fetchFn.calls(), 1, "paced-out ask must not fetch");
  const later = await generateImage("a dog", { fetchFn, now: 1000 + IMAGE_PACE_MS, randomSeed: () => 3 });
  assert.equal(later.ok, true);
});

test("generateImage honours 402 and 429 as cooling down", async () => {
  resetImagePace();
  const gone402 = await generateImage("a cat", { fetchFn: stubFetch({ status: 402, retryAfter: 30 }), now: 1000 });
  assert.equal(gone402.status, "cooling-down");
  assert.equal(gone402.retryAfterSeconds, 30);
  resetImagePace();
  const gone429 = await generateImage("a cat", { fetchFn: stubFetch({ status: 429 }), now: 1000 });
  assert.equal(gone429.status, "cooling-down");
  assert.equal(gone429.retryAfterSeconds, 45);
});

test("generateImage says unavailable on errors, never throws", async () => {
  resetImagePace();
  const server = await generateImage("a cat", { fetchFn: stubFetch({ status: 500 }), now: 1000 });
  assert.deepEqual([server.ok, server.status], [false, "unavailable"]);
  resetImagePace();
  const notImage = await generateImage("a cat", { fetchFn: stubFetch({ contentType: "text/html" }), now: 1000 });
  assert.deepEqual([notImage.ok, notImage.status], [false, "unavailable"]);
  resetImagePace();
  const empty = await generateImage("a cat", { fetchFn: stubFetch({ body: new ArrayBuffer(0) }), now: 1000 });
  assert.deepEqual([empty.ok, empty.status], [false, "unavailable"]);
  resetImagePace();
  const throws = await generateImage("a cat", { fetchFn: async () => { throw new Error("down"); }, now: 1000 });
  assert.deepEqual([throws.ok, throws.status], [false, "unavailable"]);
  const blank = await generateImage("   ", { fetchFn: stubFetch(), now: 1000 });
  assert.deepEqual([blank.ok, blank.status], [false, "unavailable"]);
});

test("imageLineFor is honest for every outcome", () => {
  assert.match(imageLineFor({ status: "ready" }), /Pollinations/);
  assert.match(imageLineFor({ status: "cooling-down", retryAfterSeconds: 30 }), /cooling down/);
  assert.match(imageLineFor({ status: "unavailable" }), /didn't answer/);
  assert.match(imageLineFor({ status: "refused", reason: "the kindness check stopped it" }), /kindness check/);
  assert.equal(imageLineFor(null), "");
});

// ─── Wiring — the server, the page and the privacy page ───
test("arron.mts wires the picture route into the chat answer", () => {
  const src = readFileSync(`${root}netlify/functions/arron.mts`, "utf8");
  assert.match(src, /from "\.\.\/lib\/arron-image\.js"/);
  assert.match(src, /image: imageResult \?\? null/);
  assert.match(src, /imageLineFor\(imageResult\)/);
  assert.match(src, /generateImage\(imageIdea\)/);
  // No video route is wired: nothing here calls a video service.
  assert.doesNotMatch(src, /luma|runway|pika|veo|kling/i);
  // Crisis wording untouched.
  assert.match(src, /Samaritans: 116 123/);
  assert.match(src, /85258/);
  assert.match(src, /0800 1111/);
  assert.match(src, /0808 2000 247/);
});

test("arron.mts tells Arron the picture is made in chat, not via the button", () => {
  const src = readFileSync(`${root}netlify/functions/arron.mts`, "utf8");
  // The picture is made right here in chat — Arron must point to it, not steer
  // the user to the Image Creations button to create it.
  assert.match(src, /Make the picture for them right here in chat/);
  assert.match(src, /where they can keep a copy/);
  // The old wording (button is how to create the picture) must be gone.
  assert.doesNotMatch(src, /A button to create it in Image Creations is shown/);
  // The Image Creations button itself is still there (no deletion) — it is the
  // secondary path to keep the picture, and the server still returns the
  // in-chat picture field.
  assert.match(src, /label: "🎨 Create this image"/);
  assert.match(src, /image: imageResult \?\? null/);
});

test("privacy.html discloses Pollinations and the spares switch is corrected", () => {
  const src = readFileSync(`${root}privacy.html`, "utf8");
  assert.match(src, /Pollinations/);
  assert.match(src, /image\.pollinations\.ai/);
  assert.match(src, /switched ON for Arron chats/);
  assert.doesNotMatch(src, /switched off for Arron chats/);
  assert.doesNotMatch(src, /G-N4FRVXT79X|4637420449912335/);
});

test("arron.html says plainly what Arron can and cannot do", () => {
  const src = readFileSync(`${root}arron.html`, "utf8");
  assert.match(src, /What Arron can do/);
  assert.match(src, /cannot make videos yet/);
  assert.match(src, /Pollinations/);
});

test("the chat page only renders pictures from the Pollinations origin", () => {
  const src = readFileSync(`${root}js/arron-companion.js`, "utf8");
  assert.match(src, /PICTURE_ORIGIN = 'https:\/\/image\.pollinations\.ai\/prompt\/'/);
  assert.match(src, /addImageMessage\(image\)/);
  assert.match(src, /data\.image/);
});
