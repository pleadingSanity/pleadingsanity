// /api/song-votes — real plays/likes/votes for published Suno songs.
// GET totals; POST {id, action: play|like|vote, v} anonymous id hashed,
// like/vote once per visitor per song. Netlify Blobs, no personal data.
import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { allow } from "../lib/rate-limit.js";

export const config: Config = { path: ["/api/song-votes"] };
const SONGS = ["queens-cry-too-remix","power-for-the-people","its-our-time-to-shine","return-to-source-1","return-to-source-2","so-many-voices-doubting-me"];
const KEY = "song-votes.v1.json";
type Song = { plays: number; likes: number; votes: number };
type Stats = { songs: Record<string, Song>; seen: Record<string, true> };
const empty = (): Stats => ({ songs: Object.fromEntries(SONGS.map(id => [id, { plays: 0, likes: 0, votes: 0 }])), seen: {} });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

async function read(): Promise<Stats> {
  try {
    const e = await getStore("song-votes").getWithMetadata(KEY, { type: "arrayBuffer" });
    if (!e?.data) return empty();
    const p = JSON.parse(new TextDecoder().decode(e.data));
    const base = empty();
    for (const id of SONGS) if (p?.songs?.[id]) base.songs[id] = p.songs[id];
    base.seen = p?.seen && typeof p.seen === "object" ? p.seen : {};
    return base;
  } catch { return empty(); }
}
async function hash(raw: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ps-song-votes:" + raw));
  return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export default async (req: Request, context: Context) => {
  try {
    const stats = await read();
    if (req.method === "GET") return json({ songs: stats.songs });
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    if (!(await allow("song-votes", context))) return json({ ok: false, message: "Slow down a moment.", songs: stats.songs }, 429);
    const text = await req.text();
    if (text.length > 1024) return json({ error: "Too large." }, 413);
    const body = JSON.parse(text || "{}");
    const id = body?.id, action = body?.action;
    if (!SONGS.includes(id) || !["play", "like", "vote"].includes(action)) return json({ error: "Unknown song or action." }, 400);
    let message = "Counted — thank you for being part of it.";
    if (action === "play") stats.songs[id].plays++;
    else {
      const v = typeof body?.v === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.v) ? body.v : "";
      if (!v) return json({ error: "Missing voter id." }, 400);
      const key = id + ":" + action + ":" + await hash(v);
      if (stats.seen[key]) message = "Already counted — one " + action + " each, fair for everyone.";
      else { stats.seen[key] = true; stats.songs[id][action === "like" ? "likes" : "votes"]++; }
    }
    await getStore("song-votes").set(KEY, JSON.stringify(stats));
    return json({ ok: true, message, songs: stats.songs });
  } catch { return json({ error: "Votes are resting — try again soon." }, 500); }
};
