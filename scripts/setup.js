/* ─────────────────────────────────────────────────────────────────────────
   One-time setup.

   Installs each feature's dependencies where that feature expects them —
   inside its own folder, using its own lockfile. Nothing is hoisted, no
   shared node_modules, no root workspace pulling four dependency trees into
   one resolution. The whole point of this product is that each engine keeps
   running exactly as its authors built it, and that includes how it resolves
   its imports.

     node scripts/setup.js
     node scripts/setup.js --skip-python     if you will install Python deps yourself

   Prototypes and Experts have zero runtime dependencies, so they are already
   ready and appear as skipped rather than installed.
   ───────────────────────────────────────────────────────────────────────── */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const F = (...p) => join(ROOT, 'features', ...p);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const skipPython = process.argv.includes('--skip-python');

const STEPS = [
  {
    name: 'Reports — Python engine',
    cwd: F('reports'),
    cmd: python,
    args: ['-m', 'pip', 'install', '-r', 'requirements.txt'],
    skip: () => (skipPython ? '--skip-python was passed' : null),
    note: 'FastAPI, NumPy, pandas and the PDF builder.',
  },
  {
    name: 'Reports — UI',
    cwd: F('reports', 'frontend'),
    cmd: npm,
    args: ['install'],
    skip: () => (existsSync(join(F('reports', 'frontend'), 'node_modules')) ? 'already installed' : null),
  },
  {
    name: 'APIs — server + UI',
    cwd: F('apis'),
    cmd: npm,
    args: ['install'],
    skip: () => (existsSync(join(F('apis'), 'node_modules')) ? 'already installed' : null),
    note: 'npm workspaces: packages/shared, server and web together.',
  },
  {
    name: 'APIs — shared wire types',
    cwd: F('apis'),
    cmd: npm,
    args: ['run', 'build:shared'],
    note: 'Both the API server and its UI import @vwp/shared from dist/, so it is compiled before either can boot.',
  },
  {
    name: 'Prototypes',
    cwd: F('prototypes'),
    skip: () => 'zero dependencies — nothing to install',
  },
  {
    name: 'Experts',
    cwd: F('experts'),
    skip: () => 'zero dependencies — nothing to install',
  },
];

console.log('\n  ValWithProof — setup');
console.log('  ─────────────────────────────────────────────\n');

let failures = 0;

for (const step of STEPS) {
  if (!existsSync(step.cwd)) {
    console.log(`  ✗ ${step.name}\n      ${step.cwd} is missing\n`);
    failures++;
    continue;
  }

  const reason = step.skip?.();
  if (reason) {
    console.log(`  · ${step.name}\n      ${reason}\n`);
    continue;
  }

  console.log(`  → ${step.name}`);
  if (step.note) console.log(`      ${step.note}`);
  const result = spawnSync(step.cmd, step.args, {
    cwd: step.cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status === 0) {
    console.log(`  ✓ ${step.name}\n`);
  } else {
    failures++;
    const missing = result.error?.code === 'ENOENT';
    console.log(`  ✗ ${step.name}`);
    console.log(`      ${missing ? `${step.cmd} is not on PATH` : `exited with code ${result.status}`}\n`);
  }
}

console.log('  ─────────────────────────────────────────────');
if (failures === 0) {
  console.log('  Ready.  npm start   then open http://localhost:8080\n');
} else {
  console.log(`  ${failures} step(s) did not complete.`);
  console.log('  The gateway still starts — the app shell reports which feature');
  console.log('  is missing what, so you can fix one at a time.\n');
}

/* One note that is worth more than a green checkmark. */
if (!existsSync(join(F('reports'), 'data', 'cache'))) {
  console.log('  Note: features/reports/data/cache is absent, so the Reports engine');
  console.log('  boots without its search index and says so on /api/health. Everything');
  console.log('  else works. See features/reports/README.md for how to build or fetch it.\n');
}

process.exit(failures ? 1 : 0);
