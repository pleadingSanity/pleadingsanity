const fs = require('fs');
const path = require('path');
console.log('Sanctuary Pre-Build Integrity Guard running...');
const arronPath = path.join(__dirname, '../arron-knowledge.json');
if (!fs.existsSync(arronPath)) { console.error('FATAL: arron-knowledge.json missing'); process.exit(1); }
const content = fs.readFileSync(arronPath, 'utf8');
if (content.includes('PLACEHOLDER') || content.trim().length < 100) { console.error('FATAL: arron-knowledge.json contains placeholder or is truncated'); process.exit(1); }
let parsed;
try { parsed = JSON.parse(content); } catch (e) { console.error('FATAL: arron-knowledge.json invalid JSON:', e.message); process.exit(1); }
// 9 Dec 2026 regression guard: the "Daily Guardian" timestamp commits (a0e8da2, 544eeb5)
// rewrote the full 45-key soul file with a 4-key stub, which this gate let through and
// broke /api/arron/health in production. The last two known-good versions are 39 keys /
// ~44.5 KB and 45 keys / ~53 KB, so anything below this is a truncation, not an edit.
const keyCount = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? Object.keys(parsed).length : 0;
if (keyCount < 35 || content.length < 30000) {
  console.error('FATAL: arron-knowledge.json looks truncated (' + keyCount + ' keys, ' + content.length + ' chars). Known-good is 35+ keys / 30KB+. Restore from git history (commit 8345b7a or 6c0e17e) instead of editing the stub.');
  process.exit(1);
}
const { execSync } = require('child_process');
console.log('arron-knowledge.json validated.');
console.log('Build safety checks passed.');
require('./materialize-binary-assets.cjs');
