/* ─────────────────────────────────────────────────────────────
   React + Vite project generator.

     npm run export              → ./export
     npm run export -- --out ../vwp-react --force

   Emits a complete, runnable Vite app: package.json, vite.config.js with a
   dev proxy back to this server, an API client, hooks, and a component per
   view. The generated project talks to the same node:http API — the exporter
   moves the interface to React, not the business logic.
   ───────────────────────────────────────────────────────────── */

import { mkdir, writeFile, rm, readFile, readdir, stat } from 'node:fs/promises';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, EXPORT_DIR } from '../server/config.js';

const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), 'react-template');

const args = process.argv.slice(2);
const flag = name => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1]?.startsWith('--') ? true : args[i + 1] ?? true) : false;
};

const outDir = typeof flag('out') === 'string' ? join(process.cwd(), flag('out')) : EXPORT_DIR;
const force = !!flag('force');

/* ── guard ────────────────────────────────────────────────── */

let existing = [];
try { existing = await readdir(outDir); } catch { /* fresh */ }
if (existing.length && !force) {
  console.error(`✗ ${relative(ROOT, outDir) || outDir} is not empty.`);
  console.error('  Re-run with --force to overwrite it.');
  process.exit(1);
}
if (existing.length) await rm(outDir, { recursive: true, force: true });

/* ── copy the template tree ───────────────────────────────── */

const written = [];

async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    /* `_` prefix dodges npm/git tooling that would otherwise claim these
       files inside our own repo (dotfiles, package.json). */
    const name = entry.name.startsWith('_') ? entry.name.slice(1) : entry.name;
    const dest = join(to, name);
    if (entry.isDirectory()) await copyTree(src, dest);
    else {
      await writeFile(dest, await readFile(src, 'utf8'), 'utf8');
      written.push(relative(outDir, dest));
    }
  }
}

await copyTree(TEMPLATE_DIR, outDir);

/* ── carry the design system across verbatim ──────────────── */

const css = await readFile(join(ROOT, 'public/css/app.css'), 'utf8');
await mkdir(join(outDir, 'src/styles'), { recursive: true });
await writeFile(join(outDir, 'src/styles/app.css'), css, 'utf8');
written.push('src/styles/app.css');

/* ── report ───────────────────────────────────────────────── */

const totalBytes = (await Promise.all(
  written.map(f => stat(join(outDir, f)).then(s => s.size))
)).reduce((a, b) => a + b, 0);

const where = relative(ROOT, outDir) || outDir;
console.log(`
✓ React + Vite project generated

  location   ${where}/
  files      ${written.length}
  size       ${(totalBytes / 1024).toFixed(1)} KB

  next:
    cd ${where}
    npm install
    npm run dev        # proxies /api to http://127.0.0.1:3000

  keep the ValwithProof server running so the API is reachable:
    npm start          # from ${relative(process.cwd(), ROOT) || '.'}
`.trim());

written.sort().forEach(f => console.log(`    ${f}`));
