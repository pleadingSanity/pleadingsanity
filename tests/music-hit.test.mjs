import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import vm from "node:vm";
import { classifyTrack, buildLikedMix, shuffle } from "../js/music-catalog.js";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("genre shelves use the invented covers and YouTube thumbs stay official", () => {
  const shelves = read("js/yt-shelves.js");
  assert.match(shelves, /i\.ytimg\.com\/vi\//);
  assert.match(shelves, /hqdefault\.jpg/);
  assert.match(read("js/music-catalog.js"), /Invented UK garage vocalist/);
  assert.match(read("js/music-catalog.js"), /Crowd hands reaching toward a glowing cosmic heart/);
  for (const name of ["uk-garage", "speed-garage-bassline", "grime", "uk-rap", "90s-hip-hop", "deep-house-clubland", "tech-house", "dancehall", "my-liked-mix"]) {
    const file = new URL("../images/music/genres/" + name + ".webp", import.meta.url);
    assert.ok(statSync(file).size > 1000, name);
  }
});

test("non-music titles stay out of the shelves and the mix only keeps embeddable ids", () => {
  assert.equal(classifyTrack("How to make Cannabis e Cig Juice", "", "E cig").music, false);
  assert.equal(classifyTrack("Moving", "Bugzy Malone", "Music").shelf, "grime");
  assert.equal(classifyTrack("Bassline rider", "", "club").shelf, "speed-garage-bassline");
  const mix = buildLikedMix([
    { id: "aaaaaaaaaaa", embed: true, title: "A" },
    { id: "aaaaaaaaaaa", embed: true, title: "dup" },
    { id: "bbbbbbbbbbb", embed: false, title: "no" },
    { id: "short", embed: true, title: "bad" }
  ]);
  assert.deepEqual(mix.map((row) => row.id), ["aaaaaaaaaaa"]);
  const shuffled = shuffle([1, 2, 3, 4], () => 0);
  assert.deepEqual(shuffled, [2, 3, 4, 1]);
});

test("shared links do not autoplay and the fallback offers WhatsApp, X and Facebook", () => {
  const shelves = read("js/yt-shelves.js");
  assert.match(shelves, /playAt\(index, false\)/);
  assert.match(shelves, /does not start the sound/);
  assert.match(read("js/ps-radio-persist.js"), /A shared link never starts the sound/);
  assert.doesNotMatch(read("js/ps-radio-persist.js"), /play\(deepTrack/);
  const share = read("js/radio-share.js");
  assert.match(share, /https:\/\/wa\.me\/\?text=/);
  assert.match(share, /twitter\.com\/intent\/tweet/);
  assert.match(share, /facebook\.com\/sharer\/sharer\.php/);
  assert.doesNotMatch(share, /connect\.facebook\.net|platform\.twitter/);
  const source = share;
  const htmlWrites = [];
  function element() {
    return {
      children: [], attributes: {}, style: {}, classList: { add() {}, remove() {} },
      set innerHTML(value) { htmlWrites.push(value); },
      setAttribute(key, value) { this.attributes[key] = value; },
      appendChild(child) { this.children.push(child); },
      addEventListener() {}
    };
  }
  const window = {};
  vm.runInNewContext(source, {
    window, URL, setTimeout() {}, clearTimeout() {},
    navigator: {},
    document: { readyState: "loading", addEventListener() {}, createElement: element, body: element(), getElementById() { return null; } }
  });
  const links = window.PSRadioShare.shareLinks({ text: "Listen", url: "https://pleadingsanity.co.uk/music/index.html?track=ps-ai-01" });
  assert.equal(links.length, 3);
  assert.match(links[0].href, /^https:\/\/wa\.me\/\?text=/);
});

test("space photos are backgrounds with credits, and the live sky is still the default", () => {
  const css = read("css/music-shelves.css");
  const music = read("music/index.html");
  const radio = read("insane-radio.html");
  const songs = read("sanity-songs.html");
  assert.match(css, /pillars-1600\.webp/);
  assert.match(css, /carina-1600\.webp/);
  assert.match(css, /lagoon-1600\.webp/);
  assert.match(css, /orion-infrared-1600\.webp/);
  assert.match(music, /ESA\/Hubble and the Hubble Heritage Team/);
  assert.match(music, /CC BY 4\.0/);
  assert.match(radio, /NASA, ESA, CSA, and STScI/);
  assert.match(songs, /ESA\/NASA\/JPL-Caltech/);
  assert.match(read("css/cosmic-depth.css"), /sky\.jpg/);
  assert.doesNotMatch(css, /body::before/);
  for (const name of ["pillars-1600", "carina-1600", "lagoon-1600", "orion-infrared-1600", "pillars-800", "carina-800"]) {
    const size = statSync(new URL("../images/space/" + name + ".webp", import.meta.url)).size;
    assert.ok(size < 250 * 1024, name + " " + size);
  }
});

test("cosmic reflections can load same-origin JSON and the YouTube player", () => {
  const html = read("cosmic-reflections.html");
  assert.match(html, /connect-src 'self'/);
  assert.match(html, /frame-src https:\/\/www\.youtube-nocookie\.com/);
  assert.doesNotMatch(html, /connect-src 'none'/);
});

test("mastered AI tracks stay loud, about -10 LUFS, with true peak at or below -1", () => {
  const report = JSON.parse(read("data/ps-ai-loudness.json"));
  const names = Object.keys(report.tracks);
  assert.equal(names.length, 8);
  for (const name of names) {
    const before = report.tracks[name].before;
    const after = report.tracks[name].after;
    const integrated = Number(after.integrated);
    const peak = Number(after.truePeak);
    assert.ok(peak <= -1, name + " peak " + peak);
    assert.ok(integrated > Number(before.integrated) - 0.05, name + " got quieter");
    if (name.startsWith("breaking-free-instrumental")) {
      assert.ok(integrated >= -13 && integrated <= -11.5, name + " " + integrated);
    } else {
      assert.ok(integrated >= -10.8 && integrated <= -9.6, name + " " + integrated);
    }
  }
});

test("the player desk saves EQ settings and does not capture audio until the engine is running", () => {
  const page = read("music/index.html");
  const desk = read("js/music-desk.js");
  const catalog = read("js/music-catalog.js");
  for (const label of ["Flat", "Bass Boost", "Garage", "Vocal"]) assert.match(page, new RegExp(label));
  for (const control of ["data-desk=\"eq\"", "data-desk=\"bass\"", "data-desk=\"loudness\"", "data-desk=\"crossfade\"", "data-desk=\"speed\"", "data-desk=\"shuffle\"", "data-desk=\"repeat\"", "data-desk=\"sleep\"", "data-desk=\"autoplay\"", "data-desk=\"visualiser\""]) {
    assert.match(page, new RegExp(control));
  }
  assert.match(page, /cannot change a YouTube video/);
  assert.match(desk, /ps-music-desk-v1/);
  assert.match(desk, /localStorage/);
  assert.match(catalog, /bass-boost/);
  assert.match(catalog, /garage/);
  const enable = desk.indexOf("async function enableEq");
  const enableBody = desk.slice(enable);
  assert.ok(enableBody.indexOf("ctx.resume") < enableBody.indexOf("buildGraph("));
  assert.doesNotMatch(desk.slice(0, enable), /new AC\(/);
  assert.match(desk, /addEventListener\("change"/);
  assert.match(desk, /addEventListener\("play"/);
});

test("Creator MMA radio snapshot is embeddable, shelved, and not duplicated", () => {
  const data = JSON.parse(read("data/shane-youtube.json"));
  const mix = data.playlists.find((p) => p.id === "RDATjuUCd0EWsXYuXh3F4LSIQijwBA");
  assert.ok(mix, "radio mix missing");
  assert.equal(mix.videos.length, 25);
  const others = new Set();
  for (const playlist of data.playlists) {
    if (playlist.id === mix.id) continue;
    for (const video of playlist.videos) others.add(video.id);
  }
  for (const video of mix.videos) {
    assert.match(video.id, /^[A-Za-z0-9_-]{11}$/);
    assert.equal(video.embed, true);
    assert.ok(!others.has(video.id), "duplicate " + video.id);
    assert.match(video.thumbnail, /^https:\/\/i\.ytimg\.com\/vi\//);
  }
});
