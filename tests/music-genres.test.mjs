import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const genres = JSON.parse(readFileSync(new URL("../data/music-genres.json", import.meta.url), "utf8"));
const liked = JSON.parse(readFileSync(new URL("../data/liked-songs.json", import.meta.url), "utf8"));
const radio = JSON.parse(readFileSync(new URL("../data/radio-library.json", import.meta.url), "utf8"));
const psAi = JSON.parse(readFileSync(new URL("../data/ps-playlists.json", import.meta.url), "utf8"));
const page = readFileSync(new URL("../music/index.html", import.meta.url), "utf8");
const genreJs = readFileSync(new URL("../js/music-genres.js", import.meta.url), "utf8");
const searchJs = readFileSync(new URL("../js/music-search.js", import.meta.url), "utf8");
const radioJs = readFileSync(new URL("../js/radio-player.js", import.meta.url), "utf8");
const skin = readFileSync(new URL("../css/alive-skin.css", import.meta.url), "utf8");

const registry = new Map(genres.genres.map((g) => [g.slug, g]));

/* Mirror of the normaliser in js/music-genres.js (aliases + slash splits).
   The test re-implements it from the registry file so a drift between the
   JSON registry and the JS fallback is caught, not hidden. */
const ALIASES = {
  hiphop: "hip-hop", "hip hop": "hip-hop", "uk garage": "uk-garage",
  garage: "uk-garage", "deep house": "deep-house", "tech house": "tech-house",
  "hiphop house": "hip-hop-house", "hip-hop house": "hip-hop-house",
  "90s clubland": "clubland", "90's clubland": "clubland", clubland: "clubland",
  "r&b": "rnb", "rhythm and blues": "rnb", "drum and bass": "drum-and-bass",
  "drum & bass": "drum-and-bass", dnb: "drum-and-bass", "d&b": "drum-and-bass",
  edm: "electronic", dance: "electronic",
};
function normalise(raw) {
  if (!raw) return ["everything-else"];
  const out = [];
  for (const part of String(raw).split("/")) {
    const key = part.trim().toLowerCase().replace(/[^a-z0-9& ]+/g, "").replace(/\s+/g, " ").trim();
    let slug = ALIASES[key] || key.replace(/ /g, "-");
    if (!registry.has(slug)) slug = "everything-else";
    if (!out.includes(slug)) out.push(slug);
  }
  return out;
}

test("Genre registry is complete, unique and honest", () => {
  assert.equal(genres.genres.length, 17);
  const slugs = genres.genres.map((g) => g.slug);
  assert.equal(new Set(slugs).size, slugs.length, "duplicate genre slug");
  for (const g of genres.genres) {
    assert.ok(g.label, "genre without label: " + g.slug);
    assert.match(g.colour, /^#[0-9a-f]{6}$/i, "bad colour: " + g.slug);
    assert.ok(g.blurb, "genre without blurb: " + g.slug);
  }
  assert.ok(genres.genres.find((g) => g.slug === "everything-else"),
    "no Everything else bucket");
  assert.match(genres.note, /Everything else/);
  assert.match(genres.note, /never stored here/);
});

test("Every track in every collection maps to a registry genre", () => {
  const ungrouped = { ai: 0, radio: 0, liked: 0 };
  for (const t of liked.tracks) {
    assert.ok(registry.has(t.genre), "liked genre not in registry: " + t.genre);
    if (t.genre === "everything-else") ungrouped.liked++;
  }
  const ai = psAi.playlists.find((p) => p.id === "ps-ai").tracks;
  assert.equal(ai.length, 8);
  for (const t of ai) {
    const slugs = normalise(t.genre);
    assert.ok(slugs.length >= 1);
    assert.ok(slugs.every((s) => registry.has(s)), "P.S AI genre not in registry: " + t.genre);
    if (slugs.includes("everything-else")) ungrouped.ai++;
  }
  // "Nah, It's Me" is genuinely two genres — it counts in both, honestly.
  assert.deepEqual(normalise("UK garage / grime"), ["uk-garage", "grime"]);
  for (const t of radio.tracks) {
    const slugs = normalise(t.genre);
    assert.ok(slugs.every((s) => registry.has(s)), "radio genre not in registry: " + t.genre);
    if (slugs.includes("everything-else")) ungrouped.radio++;
  }
  assert.equal(radio.tracks.length, 85);
  // Only liked songs may sit ungrouped — the P.S AI and radio genres are all known.
  assert.equal(ungrouped.ai, 0);
  assert.equal(ungrouped.radio, 0);
  assert.equal(ungrouped.liked, 124);
});

test("JS genre fallback matches the JSON registry", () => {
  for (const slug of registry.keys()) {
    assert.ok(genreJs.includes(`slug: "${slug}"`), "fallback missing genre: " + slug);
  }
  assert.match(genreJs, /normaliseGenre/);
  assert.match(genreJs, /renderChips/);
  assert.match(genreJs, /window\.PSMusicGenres/);
});

test("Music page has the browse-by-genre section with search, chips and cards", () => {
  assert.match(page, /id="browse-genres"/);
  assert.match(page, /id="music-search"/);
  assert.match(page, /id="genre-chips"/);
  assert.match(page, /id="genre-cards"/);
  assert.match(page, /id="genre-results"/);
  assert.match(page, /id="genre-status"/);
  assert.match(page, /id="genre-greeting"/);
  assert.match(searchJs, /P\.S AI Playlist/);
  assert.match(searchJs, /Liked Songs/);
  assert.match(searchJs, /Insane Radio library/);
  assert.match(searchJs, /PSRadio\.play|window\.PSRadio/);
  assert.match(searchJs, /AI-generated/);
  assert.doesNotMatch(searchJs, /spotify|apple music|tiktok|play count|streams|trending|chart/i);
});

test("Radio player filters its track list by genre", () => {
  assert.match(radioJs, /genreFilter/);
  assert.match(radioJs, /buildGenreFilter/);
  assert.match(radioJs, /updateGenreFilterUI/);
  assert.match(radioJs, /radio-genre-filter/);
  const counts = {};
  for (const t of radio.tracks) counts[t.genre] = (counts[t.genre] || 0) + 1;
  assert.deepEqual(counts, { hiphop: 52, rnb: 33 });
});

test("Alive skin styles the genre UI and the working mini-player", () => {
  for (const cls of ["ps-genre-chip", "ps-genre-card", "ps-music-search", "ps-genre-group", "ps-track-tag"]) {
    assert.ok(skin.includes("." + cls), "skin missing ." + cls);
  }
  assert.match(skin, /\.ps-mini\s*\{/);
  assert.match(skin, /\.ps-mini \.ps-mini-play/);
});
