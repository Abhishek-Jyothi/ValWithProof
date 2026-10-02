/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the production build.

   Three portals are single self-contained documents that compile their own
   JSX in the browser, with `@babel/standalone` loaded ahead of them. That is a
   genuinely good way to author them: one file, no toolchain, edit and reload.
   It is a bad way to serve them.

   Babel standalone is 2.8 MB. Every visit to the mentor portal downloads it,
   parses it, and then uses it to compile 155 KB of JSX — before React renders
   anything. On a laptop that is a few hundred milliseconds of blank screen; on
   a mid-range phone on 4G it is several seconds, and the first thing a mentor
   sees is nothing at all.

   This does that compilation once, here, and writes the result to `dist/`:

     shell/portals/mentor-portal.html   155 KB JSX + a 2.8 MB compiler
     dist/portals/mentor-portal.html    the same page, compiled, no compiler

   The gateway serves `dist/` when it exists and `shell/` when it does not, so
   development is unchanged and production is one command away. Nothing about
   the source documents changes — they stay editable-and-reload, which is the
   property that made them worth writing this way.

   Zero dependencies, like the rest of the gateway: the compiler used here is
   the same `shell/vendor/babel.min.js` the browser would have used, loaded
   into this process. One version of Babel, one set of semantics, no way for
   the built page and the dev page to differ.

     node scripts/build.js            build into dist/
     node scripts/build.js --clean    remove dist/ and stop
     node scripts/build.js --check    build, then verify, and exit non-zero
                                      on any difference that matters
   ───────────────────────────────────────────────────────────────────────── */

import { createContext, runInContext } from 'node:vm';
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
/* Content only — policies.js imports nothing, so pulling the terms in here
   does not drag a storage driver into the build. */
import { termsPage, privacyPage } from '../gateway/policies.js';
import { SITE, INDEXNOW_KEY } from './seo-config.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHELL = join(ROOT, 'shell');
const DIST = join(ROOT, 'dist');
const VENDOR_BABEL = join(SHELL, 'vendor', 'babel.min.js');

const argv = new Set(process.argv.slice(2));
const CLEAN = argv.has('--clean');
const CHECK = argv.has('--check');

const say = (...a) => console.log(' ', ...a);
const kb = (n) => `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;

/* ── the compiler ─────────────────────────────────────────────────────────
   `babel.min.js` is a browser build: it publishes itself as a global rather
   than through module.exports, so require() returns an empty object. Running
   it in a VM context and reading `Babel` off that context is how you use it
   outside a browser — and it keeps the bundle from touching this process's
   own globals, which is worth having for a 2.8 MB file whose only job here is
   to be called once per portal.

   Vendored rather than fetched, and vendored rather than replaced with
   @babel/core, so that the compiler this build uses is byte-for-byte the one
   the browser would have used in development. One version, one set of
   semantics, no way for the built page and the dev page to disagree. */
function loadBabel() {
  if (!existsSync(VENDOR_BABEL)) {
    throw new Error(
      `shell/vendor/babel.min.js is missing — the portals cannot be compiled without it.\n`
      + `    It is vendored deliberately (see the comment in each portal's <head>).`
    );
  }
  const sandbox = { console };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.global = sandbox;
  sandbox.globalThis = sandbox;
  createContext(sandbox);
  runInContext(readFileSync(VENDOR_BABEL, 'utf8'), sandbox, { filename: 'babel.min.js' });

  const babel = sandbox.Babel ?? sandbox.window?.Babel;
  if (typeof babel?.transform !== 'function') {
    throw new Error('shell/vendor/babel.min.js did not define Babel.transform — is it really Babel standalone?');
  }
  return babel;
}

/* Matches the tags this build rewrites. Deliberately narrow: only
   `type="text/babel"` blocks are compiled, and only a script carrying the
   `data-vwp-jsx-compiler` marker is removed. A build that guessed which script
   tags mattered would eventually guess wrong on a page nobody re-tested.

   Attributes after the type are tolerated — `data-presets`, an id, anything.
   The first draft required the tag to be exactly `<script type="text/babel">`
   and a portal written with one extra attribute was silently copied through
   uncompiled, shipping the 2.8 MB compiler to every visitor. `--check` caught
   it, which is the system working; matching it in the first place is the
   system not needing to. */
const BABEL_BLOCK = /<script\s+type="text\/babel"[^>]*>([\s\S]*?)<\/script>/g;
const COMPILER_TAG = /[ \t]*<script[^>]*\sdata-vwp-jsx-compiler[^>]*><\/script>\n?/g;
/* The explanatory comment above that tag is about a dev-only script; once the
   script is gone the comment is describing something that is not there. */
const COMPILER_NOTE = /[ \t]*<!--\s*React, ReactDOM and Babel are served[\s\S]*?-->\n?/g;

function buildPortal(babel, relPath) {
  const src = readFileSync(join(SHELL, relPath), 'utf8');
  const before = Buffer.byteLength(src);

  let blocks = 0;
  let out = src.replace(BABEL_BLOCK, (_whole, code) => {
    blocks += 1;
    const { code: compiled } = babel.transform(code, {
      presets: [['react', { runtime: 'classic' }]],
      /* No source maps and no comments: this is a shipped artifact, the
         source is right there in the repository, and a 155 KB file with a
         500 KB inline source map attached is worse for everyone. */
      comments: false,
      compact: false,
      sourceMaps: false,
    });
    return `<script>\n/* Compiled from JSX by scripts/build.js — edit shell/${relPath}, not this. */\n${compiled}\n</script>`;
  });

  if (!blocks) return { relPath, skipped: 'no JSX block' };

  out = out.replace(COMPILER_NOTE, '').replace(COMPILER_TAG, '');

  const target = join(DIST, relPath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, out);

  return {
    relPath,
    blocks,
    before,
    after: Buffer.byteLength(out),
    /* What the visitor actually stops downloading. The page itself grows a
       little — compiled JSX is more verbose than JSX — and the 2.8 MB compiler
       it no longer needs dwarfs that by two orders of magnitude. */
    saved: statSync(VENDOR_BABEL).size,
  };
}

/**
 * The terms and the privacy policy, as flat files at the output root.
 *
 * The gateway renders these two pages from the same objects, so this is not
 * a second implementation — it is the same function, run at build time, so
 * the static host can answer /terms and /privacy without a request ever
 * reaching the gateway.
 *
 * That matters for one specific reader: a payment provider's compliance
 * crawler. It arrives signed out, does not run JavaScript, and gives up
 * quickly — and the gateway is on a free plan that sleeps, so a proxied
 * policy page would sometimes answer in fifty seconds and be recorded as
 * unreachable. A file on the CDN cannot do that.
 */
function writePolicyPages() {
  for (const [name, render] of [['terms.html', termsPage], ['privacy.html', privacyPage]]) {
    const html = render();
    writeFileSync(join(DIST, name), html);
    say(`${name.padEnd(24)} written  ${kb(html.length)}  · static, no JavaScript`);
  }
}

/**
 * What a crawler is allowed to read, and the four pages worth reading.
 *
 * Written here rather than committed as files for the same reason the policy
 * pages are: they belong to the deploy, and a sitemap listing a page that the
 * build did not produce is worse than no sitemap.
 *
 * Everything behind a sign-in is disallowed — not as a security measure,
 * which it is not, but because a portal in an index is a search result that
 * lands a stranger on somebody's console and reads as a broken product. The
 * four public pages are the whole crawlable surface.
 */
const PUBLIC_PAGES = ['/', '/sign-in', '/terms', '/privacy'];
/* SITE is the www host (see seo-config.js): Vercel 308-redirects the apex to
   www, and Google does not index a URL that redirects — so the canonical,
   sitemap and robots all name www. */
/* Never crawled at all: server routes and machinery, plus the raw file paths
   the clean URLs are rewritten to (/ is /portals/home.html underneath). */
const PRIVATE_PATHS = ['/app', '/f/', '/go/', '/api/', '/portals/', '/index.html'];
/* Crawlable but marked noindex in the page itself. A robots.txt Disallow
   stops the crawler reading the page, so it never sees the noindex — and a
   disallowed URL that is linked from the home page can still be listed as a
   bare link. Letting it be read is what keeps it out. */
const NOINDEX_PAGES = ['/founder', '/mentor', '/admin', '/investor', '/intros', '/meeting'];

/* IndexNow's key file (Bing, Yandex, Seznam, Naver) is written below;
   `npm run seo:ping` announces the sitemap's pages after a deploy. */

function writeCrawlerFiles() {
  const robots = [
    'User-agent: *',
    ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`),
    'Allow: /',
    '',
    `Sitemap: ${SITE}/sitemap.xml`,
    '',
  ].join('\n');
  writeFileSync(join(DIST, 'robots.txt'), robots);
  say(`${'robots.txt'.padEnd(24)} written  ${kb(robots.length)}  · ${PRIVATE_PATHS.length} paths blocked, ${NOINDEX_PAGES.length} marked noindex in-page`);

  /* No lastmod. A date that is really "whenever this was last deployed" tells
     a crawler the terms changed every time a button moved, and one that is
     wrong is worse than one that is absent. */
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_PAGES.map((p) => `  <url><loc>${SITE}${p}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
  writeFileSync(join(DIST, 'sitemap.xml'), sitemap);
  say(`${'sitemap.xml'.padEnd(24)} written  ${kb(sitemap.length)}  · ${PUBLIC_PAGES.length} public pages`);

  writeFileSync(join(DIST, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
}

/* Search Console / Bing Webmaster ownership, from the build environment
   (Vercel → Settings → Environment Variables). Only the home page carries
   them; that is the page both tools check. Unset means nothing is added. */
function injectVerification() {
  const tags = [
    ['google-site-verification', process.env.GOOGLE_SITE_VERIFICATION],
    ['msvalidate.01', process.env.BING_SITE_VERIFICATION],
  ].filter(([, v]) => v && /^[\w-]+$/.test(v.trim()))
    .map(([name, v]) => `<meta name="${name}" content="${v.trim()}">`);
  if (!tags.length) return;
  const file = join(DIST, 'portals', 'home.html');
  const page = readFileSync(file, 'utf8');
  writeFileSync(file, page.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${tags.join('\n')}`));
  say(`${'home.html'.padEnd(24)} + ${tags.length} ownership verification tag(s)`);
}

/** Everything under shell/ that is not a portal is copied as-is. */
function copyStatic() {
  const skip = new Set(['portals']);
  for (const entry of readdirSync(SHELL, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    cpSync(join(SHELL, entry.name), join(DIST, entry.name), { recursive: true });
  }
  /* `vendor/babel.min.js` is the compiler. Nothing in dist/ loads it, and
     shipping 2.8 MB that no page references is the exact waste this script
     exists to remove. React and ReactDOM stay — the compiled pages still need
     those at runtime. */
  const strayBabel = join(DIST, 'vendor', 'babel.min.js');
  if (existsSync(strayBabel)) rmSync(strayBabel);

  /* The app shell is not a CDN document. On Vercel /app is proxied through to
     the gateway on purpose (vercel.json says why), and the front door at / is
     a rewrite to portals/home.html. Rewrites are consulted only after the
     filesystem, so an index.html sitting at the output root wins / outright:
     the shell is served at the front door, its gate finds no session, and it
     replaces / with / for as long as the tab is open. Nothing renders.

     The gateway has its own copy of this document, so dropping it from the
     CDN output costs the deployment nothing and removes the collision. */
  if (process.env.VERCEL) {
    const shellDoc = join(DIST, 'index.html');
    if (existsSync(shellDoc)) {
      rmSync(shellDoc);
      say('index.html               dropped  · the shell is proxied to the gateway');
    }
  }
}

/* ── asset fingerprints ──────────────────────────────────────────────────
   /assets/* is this product's own CSS, JS and images under fixed names, so the
   CDN could only cache them for a few minutes: every visit after that window
   sent a render-blocking revalidation per stylesheet before anything painted,
   which on a phone network is the "buffering" people feel. Every reference in
   the built pages now carries the file's content hash (`?v=<hash>`), and
   vercel.json caches a versioned URL for a year — a changed file is a new URL,
   so a deploy is never hidden behind a stale copy.

   CSS is stamped first (its url() images), then hashed, so a stylesheet's
   version changes when an image it points at does. Pages are stamped last.
   Only references that resolve to a real file are touched, and an existing
   `?v=` is replaced rather than appended to. */
const ASSET_REF = /(["'(=\s])\/assets\/([A-Za-z0-9_\-./]+?\.(?:css|js|svg|png|jpe?g|webp|gif|ico|woff2?))(?:\?v=[A-Za-z0-9]+)?(?=["')\s#])/g;

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

function fingerprintAssets() {
  const assets = join(DIST, 'assets');
  if (!existsSync(assets)) return;
  const hashes = new Map();
  const hashOf = (rel) => {
    if (!hashes.has(rel)) {
      const file = join(assets, rel);
      if (rel.includes('..') || !existsSync(file) || !statSync(file).isFile()) hashes.set(rel, null);
      else hashes.set(rel, createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10));
    }
    return hashes.get(rel);
  };
  const stamp = (text) => text.replace(ASSET_REF, (whole, lead, rel) => {
    const h = hashOf(rel);
    return h ? `${lead}/assets/${rel}?v=${h}` : whole;
  });
  let stamped = 0;
  const files = walk(DIST);
  /* Stylesheets reference images only, never each other, so one pass is enough. */
  for (const f of files.filter((f) => f.startsWith(assets) && f.endsWith('.css'))) {
    const before = readFileSync(f, 'utf8');
    const after = stamp(before);
    if (after !== before) { writeFileSync(f, after); stamped += 1; }
  }
  /* The app shell (dist/index.html) is NOT stamped. On production it is
     served by the gateway on Render while /assets comes from Vercel, and the
     two deploy separately: a shell that went live first would ask Vercel for
     ?v=<new> while Vercel still held the old bytes, and the browser would keep
     that mismatch for a year. It relies on stale-while-revalidate instead. */
  const appShell = join(DIST, 'index.html');
  for (const f of files.filter((f) => f.endsWith('.html') && f !== appShell)) {
    const before = readFileSync(f, 'utf8');
    const after = stamp(before);
    if (after !== before) { writeFileSync(f, after); stamped += 1; }
  }
  say(`${'asset fingerprints'.padEnd(24)} ${stamped} file(s) stamped · versioned URLs cache for a year`);
}

function main() {
  if (CLEAN) {
    if (existsSync(DIST)) { rmSync(DIST, { recursive: true, force: true }); say('removed dist/'); }
    else say('dist/ was not there');
    return;
  }

  console.log('\n  ValWithProof — build\n  ─────────────────────────────────────────────');

  const babel = loadBabel();
  if (existsSync(DIST)) rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  copyStatic();
  writePolicyPages();
  writeCrawlerFiles();

  const portalDir = join(SHELL, 'portals');
  const portals = existsSync(portalDir)
    ? readdirSync(portalDir).filter((f) => f.endsWith('.html'))
    : [];

  let compiled = 0;
  for (const file of portals) {
    const rel = join('portals', file);
    const result = buildPortal(babel, rel);
    if (result.skipped) {
      /* A portal with no JSX is copied through rather than dropped — the
         sign-in page and the founder auth page are plain HTML and are just as
         much a part of the product. */
      mkdirSync(dirname(join(DIST, rel)), { recursive: true });
      cpSync(join(SHELL, rel), join(DIST, rel));
      say(`${file.padEnd(24)} copied  (${result.skipped})`);
      continue;
    }
    compiled += 1;
    say(`${file.padEnd(24)} compiled  ${kb(result.before)} → ${kb(result.after)}  `
      + `· drops ${kb(result.saved)} of compiler from every page load`);
  }
  injectVerification();
  fingerprintAssets();

  console.log('  ─────────────────────────────────────────────');
  say(`${compiled} portal${compiled === 1 ? '' : 's'} compiled into dist/`);
  say('The gateway serves dist/ when it exists. Remove it, or run');
  say('`npm run build:clean`, to go back to compiling in the browser.\n');

  if (CHECK) verify();
}

/* ── --check ──────────────────────────────────────────────────────────────
   A build that silently produced a broken page would be worse than no build
   at all: the source still works, so nothing local would ever show it. These
   are the three things that can actually go wrong. */
function verify() {
  const problems = [];
  const portalDir = join(DIST, 'portals');
  for (const file of readdirSync(portalDir).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(join(portalDir, file), 'utf8');
    if (/type="text\/babel"/.test(html)) problems.push(`${file}: still has an uncompiled JSX block`);
    if (/data-vwp-jsx-compiler/.test(html)) problems.push(`${file}: still loads the JSX compiler`);

    /* The next two only apply to the React portals. sign-in.html and
       founder-auth.html are plain HTML with a little vanilla script — they are
       just as much part of the product, they have no #root and no React, and
       asserting otherwise would fail the build for a page that is correct. A
       page is a React page here if it loads React, which is a fact about the
       file rather than a list of filenames to keep in step. */
    if (!/vendor\/react\.min\.js/.test(html)) continue;
    /* A compiled page that lost its mount point renders blank, and blank is
       the failure mode that gets shipped because nothing throws. */
    if (!/id="root"/.test(html)) problems.push(`${file}: loads React but has no #root to mount into`);
    if (!/ReactDOM/.test(html)) problems.push(`${file}: loads React but never calls ReactDOM`);
  }
  if (existsSync(join(DIST, 'vendor', 'babel.min.js'))) problems.push('dist/vendor still ships babel.min.js');

  if (problems.length) {
    console.log('  CHECK FAILED');
    for (const p of problems) console.log(`    ✗ ${p}`);
    process.exitCode = 1;
    return;
  }
  say('check passed — no compiler shipped, every portal has a root and React\n');
}

try {
  main();
} catch (err) {
  console.error(`\n  Build failed: ${err.message}\n`);
  process.exitCode = 1;
}
