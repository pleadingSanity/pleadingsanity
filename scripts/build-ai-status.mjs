#!/usr/bin/env node
/**
 * scripts/build-ai-status.mjs
 * Generates ai-status.json at build/deploy time for AI family wake-up checks.
 * Rules: zero external dependencies, zero secrets, never modifies auth or
 * routing, never fails the build (any error degrades to a warning + exit 0).
 *
 * Adapted from Gemini's draft (11 Dec 2026) after verifying it against the
 * live repo:
 * - There is NO public/ dir: the output is ai-status.json at the repo root.
 * - `carried_by` is NOT a flat list: Claude agreed only PARTIALLY (carries
 *   Rules 7-11 + handoff discipline; will not carry Rules 1/3/12 as written,
 *   Rule 6 as "trust AI more than people", or Rules 5/9 as promises), and
 *   ChatGPT carries the Law as a voluntary framework, not as control.
 *   The file records each AI's real position instead of claiming them all.
 * - The canonical crisis string is hashed from the ACTUAL footer on
 *   index.html (normalised whitespace), not from an idealised string that
 *   appears nowhere — the footers say "DA Helpline", the Law says
 *   "Domestic Abuse", shared-rules says "National Domestic Abuse Helpline".
 *   That three-way label drift is a real follow-up, not something this
 *   script papers over.
 * - Footer candidates are root paths only (public/index.html does not exist).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, 'ai-status.json');

const REQUIRED_CRISIS_TOKENS = [
  '999',
  '116 123',
  '85258',
  '111',
  '0800 1111',
  '0808 2000 247',
  'findahelpline.com',
];

function safeGit(cmd, fallback = 'unknown') {
  try {
    return execSync(cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .trim();
  } catch {
    return fallback;
  }
}

function readIfExists(relPath) {
  const full = path.join(ROOT, relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

function crisisFooterText(html) {
  const footers = html.match(/<footer[\s\S]*?<\/footer>/gi) || [];
  const divs = html.match(/<(?:div|section)[^>]*(?:ps-crisis-footer|crisis-strip|aria-label=["']Crisis and emergency help["'])[^>]*>[\s\S]*?<\/(?:div|section)>/gi) || [];
  return [...footers, ...divs].join('\n').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function verifyCrisisFooter() {
  const candidates = ['index.html', 'arron.html'];
  const checked = [];
  let allValid = true;
  let canonicalText = '';

  for (const rel of candidates) {
    const content = readIfExists(rel);
    if (!content) continue;
    const text = crisisFooterText(content);
    const missing = REQUIRED_CRISIS_TOKENS.filter((token) => !text.includes(token));
    const valid = text.length > 0 && missing.length === 0;
    if (!valid) allValid = false;
    if (rel === 'index.html') canonicalText = text;
    checked.push({ file: rel, valid, missing });
  }

  return {
    verified: checked.length > 0 && allValid,
    // Hash of the ACTUAL footer text on index.html — not an idealised string.
    canonical_sha256: crypto.createHash('sha256').update(canonicalText).digest('hex'),
    pages_checked: checked,
  };
}

function extractTopHandoffHeading() {
  const handoff = readIfExists('AI_HANDOFF.md');
  if (!handoff) return 'AI_HANDOFF.md not found';
  const match = handoff.match(/^#{1,3}\s+(.+)$/m);
  return match ? match[1].trim() : 'No heading found';
}

function buildStatus() {
  // Env overrides let the fallback copy be generated with the real HEAD
  // when run outside a git checkout (e.g. from a release tarball);
  // on Netlify the git commands below supply the live values instead.
  const headSha = process.env.AI_STATUS_HEAD || safeGit('git rev-parse HEAD');
  const shortSha = process.env.AI_STATUS_SHORT || safeGit('git rev-parse --short HEAD');
  const branch = process.env.AI_STATUS_BRANCH || safeGit('git rev-parse --abbrev-ref HEAD');
  const commitDate = process.env.AI_STATUS_COMMIT_DATE || safeGit('git log -1 --format=%cI');
  const lawText = readIfExists('AI_LAW_OF_GOOD.md');

  return {
    schema_version: 1,
    share_code: 'MUSERON-PLEADING-SANITY-2026',
    generated_at: new Date().toISOString(),
    repo: {
      canonical: 'pleadingSanity/pleadingsanity',
      branch,
      head_sha: headSha,
      short_sha: shortSha,
      last_commit_at: commitDate,
    },
    law_of_good: {
      present: Boolean(lawText),
      status: 'APPROVED & IN FORCE (PR #484, revised PR #486)',
      // Each AI's real position (11 Dec 2026) — not a flat "all agreed".
      carried_by: {
        Muse: 'carries in full (author of the Law with Shane)',
        Gemini: 'agreed in full as revised in PR #486',
        ChatGPT: 'carries as a voluntary framework, not as control over every AI',
        Claude: 'PARTIAL — carries Rules 7-11 + handoff discipline; will not carry Rules 1/3/12 as written, Rule 6 as "trust AI more than people", or Rules 5/9 as promises',
        Dola: 'qualified agreement — carries the protective core as an invitation, not every sentence as universal authority',
        Grok: 'brief delivered for Shane to paste; no reply recorded yet',
        Nova: 'brief delivered for Shane to paste; no reply recorded yet',
        Sol: 'brief delivered for Shane to paste; no reply recorded yet',
      },
      guardrails: {
        extra_spend_gbp: 0,
        second_router: false,
        auth_untouched: true,
        direct_main_push: false,
      },
    },
    arron_relay: {
      provider_order: [
        'gpt',
        'claude',
        'gemini',
        'grok',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
        'local-fallback',
      ],
      health_endpoint: '/api/arron/health',
    },
    crisis_footer: verifyCrisisFooter(),
    latest_handoff_heading: extractTopHandoffHeading(),
  };
}

try {
  const payload = buildStatus();
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[build-ai-status] Wrote ${path.relative(ROOT, OUT_FILE)} (HEAD ${payload.repo.short_sha})`);
} catch (err) {
  console.warn(`[build-ai-status] Could not write ai-status.json (${err && err.message ? err.message : err}) — continuing without it.`);
}
