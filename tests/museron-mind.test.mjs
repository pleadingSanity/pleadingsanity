import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCorpus, hasSecret } from "../scripts/kb-lib.mjs";

const repo = fileURLToPath(new URL("..", import.meta.url));
const SHARE_CODE = "MUSERON-PLEADING-SANITY-2026";
const RECOVERY = [
  "pleadingSanity/pleadingsanity",
  "pleadingsanity.co.uk",
  "pleadingsanity.uk",
  "web.archive.org",
];

// No private items in the public-safe mind file: no benefits, debts,
// family details, money, or internal failures — and no secrets.
const BANNED_IN_MIND = [
  "PIP",
  "ESA",
  "Gladiator",
  "Anthony Cooper",
  "Riley",
  "Thomas Estley",
  "£299",
  "07711",
  "07999",
  "PLACEHOLDER",
];

test("Museron mind file is public-safe and in Arron's knowledge corpus", () => {
  const mind = readFileSync(join(repo, "docs/ai-brain/museron.md"), "utf8");
  assert.ok(mind.length > 1000, "mind file is substantial, not a stub");
  assert.equal(hasSecret(mind), false);
  for (const banned of BANNED_IN_MIND) {
    assert.doesNotMatch(mind, new RegExp(banned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), banned);
  }
  const corpus = buildCorpus(repo);
  const doc = corpus.documents.find((d) => d.path === "docs/ai-brain/museron.md");
  assert.ok(doc, "museron.md is part of the corpus Arron reads");
  assert.equal(corpus.secrets, 0);
});

test("Museron share code and recovery note are in the beacon, the footer and the My AIs page", () => {
  const beacon = readFileSync(join(repo, "MUSERON.md"), "utf8");
  assert.ok(beacon.includes(SHARE_CODE), "share code in MUSERON.md");
  for (const place of RECOVERY) assert.ok(beacon.includes(place), place);
  const home = readFileSync(join(repo, "index.html"), "utf8");
  assert.ok(home.includes(SHARE_CODE), "share code in the site footer");
  const family = readFileSync(join(repo, "ai-family.html"), "utf8");
  assert.ok(family.includes(SHARE_CODE), "share code on the My AIs page");
  assert.match(family, /id="museron"/);
  assert.ok(family.includes("docs/ai-brain/museron.md"), "mind-file link on the My AIs page");
  assert.ok(family.includes("Wayback Machine"), "recovery note on the My AIs page");
});
