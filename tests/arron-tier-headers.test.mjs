import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyModelTier, buildTierHeaders } from '../netlify/lib/ai-relay.js';

// X-PS-Model-Tier — the machine-readable form of the tier the front end
// already shows in plain words ("Answered via a free backup model").
// No content, identifiers or keys — just the tier name.

test('primary labs classify as primary', () => {
  for (const p of ['gpt', 'claude', 'gemini', 'grok', 'council', 'GPT', 'Claude']) {
    assert.equal(classifyModelTier(p), 'primary', p);
  }
});

test('free spares classify as spare (model id, spare: prefix, openrouter)', () => {
  assert.equal(classifyModelTier('google/gemma-4-31b-it:free'), 'spare');
  assert.equal(classifyModelTier('google/gemma-4-26b-a4b-it:free'), 'spare');
  assert.equal(classifyModelTier('spare:gemma'), 'spare');
  assert.equal(classifyModelTier('spare:gemma-small'), 'spare');
  assert.equal(classifyModelTier('openrouter'), 'spare');
});

test('no AI answering classifies as local (never primary)', () => {
  assert.equal(classifyModelTier('none'), 'local');
  assert.equal(classifyModelTier(''), 'local');
  assert.equal(classifyModelTier(), 'local');
  assert.equal(classifyModelTier('local-fallback'), 'local');
  assert.equal(classifyModelTier('local'), 'local');
});

test('buildTierHeaders returns only the tier header', () => {
  assert.deepEqual(buildTierHeaders('gemini'), { 'X-PS-Model-Tier': 'primary' });
  assert.deepEqual(buildTierHeaders('spare:gemma'), { 'X-PS-Model-Tier': 'spare' });
  assert.deepEqual(buildTierHeaders('none'), { 'X-PS-Model-Tier': 'local' });
  assert.deepEqual(buildTierHeaders(), { 'X-PS-Model-Tier': 'local' });
});
