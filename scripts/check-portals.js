/* ─────────────────────────────────────────────────────────────────────────
   Do the portals still parse?

   Three of this product's surfaces — the mentor console, the admin console
   and the meeting room — are single HTML documents holding JSX that Babel
   compiles in the browser at load time. That is a deliberate trade: no build
   step, no bundler, no toolchain to keep alive, and every one of them can be
   opened straight off disk.

   The cost is that a syntax error is invisible until somebody opens the page.
   Not a red line in an editor, not a failing build — a blank screen and a
   message in a console nobody has open. On a mentor portal that is a mentor
   who cannot see their bookings.

   So this compiles each `<script type="text/babel">` block with the SAME
   Babel that ships in `shell/vendor/`, which is what the browser will use.
   Not a similar version installed from npm — this product has no
   dependencies and is not about to acquire one to check its own syntax.

     npm run test:portals

   Exits non-zero if anything fails to compile.
   ───────────────────────────────────────────────────────────────────────── */

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = join(ROOT, 'shell', 'vendor', 'babel.min.js');

/* Every document that hands JSX to the browser. Add one here when you add one
   there — a page nobody checks is the page that breaks. */
const PAGES = [
  'shell/index.html',
  'shell/portals/home.html',
  'shell/portals/sign-in.html',
  'shell/portals/founder-auth.html',
  'shell/portals/mentor-portal.html',
  'shell/portals/admin-portal.html',
  'shell/portals/investor-portal.html',
  'shell/portals/meeting-room.html',
];

if (!existsSync(VENDOR)) {
  console.log(`\n  Cannot find ${relative(ROOT, VENDOR)}.`);
  console.log('  That file is what the portals load in the browser; without it');
  console.log('  this check would be testing a different compiler.\n');
  process.exit(1);
}

/* Babel standalone is a UMD bundle. Given no module system and no window it
   assigns to `this`, so it is evaluated with an object as `this` and the
   exports are read back off it. */
const sandbox = {};
try {
  const fn = new Function(readFileSync(VENDOR, 'utf8'));
  fn.call(sandbox);
} catch (err) {
  console.log(`\n  The vendored Babel would not evaluate: ${err.message}\n`);
  process.exit(1);
}
const Babel = sandbox.Babel || globalThis.Babel;
if (!Babel?.transform) {
  console.log('\n  The vendored Babel loaded but exposed no transform().\n');
  process.exit(1);
}

const BLOCK = /<script[^>]*type=["']text\/babel["'][^>]*>([\s\S]*?)<\/script>/g;

/* Which line of the FILE a block starts on, so an error points at somewhere a
   person can actually navigate to rather than at line 12 of "block 1". */
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

let checked = 0;
let blocks = 0;
const failures = [];

console.log('\n  Portal syntax\n  ─────────────────────────────────────────────');

for (const rel of PAGES) {
  const file = join(ROOT, rel);
  if (!existsSync(file)) {
    /* Not a failure. The list above is the set of pages this product may
       have, and a build that has not added one yet is a build, not a bug. */
    console.log(`  ·  ${rel}  (not present)`);
    continue;
  }
  const html = readFileSync(file, 'utf8');
  let m;
  let n = 0;
  let bad = 0;
  BLOCK.lastIndex = 0;
  while ((m = BLOCK.exec(html))) {
    n += 1;
    blocks += 1;
    const startLine = lineAt(html, m.index + m[0].indexOf('>') + 1);
    try {
      Babel.transform(m[1], { presets: ['react'], filename: `${rel}#${n}` });
    } catch (err) {
      bad += 1;
      const first = String(err.message).split('\n')[0];
      /* Babel reports a line within the block; add the block's offset so the
         number matches the file. */
      const inBlock = /\((\d+):(\d+)\)/.exec(first);
      const where = inBlock
        ? `${rel}:${startLine + Number(inBlock[1]) - 1}:${inBlock[2]}`
        : `${rel} (block ${n})`;
      failures.push(`${where}  ${first}`);
    }
  }
  checked += 1;
  console.log(`  ${bad ? '✗' : '✓'}  ${rel}  —  ${n} block${n === 1 ? '' : 's'}`);
}

console.log('  ─────────────────────────────────────────────');
if (failures.length) {
  console.log(`  ${blocks} block(s) across ${checked} page(s), ${failures.length} FAILED\n`);
  for (const f of failures) console.log(`    ✗ ${f}`);
  console.log('');
  process.exit(1);
}
console.log(`  ${blocks} block(s) across ${checked} page(s) compile.\n`);
