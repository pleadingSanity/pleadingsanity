import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const liked = JSON.parse(readFileSync(new URL("../data/liked-songs.json", import.meta.url), "utf8"));
const songs = JSON.parse(readFileSync(new URL("../music/songs.json", import.meta.url), "utf8"));
const radio = JSON.parse(readFileSync(new URL("../data/radio-library.json", import.meta.url), "utf8"));
const genres = JSON.parse(readFileSync(new URL("../data/music-genres.json", import.meta.url), "utf8"));
const psAi = JSON.parse(readFileSync(new URL("../data/ps-playlists.json", import.meta.url), "utf8"));
const page = readFileSync(new URL("../music/index.html", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../js/liked-songs.js", import.meta.url), "utf8");

// Genre distribution verified by the build script from Shane's full
// YouTube Music Liked list (379 named songs) + 13 appended verified picks.
const EXPECTED_DISTRIBUTION = {
  "hip-hop": 177, "everything-else": 124, pop: 23, rnb: 16, grime: 13,
  dancehall: 13, house: 6, rock: 5, electronic: 4, "uk-garage": 4,
  "deep-house": 3, reggae: 2, "drum-and-bass": 1, soca: 1,
};

test("Liked Songs is the full 379-song list plus 13 verified picks, honestly labelled as incomplete", () => {
  assert.equal(liked.tracks.length, 392);
  assert.equal(liked.notComplete, true);
  // The playlist header counts 382, but only 379 appear as named rows.
  assert.match(liked.note, /379 named songs/);
  assert.match(liked.note, /382/);
  assert.match(liked.note, /3 counted songs do not appear as named rows/);
  assert.match(liked.note, /never hosted as MP3s/);
  const lm = liked.tracks.filter((t) => /YouTube Music Liked \(LM\)/.test(t.source));
  assert.equal(lm.length, 379);
  const positions = lm.map((t) => Number(/playlist position (\d+)/.exec(t.source)[1])).sort((a, b) => a - b);
  assert.deepEqual(positions, Array.from({ length: 379 }, (_, i) => i + 1));
  const appended = liked.tracks.filter((t) => /verified pick/.test(t.source) && !/YouTube Music Liked/.test(t.source));
  assert.equal(appended.length, 13);
  // "The Plan" is in both lists, so it appears once, with its verified video.
  const plan = liked.tracks.filter((t) => t.title === "The Plan (feat. Juicy J)");
  assert.equal(plan.length, 1);
  assert.equal(plan[0].id, "BwV6UchilEM");
  assert.equal(plan[0].official, true);
});

test("Every liked track has a registry genre, a valid link, and no invented data", () => {
  const registry = new Map(genres.genres.map((g) => [g.slug, g.label]));
  const dist = {};
  for (const track of liked.tracks) {
    assert.ok(track.artist && track.title, "missing artist/title");
    assert.ok(registry.has(track.genre), "genre not in registry: " + track.genre);
    assert.equal(track.genreLabel, registry.get(track.genre), "label mismatch: " + track.title);
    dist[track.genre] = (dist[track.genre] || 0) + 1;
    if (track.official) {
      assert.match(track.id, /^[A-Za-z0-9_-]{11}$/, "bad video id: " + track.id);
      assert.equal(track.youtube, `https://www.youtube.com/watch?v=${track.id}`);
    } else {
      assert.match(track.id, /^liked-\d{3}$/, "bad liked id: " + track.id);
      assert.ok(track.youtube.startsWith("https://www.youtube.com/results?search_query="),
        "non-verified row must link to a YouTube search: " + track.title);
    }
  }
  assert.deepEqual(dist, EXPECTED_DISTRIBUTION);
  // Official rows are exactly the 14 verified picks (13 appended + The Plan).
  assert.equal(liked.tracks.filter((t) => t.official).length, 14);
  // Unique ids; the one genuine duplicate in the playlist is Murder Reigns.
  const ids = liked.tracks.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  const pairs = liked.tracks.map((t) => t.title.toLowerCase() + " — " + t.artist.toLowerCase());
  const dupes = pairs.filter((p, i) => pairs.indexOf(p) !== i);
  assert.deepEqual(dupes, ["murder reigns — ja rule"]);
});

test("Liked Songs come only from the LM list or the verified picks — no radio, no P.S AI", () => {
  for (const track of liked.tracks) {
    assert.ok(/YouTube Music Liked \(LM\)|verified pick/.test(track.source),
      "untraced liked track: " + track.title);
    assert.notEqual(track.artist, "Pleading Socially", "P.S AI track in liked songs");
  }
  // Every one of the 13 verified picks traces back to songs.json.
  const songIds = new Set(songs.tracks.map((t) => t.id));
  for (const track of liked.tracks.filter((t) => t.official)) {
    assert.ok(songIds.has(track.id) || track.id === "BwV6UchilEM", "untraced verified pick: " + track.title);
  }
  // The P.S AI list itself is untouched by this change.
  const aiTracks = psAi.playlists.find((p) => p.id === "ps-ai").tracks;
  assert.equal(aiTracks.length, 8);
});

test("music page renders Liked Songs from the data file with genre filter, linking out to YouTube", () => {
  assert.match(page, /id="liked-songs-list"/);
  assert.match(page, /id="liked-songs-section"/);
  assert.match(page, /id="liked-songs-genres"/);
  assert.match(page, /id="liked-songs-count"/);
  assert.match(page, /379 named songs/);
  assert.match(page, /3 counted songs do not appear as named rows/);
  assert.match(page, /\/js\/music-genres\.js/);
  assert.match(page, /\/js\/liked-songs\.js/);
  assert.match(page, /\/js\/music-search\.js/);
  assert.match(renderer, /\/data\/liked-songs\.json/);
  assert.match(renderer, /target.*_blank|rel.*noopener/);
  assert.match(renderer, /liked-songs-genres/);
  assert.match(renderer, /ps-track-tag/);
  assert.doesNotMatch(renderer, /<audio/);
  assert.doesNotMatch(renderer, /play count|streams|trending|spotify|apple music|tiktok/i);
  assert.match(renderer, /ps-liked-hearts/);
  // Search-link rows are labelled honestly, not presented as verified videos.
  assert.match(renderer, /YouTube search/);
});
