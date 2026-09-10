/* ─────────────────────────────────────────────────────────────────────────
   Where a new mentor's console opens, and what it says while it is not
   ready.

   A mentor applies, gets adopted straight into the console, and the console
   used to open on Browse founder ideas — a wall of founder briefs with an
   "Offer a session" button on each, belonging to a mentor whose sessions
   cannot happen. Every meeting on this product runs in the mentor's OWN
   Google Meet room, and a freshly registered record has no link on it, so
   the booking confirms, the workspace opens, and the Join button on both
   sides leads nowhere.

   So: a console with no meetLink opens on Session setup, keeps opening
   there until the link is saved, and says why on every other tab. None of
   it is a gate — the tabs all work — which is exactly why it needs a test:
   nothing throws when this silently stops happening.

   Three things a unit test cannot see, which is why this is a browser:
     the landing tab   is React state chosen at mount from the server record
     the banner        is conditional on the tab you are looking at
     the tab strip     scrolls, and Session setup is the seventh tab — being
                       "selected" off the right-hand edge is the same as not
                       being selected at all

     node scripts/ui-mentor-setup-test.js
     node scripts/ui-mentor-setup-test.js --headed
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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-setup-'));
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

/* Everything between registering and seeing the console: the role marker the
   portal's own gate checks, and the terms, which are a real screen in front
   of the console and would otherwise be what this test measures. Accepted
   over the API rather than clicked — this file is not about the terms. */
async function consoleFor(ctx, email, width = 1280) {
  await ctx.request.post(`${BASE}/api/auth/mentor/register`, {
    data: {
      name: 'Nikhil Setup', email, password: 'setupsetup12345',
      phone: '9000000000', band: '3–5 yrs', tzOff: 5.5, sessionMins: 45,
    },
  });
  const terms = await (await ctx.request.get(`${BASE}/api/terms?role=mentor`)).json().catch(() => null);
  if (terms?.terms?.version) {
    await ctx.request.post(`${BASE}/api/terms/accept`, { data: { version: terms.terms.version } });
  }
  const page = await ctx.newPage();
  page.setViewportSize({ width, height: 900 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
  await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tabs button.on', { timeout: 25000 });
  return { page, errs };
}

const activeTab = (page) => page.textContent('.tabs button.on');
/* Asked of the DOM, not of the page's text: this portal ships its own JSX
   inside a <script type="text/babel"> block in the body, so textContent finds
   every string in this file — including the banner's, on pages that are not
   showing it. A whole test suite can pass or fail on that alone. */
const warnShown = async (page) =>
  (await page.locator('.banner.warn:has-text("You cannot take meetings yet")').count()) > 0;

async function main() {
  if (!await waitForBoot()) {
    console.log(`\n  Gateway did not come up on ${PORT}.\n${bootLog}`);
    process.exitCode = 1;
    return;
  }
  /* A machine that has a Chromium but not the exact revision this Playwright
     wants can say where it is: VWP_CHROME=/path/to/chrome. Nothing to set on
     a laptop where `npx playwright install` has been run. */
  browser = await chromium.launch({
    headless: !HEADED,
    ...(process.env.VWP_CHROME ? { executablePath: process.env.VWP_CHROME } : {}),
  });
  const stamp = Date.now();

  /* ══ 1 · a mentor who has just applied ════════════════════════════════ */
  console.log('\n  A console with no meeting link\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const { page, errs } = await consoleFor(ctx, `setup.${stamp}@example.test`);

    ok('it opens on Session setup, not on Browse founder ideas',
      /Session setup/.test(await activeTab(page)), await activeTab(page));
    ok('  and the Meet link field is the thing on screen',
      await page.isVisible('text=Your Google Meet link'));
    ok('  the banner does not repeat the card it is standing next to',
      !await warnShown(page));

    /* The point of not making it a gate: every other tab still works, and
       each one says why the console keeps coming back here. */
    await page.click('.tabs button:has-text("Browse founder ideas")');
    await sleep(400);
    ok('Browse founder ideas is one click away — nothing is locked',
      /Browse founder ideas/.test(await activeTab(page)));
    ok('  and it says, there, that no meeting can happen yet',
      await warnShown(page));

    await page.click('.banner.warn button:has-text("Add your meeting link")');
    await sleep(400);
    ok('  the banner button goes back to Session setup',
      /Session setup/.test(await activeTab(page)));

    /* Saving it through the UI, because the field and its Save button are
       half of what a new mentor is being sent here to use. */
    await page.fill('.card input[placeholder^="meet.google.com"]', LINK);
    await page.click('.card button:has-text("Save")');
    await page.waitForSelector('text=Founders join at', { timeout: 15000 });
    ok('the link saves from the card the console lands on', true);
    ok('  and the console does not yank the mentor somewhere else for it',
      /Session setup/.test(await activeTab(page)));

    await page.click('.tabs button:has-text("Browse founder ideas")');
    await sleep(400);
    ok('  the warning is gone the moment the link exists',
      !await warnShown(page));

    const rec = await (await ctx.request.get(`${BASE}/api/auth/me`)).json();
    ok('  and it really is on the record, not just on screen',
      rec.mentor?.meetLink === LINK, String(rec.mentor?.meetLink));

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 2 · the same mentor, coming back ═════════════════════════════════ */
  console.log('\n  A console that is set up\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const email = `back.${stamp}@example.test`;
    const { page, errs } = await consoleFor(ctx, email);
    /* Set the link, then reload: the landing tab is chosen at mount, so a
       reload is the only thing that re-asks the question. */
    const me = await (await ctx.request.get(`${BASE}/api/auth/me`)).json();
    await ctx.request.patch(`${BASE}/api/mentors/${me.mentor.id}`, { data: { meetLink: LINK } });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tabs button.on', { timeout: 25000 });

    ok('a mentor who is ready lands on Browse founder ideas',
      /Browse founder ideas/.test(await activeTab(page)), await activeTab(page));
    ok('  with nothing warning them about a link they have',
      !await warnShown(page));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 3 · the strip scrolls, and two tabs live off the end of it ══════ */
  console.log('\n  A tab selected from somewhere other than the strip\n  ─────────────────────────────────────────────');
  {
    /* 900px: wide enough that the strip scrolls rather than wrapping (it
       wraps below 760), narrow enough that the last tab is past its right
       edge. Profile & credentials is tenth and is reachable from the account
       menu, so this is not hypothetical — it is what a mentor on a
       half-screen window has always got when they picked it from there: the
       panel changes and the strip still shows Browse founder ideas selected,
       off to the left. */
    const ctx = await browser.newContext();
    const { page, errs } = await consoleFor(ctx, `menu.${stamp}@example.test`, 900);
    await sleep(600);

    const before = await page.evaluate(() => {
      const strip = document.querySelector('.tabs');
      const kids = Array.prototype.slice.call(strip.children);
      const pay = kids.find((k) => /Profile & credentials/.test(k.textContent));
      const s = strip.getBoundingClientRect(); const b = pay.getBoundingClientRect();
      return {
        scrollable: strip.scrollWidth > strip.clientWidth + 2,
        payVisible: b.left >= s.left - 1 && b.right <= s.right + 1,
      };
    });
    ok('the strip is scrolled at this width — otherwise this proves nothing',
      before.scrollable, JSON.stringify(before));
    ok('  and Profile & credentials starts off the right-hand end of it',
      !before.payVisible, JSON.stringify(before));

    await page.click('.acct-menu summary');
    await page.click('.acct-item:has-text("Profile & credentials")');
    await sleep(900);   /* the strip scrolls itself, smoothly */

    const after = await page.evaluate(() => {
      const strip = document.querySelector('.tabs');
      const on = document.querySelector('.tabs button.on');
      const s = strip.getBoundingClientRect(); const b = on.getBoundingClientRect();
      return { label: on.textContent, inside: b.left >= s.left - 1 && b.right <= s.right + 1 };
    });
    ok('the account menu switches the tab', /Profile & credentials/.test(after.label), after.label);
    ok('  and the strip brings it into view instead of leaving it off the end',
      after.inside, JSON.stringify(after));
    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 4 · on a phone, where the strip wraps instead of scrolling ═══════ */
  console.log('\n  On a phone\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const { page, errs } = await consoleFor(ctx, `phone.${stamp}@example.test`, 420);
    await sleep(600);
    ok('a new mentor still opens on Session setup',
      /Session setup/.test(await activeTab(page)), await activeTab(page));
    const seen = await page.evaluate(() => {
      const strip = document.querySelector('.tabs');
      const on = document.querySelector('.tabs button.on');
      const s = strip.getBoundingClientRect(); const b = on.getBoundingClientRect();
      return { wraps: getComputedStyle(strip).flexWrap === 'wrap',
        inside: b.top >= s.top - 1 && b.bottom <= s.bottom + 1 && b.left >= s.left - 1 };
    });
    ok('  the strip wraps here rather than scrolling, so nothing is off the end',
      seen.wraps, JSON.stringify(seen));
    ok('  and the selected tab is on screen', seen.inside, JSON.stringify(seen));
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

console.log(`\n  ─────────────────────────────────────────────`);
if (failures.length) {
  console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
  failures.forEach((f) => console.log(`    · ${f}`));
  console.log('');
  process.exitCode = 1;
} else {
  console.log(`  ${passed} checks passed.\n`);
}
