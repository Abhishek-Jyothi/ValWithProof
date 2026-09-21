/* ─────────────────────────────────────────────────────────────────────────
   Verify that the three features are byte-for-byte what they were.

   The promise this product makes is that nothing inside features/ has been
   modified. A promise is worth more when it can be checked, so this walks
   every vendored file, hashes it, and compares against the manifest written
   when the features were copied in.

     node scripts/verify.js                 check against docs/features.sha256
     node scripts/verify.js --write         regenerate the manifest

   node_modules, .git, __pycache__, venv and build output are excluded — they
   are generated on your machine and are expected to differ.
   ───────────────────────────────────────────────────────────────────────── */

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FEATURES = join(ROOT, 'features');
const MANIFEST = join(ROOT, 'docs', 'features.sha256');

const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', 'venv', '.venv', 'dist', '.vercel', '.impeccable', 'export']);

function* walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      yield* walk(full);
    } else if (st.isFile()) {
      yield full;
    }
  }
}

function hashOf(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function build() {
  const rows = [];
  for (const file of walk(FEATURES)) {
    rows.push(`${hashOf(file)}  ${relative(FEATURES, file).split(sep).join('/')}`);
  }
  return rows;
}

if (!existsSync(FEATURES)) {
  console.error('  features/ is missing.');
  process.exit(1);
}

if (process.argv.includes('--write')) {
  const rows = build();
  mkdirSync(dirname(MANIFEST), { recursive: true });
  writeFileSync(MANIFEST, rows.join('\n') + '\n');
  console.log(`\n  Wrote ${rows.length.toLocaleString()} hashes to docs/features.sha256\n`);
  process.exit(0);
}

if (!existsSync(MANIFEST)) {
  console.error('\n  No manifest. Run: node scripts/verify.js --write\n');
  process.exit(1);
}

const expected = new Map(
  readFileSync(MANIFEST, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf('  ');
      return [line.slice(i + 2), line.slice(0, i)];
    }),
);

const actual = new Map(build().map((line) => {
  const i = line.indexOf('  ');
  return [line.slice(i + 2), line.slice(0, i)];
}));

const changed = [];
const removed = [];
const added = [];

for (const [path, hash] of expected) {
  if (!actual.has(path)) removed.push(path);
  else if (actual.get(path) !== hash) changed.push(path);
}
for (const path of actual.keys()) if (!expected.has(path)) added.push(path);

console.log('\n  ValWithProof — feature integrity');
console.log('  ─────────────────────────────────────────────');
console.log(`  ${expected.size.toLocaleString()} files under features/ checked\n`);

const report = (label, list) => {
  if (!list.length) return;
  console.log(`  ${label} (${list.length})`);
  for (const p of list.slice(0, 40)) console.log(`      ${p}`);
  if (list.length > 40) console.log(`      … and ${list.length - 40} more`);
  console.log('');
};

report('MODIFIED', changed);
report('MISSING', removed);
report('ADDED', added);

if (!changed.length && !removed.length && !added.length) {
  console.log('  ✓ Every feature file is identical to the day it was vendored in.\n');
  process.exit(0);
}

console.log('  ─────────────────────────────────────────────');
console.log('  If you meant to change a feature, re-baseline with:');
console.log('      node scripts/verify.js --write\n');
process.exit(1);
