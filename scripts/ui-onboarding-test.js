/* ─────────────────────────────────────────────────────────────────────────
   The first two minutes: choosing a door, and being asked for the one thing
   a session cannot happen without.

     the role picker    two choices, and they are the whole window now. A
                        binary, mutually exclusive decision was being taken
                        in a 430px card floating in the middle of a monitor.

     the setup step     a mentor's Meet link, asked for once, on a screen of
                        its own between signing in and the console. Every
                        meeting on this product runs in the mentor's OWN
                        Google Meet room; a freshly registered record has no
                        link, so the console's first screen was a wall of
                        founder briefs with an "Offer a session" button on
                        each, offered by somebody whose sessions could not
                        take place. It is NOT a gate — "I'll do this later"
                        opens the console with everything working — which is
                        exactly why it needs a test: nothing throws when it
                        silently stops appearing.

     the tab strip      ten tabs, a strip that scrolls above 760px, and two
                        tabs that live off the right-hand end of it and are
                        reachable from the account menu.

     node scripts/ui-onboarding-test.js
     node scripts/ui-onboarding-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8143);
const BASE = `http://127.0.0.1:${PORT}`;
const HEADED = process.argv.includes('--headed');
const LINK = 'https://meet.google.com/abc-defg-hij';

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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-onboard-'));
const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_DATA_DIR: dataDir,
    VWP_STORE: 'json',
    GATEWAY_PORT: String(PORT),
    PORT: String(PORT),
    HOST: '127.0.0.1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });

async function waitForBoot(ms = 25000) {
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

let browser = null;

/* An applicant, and the terms out of the way. The terms are a real screen in
   front of the console and would otherwise be what every one of these
   measures; accepted over the API because this file is not about them. */
async function signUp(ctx, email) {
  const r = await ctx.request.post(`${BASE}/api/auth/mentor/register`, {
    data: {
      name: 'Nikhil Setup', email, password: 'setupsetup12345',
      phone: '9000000000', band: '3–5 yrs', tzOff: 5.5, sessionMins: 45,
    },
  });
  const terms = await (await ctx.request.get(`${BASE}/api/terms?role=mentor`)).json().catch(() => null);
  if (terms?.terms?.version) {
    await ctx.request.post(`${BASE}/api/terms/accept`, { data: { version: terms.terms.version } });
  }
  /* And the confidentiality agreement, which is the next screen after the
     terms and just as much not the subject of this file. */
  await ctx.request.post(`${BASE}/api/security/nda/sign`, { data: {} });
  return (await r.json()).mentor?.id;
}

/* The role marker the portal's own gate checks, then the portal. */
async function openPortal(ctx, width = 1280) {
  const page = await ctx.newPage();
  page.setViewportSize({ width, height: 900 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
  await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.setup, .tabs button.on', { timeout: 25000 });
  return { page, errs };
}

const activeTab = (page) => page.textContent('.tabs button.on');
const seen = (page, sel) => page.locator(sel).count().then((n) => n > 0);

async function main() {
  if (!await waitForBoot()) {
    console.log(`\n  Gateway did not come up on ${PORT}.\n${bootLog}`);
    process.exitCode = 1;
    return;
  }
  browser = await chromium.launch({
    headless: !HEADED,
    ...(process.env.VWP_CHROME ? { executablePath: process.env.VWP_CHROME } : {}),
  });
  const stamp = Date.now();

  /* ══ 1 · the role picker ══════════════════════════════════════════════ */
  console.log('\n  Choosing a door\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/sign-in`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.door', { timeout: 15000 });

    const doors = await page.evaluate(() => {
      const d = Array.prototype.slice.call(document.querySelectorAll('.door'));
      const r = d.map((x) => x.getBoundingClientRect());
      return {
        n: d.length,
        labels: d.map((x) => x.querySelector('.tx b').textContent),
        sideBySide: r.length === 2 && Math.abs(r[0].top - r[1].top) < 2 && r[1].left >= r[0].right - 2,
        coversWidth: r.length === 2
          && (r[0].width + r[1].width) >= window.innerWidth - 2,
        tallEnough: r.every((x) => x.height >= window.innerHeight * 0.45),
        pageScrolls: document.documentElement.scrollHeight > window.innerHeight + 2,
      };
    });
    ok('there are exactly two doors', doors.n === 2, JSON.stringify(doors.labels));
    ok('  Founder and Mentor', doors.labels.join('/') === 'Founder/Mentor', JSON.stringify(doors.labels));
    ok('they sit side by side and span the window', doors.sideBySide && doors.coversWidth,
      JSON.stringify(doors));
    ok('  and each is most of the height of it', doors.tallEnough, JSON.stringify(doors));
    ok('  with nothing spilling below the fold', !doors.pageScrolls, JSON.stringify(doors));

    /* The one thing the picker actually does. */
    await page.click('.door.mentor');
    await page.waitForURL(/\/mentor/, { timeout: 15000 });
    const marker = await page.evaluate(() => {
      try { return JSON.parse(sessionStorage.getItem('vwp.session') || 'null'); }
      catch (e) { return null; }
    });
    ok('the mentor door writes the role marker and goes to /mentor',
      marker?.role === 'mentor', JSON.stringify(marker));

    /* On a phone the split turns ninety degrees rather than shrinking. */
    const p2 = await ctx.newPage();
    p2.setViewportSize({ width: 400, height: 820 });
    await p2.goto(`${BASE}/sign-in`, { waitUntil: 'domcontentloaded' });
    await p2.waitForSelector('.door', { timeout: 15000 });
    const stacked = await p2.evaluate(() => {
      const r = Array.prototype.slice.call(document.querySelectorAll('.door'))
        .map((x) => x.getBoundingClientRect());
      return { over: r[1].top >= r[0].bottom - 2, full: r.every((x) => x.width >= window.innerWidth - 2) };
    });
    ok('on a phone they stack instead', stacked.over && stacked.full, JSON.stringify(stacked));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 2 · the setup step ═══════════════════════════════════════════════ */
  console.log('\n  A mentor who has just applied\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    await signUp(ctx, `setup.${stamp}@example.test`);
    const { page, errs } = await openPortal(ctx);

    ok('the setup step stands in front of the console', await seen(page, '.setup'));
    ok('  the console is not behind it, half-visible', !await seen(page, '.tabs button.on'));
    ok('  the Meet link is the first thing on it',
      await seen(page, '.setup h2:has-text("Session setup")')
      && await seen(page, '.setup input[placeholder^="meet.google.com"]'));
    ok('  and it says why, in the mentor\'s own terms',
      /own Google Meet room/.test(await page.textContent('.setup-head')));
    ok('  length and price are on it too, marked as changeable',
      await seen(page, '.setup h2:has-text("Meeting length")')
      && await seen(page, '.setup h2:has-text("Session price")'));
    ok('  but the way out is shut until the link exists',
      await page.isDisabled('.setup-acts .btn.p'));

    /* Saving the link must NOT fling the mentor into the console: the two
       settings under it are the rest of the screen. */
    await page.fill('.setup input[placeholder^="meet.google.com"]', LINK);
    await page.click('.setup .card button:has-text("Save")');
    await page.waitForSelector('.setup .banner:has-text("Founders join at")', { timeout: 15000 });
    ok('saving the link does not slam the screen shut mid-sentence',
      await seen(page, '.setup'));
    ok('  it just opens the way out', !await page.isDisabled('.setup-acts .btn.p'));

    await page.click('.setup-acts .btn.p');
    await page.waitForSelector('.tabs button.on', { timeout: 15000 });
    ok('Open my console does', /Browse founder ideas/.test(await activeTab(page)),
      await activeTab(page));
    ok('  and the console does not warn about a link that now exists',
      !await seen(page, '.banner.warn:has-text("You cannot take meetings yet")'));

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.setup, .tabs button.on', { timeout: 25000 });
    ok('  and it is never asked again', !await seen(page, '.setup'));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 3 · "I'll do this later" ═════════════════════════════════════════ */
  console.log('\n  A mentor who says later\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    await signUp(ctx, `later.${stamp}@example.test`);
    const { page, errs } = await openPortal(ctx);

    await page.click('.setup-later');
    await page.waitForSelector('.tabs button.on', { timeout: 15000 });
    ok('later opens the console, with nothing blocked',
      /Browse founder ideas/.test(await activeTab(page)), await activeTab(page));
    ok('  and the console says what is still missing',
      await seen(page, '.banner.warn:has-text("You cannot take meetings yet")'));

    await page.click('.banner.warn button:has-text("Add your meeting link")');
    await sleep(400);
    ok('  with a button that goes to Session setup',
      /Session setup/.test(await activeTab(page)), await activeTab(page));
    ok('  where the banner does not repeat the card beside it',
      !await seen(page, '.banner.warn:has-text("You cannot take meetings yet")'));

    /* Later is for the afternoon, not for ever — but not for every render
       either, or the console would be unusable. */
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.setup, .tabs button.on', { timeout: 25000 });
    ok('later survives a reload of the same tab', !await seen(page, '.setup'));

    const fresh = await ctx.newPage();
    await fresh.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await fresh.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
    await fresh.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
    await fresh.waitForSelector('.setup, .tabs button.on', { timeout: 25000 });
    ok('  and is gone again in a new tab, because the job still is not done',
      await seen(fresh, '.setup'));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 4 · a tab picked from somewhere other than the strip ═════════════ */
  console.log('\n  A tab selected from the account menu\n  ─────────────────────────────────────────────');
  {
    /* 900px: wide enough that the strip scrolls rather than wrapping (it
       wraps below 760), narrow enough that the last tab is past its right
       edge. Profile & credentials is tenth and is reachable from the account
       menu, so this is not hypothetical — it is what a mentor on a
       half-screen window got when they picked it from there: the panel
       changed and the strip still showed Browse founder ideas selected, off
       to the left. */
    const ctx = await browser.newContext();
    const id = await signUp(ctx, `menu.${stamp}@example.test`);
    await ctx.request.patch(`${BASE}/api/mentors/${id}`, { data: { meetLink: LINK } });
    const { page, errs } = await openPortal(ctx, 900);
    await sleep(600);

    const before = await page.evaluate(() => {
      const strip = document.querySelector('.tabs');
      const kids = Array.prototype.slice.call(strip.children);
      const last = kids.find((k) => /Profile & credentials/.test(k.textContent));
      const s = strip.getBoundingClientRect(); const b = last.getBoundingClientRect();
      return {
        scrollable: strip.scrollWidth > strip.clientWidth + 2,
        visible: b.left >= s.left - 1 && b.right <= s.right + 1,
      };
    });
    ok('the strip is scrolled at this width — otherwise this proves nothing',
      before.scrollable, JSON.stringify(before));
    ok('  and Profile & credentials starts off the right-hand end of it',
      !before.visible, JSON.stringify(before));

    await page.click('.acct-menu summary');
    await page.click('.acct-item:has-text("Profile & credentials")');
    await sleep(900);   /* the strip scrolls itself, smoothly */

    const after = await page.evaluate(() => {
      const strip = document.querySelector('.tabs');
      const on = document.querySelector('.tabs button.on');
      const s = strip.getBoundingClientRect(); const b = on.getBoundingClientRect();
      return { label: on.textContent, inside: b.left >= s.left - 1 && b.right <= s.right + 1 };
    });
    ok('the account menu switches the tab',
      /Profile & credentials/.test(after.label), after.label);
    ok('  and the strip brings it into view instead of leaving it off the end',
      after.inside, JSON.stringify(after));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 5 · on a phone ═══════════════════════════════════════════════════ */
  console.log('\n  On a phone\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    await signUp(ctx, `phone.${stamp}@example.test`);
    const { page, errs } = await openPortal(ctx, 400);
    await sleep(500);

    ok('the setup step is the screen here too', await seen(page, '.setup'));
    const fits = await page.evaluate(() => {
      const el = document.querySelector('.setup-in');
      return { w: Math.round(el.getBoundingClientRect().width), vw: window.innerWidth,
        overflows: document.querySelector('.setup').scrollWidth > window.innerWidth + 2 };
    });
    ok('  and it does not scroll sideways', !fits.overflows, JSON.stringify(fits));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
}

try {
  await main();
} catch (e) {
  failures.push(`the run itself threw — ${e.message}`);
  console.log(`\n  ✗ the run itself threw — ${e.stack}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  child.kill();
  await sleep(300);
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ }
}

console.log('\n  ─────────────────────────────────────────────');
if (failures.length) {
  console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
  failures.forEach((f) => console.log(`    · ${f}`));
  console.log('');
  process.exitCode = 1;
} else {
  console.log(`  ${passed} checks passed.\n`);
}
