// Start Here podcast first on homepage (24 Dec 2026). Shane merges; Claude gate.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const FEED = "https://muse.ai/podcasts/feed/409394985591332/26f1a564-9bdf-416e-bf10-da4747b2c07b";

test("Start Here podcast section is first in main, before the hero", () => {
  const main = home.indexOf('<main id="main-content">');
  const podcast = home.indexOf('id="start-here-podcast"');
  const hero = home.indexOf("ps-city-intro");
  assert.ok(main > -1 && podcast > main && podcast < hero, "podcast section must lead the homepage");
  assert.match(home, /Start Here: What Pleading Sanity Actually Is/);
  assert.ok(home.includes(FEED), "exact podcast feed link present");
  assert.doesNotMatch(home.slice(podcast, hero), /autoplay/i, "nothing autoplays");
});

test("simple Q&A + ethical sponsor line, core free, no invented donate button", () => {
  const section = home.slice(home.indexOf('id="start-here-podcast"'), home.indexOf("ps-city-intro"));
  for (const phrase of ["What is Pleading Sanity?", "Who is Arron?", "core help free forever, no paywall",
    "sponsors need income too", "things people choose to buy", "never from paywalling core help"]) {
    assert.ok(section.includes(phrase), `missing: ${phrase}`);
  }
  assert.doesNotMatch(section, /donate/i);
  assert.match(section, /border-radius:50%/, "round space image");
  assert.match(section, /#0b0614/, "near-black purple-pink ground");
});

test("crisis footer exact, small, at the bottom — unchanged", () => {
  const footer = home.slice(home.indexOf("ps-crisis-footer"));
  for (const n of ["999", "116 123", "SHOUT to 85258", "111", "0800 1111", "0808 2000 247"]) {
    assert.ok(footer.includes(n), `crisis number missing: ${n}`);
  }
  const section = home.slice(home.indexOf('id="start-here-podcast"'), home.indexOf("ps-city-intro"));
  assert.doesNotMatch(section, /116 123|85258|0800 1111/, "no big crisis block up top");
});
