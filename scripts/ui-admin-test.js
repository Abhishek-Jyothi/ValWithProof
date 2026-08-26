/* ─────────────────────────────────────────────────────────────────────────
   The admin console, driven the way an administrator drives it.

   Four things this checks that no API test can:

     · the Investors tab exists, is reachable, and shows the queue
     · Lock asks for a reason before it will do anything
     · a lock made HERE actually locks the person out THERE
     · Add hands over a password once, and that password works

   The third is the one worth the browser. Every other test in this repo
   proves a route behaves; this proves the button is wired to it.

     node scripts/ui-admin-test.js
     node scripts/ui-admin-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8131);
const BASE = `http://127.0.0.1:${PORT}`;
const HEADED = process.argv.includes('--headed');

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('\n  Playwright is not installed — skipping the browser test.\n');
  process.exit(0);
}

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForBoot(ms = 20000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch { /* not yet */ }
    await sleep(250);
  }
  return false;
}

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-admin-'));
const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_SERVICES: 'none',
    VWP_DATA_DIR: dataDir,
    GATEWAY_PORT: String(PORT),
    PORT: String(PORT),
    HOST: '127.0.0.1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });


/* ── what counts as "something went wrong on the page" ───────────────────
   A real JS exception always counts. A console line that reads "Failed to
   load resource" does not, on its own: Chromium makes its own background
   requests — captive-portal detection, component updates — and behind a
   corporate or sandbox proxy those fail loudly in the console while having
   nothing whatever to do with the document under test.

   A resource failure that IS ours is caught below instead, by origin. That is
   both quieter and stricter: it cannot be fooled by ambient noise, and it
   cannot miss one of our own files 404ing. */
function watchPage(page, sink, origins, tag) {
  page.on('pageerror', (e) => sink.push(`${tag}${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    sink.push(`${tag}${t}`);
  });
  page.on('requestfailed', (r) => {
    if (!origins.some((o) => r.url().startsWith(o))) return;
    const why = r.failure()?.errorText ?? 'failed';
    /* A cancelled request is not a failed one. Navigating away, reloading, or
       closing a page aborts everything in flight — and this product holds an
       SSE stream open on /api/live, so every reload in a test produces
       exactly one of these. Counting it would mean the assertion goes red for
       the test doing its job. */
    if (why === 'net::ERR_ABORTED') return;
    sink.push(`${tag}${r.url()} — ${why}`);
  });
}

let browser = null;

async function main() {
  if (!await waitForBoot()) {
    console.log(`\n  Gateway did not come up on ${PORT}.\n${bootLog}`);
    process.exit(1);
  }

  const stamp = Date.now();
  const fEmail = `adm.f.${stamp}@example.test`;
  const iEmail = `adm.i.${stamp}@example.test`;

  const call = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', ...(opts.cookie ? { cookie: opts.cookie } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let j = null;
    try { j = await res.json(); } catch { /* empty */ }
    return { status: res.status, json: j, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
  };

  /* Somebody to lock, and somebody to verify. */
  const reg = await call('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Arjun Mehta', email: fEmail, password: 'founder-pass-1234' },
  });
  const founderCookie = reg.cookie;
  await call('/api/auth/investor/register', {
    method: 'POST',
    body: {
      name: 'Meera Iyer', email: iEmail, password: 'investor-pass-1234',
      firm: 'Coastline Capital', type: 'Micro VC', ticketMinInr: 2500000, ticketMaxInr: 25000000,
    },
  });

  browser = await chromium.launch({
    headless: !HEADED,
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  watchPage(page, pageErrors, [BASE], '');

  console.log('\n  Admin console in a browser\n  ─────────────────────────────────────────────');

  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  await page.waitForSelector('input', { timeout: 15000 });

  /* Sign in through the form, not by injecting a cookie — the login screen is
     part of what is being tested. */
  const inputs = page.locator('input');
  await inputs.nth(0).fill('000001');
  await inputs.nth(1).fill('15081947');
  await page.getByRole('button', { name: /Sign in|Enter|Continue/i }).first().click();
  await page.waitForSelector('nav.topnav', { timeout: 15000 });
  ok('an administrator can sign in through the form', true);

  /* ── investors ──────────────────────────────────────────────────────── */

  const ivTab = page.locator('nav.topnav button', { hasText: 'Investors' });
  ok('THERE IS AN INVESTORS TAB', await ivTab.count() === 1);
  /* Waited for, not asserted on the spot. The badge is a count fetched after
     the nav paints, so reading it in the same tick is a race the test loses
     about half the time — and a flaky assertion is worse than none, because
     the next person to see it red will assume it always is. */
  await page.locator('nav.topnav button:has-text("Investors") .navcount')
    .waitFor({ state: 'visible', timeout: 10000 })
    .catch(() => {});
  ok('  it badges the waiting application',
    (await ivTab.innerText()).includes('1'), `tab read: ${await ivTab.innerText()}`);

  await ivTab.click();
  await page.waitForSelector('text=Coastline Capital', { timeout: 10000 });
  ok('the queue shows the application', true);
  ok('  marked as awaiting review',
    (await page.locator('body').innerText()).includes('Awaiting review'));

  await page.getByRole('button', { name: 'Open' }).first().click();
  await page.waitForSelector('text=What you checked', { timeout: 10000 });
  ok('the drawer opens with the verification checklist', true);
  await page.getByRole('button', { name: /Verify — they can see founders/ }).click();
  await page.waitForTimeout(1200);
  const verified = await call('/api/investors', { cookie: '' });
  ok('verifying from the drawer reaches the gateway',
    (await (async () => {
      const admin = await call('/api/auth/admin/login', {
        method: 'POST', body: { user: '000002', password: '15081948' },
      });
      const list = await call('/api/investors', { cookie: admin.cookie });
      return (list.json?.investors ?? []).some((i) => i.email === iEmail && i.status === 'active');
    })()), 'the investor is still pending');

  /* ── locking ────────────────────────────────────────────────────────── */

  await page.locator('nav.topnav button', { hasText: 'Founders' }).click();
  await page.waitForSelector('text=Arjun Mehta', { timeout: 10000 });
  ok('the founders list paints', true);

  const lockBtn = page.getByRole('button', { name: 'Lock', exact: true }).first();
  ok('every founder row offers a Lock', await lockBtn.count() >= 1);
  await lockBtn.click();
  await page.waitForSelector('input[placeholder*="Reason"]', { timeout: 5000 });

  /* The reason is not decorative: the confirm button stays dead without it. */
  const confirm = page.getByRole('button', { name: /Lock the account/ });
  ok('LOCK WILL NOT FIRE WITHOUT A REASON', await confirm.isDisabled());
  await page.locator('input[placeholder*="Reason"]').fill('payment dispute under review');
  ok('  and enables once one is given', await confirm.isEnabled());
  await confirm.click();
  await page.waitForTimeout(1500);

  /* THE assertion: the button did the thing, to the real person. */
  const afterLock = await fetch(`${BASE}/api/notifications`, { headers: { cookie: founderCookie } });
  ok('THE FOUNDER IS LOCKED OUT FOR REAL', afterLock.status === 401,
    `their open session answered ${afterLock.status}`);

  const tryLogin = await call('/api/auth/founder/login', {
    method: 'POST', body: { email: fEmail, password: 'founder-pass-1234' },
  });
  ok('  and cannot sign back in', tryLogin.status === 423, `HTTP ${tryLogin.status}`);
  ok('  with the reason the administrator typed',
    /payment dispute/.test(tryLogin.json?.detail ?? ''), tryLogin.json?.detail);

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('nav.topnav button', { hasText: 'Founders' }).click();
  await page.waitForSelector('text=Arjun Mehta', { timeout: 10000 });
  ok('the row is badged as locked',
    (await page.locator('body').innerText()).includes('Locked'));

  await page.getByRole('button', { name: 'Unlock' }).first().click();
  await page.waitForTimeout(1500);
  ok('unlocking from the console lets them back in',
    (await call('/api/auth/founder/login', {
      method: 'POST', body: { email: fEmail, password: 'founder-pass-1234' },
    })).status === 200);

  /* ── adding ─────────────────────────────────────────────────────────── */

  await page.getByRole('button', { name: 'Add a founder' }).click();
  await page.waitForSelector('#add-name', { timeout: 5000 });
  const addBtn = page.getByRole('button', { name: /^Add founder$/ });
  ok('Add will not fire on an empty form', await addBtn.isDisabled());
  await page.locator('#add-name').fill('Sana Qureshi');
  await page.locator('#add-email').fill('not-an-email');
  ok('  nor on a malformed address', await addBtn.isDisabled());
  await page.locator('#add-email').fill(`added.${stamp}@example.test`);
  ok('  and enables on a real one', await addBtn.isEnabled());
  await addBtn.click();

  await page.waitForSelector('text=shown once', { timeout: 10000 });
  ok('THE PASSWORD IS HANDED OVER ONCE', true);
  const shownPw = (await page.locator('.card.pad').filter({ hasText: /^[A-Za-z0-9]{12,}$/ }).first()
    .innerText().catch(() => '')).trim();
  ok('  and it is readable', shownPw.length >= 12, `read "${shownPw}"`);
  ok('  and it actually works',
    (await call('/api/auth/founder/login', {
      method: 'POST', body: { email: `added.${stamp}@example.test`, password: shownPw },
    })).status === 200);

  ok('nothing threw in the page', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
}

main()
  .catch((err) => {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  })
  .finally(async () => {
    if (browser) await browser.close().catch(() => {});
    child.kill();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ }
    console.log('\n  ─────────────────────────────────────────────');
    if (failures.length) {
      console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
      for (const f of failures) console.log(`    ✗ ${f}`);
      console.log('');
      process.exit(1);
    }
    console.log(`  ${passed} passed.\n`);
    process.exit(0);
  });
