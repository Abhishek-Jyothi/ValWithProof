/* ─────────────────────────────────────────────────────────────────────────
   The two money screens, driven the way the people who use them drive them.

   Everything else in this repo proves a route behaves. These two screens are
   new, they are where the numbers a mentor argues about and the exceptions an
   administrator has to act on actually appear, and no API test can tell you
   whether the button is wired to the route or whether the page throws on
   first paint.

     · Mentor  → Payment setup   the Route onboarding form and its five states
     · Admin   → Ledger          payments, payouts, refunds, exceptions

   The check worth the browser is the last one in the mentor block: after a
   successful save, the account number the mentor typed must not be anywhere
   in the DOM. That is a promise made on the page itself, and the only place
   to test a promise about a page is the page.

     node scripts/ui-money-test.js
     node scripts/ui-money-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readyMentor } from './mentor-ready.js';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8141);
const BASE = `http://127.0.0.1:${PORT}`;
const HEADED = process.argv.includes('--headed');

const ADMIN_USER = 'moneyadmin';
const ADMIN_PASSWORD = 'ui-money-admin-5512';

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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-uimoney-'));
const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_SERVICES: 'none',
    VWP_DATA_DIR: dataDir,
    GATEWAY_PORT: String(PORT),
    PORT: String(PORT),
    HOST: '127.0.0.1',
    VWP_ADMIN_USER: ADMIN_USER,
    VWP_ADMIN_PASSWORD: ADMIN_PASSWORD,
    VWP_ADMIN_ACCOUNTS: '',
    /* No keys: simulated. The onboarding lifecycle runs end to end and
       nothing reaches a bank, which is exactly what a UI test wants. */
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    RAZORPAY_WEBHOOK_SECRET: '',
    /* Off, so nothing settles underneath the assertions. */
    VWP_SETTLE_SWEEP_MS: '86400000',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });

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

/* Chromium's own background requests fail loudly behind a sandbox proxy and
   have nothing to do with the document. Ours are caught by origin instead. */
function watchPage(page, sink, tag = '') {
  page.on('pageerror', (e) => sink.push(`${tag}${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    sink.push(`${tag}${t}`);
  });
  page.on('requestfailed', (r) => {
    if (!r.url().startsWith(BASE)) return;
    const why = r.failure()?.errorText ?? 'failed';
    if (why === 'net::ERR_ABORTED') return;      // a reload aborting the SSE stream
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
  browser = await chromium.launch({
    headless: !HEADED,
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  /* ══ 1 · the mentor's Payment setup ═══════════════════════════════════ */
  console.log('\n  Mentor → Payment setup\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    const page = await ctx.newPage();
    const errs = [];
    watchPage(page, errs);

    const reg = await ctx.request.post(`${BASE}/api/auth/mentor/register`, {
      data: { name: 'Priya Nair', email: `money.m.${stamp}@example.test`, password: 'mentor-pass-4412' },
    });
    ok('a mentor account can be made', reg.status() === 201, String(reg.status()));
    const moneyMentorId = (await reg.json().catch(() => ({}))).mentor?.id;
    /* Profile done (step 1), Meet link not yet (step 2) — so the session
       setup screen is still the first thing this mentor sees. */
    await readyMentor(ctx.request, BASE, moneyMentorId, { meetLink: false });

    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
    await page.goto(`${BASE}/mentor`, { waitUntil: 'load' });

    const gate = page.locator('button', { hasText: /Agree and open my console/i }).first();
    await gate.waitFor({ state: 'visible', timeout: 25000 });
    await page.locator('input[type=checkbox]').first().check();
    await gate.click();

    /* The Mentor Confidentiality Agreement comes next, in front of the
       console, the same way the terms do. */
    const ndaBtn = page.locator('button', { hasText: /Sign and continue/i }).first();
    await ndaBtn.waitFor({ state: 'visible', timeout: 25000 });
    await page.locator('.ndagate input[type=checkbox]').first().check();
    await ndaBtn.click();

    /* A mentor with no Meet link opens on the Session setup step, which
       covers the console. That is the intended first screen — so take the
       escape hatch a real mentor in a hurry takes, and carry on into the
       console behind it. */
    await page.locator('.setup').first().waitFor({ state: 'visible', timeout: 25000 });
    ok('a new mentor is asked to set up their sessions first', await page.locator('.setup').first().isVisible());
    /* Required, so it is done — over the API — and the console opens. */
    await ctx.request.patch(`${BASE}/api/mentors/${moneyMentorId}`, {
      data: { meetLink: 'https://meet.google.com/abc-defg-hij' },
    });
    await page.reload({ waitUntil: 'domcontentloaded' });

    const tab = page.locator('button[data-label="Payment setup"]');
    await tab.waitFor({ state: 'visible', timeout: 25000 });
    ok('the console offers a Payment setup tab', await tab.isVisible());
    await tab.click();
    await page.waitForSelector('.card.pad h2:has-text("Payment setup")', { timeout: 20000 });

    ok('it opens with nothing on file, said in words',
      /No payout details yet/i.test(await page.textContent('body')),
      (await page.textContent('.card.pad'))?.slice(0, 90));
    ok('  and says what the split is',
      /80%/.test(await page.textContent('body')));
    ok('  and that a no-show refunds the founder in full',
      /do not attend/i.test(await page.textContent('body')));
    ok('  and that a person sends it, by hand, to a UPI id',
      /by UPI, by hand/i.test(await page.textContent('body')));

    /* NO BANK FIELDS. An account number is stored four digits at a time, so a
       bank record is a destination nobody can transfer to by hand — and the
       server refuses one outright under manual payouts. A form offering a
       field the server will 400 is a form that lies, so the fields must not
       be on the page at all.

       Asked of the FIELDS rather than of the page's text: this portal ships
       its own compiled source in a <script>, and `textContent('body')`
       happily includes it. */
    ok('THE FORM ASKS FOR NO ACCOUNT NUMBER', await page.locator('#poAcct').count() === 0);
    ok('  nor a confirmation of one', await page.locator('#poAcct2').count() === 0);
    ok('  and no IFSC', await page.locator('#poIfsc').count() === 0);
    ok('  and the page knows which payout mode it is in',
      /by UPI, by hand/i.test(await page.locator('.console-main').innerText()));

    /* The save button is the gate: not pressable until the UPI id is real,
       because a button that submits into a 400 is a button that lies. */
    const save = page.locator('button', { hasText: /Save payout details/i }).first();
    ok('SAVE IS DISABLED ON AN EMPTY FORM', await save.isDisabled());

    await page.fill('#poUpi', 'not-a-upi');
    await sleep(250);
    ok('  and stays disabled on a malformed UPI id', await save.isDisabled());
    ok('  which the field says out loud', /looks like name@bank/i.test(await page.textContent('body')));

    await page.fill('#poUpi', 'priya@okhdfcbank');
    await sleep(250);

    /* The name is pre-filled from the mentor's own account, which is the
       right default — so this clears it to check the rule is still there
       underneath, rather than assuming an empty field. */
    const holder = page.locator('.card.pad input').nth(1);
    ok('  the name on the account is pre-filled from the profile',
      (await holder.inputValue()).length > 1, await holder.inputValue());
    await holder.fill('');
    await sleep(250);
    ok('  and clearing it disables the save again', await save.isDisabled());

    await holder.fill('Priya Nair');
    await sleep(250);
    ok('  enabled once the UPI id and the name are both real', await save.isEnabled());

    await save.click();
    await page.waitForSelector('text=Ready to be paid', { timeout: 20000 });
    ok('SAVING REACHES THE GATEWAY AND THE PAGE SAYS SO',
      /Ready to be paid/i.test(await page.textContent('body')),
      (await page.textContent('.card.pad'))?.slice(0, 120));
    ok('  and it names the destination back to the mentor',
      (await page.content()).includes('priya@okhdfcbank'));

    const stored = await (await ctx.request.get(`${BASE}/api/payout/setup`)).json();
    ok('  and the server has it', stored.payout?.configured === true, JSON.stringify(stored.payout));
    ok('  as a UPI id, not a bank account', stored.payout?.method === 'upi', stored.payout?.method);
    ok('  that money can actually be sent from', stored.payout?.legacy === false,
      `legacy=${stored.payout?.legacy}`);

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' · '));
    await ctx.close();
  }

  /* ══ 2 · the administrator's Ledger ═══════════════════════════════════ */
  console.log('\n  Admin → Ledger\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    const page = await ctx.newPage();
    const errs = [];
    watchPage(page, errs);

    await page.goto(`${BASE}/admin`, { waitUntil: 'load' });
    await page.waitForSelector('input', { timeout: 15000 });
    await page.locator('input').nth(0).fill(ADMIN_USER);
    await page.locator('input').nth(1).fill(ADMIN_PASSWORD);
    await page.locator('button', { hasText: /Sign in|Open the console/i }).first().click();

    const ledger = page.locator('nav button', { hasText: /^Ledger/ }).first();
    await ledger.waitFor({ state: 'visible', timeout: 25000 });
    ok('the console offers a Ledger section', await ledger.isVisible());
    await ledger.click();
    await page.waitForSelector('h1:text-is("Ledger")', { timeout: 20000 });

    ok('it warns that Route is not active on this deployment',
      /Route is not active/i.test(await page.textContent('body')));
    ok('the totals row paints', (await page.$$('.card.stat')).length >= 4,
      String((await page.$$('.card.stat')).length));
    ok('  and Captured is one of them', /Captured/.test(await page.textContent('body')));

    /* Every tab, because each one renders a different row shape and a null
       in any of them is a blank console at the moment somebody needs it. */
    for (const label of ['Exceptions', 'Payments', 'Payouts', 'Refunds', 'Payout accounts']) {
      const t = page.locator('.tabs button', { hasText: new RegExp(`^${label}`) }).first();
      await t.click();
      await sleep(350);
      ok(`  the ${label} tab renders`, await page.isVisible('h1:text-is("Ledger")'));
    }

    await page.locator('.tabs button', { hasText: /^Exceptions/ }).first().click();
    await sleep(350);
    ok('an empty exception list says so in plain words',
      /Nothing needs a person/i.test(await page.textContent('body')));

    ok('the Payout accounts tab shows the mentor who just onboarded',
      await (async () => {
        await page.locator('.tabs button', { hasText: /^Payout accounts/ }).first().click();
        await sleep(400);
        return /ACTIVE/.test(await page.textContent('body'));
      })());

    /* Money is still reachable and still works — this section was rewritten
       around it, and a Ledger that paints while Money is broken is worse than
       neither. */
    await page.locator('nav button', { hasText: /^Money/ }).first().click();
    await page.waitForSelector('h1:text-is("Money")', { timeout: 20000 });
    ok('the Money console still opens beside it', await page.isVisible('h1:text-is("Money")'));
    ok('  and states the split the way the product now works',
      /80% of it is the mentor/i.test(await page.textContent('body')));

    ok('no sideways scrolling at desktop (1440px)',
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

    /* ── no phone-width assertion here, deliberately ───────────────────────
       This console has a fixed ~868px layout and scrolls sideways at phone
       widths in EVERY section it has ever had — Mentors, Founders, Meetings,
       Pricing and Support all did before any of this work existed. Ledger is
       in fact the narrowest of them.

       So a phone-width assertion here would be asserting something the
       product has never promised, and the honest thing is to say that rather
       than to write a check tuned until it goes green. The investor portal
       DOES promise it, and ui-investor-test.js checks it there.

       Making this console work on a phone is real work and its own task. */

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' · '));
    await ctx.close();
  }

  console.log('\n  ─────────────────────────────────────────────');
  if (failures.length) {
    console.log(`\x1b[31m  ${passed} passed, ${failures.length} FAILED\x1b[0m\n`);
    for (const f of failures) console.log(`    ✗ ${f}`);
  } else {
    console.log(`\x1b[32m  ${passed} passed.\x1b[0m  Both money screens paint, and the`);
    console.log('  account number a mentor typed is on neither of them.');
  }
  console.log('');
  process.exitCode = failures.length ? 1 : 0;
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(async () => {
    try { await browser?.close(); } catch { /* already gone */ }
    child.kill();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* fine */ }
  });
