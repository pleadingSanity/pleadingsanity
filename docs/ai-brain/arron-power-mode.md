# Arron power mode — pictures in chat, video not built

_Dated 11 December 2026 (Europe/London). Owner: Shane Cooper._

Arron can now make a picture when someone asks him in chat — "make me a
picture of a cat in space", "draw a cat", "paint a sunset". The picture
appears in the chat under his reply, with the honest line that Pollinations
made it. If the picture service is down or cooling down, Arron says so
instead of faking a picture. Video is **not** built — there is no free
video route that works reliably, and this file says exactly what was
checked and what it would cost.

## What is live (free, $0)

**Pollinations Classic — `image.pollinations.ai` — the only verified $0
image route.** Free, no sign-up, no key. The chat server asks for the
picture and checks it really is an image before showing it.

- Format: `https://image.pollinations.ai/prompt/<prompt>?width=768&height=768&seed=<n>&safe=true`
- One picture at a time, at least **45 seconds apart** per IP. Past the
  limit the service answers **402 Payment Required** (HEAD gets 429) —
  Arron answers "cooling down, try again in a minute".
- Pictures are about **768 px** and carry a **small Pollinations logo**
  in the corner. Pictures are publicly cached by URL — anyone with the
  link sees the same picture.
- Best effort, no uptime guarantee; the safety filter refuses some
  prompts. Arron's kindness check runs first, same as Image Creations.
- Verified live 11 Dec 2026: a real JPEG came back for a test prompt.
  Re-verify before launch — limits and behaviour can change.

**How it is wired:** `netlify/lib/arron-image.js` (URL building, prompt
clean-up, 45-second pace guard, fetch check, honest reply lines) →
`netlify/functions/arron.mts` (detects a picture ask for everyone,
guests included; starts the fetch beside the text reply so the chat is
never slowed down; attaches `image` to the chat answer) →
`js/arron-companion.js` (shows the picture in the chat, only from the
Pollinations origin, with "Picture made by Pollinations" and a full-size
link). `arron.html` says plainly what Arron can and cannot do.
`privacy.html` discloses Pollinations and corrects the stale line that
said the free fallback models were switched off (they were switched on
11 Dec 2026 — Arron is live on a free Gemma spare).

**Not saved:** pictures in chat are shown live and are not saved to
memory or the gallery. Members who want to keep a picture can use
Image Creations, which already saves to the creations gallery. The
installed Arron app (`js/arron-core.js`) gets the same `image` field
from the API but does not render it yet — small follow-up.

## What was checked and NOT built — video

Nothing reliably free exists for video right now, so no video route was
wired. What was checked, live, 11 Dec 2026:

- **Hugging Face Spaces (Wan, CogVideoX):** queue-based, best-effort,
  third-party quotas, cold starts of 30–60 seconds plus 90–150 seconds
  of generation — far beyond a Netlify Function window. Running our own
  ZeroGPU Space needs Hugging Face Pro for the creator. Not viable
  server-side.
- **Pollinations video:** paid, needs a key (`gen.pollinations.ai`,
  billed in Pollen credits). Veo 3.1, Seedance, Wan, Kling, MiniMax H3.
- **Luma:** no free plan. Paid from $30/month (Plus, 10,000 credits).
- **Pika:** a Free plan exists at $0 — but it has **0 monthly credits**,
  so it makes nothing until credits are bought.
- **Runway:** 125 credits once, never refilled (about 25 seconds of
  Gen-4 Turbo), then a $10 minimum top-up at $0.01/credit.

## Paid options — the full picture (nothing signed up, nothing spent)

Shane asked for the paid routes to be in here too, with honest costs, so
he sees the whole picture. **Nothing below is wired in, signed up for,
or paid for.** Every one needs his say-so first.

| Route | Cost | What it unlocks |
|---|---|---|
| Pollinations paid (x402 / USDC) | **$0.01 per request** | Skip the 45-second wait on the free image route |
| Pollinations `gen.pollinations.ai` | Key + Pollen credits (price per model) | No-logo images, more models, video (Veo 3.1, Seedance, Wan, Kling, MiniMax H3) |
| OpenRouter paid image models | Roughly **$0.007–$0.035 per image** (secondary sources — **not verified** as a primary price) | Image generation through the key Arron already has; no free image models exist on OpenRouter |
| Runway | 125 credits once, then **$10 minimum top-up at $0.01/credit** | Video (Gen-4 Turbo, about 25 seconds from the free credits) |
| Luma | From **$30/month** (Plus, 10,000 credits) | Video |
| Pika | Free plan = 0 credits; credits must be bought | Video |
| Gemini image (Image Creations path already in the repo) | Needs `CREATIONS_IMAGE_API_KEY` or a Netlify AI Gateway key; cost depends on the key; live status unverified | Higher-quality images, saved to the creations gallery (members only today) |

**What Shane decides:** whether any paid route is worth it, which one,
and when. Until then Arron makes free pictures and no videos — and says
so plainly on the page.
