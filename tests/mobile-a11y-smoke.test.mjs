import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

// Exact UK crisis numbers required by AI_LAW_OF_GOOD.md Rule 10
const REQUIRED_CRISIS_TOKENS = [
  '999',
  '116 123',
  '85258',
  '111',
  '0800 1111',
  '0808 2000 247',
  'findahelpline.com',
];

function collectHtmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(full);
    }
  }
  return files;
}

// NOTE (verified 11 Dec 2026): this repo is served from its root — there is no public/ dir.
const candidateDirs = ['.'].map((d) => path.join(ROOT, d));
const htmlFiles = Array.from(
  new Set(candidateDirs.flatMap((d) => collectHtmlFiles(d)))
).filter((f) => !f.includes(`${path.sep}tests${path.sep}`));

test('At least one HTML page exists in repository', () => {
  assert.ok(htmlFiles.length > 0, 'Expected HTML files in repo root');
});

for (const filePath of htmlFiles) {
  const rel = path.relative(ROOT, filePath);
  const html = fs.readFileSync(filePath, 'utf8');

  test(`[${rel}] includes mobile viewport meta tag without disabling zoom`, () => {
    const viewportMatch = html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i);
    assert.ok(viewportMatch, `${rel} is missing <meta name="viewport">`);
    const tag = viewportMatch[0];
    assert.match(tag, /width=device-width/i, `${rel} viewport must set width=device-width`);
    assert.doesNotMatch(
      tag,
      /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i,
      `${rel} must not block pinch-to-zoom (WCAG 1.4.4)`
    );
  });

  test(`[${rel}] declares UK English language attribute on <html>`, () => {
    assert.match(
      html,
      /<html[^>]+lang=["']en(-GB)?["']/i,
      `${rel} <html> tag should declare lang="en-GB" or lang="en"`
    );
  });

  test(`[${rel}] contains all required UK crisis numbers in footer`, () => {
    // Crisis help lives in a <footer> on most pages, but several pages carry it
    // in a <div class="ps-crisis-footer"> / .crisis-strip / [aria-label="Crisis
    // and emergency help"] instead (verified 11 Dec 2026). Union both.
    const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/gi) || [];
    const divMatch = html.match(/<(?:div|section)[^>]*(?:ps-crisis-footer|crisis-strip|aria-label=["']Crisis and emergency help["'])[^>]*>[\s\S]*?<\/(?:div|section)>/gi) || [];
    assert.ok(footerMatch.length > 0 || divMatch.length > 0, `${rel} is missing a crisis footer`);
    const footerHtml = [...footerMatch, ...divMatch].join('\n');
    for (const token of REQUIRED_CRISIS_TOKENS) {
      assert.ok(
        footerHtml.includes(token),
        `${rel} footer is missing required crisis token: "${token}"`
      );
    }
  });

  test(`[${rel}] does not duplicate the crisis numbers as a large top block`, () => {
    // crisis.html IS the crisis page — its header crisis block is intentional.
    if (rel === 'crisis.html') return;
    const headerMatch = html.match(/<header[\s\S]*?<\/header>/i);
    if (headerMatch) {
      assert.doesNotMatch(
        headerMatch[0],
        /116 123[\s\S]*85258[\s\S]*0808 2000 247/,
        `${rel} must keep the full crisis block in the bottom footer, not duplicated in <header>`
      );
    }
  });

  test(`[${rel}] avoids hardcoded fixed widths wider than 360px in inline styles`, () => {
    const inlineWidths = [...html.matchAll(/style=["'][^"']*(?<![\w-])width\s*:\s*(\d+)px/gi)];
    for (const match of inlineWidths) {
      const px = Number(match[1]);
      assert.ok(
        px <= 360,
        `${rel} has inline fixed width:${px}px which overflows a 360px mobile screen`
      );
    }
  });

  test(`[${rel}] has a <main> landmark and non-empty <title>`, () => {
    assert.ok(
      /<main\b/i.test(html) || /role=["']main["']/i.test(html),
      `${rel} should include a <main> landmark (or role="main")`
    );
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(titleMatch && titleMatch[1].trim().length > 0, `${rel} must have a non-empty <title>`);
  });
}

test('mobile-a11y-polish.css enforces prefers-reduced-motion and 360px overflow guard', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile-a11y-polish.css');
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, 'utf8');
    assert.match(css, /prefers-reduced-motion:\s*reduce/i);
    assert.match(css, /overflow-x:\s*hidden/i);
  }
});
