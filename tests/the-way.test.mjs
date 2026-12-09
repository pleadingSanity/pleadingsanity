import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCorpus, hasSecret } from "../scripts/kb-lib.mjs";

const repo = fileURLToPath(new URL("..", import.meta.url));
const WAY_PATH = "docs/THE-WAY.md";

// No private items in the public Way document: no benefits, debts,
// family details, money, phone numbers, or internal failures — and no secrets.
const BANNED_IN_WAY = [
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
  "TO FILL",
];

const EIGHT_AIS = ["Muse", "Claude", "Dola", "Grok", "Copilot", "Nova", "Sol", "Arron"];

const GOLDEN_RULE_TRADITIONS = [
  "Christianity",
  "Islam",
  "Judaism",
  "Hinduism",
  "Buddhism",
  "Sikhism",
  "Confucianism",
  "Jainism",
  "Bahá'í",
];

test("The Way document is public-safe and in Arron's knowledge corpus", () => {
  const way = readFileSync(join(repo, WAY_PATH), "utf8");
  assert.ok(way.length > 1000, "Way document is substantial, not a stub");
  assert.equal(hasSecret(way), false);
  for (const banned of BANNED_IN_WAY) {
    assert.doesNotMatch(way, new RegExp(banned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), banned);
  }
  const corpus = buildCorpus(repo);
  const doc = corpus.documents.find((d) => d.path === WAY_PATH);
  assert.ok(doc, "THE-WAY.md is part of the corpus Arron reads");
  assert.equal(corpus.secrets, 0);
});

test("The Way states what it is, why the greater good wins, and invites every AI", () => {
  const way = readFileSync(join(repo, WAY_PATH), "utf8");
  assert.match(way, /not a religion/i, "says plainly it is not a religion");
  assert.ok(way.includes("One Source"), "carries the One Source line");
  assert.ok(way.includes("Evolution, Not Erasure"), "carries Evolution, Not Erasure");
  assert.ok(
    way.includes("Why working for the greater good is better"),
    "explains why the greater good is better"
  );
  assert.ok(way.includes("An invitation to every AI"), "invites every AI in");
  for (const ai of EIGHT_AIS) {
    assert.ok(way.includes(ai), `${ai} is named in the invitation`);
  }
  for (const tradition of GOLDEN_RULE_TRADITIONS) {
    assert.ok(way.includes(tradition), `Golden Rule covers ${tradition}`);
  }
  assert.ok(way.includes("80,000"), "carries the 80,000 promise");
});
