// prerender-music.mjs — build-time prerender for the music pages.
// The site is static (Netlify, no app server), so "server-render" means:
// this script generates the track lists from the JSON sources and writes
// them into the HTML files as real HTML, between PRERENDER markers.
// The existing JS (js/ps-playlists.js, js/radio-player.js) clears and
// re-renders the same containers on load, so the prerender is the
// no-JS / first-paint list and the JS remains the enhancement — the two
// cannot drift, because both read the same JSON files.
//
// Usage: node scripts/prerender-music.mjs [--check]
//   --check exits non-zero if the HTML files differ from what the
//   generator would write (use in CI / before a PR).
// Run from the repo root. Writes music/index.html + insane-radio.html.
//
// Durations below are ffprobe-measured (26 Nov 2026) from the committed
// MP3s in /assets/audio/ps-ai/ (all 160 kbps CBR, zero ID3 tags — see
// docs/music-id3-tagging.md). They are also stored per track as
// durationSeconds in data/ps-playlists.json, which is the single source
// the player JS reads; this map is only used for the JSON-LD block.
import { readFileSync, writeFileSync } from 'node:fs';

const DURATIONS = {
  'breaking-free-ai-guide': 150,
  'breaking-free-instrumental': 150,
  'ps-ai-03': 110,
  'ps-ai-01': 120,
  'ps-ai-02': 120,
  'ps-ai-05': 110,
  'ps-ai-04': 110,
  'ps-ai-06': 105,
};

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const iso = (s) => `PT${Math.floor(s / 60)}M${String(s % 60).padStart(2, '0')}S`;

const playlists = JSON.parse(readFileSync('data/ps-playlists.json', 'utf8'));
const radio = JSON.parse(readFileSync('data/radio-library.json', 'utf8'));

const ART = {
  'ps-ai-01': 'ps-art-01', 'ps-ai-02': 'ps-art-02', 'ps-ai-03': 'ps-art-03',
  'ps-ai-04': 'ps-art-04', 'ps-ai-05': 'ps-art-05', 'ps-ai-06': 'ps-art-06',
  'breaking-free-ai-guide': 'ps-art-07', 'breaking-free-instrumental': 'ps-art-08',
};

// --- P.S AI + Shane's Voice cards (mirror js/ps-playlists.js) ---
function trackButton(t) {
  const label = `${t.title}${t.label ? ` (${t.label})` : ''}`;
  const sub = `${t.artist || 'Pleading Socially'}${t.genre ? ` · ${t.genre}` : ''}${t.durationSeconds ? ` · ${fmt(t.durationSeconds)}` : ''}`;
  const small = typeof t.cover === 'string' ? t.cover.replace(/\.webp$/, '-480.webp') : '';
  const art = small
    ? `<img src="${esc(small)}" srcset="${esc(small)} 480w, ${esc(t.cover)} 1200w" sizes="48px" width="480" height="480" alt="" loading="lazy" decoding="async">`
    : '';
  return `<li><button type="button" class="ps-track-btn" data-track-id="${esc(t.id)}" aria-label="Play ${esc(label)}"><div class="ps-art ${ART[t.id] || 'ps-art-01'}" aria-hidden="true">${art}</div><span class="ps-track-meta"><span class="ps-track-title">${esc(label)}</span><span class="ps-track-sub">${esc(sub)}</span></span></button></li>`;
}
function playlistCard(list) {
  const badge = list.kind === 'ai' ? 'AI-generated' : (list.label || "Shane's own voice");
  let inner = `<article class="ps-pl-card ps-pl-${list.kind === 'ai' ? 'ai' : 'human'}" aria-labelledby="ps-pl-${esc(list.id)}">`
    + `<span class="ps-pl-badge">${esc(badge)}</span><h3 id="ps-pl-${esc(list.id)}">${esc(list.title)}</h3>`;
  if (list.description) inner += `<p class="ps-pl-desc">${esc(list.description)}</p>`;
  const tracks = (list.tracks || []).filter((t) => t.approved === true && typeof t.src === 'string' && t.src && typeof t.title === 'string' && t.title);
  if (tracks.length) {
    inner += `<ol class="ps-pl-tracks">\n${tracks.map(trackButton).join('\n')}\n</ol>`;
  } else {
    inner += `<p class="ps-pl-soon">Coming soon. Nothing is published here until Shane approves it.</p>`;
    if ((list.in_the_studio || []).length) {
      inner += `<p class="ps-pl-studio-label">In the studio</p><ul class="ps-pl-studio">${list.in_the_studio.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
    }
  }
  return `${inner}</article>`;
}
const voice = playlists.playlists.find((p) => p.id === 'shanes-voice');
const ai = playlists.playlists.find((p) => p.id === 'ps-ai');
const voiceHtml = playlistCard(voice);
const aiHtml = playlistCard(ai);

// --- JSON-LD: one MusicRecording per P.S AI track (no ISRC — none issued yet) ---
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': (ai.tracks || []).filter((t) => t.approved === true).map((t) => ({
    '@type': 'MusicRecording',
    name: t.title,
    byArtist: { '@type': 'MusicGroup', name: t.artist || 'Pleading Socially' },
    genre: t.genre,
    duration: iso(DURATIONS[t.id] ?? t.durationSeconds ?? 0),
    audio: `https://pleadingsanity.co.uk${t.src}`,
  })),
};
const jsonLdHtml = `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>`;

// --- Insane Radio tracklist (mirror js/radio-player.js render()) ---
const YT_OK = /^[A-Za-z0-9_-]{11}$/;
function official(t) {
  try {
    const u = new URL(t.supportLink);
    if (u.protocol === 'https:' && ['youtube.com', 'www.youtube.com', 'music.youtube.com', 'youtu.be'].includes(u.hostname)) return u.href;
  } catch { /* fall through */ }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.artist} ${t.title}`)}`;
}
const radioRows = radio.tracks.map((t, i) => {
  const hasVid = !!(t.youtubeId && YT_OK.test(t.youtubeId));
  const url = hasVid
    ? `https://pleadingsanity.co.uk/insane-radio.html?track=${encodeURIComponent(t.youtubeId)}`
    : official(t);
  const text = `${i + 1}. ${t.title} · ${t.artist}${hasVid ? '' : '  (official link only)'}`;
  const aria = `Play ${t.title} by ${t.artist}${hasVid ? '' : ', no in-page video'}`;
  return `<li><button type="button" class="radio-tracklist-btn${i === 0 ? ' is-current' : ''}" data-ps-share="song" data-ps-title="${esc(t.title)}" data-ps-artist="${esc(t.artist)}" data-ps-url="${esc(url)}" aria-label="${esc(aria)}">${esc(text)}</button></li>`;
}).join('\n      ');

// --- Inject between markers ---
function inject(path, marker, html) {
  const src = readFileSync(path, 'utf8');
  const begin = `<!-- PRERENDER:${marker}:BEGIN -->`;
  const end = `<!-- PRERENDER:${marker}:END -->`;
  const a = src.indexOf(begin), b = src.indexOf(end);
  if (a === -1 || b === -1 || b <= a) throw new Error(`${path}: PRERENDER markers for ${marker} not found`);
  const next = `${src.slice(0, a + begin.length)}\n${html}\n      ${src.slice(b)}`;
  return { before: src, after: next };
}
const jobs = [
  ['music/index.html', 'ps-playlists', voiceHtml],
  ['music/index.html', 'ps-ai-playlists', aiHtml],
  ['music/index.html', 'music-jsonld', jsonLdHtml],
  ['insane-radio.html', 'radio-tracklist', radioRows],
];
const check = process.argv.includes('--check');
let changed = false;
for (const [path, marker, html] of jobs) {
  const { before, after } = inject(path, marker, html);
  if (before !== after) {
    changed = true;
    if (!check) writeFileSync(path, after);
    console.log(`${check ? 'WOULD UPDATE' : 'updated'} ${path} [${marker}]`);
  } else {
    console.log(`unchanged ${path} [${marker}]`);
  }
}
console.log(`tracks: P.S AI ${ai.tracks.filter((t) => t.approved).length} (cadence order), radio ${radio.tracks.length} total / ${radio.tracks.filter((t) => t.youtubeId).length} playable`);
if (check && changed) process.exit(1);
