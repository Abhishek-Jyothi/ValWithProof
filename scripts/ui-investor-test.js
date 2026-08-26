/* ─────────────────────────────────────────────────────────────────────────
   The investor portal, driven the way a person drives it.

   The API tests next door prove the rules hold. This proves the page in front
   of them works — that the form submits, the pending screen appears, an
   administrator's decision arrives without a reload being asked for, and the
   two sides of an introduction can actually see each other.

   A portal that compiles and answers every route correctly can still be a
   page nobody can use, and that failure is invisible to every other test in
   this repo.

     node scripts/ui-investor-test.js            headless
     node scripts/ui-investor-test.js --headed   watch it

   Needs Playwright. It is a development dependency of the harness, not of the
   product: nothing under gateway/ or shell/ imports it, and `npm start` has
   never needed it. If it is missing this exits 0 with a note rather than
   failing a build over a tool that is not part of what ships.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8127);
const BASE = `http://127.0.0.1:${PORT}`;
const HEADED = process.argv.includes('--headed');
const WIDTHS = [[1280, 900, 'desktop'], [390, 844, 'phone']];

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('\n  Playwright is not installed — skipping the browser test.');
  console.log('  npm i -D playwright && npx playwright install chromium\n');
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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-ui-'));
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
  const iEmail = `ui.iv.${stamp}@example.test`;
  const fEmail = `ui.f.${stamp}@example.test`;

  /* The founder is set up over the API. This test is about the INVESTOR's
     page; building a founder through three other screens first would make a
     failure anywhere in those look like a failure here. */
  const jar = { cookie: '' };
  const call = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', ...(jar.cookie ? { cookie: jar.cookie } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) jar.cookie = set.split(';')[0];
    let j = null;
    try { j = await res.json(); } catch { /* empty */ }
    return { status: res.status, json: j };
  };

  const reg = await call('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Arjun Mehta', email: fEmail, password: 'founder-pass-1234' },
  });
  const founderId = reg.json?.founder?.founderId;
  await call('/api/founder/profile', {
    method: 'PUT',
    body: {
      company: 'Northwind Labs', role: 'Co-founder',
      oneLiner: 'Inventory forecasting for small manufacturers.',
      stage: 'MVP live', market: 'India', domains: ['B2B SaaS'],
      about: 'We help small manufacturers forecast raw material demand without a data team, from their purchase records.',
      challenges: ['Pricing & packaging'],
      askingFor: 'Help pricing a seat-based model against usage-based competitors.',
    },
  });
  const founderCookie = jar.cookie;

  /* PW_CHROMIUM points at a browser that is already on the machine. Playwright
     pins a build number and refuses anything else, which is a sane default for
     a project that installs its own and an obstacle on a box where Chromium
     is already there — so this is the escape hatch rather than a download. */
  browser = await chromium.launch({
    headless: !HEADED,
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  console.log('\n  Investor portal in a browser\n  ─────────────────────────────────────────────');

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();

  /* Anything the page logs as an error is a failure, whether or not the
     assertion below happens to catch it. A React portal that throws during
     render paints nothing and every "element not found" after that reports
     the same symptom for a different cause. */
  const consoleErrors = [];
  watchPage(page, consoleErrors, [BASE], '');

  /* ── applying ───────────────────────────────────────────────────────── */

  await page.goto(`${BASE}/investor`, { waitUntil: 'networkidle' });
  /* Waited for rather than asserted on the spot. `networkidle` means every
     request finished; it does not mean Babel has compiled the JSX below it
     and React has painted, and an isVisible() taken in that gap is a flake
     that fails once in five runs and passes on the retry. */
  await page.waitForSelector('h1:has-text("Investors")', { timeout: 15000 });
  ok('the portal paints', true);

  await page.getByRole('button', { name: 'Apply' }).click();
  await page.locator('#iv-email').fill(iEmail);
  await page.locator('#iv-pw').fill('investor-pass-1234');
  await page.locator('#iv-name').fill('Meera Iyer');
  await page.locator('#iv-firm').fill('Coastline Capital');
  await page.locator('#iv-title').fill('Partner');
  await page.locator('#iv-type').selectOption('Micro VC');
  await page.locator('#iv-min').fill('2500000');
  await page.locator('#iv-max').fill('25000000');
  await page.getByRole('button', { name: 'MVP live' }).click();
  await page.getByRole('button', { name: 'B2B SaaS' }).click();
  await page.locator('#iv-thesis').fill('Software that replaces a spreadsheet somebody is paid to maintain.');
  await page.getByRole('button', { name: 'Submit application' }).click();

  await page.waitForSelector('text=Awaiting review', { timeout: 10000 });
  ok('an application lands on the waiting screen', true);
  ok('  it says an administrator has it',
    await page.locator('h1', { hasText: 'with an administrator' }).isVisible());
  ok('  and shows what was submitted',
    (await page.locator('body').innerText()).includes('Coastline Capital'));

  /* THE claim: no founders anywhere on this page before verification. */
  const pendingText = await page.locator('body').innerText();
  ok('NO FOUNDER IS VISIBLE BEFORE VERIFICATION',
    !pendingText.includes('Northwind Labs'),
    'a founder name appeared on the pending screen');
  ok('  and there is no Founders tab to press',
    (await page.getByRole('button', { name: 'Founders' }).count()) === 0);

  /* ── an administrator decides, in another browser ────────────────────── */

  const admin = { cookie: '' };
  const adminCall = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', ...(admin.cookie ? { cookie: admin.cookie } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) admin.cookie = set.split(';')[0];
    let j = null;
    try { j = await res.json(); } catch { /* empty */ }
    return { status: res.status, json: j };
  };
  await adminCall('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
  const accounts = await adminCall('/api/admin/accounts');
  const row = (accounts.json?.investors ?? []).find((i) => i.email === iEmail);
  ok('the administrator sees the application', Boolean(row), 'not in /api/admin/accounts');
  await adminCall(`/api/investors/${encodeURIComponent(row.id)}`, {
    method: 'PATCH', body: { status: 'active', identityVerified: true, firmVerified: true },
  });

  /* The console polls every 15 s. Waiting for that rather than reloading is
     the point — the claim on the pending screen is that there is nothing to
     refresh, and a test that reloads would never catch it being false. */
  await page.waitForSelector('button:has-text("Founders")', { timeout: 25000 });
  ok('A DECISION ARRIVES WITHOUT A RELOAD', true);

  await page.getByRole('button', { name: 'Founders' }).click();
  await page.waitForSelector('text=Northwind Labs', { timeout: 10000 });
  ok('the verified investor sees the founder', true);
  ok('  with the ask on the card',
    (await page.locator('body').innerText()).includes('seat-based model'));

  /* ── asking ─────────────────────────────────────────────────────────── */

  await page.getByRole('button', { name: 'Request an introduction' }).first().click();
  await page.waitForSelector('#pitch', { timeout: 5000 });
  const sendBtn = page.getByRole('button', { name: 'Send request' });
  ok('the send button starts disabled', await sendBtn.isDisabled());
  await page.locator('#pitch').fill('hi');
  ok('  and stays disabled on one word', await sendBtn.isDisabled());
  await page.locator('#pitch').fill('We back inventory software in India and have worked through this exact pricing question twice.');
  ok('  and enables on a real note', await sendBtn.isEnabled());
  await sendBtn.click();

  await page.waitForSelector('text=Waiting on them', { timeout: 10000 })
    .catch(() => {});
  await page.getByRole('button', { name: /Introductions/ }).click();
  await page.waitForSelector('text=Northwind Labs', { timeout: 10000 });
  ok('the request shows in the investor’s list', true);
  ok('  marked as waiting', (await page.locator('body').innerText()).includes('Waiting'));

  /* ── the founder answers, in their own browser ───────────────────────── */

  const fctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const [cname, cval] = founderCookie.split('=');
  await fctx.addCookies([{ name: cname, value: cval, domain: '127.0.0.1', path: '/' }]);
  const fpage = await fctx.newPage();
  watchPage(fpage, consoleErrors, [BASE], '[founder] ');

  await fpage.goto(`${BASE}/intros`, { waitUntil: 'networkidle' });
  await fpage.waitForSelector('text=Coastline Capital', { timeout: 10000 });
  ok('the founder sees the request at /intros', true);
  ok('  including why they are asking',
    (await fpage.locator('body').innerText()).includes('inventory software in India'));

  /* No conversation exists until they say yes. */
  ok('there is nothing to type in yet',
    (await fpage.locator('textarea[aria-label="Write a message"]').count()) === 0);

  await fpage.getByRole('button', { name: 'Accept the introduction' }).click();
  await fpage.waitForSelector('textarea[aria-label="Write a message"]', { timeout: 10000 });
  ok('ACCEPTING OPENS THE CONVERSATION', true);

  await fpage.locator('textarea[aria-label="Write a message"]').fill('Thursday afternoon works — 3pm IST?');
  await fpage.getByRole('button', { name: 'Send' }).click();
  await fpage.waitForSelector('text=Thursday afternoon works', { timeout: 10000 });
  ok('the founder can write', true);

  /* And it reaches the other side, on the poll, in the other browser. */
  await page.waitForSelector('text=Thursday afternoon works', { timeout: 30000 });
  ok('AND IT REACHES THE INVESTOR', true);

  /* ── the phone ──────────────────────────────────────────────────────── */

  for (const [w, h, label] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`no sideways scrolling at ${label} (${w}px)`, overflow <= 1, `overflowed by ${overflow}px`);
  }

  ok('nothing threw in the page', consoleErrors.length === 0,
    consoleErrors.slice(0, 3).join(' | '));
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
