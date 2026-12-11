// ==============================================================
// 💙 ARRON AI — /api/arron/*
// Real conversations via Netlify AI Gateway (no API keys needed),
// memory in Netlify Database, keyed by a random secret from the
// visitor's device. No accounts, no tracking, delete anytime.
// v3.2: signed in, Arron's memory belongs to the member's account —
// same Arron, same history, on every device — and he can write to
// their journal, share their status, and (for Shane) run the site.
// Provider fallback chain (verified order): GPT (openai) → Claude (anthropic)
// → Gemini → Grok (xAI direct) → OpenRouter free spares (runSpares, gated by
// PS_SPARES_PRIVACY_APPROVED for personal chat) → local empathetic canned reply.
// Each provider fetch is wrapped in try/catch; on error/timeout the chain moves
// to the next. If all fail, the chat handler returns the local QUIET_REPLY with
// provider:"none" — never a raw 500 to the user.
// Contract: POST { messages, saveToCloud } → { reply, provider } (plus the
// extras the site and app already use). provider is "none" when every mind is quiet.
// v3.2 safety: crisis lines (999, 116 123, SHOUT 85258, NHS 111 option 2) are
// ALWAYS in the reply when someone may be in crisis — even when rate-limited,
// when every AI is quiet, or when the server hits an error.
// ==============================================================

import type { Config, Context } from "@netlify/functions";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { arronMemories, arronMessages, siteContent } from "../../db/schema.js";
import { ARRON_PHASE2_TOOLS_BRIEF, buildSystemPrompt, MOODS } from "../lib/arron-knowledge.js";
import { getGrowth, growthBrief } from "../lib/arron-growth.js";
import { ALL_QUIET_REPLY, askCouncil, askGrokDirect, personalSparesAllowed, runChain, workAsOne, lastChainFailure, chainDiagnostics, keyNameFor, GEMINI_FALLBACK_MODEL, type Turn as AITurn } from "../lib/ai-chain.js";
import { IMAGE_ASK, generateImage, imageLineFor, imagePromptOf } from "../lib/arron-image.js";
import { buildTierHeaders } from "../lib/ai-relay.js";
import { allow, allowToday, slowDown } from "../lib/rate-limit.js";
import { getSettings, isCreator as hasCreatorRole, logActivity, moderate, optionalUser, profileFor, type AuthedUser } from "../lib/social.js";
import { publishPost, saveJournalEntry } from "../lib/publish.js";
import { approveAll, overview, setRole } from "../lib/owner.js";
import { pulseFacts, saveProposal, sitePulse } from "../lib/workbench.js";
// Phase 2: Supabase long-term memory (best-effort second copy) + GPT tool calling.
// Both degrade silently to the existing chain/local-DB path when env vars are absent.
import { appendMessages as supabaseAppend, clearMemory as supabaseClear, supabaseEnabled } from "../lib/supabase-memory.js";
import { maybeRunTools, openaiToolsEnabled } from "../lib/arron-tools.js";
import { CRISIS_WORDS as SHARED_CRISIS_WORDS } from "../lib/crisis-phrases.js";
import { groundArronSystem } from "../lib/kb-retrieve.js";

type Turn = AITurn;
type Action = { type: string; label: string; href?: string; ok: boolean };

// The GPT → Claude → Gemini → Grok chain lives in ../lib/ai-chain.ts (read from the soul file).
// Creator mode: the Owner and members with the Creator or admin role get each
// lab's most capable model and longer replies. Only Shane gets the founder's brief.

// Walk the chain until someone replies. Only throws if every lab is down.
// Raps, scripts and plans need room to breathe; everyday replies stay short.
const CREATIVE_ASK = /\b(rap|raps|verse|verses|lyrics?|hook|spoken word|song|script|storyboard|voice-?over|caption|image prompt|edit guide|plan)\b/i;

// Output budgets (max tokens per reply). Lower than before to keep cost down, still room for a full,
// caring answer. Each can be changed on Netlify without a code change. A crisis reply never gets less than CRISIS.
const tokenEnv = (name: string, fallback: number) => {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n >= 200 ? n : fallback;
};
// MAX_TOKENS_ARRON is the orchestrator-tunable default reply budget (raised 1000 → 1600
// at the Netlify level). ARRON_TOKENS_GUEST still wins if it is set; final fallback 1000.
// The per-tier overrides below (member/creator/crisis) are unchanged and always win.
const MAX_TOKENS_ARRON = tokenEnv("MAX_TOKENS_ARRON", 1000);
const TOKENS = {
  guest: tokenEnv("ARRON_TOKENS_GUEST", MAX_TOKENS_ARRON),
  guestCreative: tokenEnv("ARRON_TOKENS_GUEST_CREATIVE", 1400),
  member: tokenEnv("ARRON_TOKENS_MEMBER", 1400),
  creator: tokenEnv("ARRON_TOKENS_CREATOR", 2000),
  creatorCreative: tokenEnv("ARRON_TOKENS_CREATOR_CREATIVE", 3000),
  crisis: tokenEnv("ARRON_TOKENS_CRISIS", 1400),
};
// Arron's AI work must finish this long after the request arrived, so memory can still be saved
// well inside the function limit and the 60s the app waits.
const AI_DEADLINE_MS = 40_000;
const COUNCIL_ROUND_MS = 20_000;

type Budget = { deadline: number; crisis: boolean; spares: boolean };
async function reply(system: string, turns: Turn[], creator: boolean, creative = false, signedIn = false, budget?: Budget, admitted = false) {
  const base = creator ? (creative ? TOKENS.creatorCreative : TOKENS.creator) : signedIn ? TOKENS.member : creative ? TOKENS.guestCreative : TOKENS.guest;
  const maxTokens = budget?.crisis ? Math.max(base, TOKENS.crisis) : base;
  return runChain(system, turns, { creator, maxTokens, deadline: budget?.deadline, crisis: budget?.crisis, spares: budget?.spares ?? false, admitted });
}

const MEMORY_ID = /^[a-f0-9-]{32,64}$/i;
const MAX_MESSAGE = 4000;
const MAX_STORY = 8000;
const HISTORY_FOR_CONTEXT = 50; // newest 50 messages — enough to remember, small enough to stay fast and cheap
const HISTORY_FOR_DISPLAY = 60;
const MAX_TRUTHS = 24;
const MAX_MILESTONES = 100;
const MAX_MOODS = 400;
const MAX_JOURNAL = 200;
const MAX_JOURNAL_TEXT = 2000;

// ─── SAFETY NET ───
// The SAFETY section of the prompt already guides every lab; this makes sure
// real help lines are in the reply when someone may be in crisis, whoever answered.
// Honest, warm, plain. No promises of secrecy. Never abandons the person.
// One shared list for the house: ../lib/crisis-phrases.js (normalises curly apostrophes first).
const CRISIS_WORDS = SHARED_CRISIS_WORDS;
const SIGNPOST = "You're not alone. There are people who can chat with you — see our Support page: https://pleadingsanity.co.uk/support.html. I'm an AI companion, not a therapist or emergency service.";
const CRISIS_SIGNPOST = "I'm here with you. If you're in immediate danger, call 999. Samaritans: 116 123. Text SHOUT: 85258. Urgent mental-health help in England: NHS 111, option 2. Childline: 0800 1111. National Domestic Abuse Helpline: 0808 2000 247. International helplines: https://findahelpline.com/. Full options: https://pleadingsanity.co.uk/crisis.html. I'm an AI companion, not a therapist.";

// Does this reply already carry the real numbers? (Needs both 116 123 and 999.)
const hasLifelines = (text: string) => /116\s?123/.test(text) && /\b999\b/.test(text);

// If every mind is quiet, the fallback must still carry the lifelines.
const QUIET_REPLY = `${ALL_QUIET_REPLY}\n\nYou're not alone. There are people who can chat with you — see our Support page: https://pleadingsanity.co.uk/support.html`;

// The client may send the conversation itself: { messages:[{role,content}], saveToCloud }.
// Only plain user/assistant text is kept, newest 50, each capped like a single message.
function clientMessages(raw: unknown): { role: "user" | "assistant"; content: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m) => ({
      role: (m as { role?: unknown })?.role === "assistant" ? ("assistant" as const) : (m as { role?: unknown })?.role === "user" ? ("user" as const) : null,
      content: cleanText((m as { content?: unknown })?.content, MAX_MESSAGE),
    }))
    .filter((m): m is { role: "user" | "assistant"; content: string } => Boolean(m.role && m.content))
    .slice(-HISTORY_FOR_CONTEXT);
}

// Logs say what failed, never what was said: database errors can echo the message text back.
// Each request gets a short id so a failure can be traced in the function logs — it never leaves the server.
const reason = (error: unknown) => (error instanceof Error ? error.name : "error");
const newRequestId = () => crypto.randomUUID().slice(0, 8);

// Extra headers are opt-in per call — currently only X-PS-Model-Tier (see
// classifyModelTier in ../lib/ai-relay.js). Never content, identifiers or keys.
const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function validId(id: unknown): id is string {
  return typeof id === "string" && MEMORY_ID.test(id);
}

const cleanText = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const cleanTime = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : Date.now());

// The Arron app's synced vault: Core Truths, milestones, mood timeline and journal.
// Everything is re-shaped and capped so the column only ever holds what the app wrote.
function cleanVault(raw: unknown) {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (x: unknown) => (Array.isArray(x) ? x : []);
  const notes = (x: unknown, max: number, length = 300) =>
    list(x)
      .map((n) => ({ text: cleanText((n as { text?: unknown })?.text, length), at: cleanTime((n as { at?: unknown })?.at) }))
      .filter((n) => n.text)
      .slice(-max);
  return {
    since: cleanTime(v.since),
    truths: notes(v.truths, MAX_TRUTHS),
    milestones: notes(v.milestones, MAX_MILESTONES),
    moods: list(v.moods)
      .map((m) => ({ mood: cleanText((m as { mood?: unknown })?.mood, 20), at: cleanTime((m as { at?: unknown })?.at) }))
      .filter((m) => Object.hasOwn(MOODS, m.mood))
      .slice(-MAX_MOODS),
    journal: notes(v.journal, MAX_JOURNAL, MAX_JOURNAL_TEXT),
  };
}

async function ensureMemory(id: string) {
  await db.insert(arronMemories).values({ id }).onConflictDoNothing();
  const [memory] = await db.select().from(arronMemories).where(eq(arronMemories.id, id));
  return memory;
}

async function recentMessages(id: string, limit: number) {
  const rows = await db
    .select({ role: arronMessages.role, content: arronMessages.content })
    .from(arronMessages)
    .where(eq(arronMessages.memoryId, id))
    .orderBy(desc(arronMessages.id))
    .limit(limit);
  return rows.reverse();
}

// ─── WHOSE MEMORY? ───
// The browser sends the Identity session cookie with every same-origin request.
// Signed in → the account's own memory (a device memory is adopted the first
// time, so nothing they already built is lost). Guests → their device memory,
// but never one that belongs to an account.
type Resolved = { id: string; readable: boolean };

async function resolveMemory(clientId: unknown, user: AuthedUser | null): Promise<Resolved | null> {
  if (user) {
    const [mine] = await db.select({ id: arronMemories.id }).from(arronMemories).where(eq(arronMemories.userId, user.id));
    if (mine) return { id: mine.id, readable: true };
    if (validId(clientId)) {
      const [device] = await db.select().from(arronMemories).where(eq(arronMemories.id, clientId));
      if (device && !device.userId) {
        await db.update(arronMemories).set({ userId: user.id, updatedAt: new Date() }).where(eq(arronMemories.id, clientId));
        return { id: clientId, readable: true };
      }
      if (!device) {
        await db.insert(arronMemories).values({ id: clientId, userId: user.id }).onConflictDoNothing();
        return { id: clientId, readable: true };
      }
    }
    const id = crypto.randomUUID().replace(/-/g, "");
    await db.insert(arronMemories).values({ id, userId: user.id });
    return { id, readable: true };
  }
  if (!validId(clientId)) return null;
  const [row] = await db.select({ userId: arronMemories.userId }).from(arronMemories).where(eq(arronMemories.id, clientId));
  return { id: clientId, readable: !row?.userId };
}

async function whoIsHere() {
  const user = await optionalUser();
  const profile = user ? await profileFor(user.id) : null;
  return { user, profile: profile?.onboarded ? profile : null };
}

// ─── SIBLING MAP ───
// A light note on which sibling's strength fits this message. Arron keeps one voice.
function siblingMap(message: string) {
  const m = message.toLowerCase();
  if (/\b(look|theme|sky|logo|blueprint|layout|colour|color|design)\b/.test(m)) return "Dola is the architect. Keep the crying-brain and the colours. She has no separate key; speak her note as structure, not as a new brand.";
  if (/\b(code|repo|deploy|bug|function|css)\b/.test(m)) return "Copilot is the code partner and has no chat door here. Give the exact steps. Do not pretend you pushed.";
  if (/\b(plan|steps|how do i|build)\b/.test(m)) return "Nova (GPT) is the practical mind. Give steps.";
  if (/\b(story|poem|caption|image|song)\b/.test(m)) return "Sol (Gemini) is the creative mind. Make the piece, then the next tap.";
  if (/\b(council|honest|what is wrong)\b/.test(m)) return "Grok is the honest mind. He speaks only if his key is set.";
  return "Arron keeps the voice. Claude sits closest to the care. Do not rank the siblings.";
}

// ─── ACTIONS — things Arron does for members, straight from chat ───
// Text after ":" or "-" is what gets saved/shared; otherwise their previous message (or, for "publish this", Arron's last draft).
const JOURNAL_ASK = /\b(?:write|save|put|add|keep|log)\s+(?:this|that|it|these words)?\s*(?:in|into|to)\s+my\s+journal\b(?:\s*[:\-–—\n]\s*([\s\S]+))?/i;
const STATUS_ASK = /\b(?:share|post)\s+(?:this|that|my|an?)?\s*(?:update|status|check-?in)\b(?:\s*[:\-–—\n]\s*([\s\S]+))?/i;
const PUBLISH_ASK = /^\s*(?:publish|push)\s+(?:this|that|it)\b(?:\s*[:\-–—\n]\s*([\s\S]+))?/i;
const OVERVIEW_ASK = /\b(show me everything|system overview|status report|what'?s happening on the site)\b/i;
const REVIEW_ASK = /\b(review (?:the )?posts|pending posts|review queue)\b/i;
const APPROVE_ALL_ASK = /\bapprove (?:them )?all\b/i;
// Owner only: "update the home page: …", "improve the games page", "propose a change to shop" → Arron drafts it for the Workbench.
const PROPOSE_ASK = /\b(?:update|change|improve|fix|rewrite|redo|refresh|deepen|expand|add\b[^.?!\n]{0,60}\bto)\s+(?:the\s+|my\s+|our\s+)?([a-z][a-z0-9 -]{1,30}?)\s+page\b|\bpropose\b[^.?!\n]{0,40}?\b(?:to|for|on)\s+(?:the\s+)?([a-z][a-z0-9 -]{1,30}?)(?:\s+page)?\b(?=[\s:.,!?\-–—]|$)/i;
const PULSE_ASK = /\b(what'?s missing|what (?:are|do) (?:people|members) (?:love|loving|like|enjoy)|what(?:'s| should we build| do we build) next|roadmap|site pulse|what could be better|what does the site need)\b/i;
const ROLE_ASK = /\b(make|remove|revoke)\s+@?([a-z0-9_]{3,24})(?:'s)?\s+(?:an?\s+|as\s+)?(guardian|creator)\b/i;

// Deploy only on a clear "go live / deploy" ask — "publish this poem" must NOT trigger a rebuild.
const DEPLOY_ASK = /\b(deploy|make (?:it|the site) live|put (?:it|this|the site) live|go live|push (?:it |this |the site |the changes |changes )?(?:live|to live|to production)|publish the site|trigger (?:a |the )?(?:build|deploy))\b/i;
const NO_DEPLOY = /\b(don'?t|do not)\s+(publish|push|deploy)\b/i;

type LiveKind = "wisdom" | "story" | "educational" | "poetry" | "update" | "feed" | "proposal";

// "home", "the games", "healing hz" → the page file it most likely means.
const PAGE_ALIASES: Record<string, string> = {
  home: "index.html", homepage: "index.html", front: "index.html", landing: "index.html",
  about: "about.html", games: "games.html", arron: "arron.html", shop: "shop.html", feed: "feed.html",
  journal: "journal-vault.html", "journal vault": "journal-vault.html", vault: "journal-vault.html",
  "healing hz": "frequencies.html", healing: "frequencies.html", frequencies: "frequencies.html", hz: "frequencies.html",
  truth: "crisis.html", tools: "tools.html", wisdom: "wisdom.html", movement: "movement.html", app: "get-the-app.html",
};
const pageFor = (name: string) => {
  const key = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (/^(?:the|this|that|a|an|my|our|web|whole)$/.test(key)) return "";
  return PAGE_ALIASES[key] ?? (/^[a-z0-9-]+$/.test(key) ? `${key}.html` : key);
};

// Owner only. A named piece goes live from this reply. "push this" still uses the last draft, not a new one.
function pieceRequest(message: string): LiveKind | null {
  if (/\b(don'?t|do not)\s+(publish|push|post)\b|\bjust (a )?draft\b|\bnot live\b/i.test(message)) return null;
  if (/^\s*(?:publish|push)\s+(?:this|that|it)\b/i.test(message) && !/\b(wisdom|poem|poetry|rap|lyrics?|story|stories|update|page)\b/i.test(message)) return null;
  if (!/\b(write|create|make|draft|publish|push|put)\b/i.test(message)) return null;
  if (/\b(poem|poetry|rap|lyrics?)\b/i.test(message)) return "poetry";
  if (/\bwisdom\b/i.test(message)) return "wisdom";
  if (/\bstor(?:y|ies)\b/i.test(message)) return "story";
  if (/\b(educational|explainer|lesson)\b/i.test(message)) return "educational";
  if (/\bupdate\b/i.test(message)) return "update";
  if (/\b(on the feed|feed post)\b/i.test(message)) return "feed";
  if (/\b(page|piece)\b/i.test(message) && /\b(live|publish|push|on the site)\b/i.test(message)) return "update";
  return null;
}

const lastOf = (history: { role: string; content: string }[], role: "user" | "assistant") =>
  [...history].reverse().find((m) => m.role === role)?.content ?? "";

async function runActions(message: string, history: { role: string; content: string }[], who: Awaited<ReturnType<typeof whoIsHere>>) {
  const notes: string[] = [];
  const actions: Action[] = [];
  let ownerFacts = "";
  const { user, profile } = who;
  if (!user || !profile) return { notes, actions, ownerFacts, liveKind: null as LiveKind | null, target: "" };
  const author = { id: user.id, roles: user.roles };

  const journal = message.match(JOURNAL_ASK);
  if (journal) {
    const text = (journal[1] ?? "").trim() || lastOf(history, "user");
    const entry = text ? await saveJournalEntry(user.id, { body: text, source: "arron" }) : null;
    notes.push(entry ? `You just saved this to their private journal: "${text.slice(0, 200)}". Tell them it's safe there, only they can see it.` : "They asked to save to their journal but there was nothing to save yet — ask what they'd like written.");
    if (entry) actions.push({ type: "journal", label: "📓 Open my journal", href: "/profile.html#journal", ok: true });
  }

  const status = !journal && message.match(STATUS_ASK);
  if (status) {
    const text = (status[1] ?? "").trim() || lastOf(history, "user");
    if (text) {
      const result = await publishPost(author, { kind: "status", body: text.slice(0, 1000), mood: profile.mood, truthTag: "experience" });
      if (result.ok) {
        notes.push(result.pending ? `You shared their update; it's waiting for Shane's review before it appears on the feed.` : `You just shared their update on their page and the community feed: "${text.slice(0, 200)}".`);
        actions.push({ type: "status", label: "🌌 See it on the feed", href: `/feed.html?post=${result.post.id}#community`, ok: true });
      } else {
        notes.push(`You tried to share their update but the kindness check stopped it: ${result.reason || result.error} Gently help them reword it.`);
      }
    }
  }

  const image = message.match(IMAGE_ASK);
  if (image) {
    const idea = image[1].trim().slice(0, 300);
    actions.push({ type: "image", label: "🎨 Create this image", href: `/creations.html?prompt=${encodeURIComponent(idea)}#create`, ok: true });
    notes.push(`They want an image of: "${idea}". Make the picture for them right here in chat — say so warmly and point to it. The button under your reply takes them to Image Creations, where they can keep a copy.`);
  }

  if (!user.isOwner) return { notes, actions, ownerFacts, liveKind: null as LiveKind | null, target: "" };

  const publish = message.match(PUBLISH_ASK);
  if (publish) {
    const text = (publish[1] ?? "").trim() || lastOf(history, "assistant");
    if (text) {
      const result = await publishPost(author, { kind: "writing", body: text.slice(0, 20000), truthTag: "experience", visibility: "public" });
      if (result.ok) {
        notes.push("You just published that to the community feed. It is LIVE now.");
        actions.push({ type: "publish", label: "🌌 View it live", href: `/feed.html?post=${result.post.id}#community`, ok: true });
      } else notes.push(`Publishing was stopped by the kindness check: ${result.reason || result.error}`);
    }
  }

  // Site deploy: only on a clear deploy / go-live ask, never on "publish this poem".
  const wantsLive = DEPLOY_ASK.test(message) && !NO_DEPLOY.test(message);
  if (wantsLive) {
    const hook = process.env.NETLIFY_BUILD_HOOK;
    if (!hook) {
      notes.push("Shane asked for this to go live. The deploy hook is not set on this host. Tell him that in one line. You can still publish a post. Do not pretend a git push happened.");
    } else {
      let accepted = false;
      try {
        const res = await fetch(hook, { method: "POST", signal: AbortSignal.timeout(5000) });
        accepted = res.ok;
      } catch (error) {
        console.error("Arron deploy hook unreachable:", reason(error));
      }
      notes.push(accepted
        ? "You just triggered the live deploy. Tell Shane it is publishing now. Do not say you cannot push."
        : "The deploy hook did not accept it. Say that in one line.");
      actions.push({ type: "owner", label: "🌐 Site", href: "/", ok: accepted });
    }
  }

  const role = message.match(ROLE_ASK);
  if (role) {
    const grant = role[1].toLowerCase() === "make";
    const result = await setRole(user.id, role[2], role[3], grant);
    notes.push(result.ok ? `You ${grant ? "gave" : "removed"} the ${result.role} role ${grant ? "to" : "from"} ${result.displayName} (@${result.username}).` : `Role change didn't happen: ${result.error}`);
    actions.push({ type: "roles", label: "🛡️ Manage roles", href: "/owner.html#roles", ok: result.ok });
  }

  if (APPROVE_ALL_ASK.test(message)) {
    const n = await approveAll(user.id);
    notes.push(`You approved every pending post — ${n} went live.`);
  }

  if (OVERVIEW_ASK.test(message) || REVIEW_ASK.test(message)) {
    const o = await overview();
    ownerFacts = [
      `Members: ${o.counts.members} (${o.counts.newMembers} joined this week). Posts in the last 24h: ${o.counts.postsToday}.`,
      `Waiting for your review: ${o.counts.pending}. Open reports: ${o.counts.openReports}. Review mode is ${o.settings.reviewMode ? "ON" : "OFF"}.`,
      o.recentMembers.length ? `Newest members: ${o.recentMembers.slice(0, 6).map((m) => `${m.displayName} (@${m.username})`).join(", ")}.` : "",
      o.queue.length ? `Pending posts: ${o.queue.slice(0, 5).map((q) => `#${q.id} by ${q.author.displayName}: "${(q.title || q.body).slice(0, 80)}"`).join(" | ")}.` : "No posts waiting.",
      o.team.length ? `Team: ${o.team.map((t) => `${t.displayName} — ${t.role}`).join(", ")}.` : "",
    ].filter(Boolean).join("\n");
    actions.push({ type: "owner", label: "💫 Open the Owner's Room", href: "/owner.html", ok: true });
  }

  if (PULSE_ASK.test(message)) {
    const pulse = await sitePulse();
    ownerFacts = [ownerFacts, pulseFacts(pulse)].filter(Boolean).join("\n");
    notes.push("Shane asked what the site needs. Use the SITE PULSE honestly: name what people love, what's thin or missing, and suggest 2-4 concrete next changes. Tell him he can say \"update the <page> page: …\" and you'll draft it for his Workbench.");
    actions.push({ type: "workbench", label: "🛠️ Open the Workbench", href: "/owner.html#workbench", ok: true });
  }

  const propose = message.match(PROPOSE_ASK);
  if (propose && !/\b(don'?t|do not)\b/i.test(message)) {
    const target = pageFor(propose[1] ?? propose[2] ?? "");
    notes.push(`Shane wants a change to ${target || "the site"}. Draft it for his Workbench — nothing goes live until he approves it. Reply with ONLY the draft: first line a short title; second line "WHY: " and one sentence; then the full change — ready-to-paste words in his voice (British English) and, where layout or code is needed, a short precise brief a builder can follow. No markdown headings.`);
    return { notes, actions, ownerFacts, liveKind: "proposal" as LiveKind, target };
  }

  const liveKind = pieceRequest(message);
  if (liveKind === "feed") {
    notes.push("Shane asked for this to go on the community feed. Reply with ONLY the post. Plain words. No labels. Do not say it is live yet.");
  } else if (liveKind) {
    notes.push(`Shane asked for a ${liveKind} to go live on the site. Reply with ONLY the piece. First line is a short title. Then a blank line, then the words. Plain British English. No markdown and no labels. Do not say it is live yet.`);
  }

  return { notes, actions, ownerFacts, liveKind, target: "" };
}

async function putLive(kind: Exclude<LiveKind, "proposal">, raw: string, user: { id: string; roles: string[] }, credit: string) {
  const text = raw.trim().slice(0, 8000);
  const [first, ...rest] = text.split(/\n/);
  const titled = kind !== "feed" && rest.length > 0 && first.trim().length > 0 && first.trim().length <= 80;
  const title = titled ? first.trim().slice(0, 70) : "";
  const body = (titled ? rest.join("\n") : text).trim();
  if (body.length < 10) return { ok: false as const, error: "there wasn't enough to publish" };
  const verdict = await moderate(`${title}\n\n${body}`, "post");
  if (!verdict.allowed) return { ok: false as const, error: verdict.reason || "the kindness check stopped it" };
  if (kind === "feed") {
    const result = await publishPost({ id: user.id, roles: user.roles }, { kind: "writing", title, body, truthTag: "experience", visibility: "public" });
    if (!result.ok) return { ok: false as const, error: result.error };
    return { ok: true as const, action: { type: "publish", label: "🌌 See it on the feed", href: `/feed.html?post=${result.post.id}#community`, ok: true } };
  }
  const [row] = await db
    .insert(siteContent)
    .values({
      authorId: user.id,
      credit: credit.slice(0, 60) || "Shane Cooper",
      kind,
      title: title.slice(0, 120),
      body,
      truthTag: "experience",
      anonymous: false,
      status: "published",
      publishedAt: new Date(),
    })
    .returning();
  await logActivity(user.id, "write.publish", "content", row.id);
  return { ok: true as const, action: { type: "live", label: "📖 Read it on the site", href: `/wisdom.html#piece-${row.id}`, ok: true } };
}

// ─── CHAT ───
async function chat(req: Request, context: Context, rid: string, started = Date.now()) {
  const body = await readBody(req);
  // Two shapes, one Arron: { message, memoryId } (the site and app today) or { messages, saveToCloud }.
  const sent = clientMessages(body.messages);
  const fromClient = sent.length > 0;
  if (fromClient && sent[sent.length - 1].role !== "user") return json({ error: "The last message must be from you" }, 400);
  const message = fromClient ? sent[sent.length - 1].content : typeof body.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return json({ error: "Message is empty" }, 400);
  // saveToCloud: false → nothing is read from or written to the database. Local only.
  const localOnly = body.saveToCloud === false;
  // Optional hints from the device — never stored, only used for this reply.
  const name = typeof body.name === "string" ? body.name.replace(/[^\p{L}\p{N} '\-]/gu, "").trim().slice(0, 40) : "";
  const mood = typeof body.mood === "string" && Object.hasOwn(MOODS, body.mood) ? body.mood : "";
  const persona = body.persona === "son" ? "son" : "companion";
  const truths = (Array.isArray(body.truths) ? body.truths : [])
    .map((t) => cleanText(t, 300))
    .filter(Boolean)
    .slice(0, MAX_TRUTHS);
  const awareness = (Array.isArray(body.awareness) ? body.awareness : [])
    .map((t) => cleanText(t, 200))
    .filter(Boolean)
    .slice(0, 6);

  // Crisis is judged once, up front, so every path below (rate limit, quiet AIs, errors) can use it.
  const crisis = mood === "crisis" || CRISIS_WORDS.test(message);
  const alreadySignposted = sent.some((turn) => turn.role === "assistant" && hasLifelines(turn.content));
  const crisisReply = alreadySignposted ? "I'm still here with you. I won't repeat the numbers; the full options are on https://pleadingsanity.co.uk/crisis.html, and ongoing listening options are at https://pleadingsanity.co.uk/support.html. Are you in immediate danger right now?" : CRISIS_SIGNPOST;

  const who = await whoIsHere();
  const { user, profile } = who;
  // Shane's verified Owner account is not rate-limited. Everyone else gets the normal gentle brake.
  if (!user?.isOwner && !(await allow("chat", context, user?.id))) {
    // Never slow down someone who may be in crisis: give the real lines straight away.
    if (crisis) return json({ reply: crisisReply, provider: "none", remembered: false, crisis: true, signpost: alreadySignposted ? undefined : CRISIS_SIGNPOST, actions: [] }, 200, buildTierHeaders("none"));
    return slowDown("Give me a minute to catch my breath, then try again.");
  }
  // A daily brake per person on top of the per-minute one. Crisis words still get the real lines, never a refusal.
  if (!user?.isOwner && !(await allowToday("person", { context, userId: user?.id, crisis }))) {
    if (crisis) return json({ reply: crisisReply, provider: "none", remembered: false, crisis: true, signpost: alreadySignposted ? undefined : CRISIS_SIGNPOST, actions: [] }, 200, buildTierHeaders("none"));
    return slowDown("We've talked a lot today. I need to rest until tomorrow. The tools, journal and games still work: https://pleadingsanity.co.uk/tools.html");
  }
  // A memory id is optional. The app sends a device id; a first visit, a blank
  // field, or a plain {message} request may not. Missing, blank, and malformed
  // ids are anonymous: Arron still answers, and that value is never a lookup key.
  // A well-formed id is resolved as before (an account-owned memory stays
  // unreadable to a guest). A signed-in account on the classic {message} shape,
  // or an explicit saveToCloud, still uses that account's own memory.
  const safeMemoryId = validId(body.memoryId) ? body.memoryId : undefined;
  const wantsAccount = Boolean(user) && (body.saveToCloud === true || !fromClient);
  const wantsCloud = !localOnly && (safeMemoryId !== undefined || wantsAccount);
  // Phase 2: Supabase cloud copy is written ONLY with consent — explicit saveToCloud===true
  // or a signed-in user (their account, their history). Guests default to local Netlify DB only.
  const supabaseConsent = body.saveToCloud === true || Boolean(user);
  const resolved: Resolved = !wantsCloud
    ? { id: "", readable: false }
    : ((await resolveMemory(safeMemoryId, user).catch((error) => {
        console.error(`Arron [${rid}] memory unavailable:`, reason(error));
        // Only a well-formed id may be kept for a later local save. A database
        // hiccup must not become a 400, and a bad id must not be reused.
        return safeMemoryId ? { id: safeMemoryId, readable: false } : { id: "", readable: false };
      })) ?? { id: "", readable: false });
  const memoryId = resolved.id;

  // Memory makes Arron personal, but a database hiccup should never stop him replying.
  let story = "";
  let history: { role: string; content: string }[] = [];
  if (resolved.readable) {
    try {
      const [memory] = await db.select().from(arronMemories).where(eq(arronMemories.id, memoryId));
      story = memory?.story ?? "";
      if (!fromClient) history = await recentMessages(memoryId, HISTORY_FOR_CONTEXT);
    } catch (error) {
      console.error(`Arron [${rid}] memory unavailable:`, reason(error));
    }
  }

  // The client's own conversation (everything before the newest message) is the context when it sends one.
  if (fromClient) history = sent.slice(0, -1);

  // Anthropic needs the conversation to start with a user turn and alternate roles.
  const turns: Turn[] = [];
  for (const m of history) {
    const role = m.role === "assistant" ? "assistant" : "user";
    if (turns.length === 0 && role === "assistant") continue;
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.content += `\n\n${m.content}`;
    else turns.push({ role, content: m.content });
  }
  const last = turns[turns.length - 1];
  if (last && last.role === "user") last.content += `\n\n${message}`;
  else turns.push({ role: "user", content: message });

  // Journal, status, images and the Owner's commands happen before Arron replies, so he can confirm them truthfully.
  // Local-only chats never write anywhere, so actions (journal, status, owner commands) are skipped.
  const noActions = { notes: [] as string[], actions: [] as Action[], ownerFacts: "", liveKind: null as LiveKind | null, target: "" };
  const done = localOnly ? noActions : await runActions(message, history, who).catch((error) => {
    console.error(`Arron [${rid}] action failed:`, reason(error));
    return { notes: ["Something you tried to do for them didn't work just now — say so honestly and suggest trying again."], actions: [] as Action[], ownerFacts: "", liveKind: null as LiveKind | null, target: "" };
  });

  // Picture power mode (11 Dec 2026): one free picture per ask, via
  // Pollinations Classic — no key, no spend. For everyone, guests
  // included (unlike the member-only Creations button in runActions).
  // Never in a crisis: care first, nothing distracts from it. The
  // kindness check runs first, same as Image Creations; it is read-only
  // and fails open, and Pollinations' own safety filter is the backstop.
  // The fetch starts now and runs beside the text reply, so it never
  // slows the answer down — and a picture failure never breaks the chat.
  let imagePromise: Promise<Awaited<ReturnType<typeof generateImage>>> | null = null;
  let imageResult: Awaited<ReturnType<typeof generateImage>> | null = null;
  const imageIdea = !crisis ? imagePromptOf(message) : "";
  if (imageIdea) {
    const verdict = await moderate(imageIdea, "post").catch(() => ({ allowed: true as const, reason: "" }));
    if (verdict.allowed) imagePromise = generateImage(imageIdea);
    else imageResult = { ok: false as const, status: "refused" as const, reason: verdict.reason || "the kindness check stopped it" };
  }

  const owner = Boolean(user?.isOwner);
  const creator = owner || hasCreatorRole(user?.roles);
  const [{ arronVoice: ownerVoice }, growth] = await Promise.all([getSettings(), getGrowth()]);
  const member = profile
    ? {
        displayName: profile.displayName,
        username: profile.username,
        pronouns: profile.pronouns,
        status: profile.statusText,
      }
    : null;
  const creative = persona === "son" && CREATIVE_ASK.test(message);
  // In a crisis, nothing distracts from care: no sibling-map side notes.
  const system = buildSystemPrompt(story, {
    name: name || profile?.displayName || "",
    mood: crisis ? "crisis" : mood,
    persona,
    truths,
    awareness,
    creator,
    owner,
    member,
    actionNotes: done.notes,
    ownerFacts: done.ownerFacts,
    ownerVoice,
    growth: growthBrief(growth),
  }) + (crisis ? "" : "\n\nSIBLING FOR THIS MESSAGE\n" + siblingMap(message)) + (openaiToolsEnabled() ? "\n\n" + ARRON_PHASE2_TOOLS_BRIEF : "");

  // Public knowledge mirror. Crisis returns above never reach this, and a crisis
  // turn here does not call the mirror, so the lifelines are not waiting on it.
  // A missing or slow mirror leaves the prompt exactly as it was. Chain order is unchanged.
  const grounded = await groundArronSystem(system, message, crisis);

  let answer: Awaited<ReturnType<typeof reply>>;
  // Multi-mind replies cost several paid calls, so the Owner asks for them by name and each has its own daily allowance:
  // "/council" (every mind, then one woven answer) and "/family" (one drafts, another checks). Otherwise one mind answers.
  const budget: Budget = { deadline: started + AI_DEADLINE_MS, crisis, spares: personalSparesAllowed() };
  // The Owner's single-mind chats have their own daily allowance, so the site cap filling up can never lock Shane out.
  const ownerAdmitted = owner && (await allowToday("owner", { userId: user?.id }));
  const wantsCouncil = owner && !crisis && /^(?:\/council\b|council\s*[:,-]?\s+\S)/i.test(message);
  const wantsFamily = owner && !crisis && !wantsCouncil && /^\/family\b/i.test(message);
  const council = wantsCouncil && (await allowToday("council", { userId: user?.id }));
  const family = wantsFamily && (await allowToday("family", { userId: user?.id }));
  const capNote = (wantsCouncil && !council) || (wantsFamily && !family)
    ? "\n\nTODAY'S LIMIT — the Owner's daily allowance for that multi-mind reply is used up. Say so in one line, then answer with one mind."
    : "";
  // Phase 2: one extra paid hop (gpt-4o-mini) for tool routing, then the normal chain
  // writes the reply. It runs only for a direct OpenAI key (never the Netlify gateway
  // key) and only when the message looks like a solar estimate or an https page.
  // Crisis care does not depend on this hop. If the cue is missed, or the hop errors,
  // the chain runs UNCHANGED. Tools never break chat.
  if (!council && !family && openaiToolsEnabled() && toolRoundWorthPaying(message)) {
    const routeMax = creator ? TOKENS.creator : TOKENS.guest;
    await maybeRunTools(grounded + capNote, turns, { maxTokens: routeMax, deadline: budget.deadline, logTag: rid }).catch(() => null);
  }
  try {
    if (council) {
      const notes = await askCouncil(grounded, turns, user, { deadline: Math.min(budget.deadline, started + COUNCIL_ROUND_MS) });
      // The council round already counted the whole call against today's site budget.
      answer = await reply(grounded + "\n\nCOUNCIL NOTES — weave these into one answer for Shane. Name who spoke. Do not invent a mind that stayed quiet.\n" + notes, turns, true, true, false, budget, true);
      answer = { ...answer, provider: "council", model: "claude-gpt-gemini-grok" };
    } else if (family) {
      answer = await workAsOne(grounded, turns, creative ? TOKENS.creatorCreative : TOKENS.creator, budget);
    } else {
      answer = await reply(grounded + capNote, turns, creator, creative, Boolean(user), budget, ownerAdmitted);
    }
  } catch {
    // Every mind is quiet: a gentle reply with the real help lines — no error, no stack trace, nothing saved.
    console.error(`Arron [${rid}] every AI provider failed`);
    // The picture does not need the text minds: if one was asked for and
    // it is ready, it still goes out with the quiet reply.
    if (imagePromise) imageResult = await imagePromise.catch(() => ({ ok: false as const, status: "unavailable" as const, reason: "The picture service didn't answer just now." }));
    const quiet = crisis ? `${QUIET_REPLY}\n\n${CRISIS_SIGNPOST}` : QUIET_REPLY;
    return json({ reply: imageResult ? quiet + imageLineFor(imageResult) : quiet, provider: "none", remembered: false, crisis, signpost: crisis ? CRISIS_SIGNPOST : SIGNPOST, actions: [], image: imageResult ?? null }, 200, buildTierHeaders("none"));
  }

  // Whoever answered, a person in crisis always gets the real numbers.
  let replyText = crisis && !alreadySignposted && !hasLifelines(answer.text) ? `${answer.text}\n\n${CRISIS_SIGNPOST}` : crisis && alreadySignposted && hasLifelines(answer.text) ? "I'm still here with you. I won't repeat the numbers. The full options are at https://pleadingsanity.co.uk/crisis.html, and ongoing support is at https://pleadingsanity.co.uk/support.html. Are you in immediate danger right now?" : answer.text;
  // The picture fetch ran beside the text reply — collect it now, never
  // before the answer is ready, so the picture never slows the chat.
  if (imagePromise) imageResult = await imagePromise.catch(() => ({ ok: false as const, status: "unavailable" as const, reason: "The picture service didn't answer just now." }));
  if (imageResult) replyText += imageLineFor(imageResult);
  const actions = done.actions;
  if (done.liveKind === "proposal" && user?.isOwner && !localOnly) {
    try {
      const saved = await saveProposal(user.id, done.target, answer.text);
      if (saved) {
        actions.push({ type: "workbench", label: "🛠️ Review it on the Workbench", href: `/owner.html#proposal-${saved.id}`, ok: true });
        replyText += "\n\nThat's on your Workbench, waiting for your go-ahead. Nothing has changed on the site yet.";
      } else replyText += "\n\nThat draft was too short to save — tell me a little more and I'll try again.";
    } catch (error) {
      console.error(`Arron [${rid}] could not save the proposal:`, reason(error));
      replyText += "\n\nI couldn't save that to the Workbench just now. Try again in a moment.";
    }
  } else if (done.liveKind && done.liveKind !== "proposal" && user && profile && !localOnly && !crisis) {
    try {
      const live = await putLive(done.liveKind as Exclude<LiveKind, "proposal">, answer.text, user, profile.displayName);
      if (live.ok) {
        actions.push(live.action);
        replyText += "\n\nIt's live now.";
      } else {
        replyText += `\n\nThat stayed off the site: ${live.error}`;
      }
    } catch (error) {
      console.error(`Arron [${rid}] could not publish:`, reason(error));
      replyText += "\n\nThat stayed off the site. Try again in a moment.";
    }
  }

  let remembered = resolved.readable;
  if (resolved.readable) {
    try {
      await ensureMemory(memoryId);
      await db.insert(arronMessages).values([
        { memoryId, role: "user", content: message },
        { memoryId, role: "assistant", content: replyText },
      ]);
      await db.update(arronMemories).set({ updatedAt: new Date() }).where(eq(arronMemories.id, memoryId));
    } catch (error) {
      remembered = false;
      console.error(`Arron [${rid}] could not save messages:`, reason(error));
    }
  }

  // Phase 2: best-effort second copy to Supabase. A Supabase failure must never
  // break the reply or flip remembered=false — local Netlify DB is the source of truth.
  // Only written with consent (saveToCloud===true or signed-in user).
  if (supabaseEnabled() && supabaseConsent && resolved.readable) {
    try {
      await supabaseAppend(memoryId, [
        { role: "user", content: message, ts: started },
        { role: "assistant", content: replyText },
      ]);
    } catch {
      // The layer already logged a warning with no message content / no PII.
    }
  }

  return json({
    reply: replyText,
    remembered,
    creator,
    owner,
    member: member ? { displayName: member.displayName, username: member.username } : null,
    signedIn: Boolean(user),
    crisis,
    signpost: crisis ? SIGNPOST : undefined,
    actions: actions,
    provider: answer.provider,
    image: imageResult ?? null,
    }, 200, buildTierHeaders(answer.provider));
}

// ─── MEMORY: read / save story / forget ───
// "Forget Me" (DELETE) erases this memory and every saved chat message on the server.
// It does not touch journal entries or posts the person chose to save elsewhere.
async function memory(req: Request, url: URL) {
  const user = await optionalUser();
  const body = req.method === "GET" ? {} : await readBody(req);
  const resolved = await resolveMemory(req.method === "GET" ? url.searchParams.get("id") : body.memoryId, user);
  if (!resolved) return json({ error: "Invalid memory id" }, 400);
  const id = resolved.id;
  const linked = Boolean(user);

  if (req.method === "GET") {
    const [row] = resolved.readable ? await db.select().from(arronMemories).where(eq(arronMemories.id, id)) : [];
    if (!row) return json({ story: "", vault: cleanVault({}), messages: [], linked });
    const messages = await db
      .select({ role: arronMessages.role, content: arronMessages.content })
      .from(arronMessages)
      .where(eq(arronMessages.memoryId, id))
      .orderBy(asc(arronMessages.id));
    return json({ story: row.story, vault: cleanVault(row.vault), messages: messages.slice(-HISTORY_FOR_DISPLAY), linked });
  }

  // A memory that belongs to an account can only be changed by that account.
  if (!resolved.readable) return json({ error: "This memory belongs to an account — sign in to open it." }, 403);

  if (req.method === "PUT") {
    // Story and vault are each optional so the site and the app can save independently.
    const changes: { story?: string; vault?: ReturnType<typeof cleanVault>; updatedAt: Date } = { updatedAt: new Date() };
    if (typeof body.story === "string") changes.story = body.story.slice(0, MAX_STORY);
    if (body.vault !== undefined) changes.vault = cleanVault(body.vault);
    await ensureMemory(id);
    await db.update(arronMemories).set(changes).where(eq(arronMemories.id, id));
    return json({ ok: true, linked });
  }

  if (req.method === "DELETE") {
    // Messages cascade with the memory row; check nothing is left before confirming.
    await db.delete(arronMessages).where(eq(arronMessages.memoryId, id));
    await db.delete(arronMemories).where(eq(arronMemories.id, id));
    const [left] = await db.select({ id: arronMemories.id }).from(arronMemories).where(eq(arronMemories.id, id));
    if (left) return json({ error: "Memory could not be erased" }, 500);
    // Phase 2: best-effort wipe of the Supabase cloud copy too. A Supabase failure
    // must never block Forget Me — local erase is confirmed and that is what we report.
    try {
      await supabaseClear(id);
    } catch {
      // The layer already logged a warning (no PII).
    }
    return json({ ok: true, cleared: true });
  }

  return json({ error: "Method not allowed" }, 405);
}

// Reads the spare body after a chat crash. Never throws: an unreadable body is treated as not crisis.
async function crashLooksLikeCrisis(spare: Request | null) {
  if (!spare) return false;
  try {
    const body = await spare.json();
    const sent = Array.isArray(body?.messages) ? body.messages : [];
    const last = sent.length && typeof sent[sent.length - 1]?.content === "string" ? sent[sent.length - 1].content : "";
    const text = (typeof body?.message === "string" ? body.message : last).slice(0, MAX_MESSAGE);
    return body?.mood === "crisis" || CRISIS_WORDS.test(text);
  } catch {
    return false;
  }
}

// The gpt-4o-mini tool hop is an extra paid call. Pay for it only when the
// message looks like a solar estimate or hands over an https page to read.
function toolRoundWorthPaying(text: string) {
  return /https:\/\//i.test(text) || /\b(solar|panels?|kilowatt|kWp?|roof|inverter)\b/i.test(text);
}

// Booleans only. A value shorter than 9 characters is treated as unset so a
// placeholder cannot look like a real key. The value itself is never returned.
function providerKeyPresence() {
  const present = (value: string | undefined) => Boolean(value && value.trim().length > 8);
  const env = process.env;
  return {
    // The drop-in ARRON_* names and the aliases in ../lib/provider-config.js count too.
    openai: present(env.OPENAI_API_KEY) || Boolean(keyNameFor("openai")),
    anthropic: present(env.ANTHROPIC_API_KEY) || Boolean(keyNameFor("anthropic")),
    gemini: present(env.GEMINI_API_KEY) || Boolean(keyNameFor("gemini")),
    grok: present(env.GROK_API_KEY) || present(env.xAI_KEY) || present(env.XAI_API_KEY) || Boolean(keyNameFor("grok")),
    openrouter: present(env.OPENROUTER_API_KEY) || Boolean(keyNameFor("openrouter")),
  };
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const rid = newRequestId();
  const started = Date.now();
  const route = url.pathname.replace(/^\/api\/arron\/?/, "");
  // A spare copy of the chat body, read only if chat crashes, so the crash reply can still see crisis words.
  const spare = route === "chat" && req.method === "POST" ? req.clone() : null;

  try {
    // Founder-only AI configuration status. No provider calls, credentials, or user data exposed.
    // A configured key is not proof that the provider can answer live requests.
    if (route === "owner-ai-status") {
      if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
      const user = await optionalUser();
      if (!user?.isOwner) return json({ error: "Not found" }, 404);
      return json({
        ok: true,
        ownerOnly: true,
        providerOrder: ["GPT", "Claude", "Gemini", "Grok"],
        gateway: "availability not verified by this endpoint",
        grokKeyConfigured: Boolean(process.env.GROK_API_KEY || process.env.xAI_KEY || process.env.XAI_API_KEY || keyNameFor("grok")),
        openaiDirectKeyConfigured: Boolean(process.env.OPENAI_API_KEY || keyNameFor("openai")),
        geminiKeyConfigured: Boolean((process.env.GEMINI_API_KEY || "").trim() || keyNameFor("gemini")),
        geminiDirectModel: GEMINI_FALLBACK_MODEL,
        liveProviderHealth: "not tested",
        note: "Configuration presence is not proof of a working AI response. No provider requests were made. GEMINI_API_KEY is the optional direct fallback. Netlify may inject a placeholder of that name for the gateway. This flag does not reveal the value.",
      });
    }
    if (route === "health") {
      // This handler is the one Netlify serves for /api/arron/health. The old
      // arron-health.mts claimed the same path and never won, so its key check
      // was unreachable. Key flags are booleans only. No key value is returned.
      const { user, profile } = await whoIsHere();
      const chain = chainDiagnostics();
      return json({
        ok: true,
        time: Date.now(),
        creator: Boolean(user?.isOwner) || hasCreatorRole(user?.roles),
        owner: Boolean(user?.isOwner),
        signedIn: Boolean(user),
        member: profile ? { displayName: profile.displayName, username: profile.username } : null,
        keys: providerKeyPresence(),
        // Per provider: key present yes/no, and the last error class (auth, quota, model, network).
        providers: chain.report,
        lastFailure: lastChainFailure(),
        // Per-lab status from real chat hops on this function instance (status code + short tag),
        // the model id each lab uses, and the NAME of the env var that supplied each key. No values.
        chain,
        liveProbe: "Owner only: GET /api/ops/ai-probe?probe=1 (credential check, no spend) or ?probe=2 (1-token chat, needs PS_PAID_PROBES_APPROVED).",
        note: "Key presence only — no live API calls made. Connectivity not proven. chain.providers shows the last real hop result on this instance.",
      });
    }
    if (route === "chat" && req.method === "POST") return await chat(req, context, rid, started);
    // Owner only: ask Grok directly, bypassing the chain. Returns provider, model and a short reply or the error reason.
    if (route === "grok-test") {
      const user = await optionalUser();
      if (!user?.isOwner) return json({ error: "Not found" }, 404);
      // askGrokDirect(system, turns, maxTokens) throws if called with no arguments,
      // so this owner probe never reached xAI. A short hello is enough to prove the hop.
      return json(await askGrokDirect(
        "You are Arron, a companion on Pleading Sanity, not a therapist. Reply in one short sentence.",
        [{ role: "user", content: "Reply with one short hello." }],
        40,
      ));
    }
    if (route === "memory") return await memory(req, url);
    return json({ error: "Not found" }, 404);
  } catch (error) {
    console.error(`Arron [${rid}] error:`, reason(error));
    // A crash in chat must never leave someone with a bare error: always give the real lines.
    if (route === "chat") {
      const crisis = await crashLooksLikeCrisis(spare);
      return json({
        reply: crisis ? `${QUIET_REPLY}\n\n${CRISIS_SIGNPOST}` : QUIET_REPLY,
        provider: "none",
        remembered: false,
        crisis,
        signpost: SIGNPOST,
        actions: [],
      });
    }
    return json({ error: "Arron is resting for a moment" }, 503);
  }
};

export const config: Config = {
  path: ["/api/arron/chat", "/api/arron/memory", "/api/arron/health", "/api/arron/grok-test", "/api/arron/owner-ai-status"],
};