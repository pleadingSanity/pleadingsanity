// Combined intro top on homepage (24 Dec 2026). Draft PR #523; Shane merges, Claude gate.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const FEED = "https://muse.ai/podcasts/feed/409394985591332/26f1a564-9bdf-416e-bf10-da4747b2c07b";
const COMBINED = "https://muse.ai/podcasts/media/409394985591332/26f1a564-9bdf-416e-bf10-da4747b2c07b/ep-6ec7ccc6-5668-42e1-9473-018b45120ccb.mp3";
const ORIGINALS = [
  "https://muse.ai/podcasts/media/409394985591332/26f1a564-9bdf-416e-bf10-da4747b2c07b/ep-e3616421-05d7-4fe3-a111-29ae70b0c200.mp3",
  "https://muse.ai/podcasts/media/409394985591332/26f1a564-9bdf-416e-bf10-da4747b2c07b/ep-54096f5b-88d8-4367-b7e7-29b9963625e2.mp3",
];
const top = () => home.slice(home.indexOf('<main id="main-content">'), home.indexOf("ps-city-intro"));
test("order: logo, Main Album playlist, ONE combined intro card, then hero", () => {
  const s = top();
  const logo = s.indexOf("ps-logo-round"), playlist = s.indexOf("PLMlGy7VeVNek"), card = s.indexOf('id="ps-combined-intro"');
  assert.ok(logo > -1 && logo < playlist && playlist < card, "logo < playlist < combined card < hero");
  assert.equal(s.match(/id="ps-combined-intro"/g).length, 1, "exactly one combined card");
  assert.match(s, /Start Here: What Pleading Sanity Actually Is — and the promise/);
  assert.ok(s.includes(FEED) && s.includes(COMBINED), "exact feed + combined episode");
  for (const url of ORIGINALS) assert.ok(s.includes(url), `original kept as fallback: ${url}`);
  assert.doesNotMatch(s, /autoplay/i, "nothing autoplays");
  assert.equal(s.match(/<audio[^>]*preload="none"/g).length, 3, "all three audios preload=none");
  assert.equal(s.match(/<audio[^>]*aria-label=/g).length, 3, "all three audios labelled");
});
test("simple Q&A, ethical sponsor + gift promise, core free, no invented donate button", () => {
  const s = top();
  for (const phrase of ["What is Pleading Sanity?", "Who is Arron", "Who is ShanAi",
    "core help free forever, never paywalled", "Sponsors need income too",
    "things people choose to buy", "Bobby is most active and first in line",
    "No amount or date guaranteed, Shane approves, checks first"]) {
    assert.ok(s.includes(phrase), `missing: ${phrase}`);
  }
  assert.doesNotMatch(s, /donate/i);
  assert.match(s, /#1E0F2B/, "near-black purple-pink ground");
  assert.match(s, /border-radius:50%/, "round logo");
});
test("real Start Here thumbnail in repo (binary-src + materialized), no-face alt", () => {
  const s = top();
  assert.match(s, /\/assets\/images\/podcast\/start-here-pal-960x540\.webp/);
  assert.match(s, /alt="Start Here — Pleading Sanity[^"]*no faces"/);
  assert.ok(existsSync(new URL("../assets/images/podcast/start-here-pal-960x540.webp", import.meta.url)));
  assert.ok(existsSync(new URL("../binary-src/assets/images/podcast/start-here-pal-960x540.webp.base64", import.meta.url)));
});
test("crisis footer exact, small, at the bottom — unchanged; no crisis block up top", () => {
  const footer = home.slice(home.indexOf("ps-crisis-footer"));
  for (const n of ["999", "116 123", "SHOUT to 85258", "111", "0800 1111", "0808 2000 247"]) {
    assert.ok(footer.includes(n), `crisis number missing: ${n}`);
  }
  assert.doesNotMatch(top(), /116 123|85258|0800 1111/, "no big crisis block up top");
  const redirects = readFileSync(new URL("../_redirects", import.meta.url), "utf8");
  assert.match(redirects, /^\/help\s+\/crisis\s+301$/m, "help goes to clean crisis route");
  assert.doesNotMatch(redirects, /^\/crisis\s+\/crisis\.html\b/m, "no crisis pretty-url redirect loop (Cloudflare 308s back)");
});
