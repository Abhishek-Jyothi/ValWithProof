/* ─────────────────────────────────────────────────────────────────────────
   The page must hold still.

   Reported Oct 2026 as "the website refreshes itself every few seconds".
   Nothing called location.reload(); the page was being REBUILT under the
   person reading it — background polls that tore down and re-created whole
   views (and replayed their entrance animation each time), and a feature
   frame that was re-pointed, i.e. reloaded, whenever one /api/health poll
   failed.

   This boots a real gateway, signs a founder and a mentor in, leaves each
   page alone for a while and counts:
     · navigations of the top document and of the feature frame
     · element nodes REMOVED from the visible page (a rebuild removes
       hundreds; a quiet page removes ~none)
     · /api requests per minute

     node scripts/ui-stability-test.js            (WATCH_MS=40000 default)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readyMentor } from './mentor-ready.js';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const PORT = Number(process.env.PORT || 8191);
const BASE = `http://127.0.0.1:${PORT}`;
const WATCH_MS = Number(process.env.WATCH_MS || 40000);
const ADMIN_USER = '000001';
const ADMIN_PASSWORD = 'stability-admin-pw-1';

let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  console.log('\n  Playwright is not installed — skipping the browser test.\n');
  process.exit(0);
}

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}${detail ? `  (${detail})` : ''}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-stable-')),
    VWP_STORE: 'json',
    GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
    VWP_ADMIN_USER: ADMIN_USER, VWP_ADMIN_PASSWORD: ADMIN_PASSWORD, VWP_ADMIN_ACCOUNTS: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });

async function waitForBoot(ms = 40000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok && (await r.json()).modules?.find((m) => m.id === 'experts')?.up) return true;
    } catch { /* not yet */ }
    await sleep(300);
  }
  return false;
}

/* Counts element removals in every frame of the page, re-armed on each
   frame load so a reloaded frame is counted from zero rather than lost. */
const PROBE = `(() => {
  if (window.__vwpProbe) return;
  window.__vwpProbe = { removed: 0 };
  const arm = () => new MutationObserver((list) => {
    for (const m of list) for (const n of m.removedNodes) {
      if (n.nodeType === 1) window.__vwpProbe.removed += 1 + n.querySelectorAll('*').length;
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.documentElement) arm(); else addEventListener('DOMContentLoaded', arm);
})();`;

async function watch(page, label) {
  const nav = { top: 0, frames: 0 };
  let api = 0;
  const onNav = (f) => { if (f === page.mainFrame()) nav.top += 1; else nav.frames += 1; };
  const seen = {}; const onReq = (r) => { if (/\/api\//.test(r.url()) && !/\/api\/live/.test(r.url())) { api += 1; const k = new URL(r.url()).pathname.replace(/[a-z0-9]{12,}/gi, ':id'); seen[k] = (seen[k] || 0) + 1; } };
  /* Settle first: the first seconds of a page are allowed to build it. */
  await sleep(6000);
  for (const f of page.frames()) {
    await f.evaluate(PROBE).catch(() => {});
    await f.evaluate(() => { window.__vwpProbe.removed = 0; }).catch(() => {});
  }
  page.on('framenavigated', onNav);
  page.on('request', onReq);
  await sleep(WATCH_MS);
  page.off('framenavigated', onNav);
  page.off('request', onReq);
  let removed = 0;
  for (const f of page.frames()) {
    removed += await f.evaluate(() => window.__vwpProbe?.removed ?? 0).catch(() => 0);
  }
  const perMin = Math.round((api * 60000) / WATCH_MS);
  console.log(`    ${label}: top navs ${nav.top}, frame navs ${nav.frames}, ` +
    `elements removed ${removed}, api req/min ${perMin}`);
  if (process.env.DEBUG_REQ) console.log("      ", JSON.stringify(seen));
  return { nav, removed, perMin };
}

let browser;
try {
  if (!await waitForBoot()) { console.log(`Gateway did not come up.\n${bootLog}`); process.exit(1); }
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const stamp = Date.now();

  /* A verified mentor, so the catalog has a card to (not) redraw. */
  const mctx = await browser.newContext();
  const mreq = mctx.request;
  const mreg = await (await mreq.post(`${BASE}/api/auth/mentor/register`, {
    data: { name: 'Steady Mentor', email: `steady.${stamp}@example.test`, password: 'steady-mentor-91',
      occupation: 'VP Product', company: 'Acme', years: 9, tzOff: 5.5, tzLabel: 'IST (UTC+5:30)',
      sessionMins: 45, priceMode: 'free' },
  })).json();
  const mentorId = mreg?.mentor?.id;
  await readyMentor(mreq, BASE, mentorId);
  await mreq.post(`${BASE}/api/security/nda/sign`, { data: {} });
  const actx = await browser.newContext();
  await actx.request.post(`${BASE}/api/auth/admin/login`, { data: { user: ADMIN_USER, password: ADMIN_PASSWORD } });
  const act = await actx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { status: 'active' } });
  ok('setup: a verified mentor exists', act.status() === 200, String(act.status()));

  /* ── the founder ─────────────────────────────────────────────────────── */
  console.log('\n  Founder — Browse mentors, left alone\n  ─────────────────────────────────────');
  const fctx = await browser.newContext();
  const freg = await fctx.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'Steady Founder', email: `sf.${stamp}@example.test`, password: 'steady-founder-91' },
  });
  ok('setup: a founder registers', freg.status() < 300, String(freg.status()));
  const fp = await fctx.newPage();
  await fp.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await fp.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'founder', label: 'Founder', since: Date.now() })));
  await fp.goto(`${BASE}/app/mentors`, { waitUntil: 'domcontentloaded' });
  await fp.waitForSelector('#frame', { timeout: 20000 }).catch(() => {});
  const f1 = await watch(fp, 'browse mentors');
  ok('the page is never reloaded', f1.nav.top === 0 && f1.nav.frames === 0, JSON.stringify(f1.nav));
  ok('nothing on screen is torn down and rebuilt', f1.removed < 40, `${f1.removed} elements removed`);

  /* Typing into the search box must survive the background refresh. */
  const frame = fp.frames().find((f) => /\/f\/experts\//.test(f.url()));
  if (frame) {
    const box = frame.locator('input.inp').first();
    await box.click().catch(() => {});
    await box.type('Ste').catch(() => {});
    /* Make the background refresh find something new (the mentor comes to
       their desk), so the results really do repaint while the founder types. */
    await mreq.post(`${BASE}/api/mentor/presence`, { data: {} });
    await sleep(Number(process.env.FOCUS_MS || 17000));
    const lit = await frame.locator('.mcx-avail.now, .mc-live').count().catch(() => 0);
    ok('  and the repaint that brought the change in did happen', lit > 0, `${lit} live badges`);
    const still = await frame.evaluate(() => document.activeElement?.value ?? null).catch(() => null);
    ok('a half-typed search keeps its focus and text across refreshes', still === 'Ste', String(still));
  } else ok('the Experts frame is there', false, fp.frames().map((f) => f.url()).join(' | '));

  /* One failed health poll must not reload the frame. */
  await fp.route('**/api/health', (r) => r.abort());
  await fp.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await sleep(1500);
  await fp.unroute('**/api/health');
  const navBefore = fp.frames().length;
  let frameNavs = 0;
  const cnt = (f) => { if (f !== fp.mainFrame()) frameNavs += 1; };
  fp.on('framenavigated', cnt);
  await fp.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await sleep(2500);
  fp.off('framenavigated', cnt);
  ok('a failed /api/health poll does not reload the feature frame', frameNavs === 0 && navBefore >= 2,
    `frame navigations ${frameNavs}`);

  console.log('\n  Founder — Experts › My meetings\n  ─────────────────────────────────────');
  await fp.goto(`${BASE}/app/experts#/meetings`, { waitUntil: 'domcontentloaded' });
  const f2 = await watch(fp, 'my meetings');
  ok('the page is never reloaded', f2.nav.top === 0 && f2.nav.frames === 0, JSON.stringify(f2.nav));
  ok('nothing on screen is torn down and rebuilt', f2.removed < 40, `${f2.removed} elements removed`);

  /* ── the mentor ──────────────────────────────────────────────────────── */
  console.log('\n  Mentor console, left alone\n  ─────────────────────────────────────');
  const mp = await mctx.newPage();
  await mp.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await mp.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
  await mp.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  const gate = mp.locator('button', { hasText: /Agree and open my console/i }).first();
  if (await gate.waitFor({ state: 'visible', timeout: 15000 }).then(() => true).catch(() => false)) {
    await mp.locator('input[type=checkbox]').first().check();
    await gate.click();
  }
  const nda = mp.locator('button', { hasText: /Sign and continue/i }).first();
  if (await nda.waitFor({ state: 'visible', timeout: 6000 }).then(() => true).catch(() => false)) {
    await mp.locator('.ndagate input[type=checkbox]').first().check().catch(() => {});
    await nda.click().catch(() => {});
  }
  const inConsole = await mp.locator('.console .tabs').first()
    .waitFor({ state: 'visible', timeout: 25000 }).then(() => true).catch(() => false);
  ok('setup: the mentor is in their console', inConsole);
  const m1 = await watch(mp, 'mentor console');
  ok('the console is never reloaded', m1.nav.top === 0, JSON.stringify(m1.nav));
  ok('nothing on screen is torn down and rebuilt', m1.removed < 40, `${m1.removed} elements removed`);
  ok('no more than ~25 api requests a minute while idle (was ~34)', m1.perMin <= 25, `${m1.perMin}/min`);
} catch (e) {
  failures.push(`crashed: ${e.stack || e.message}`);
  console.log(e);
} finally {
  await browser?.close().catch(() => {});
  child.kill('SIGTERM');
}

console.log('\n  ─────────────────────────────────────────────');
if (failures.length) {
  console.log(`\x1b[31m  ${failures.length} failed\x1b[0m, ${passed} passed.`);
  failures.forEach((f) => console.log(`   · ${f}`));
  process.exit(1);
}
console.log(`\x1b[32m  all ${passed} passed\x1b[0m`);
