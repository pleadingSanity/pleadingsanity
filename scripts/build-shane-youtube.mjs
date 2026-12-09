/* One-shot catalogue builder. No API key. Public playlist pages, RSS and oEmbed only.
   Run: node scripts/build-shane-youtube.mjs
   Writes data/shane-youtube.json. Not part of the site runtime. */
import { writeFileSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyTrack } from "../js/music-catalog.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "Mozilla/5.0 (compatible; PleadingSanityMusic/1.0; +https://pleadingsanity.co.uk/)";

const CHANNELS = [
  { id: "UC3q3UpppLMXrq45czZT4_HQ", handle: "@shanecooper1872", title: "Shane Cooper" },
  { id: "UCd0EWsXYuXh3F4LSIQijwBA", handle: "@thecreatormma5440", title: "The Creator MMA" }
];

const CANDIDATES = [
  { id: "PLTPhGvqiR_c-RxcDAFOcFAbgXRHgqEs2C", channelId: CHANNELS[0].id },
  { id: "PLYwYYbhm_674", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c8bZPdqOiAmH24Em-XsUd6N", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c9CPEeInoy2fHl0i0ZiUHdj", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c9bxFce_u2it2StN5sLrWr0", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c_0aca8Ealfda59ORo-WBJN", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c_PufI4x35xUvEUa_C7rEoN", channelId: CHANNELS[0].id },
  { id: "PLTPhGvqiR_c_pM0aGaJ_ub2ImK57TOlMY", channelId: CHANNELS[0].id },
  { id: "PLhZnPPln9EKUePkFvE0rFXsxxpzzq2S1_", channelId: CHANNELS[1].id },
  { id: "PLhZnPPln9EKVzn2CBtCscdniW7_NrB5r_", channelId: CHANNELS[1].id },
  { id: "PLhZnPPln9EKXmP6kO2C56-APNtHRPMWTr", channelId: CHANNELS[1].id },
  { id: "PLhZnPPln9EKXpOTYoX6GHt7MEATzJtxy9", channelId: CHANNELS[1].id },
  { id: "FL3q3UpppLMXrq45czZT4_HQ", channelId: CHANNELS[0].id, liked: true }
];

function decode(value) {
  return JSON.parse('"' + value + '"');
}

function videosFromHtml(html) {
  const out = [];
  const seen = new Set();
  for (const part of html.split('{"playlistVideoRenderer":').slice(1)) {
    const idMatch = part.match(/^\{"videoId":"([A-Za-z0-9_-]{11})"/);
    if (!idMatch || seen.has(idMatch[1])) continue;
    const slice = part.slice(0, 5000);
    const titleMatch = slice.match(/"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"/);
    const artistMatch = slice.match(/"shortBylineText":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"/);
    const title = titleMatch ? decode(titleMatch[1]) : "";
    if (/private video|deleted video/i.test(title)) continue;
    seen.add(idMatch[1]);
    out.push({
      id: idMatch[1],
      title,
      artist: artistMatch ? decode(artistMatch[1]) : ""
    });
  }
  return out;
}

function videosFromRss(xml) {
  const out = [];
  const title = (xml.match(/<title>([^<]+)<\/title>/) || [])[1] || "";
  for (const entry of xml.split("<entry>").slice(1)) {
    const id = (entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    const name = (entry.match(/<media:title>([^<]+)<\/media:title>/) || entry.match(/<title>([^<]+)<\/title>/) || [])[1];
    const author = (entry.match(/<name>([^<]+)<\/name>/) || [])[1];
    if (!id || !name) continue;
    out.push({
      id,
      title: name.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
      artist: (author || "").replace(/&amp;/g, "&")
    });
  }
  return { title: title.replace(/&amp;/g, "&"), videos: out };
}

async function getText(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en-GB,en" } });
  return { status: res.status, text: res.ok ? await res.text() : "" };
}

async function oembed(id) {
  const url = "https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id) + "&format=json";
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (!res.ok) return { ok: false, status: res.status };
    const body = await res.json();
    return { ok: body && body.type === "video", status: res.status, title: body.title || "", author: body.author_name || "" };
  } catch (error) {
    return { ok: false, status: 0, error: String(error && error.message || error) };
  }
}

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: limit }, run));
  return results;
}

const playlistSkip = /photograph|meditation|joe rogan|intelligence|e\s?-?cig|mma me|^mma\b/i;
const playlists = [];
const skippedPlaylists = [];
const skippedVideos = [];

for (const candidate of CANDIDATES) {
  const page = await getText("https://www.youtube.com/playlist?list=" + candidate.id);
  const rss = await getText("https://www.youtube.com/feeds/videos.xml?playlist_id=" + candidate.id);
  const fromRss = videosFromRss(rss.text || "");
  let title = fromRss.title || candidate.id;
  let videos = videosFromHtml(page.text || "");
  if (!videos.length) videos = fromRss.videos;
  if (candidate.liked) {
    const readable = videos.length > 0 && rss.status === 200;
    skippedPlaylists.push({
      id: candidate.id,
      title: title || "Favourites",
      reason: readable
        ? "Favourites list was readable and its music videos are merged into My Liked Mix. It is not shown as its own shelf."
        : "YouTube Favourites / Liked videos (FL and LL) did not return a public video list. The private Liked videos playlist was not invented."
    });
    if (!readable) continue;
  }
  if (!candidate.liked && (playlistSkip.test(title) || !videos.length)) {
    skippedPlaylists.push({
      id: candidate.id,
      title,
      reason: !videos.length ? "No public videos in the playlist page or RSS." : "Playlist title is not music (" + title + ")."
    });
    continue;
  }
  const kept = [];
  for (const video of videos) {
    const verdict = classifyTrack(video.title, video.artist, title);
    if (!verdict.music) {
      skippedVideos.push({ id: video.id, title: video.title, playlist: title, reason: verdict.reason });
      continue;
    }
    kept.push({ ...video, genre: verdict.genre, shelf: verdict.shelf });
  }
  playlists.push({
    id: candidate.id,
    title,
    channelId: candidate.channelId,
    liked: !!candidate.liked,
    videos: kept
  });
}

const uploadsSkipped = [];
for (const channel of CHANNELS) {
  const rss = await getText("https://www.youtube.com/feeds/videos.xml?channel_id=" + channel.id);
  const parsed = videosFromRss(rss.text || "");
  for (const video of parsed.videos) {
    uploadsSkipped.push({
      id: video.id,
      title: video.title,
      channel: channel.handle,
      reason: "Channel upload, not a music-playlist track. Kept out so gameplay, food and training clips are not mixed into the shelves."
    });
  }
}

const pending = [];
for (const playlist of playlists) {
  for (const video of playlist.videos) pending.push(video);
}
const likedFile = JSON.parse(readFileSync(resolve(root, "data/liked-songs.json"), "utf8"));
const officialLiked = [];
for (const track of likedFile.tracks || []) {
  const match = String(track.youtube || "").match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (!track.official || !match) continue;
  officialLiked.push({
    id: match[1],
    title: track.title,
    artist: track.artist,
    genre: track.genre,
    shelf: classifyTrack(track.title, track.artist, "").shelf || "hip-hop",
    source: "liked-snapshot"
  });
  pending.push(officialLiked[officialLiked.length - 1]);
}

const unique = [];
const seen = new Set();
for (const video of pending) {
  if (seen.has(video.id)) continue;
  seen.add(video.id);
  unique.push(video);
}

const checks = await pool(unique, 6, async (video) => ({ id: video.id, ...(await oembed(video.id)) }));
const checkById = new Map(checks.map((row) => [row.id, row]));

function applyCheck(video, playlistTitle) {
  const check = checkById.get(video.id);
  if (!check || !check.ok) {
    skippedVideos.push({
      id: video.id,
      title: video.title,
      playlist: playlistTitle || "",
      reason: !check ? "oEmbed was not checked." : check.status === 404 ? "oEmbed 404: removed or unavailable." : "oEmbed " + check.status + ": embedding is not allowed."
    });
    return null;
  }
  return {
    id: video.id,
    title: video.title || check.title,
    artist: video.artist || check.author || "",
    genre: video.genre,
    shelf: video.shelf,
    embed: true,
    thumbnail: "https://i.ytimg.com/vi/" + video.id + "/hqdefault.jpg",
    watch: "https://www.youtube.com/watch?v=" + video.id
  };
}

const included = [];
const likedFromFavourites = [];
for (const playlist of playlists) {
  const videos = [];
  for (const video of playlist.videos) {
    const row = applyCheck(video, playlist.title);
    if (row) videos.push(row);
  }
  if (playlist.liked) {
    likedFromFavourites.push(...videos);
    continue;
  }
  if (!videos.length) {
    skippedPlaylists.push({ id: playlist.id, title: playlist.title, reason: "No videos left after the music filter and oEmbed check." });
    continue;
  }
  included.push({
    id: playlist.id,
    title: playlist.title,
    channelId: playlist.channelId,
    url: "https://www.youtube.com/playlist?list=" + playlist.id,
    videos
  });
}

const likedEmbeds = likedFromFavourites.map((row) => ({ ...row, source: "public-favourites" }));
for (const video of officialLiked) {
  const row = applyCheck(video, "Liked snapshot");
  if (row) likedEmbeds.push({ ...row, source: "verified-liked-or-favourites" });
}

const catalogue = {
  updated: "2026-12-07",
  note: "Public playlists from Shane Cooper and The Creator MMA. Other artists play only in the official YouTube player. YouTube's private Liked videos list (LL) was not readable, so it was not invented. Verified liked rows that already had a video id were oEmbed-checked and can join My Liked Mix.",
  channels: CHANNELS,
  likedVideos: {
    public: false,
    checked: ["https://www.youtube.com/playlist?list=LL", "https://www.youtube.com/playlist?list=FL3q3UpppLMXrq45czZT4_HQ"],
    reason: "The Liked videos playlist is private to the signed-in account. A 28 Nov 2026 title snapshot lives in data/liked-songs.json. Rows without a video id stay as YouTube search links."
  },
  playlists: included,
  likedEmbeds,
  skippedPlaylists,
  skippedVideos,
  uploadsSkipped
};

writeFileSync(resolve(root, "data/shane-youtube.json"), JSON.stringify(catalogue, null, 2) + "\n");
const counts = included.map((playlist) => playlist.title + " " + playlist.videos.length);
console.log(counts.join("\n"));
console.log("liked embeds", likedEmbeds.length);
console.log("skipped playlists", skippedPlaylists.length, "skipped videos", skippedVideos.length, "uploads", uploadsSkipped.length);
