import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

test('heading audit excludes the journal export documents embedded in scripts', () => {
  const report = JSON.parse(execFileSync(process.execPath, [
    new URL('../scripts/audit-ecosystem.mjs', import.meta.url).pathname, '--json'
  ], { encoding: 'utf8' }));
  for (const name of ['journal-vault.html', 'journal-vault-viewer.html', 'sanityhub.html']) {
    const page = report.pages.find(page => page.page === name);
    assert.ok(page, `${name} was audited`);
    assert.equal(page.h1, 1, `${name} has one page heading; its print heading is separate`);
    assert.equal(report.issues.some(issue => issue.path === name && issue.rule === 'heading-structure'), false);
  }
});

test('journal, hub and cosmic-connect pages have one title and one h1', () => {
  const pages = ['journal-vault.html', 'journal-vault-viewer.html', 'sanityhub.html', 'cosmic-connect.html'];
  for (const name of pages) {
    const html = readFileSync(new URL('../' + name, import.meta.url), 'utf8');
    assert.equal((html.match(/<title\b/gi) || []).length, 1, `${name} title count`);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, `${name} h1 count`);
  }
  for (const name of ['journal-vault.html', 'journal-vault-viewer.html', 'sanityhub.html']) {
    const html = readFileSync(new URL('../' + name, import.meta.url), 'utf8');
    assert.match(html, /win\.document\.title\s*=/, `${name} print window still gets a title`);
  }
  const sky = readFileSync(new URL('../cosmic-connect.html', import.meta.url), 'utf8');
  assert.match(sky, /<desc id="cc-sky-title">/);
});
