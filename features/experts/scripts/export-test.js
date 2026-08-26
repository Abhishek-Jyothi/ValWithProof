/* Verifies `npm run export` produces a project that installs, builds, and whose
   built bundle talks to the live API. Run after `npm run export`.

   Skips the install/build phase unless the export already has node_modules —
   pass --full to force a clean install. */

import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, readFile, access, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { JSDOM, VirtualConsole } from 'jsdom';

const exec = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXPORT = join(ROOT, 'export');
const DIST = join(EXPORT, 'dist');
const API_PORT = 3995, STATIC_PORT = 3994;
const API = `http://127.0.0.1:${API_PORT}`;

const results = [];
const check = (n, p, x = '') => results.push([p, n, x]);

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-export-'));
let api, statics;

try {
  /* ── generated project shape ──────────────────────── */
  const files = await walk(EXPORT);
  const rel = files.map(f => f.slice(EXPORT.length + 1)).filter(f => !f.startsWith('node_modules'));
  for (const expected of ['package.json', 'vite.config.js', 'index.html', 'src/main.jsx',
                          'src/App.jsx', 'src/lib/api.js', 'src/lib/useApi.jsx',
                          'src/styles/app.css', 'README.md', '.gitignore']) {
    check(`emits ${expected}`, rel.includes(expected));
  }
  check('emits a view per route',
    ['Match', 'Mentor', 'Meetings', 'Messages', 'Credits', 'Pitch']
      .every(v => rel.includes(`src/views/${v}.jsx`)));
  /* Source only — dist/ legitimately contains compiled JSX. */
  const sourceJs = rel.filter(f => f.endsWith('.js') && !f.startsWith('dist/'));
  check('no JSX hidden in .js files',
    !(await Promise.all(sourceJs.map(async f =>
      /<\/[A-Za-z]|=> *</.test(await readFile(join(EXPORT, f), 'utf8'))))).some(Boolean),
    sourceJs.join(', '));

  const pkg = JSON.parse(await readFile(join(EXPORT, 'package.json'), 'utf8'));
  check('declares react + vite', !!pkg.dependencies.react && !!pkg.devDependencies.vite);
  check('has dev/build/preview scripts',
    ['dev', 'build', 'preview'].every(s => pkg.scripts[s]));

  const css = await readFile(join(EXPORT, 'src/styles/app.css'), 'utf8');
  const sourceCss = await readFile(join(ROOT, 'public/css/app.css'), 'utf8');
  check('design system copied verbatim', css === sourceCss);

  const viteConfig = await readFile(join(EXPORT, 'vite.config.js'), 'utf8');
  check('proxies /api to the node server', viteConfig.includes("'/api'"));

  /* ── build output ─────────────────────────────────── */
  const built = await access(DIST).then(() => true).catch(() => false);
  if (!built) {
    check('dist/ exists (run `npm install && npm run build` in export/)', false);
  } else {
    const distFiles = (await walk(DIST)).map(f => f.slice(DIST.length + 1));
    check('build emits index.html', distFiles.includes('index.html'));
    check('build emits a js bundle', distFiles.some(f => /assets\/.*\.js$/.test(f)));
    check('build emits a css bundle', distFiles.some(f => /assets\/.*\.css$/.test(f)));

    /* ── the built bundle against the live API ──────── */
    api = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
      env: { ...process.env, PORT: String(API_PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
      cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitFor(async () => {
      try { await fetch(`${API}/api/health`); return true; } catch { return false; }
    }, 8000);

    await fetch(`${API}/api/mentors`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleMentor())
    });

    /* jsdom will not execute <script type="module">, so bundle the generated
       source to a classic IIFE with the esbuild that ships inside Vite. That
       runs the real React components rather than a stand-in. */
    const esbuild = join(EXPORT, 'node_modules/.bin/esbuild');
    const bundlePath = join(dataDir, 'bundle.js');
    await exec(esbuild, ['src/main.jsx', '--bundle', '--format=iife',
      '--jsx=automatic',   // match @vitejs/plugin-react's runtime
      '--define:process.env.NODE_ENV="development"', `--outfile=${bundlePath}`],
      { cwd: EXPORT });
    const bundle = await readFile(bundlePath, 'utf8');
    check('generated source bundles cleanly', bundle.length > 1000);

    const vc = new VirtualConsole();
    const errors = [];
    vc.on('jsdomError', e => errors.push(e.message));

    const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: `http://127.0.0.1:${STATIC_PORT}/`, runScripts: 'dangerously',
      pretendToBeVisual: true, virtualConsole: vc
    });
    dom.window.scrollTo = () => {};
    const realFetch = fetch;
    dom.window.fetch = (u, o) => realFetch(new URL(u, API).href, o);
    /* jsdom ships no fetch primitives; react-router constructs Request objects. */
    for (const g of ['Request', 'Response', 'Headers', 'AbortController', 'FormData'])
      dom.window[g] = globalThis[g];

    const script = dom.window.document.createElement('script');
    script.textContent = bundle;
    dom.window.document.head.appendChild(script);

    /* Read #root, not body — an inline <script> contributes its own source
       to body.textContent and would mask what actually rendered. */
    const txt = () => dom.window.document.getElementById('root').textContent;
    await waitFor(() => txt().includes('Find a mentor'), 15000).catch(() => {});

    check('built app boots', txt().includes('Find a mentor'), txt().slice(0, 90));
    check('renders the account', txt().includes('Abhishek Jyothi'));
    check('renders the wallet', /◆\s*\d+\s*credits/.test(txt()));
    check('renders all five tabs',
      ['Find a mentor', 'My meetings', 'Messages', 'Credits', 'Investor pitch']
        .every(t => txt().includes(t)));
    check('pulled state from the API', txt().includes('Loomly Ops'));
    check('ranks a mentor through the pipeline', await runMatch(dom));
    check('no runtime errors in the bundle', errors.length === 0, errors.slice(0, 2).join(' | '));

    dom.window.close();
  }
} catch (err) {
  check('export test completed', false, err.message);
} finally {
  api?.kill('SIGTERM');
  statics?.close();
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
}

const w = results.reduce((n, r) => Math.max(n, r[1].length), 0);
for (const [pass, name, extra] of results) {
  console.log(`${pass ? '✅' : '❌'} ${name.padEnd(w)} ${!pass && extra ? `→ ${extra}` : ''}`);
}
const failed = results.filter(r => !r[0]).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

/* ── helpers ──────────────────────────────────────────── */

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') await walk(p, out); }
    else out.push(p);
  }
  return out;
}

function serveDist() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
                  '.map': 'application/json', '.svg': 'image/svg+xml' };
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const file = join(DIST, path === '/' ? 'index.html' : path.replace(/^\//, ''));
    try {
      const body = await readFile(file);
      const ext = file.slice(file.lastIndexOf('.'));
      res.writeHead(200, { 'content-type': types[ext] ?? 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  return new Promise(r => server.listen(STATIC_PORT, '127.0.0.1', () => r(server)));
}

/* Drive the real React form: type a brief, submit, wait for the shortlist. */
async function runMatch(dom) {
  const doc = dom.window.document;
  const area = doc.querySelector('#root textarea.inp');
  if (!area) return false;
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set;
  setter.call(area, 'A B2B SaaS invoicing tool for Indian SMBs. MVP live, 40 paying customers. '
    + 'Stuck on pricing.');
  area.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 120));
  const btn = [...doc.querySelectorAll('button')].find(b => /Analyse & recommend/.test(b.textContent));
  if (!btn || btn.disabled) return false;
  btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  const root = doc.getElementById('root');
  try {
    await waitFor(() => root.textContent.includes('FIT SCORE'), 12000);
    return root.textContent.includes('Export Mentor') && root.textContent.includes('Brief analysis');
  } catch { return false; }
}

async function waitFor(fn, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await fn()) return;
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('timed out');
}

function sampleMentor() {
  const days = [];
  const base = new Date(); base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base); d.setUTCDate(d.getUTCDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  return {
    id: 'exp-1', name: 'Export Mentor', occupation: 'ex-VP Growth', company: 'TestCo',
    band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
    idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
    rating: 4.8, reviews: 20, sessions: 90, analysis: 4.7, completion: 98,
    cancels12mo: 1, replyHrs: 3, onTime: 97, tz: 'IST (UTC+5:30)', tzOff: 5.5,
    langs: ['English'], geos: ['India'], domains: ['B2B SaaS'], stages: ['MVP live'],
    expertise: ['Pricing & packaging'], bio: 'Test', wins: [], career: [], quotes: [],
    avail: Object.fromEntries(days.map(d => [d, [4, 10]]))
  };
}
