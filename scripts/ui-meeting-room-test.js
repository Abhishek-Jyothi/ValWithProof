/* ─────────────────────────────────────────────────────────────────────────
   The room, once the call has been picked up.

   The middle of this page used to be a card headed "Video runs on Google
   Meet", with the link, a Join button and a Copy button. It sat there for
   the whole session — a doorway, in the largest space on the screen, to a
   room its reader had already been let into. Answering a call and then being
   shown a button that says Join is one click too many at the one moment
   nobody has a spare one: the other person is already waiting.

   So the call opens itself, and the space it was occupying holds the
   founder's brief instead. Both halves are needed for either to be an
   improvement — auto-opening into a tab with nothing left in it is worse
   than what it replaced.

   Three things only a browser can answer:
     the pop-up      window.open from a React effect either produces a tab
                     or is refused, and which one it is decides what the
                     page must say
     once            a refresh must not fling a second Meet tab at somebody
                     already in the call
     the fallback    a blocked pop-up has to leave a real button behind

     node scripts/ui-meeting-room-test.js
     node scripts/ui-meeting-room-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8149);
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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-room-'));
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

/* A real meeting, made the way the product makes one: a founder rings a
   mentor who is on the instant board, the mentor accepts, and accepting is
   what mints the room. Nothing here is a fixture. */
async function makeMeeting(mctx, fctx, actx, stamp) {
  const mreg = await mctx.request.post(`${BASE}/api/auth/mentor/register`, {
    data: {
      name: 'Priya Raman', email: `room.m.${stamp}@example.test`, password: 'roomroom12345',
      phone: '9000000001', tzOff: 5.5, sessionMins: 30, priceMode: 'free',
    },
  });
  const mentorId = (await mreg.json()).mentor?.id;
  await mctx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { meetLink: LINK } });
  /* An applicant cannot be rung — the instant board refuses a mentor whose
     status is still `pending`, which is the product's rule and not something
     to work around. So an administrator verifies them, the same way a real
     one would, before any of this is possible. */
  await actx.request.post(`${BASE}/api/auth/admin/login`, {
    data: {
      user: process.env.VWP_ADMIN_USER || '000001',
      password: process.env.VWP_ADMIN_PASS || '15081947',
    },
  });
  await actx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { status: 'active' } });
  await mctx.request.post(`${BASE}/api/mentor/presence`, { data: {} });

  await fctx.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'Ravi Founder', email: `room.f.${stamp}@example.test`, password: 'roomroom12345' },
  });
  const asked = await fctx.request.post(`${BASE}/api/instant/request`,
    { data: { mentorId, goal: 'Fifteen minutes on the pricing page.', sessionMins: 30 } });
  const reqId = (await asked.json())?.request?.id;
  const acc = await mctx.request.post(`${BASE}/api/instant/${reqId}/accept`, { data: {} });
  const meetingId = (await acc.json())?.meetingId;
  return { mentorId, reqId, meetingId };
}

/* meet.google.com is not something a test should be reaching for, and in a
   sandbox it is not reachable at all — a pop-up that opens and then fails to
   navigate reports itself as chrome-error://, which says nothing about
   whether the product opened it. Stubbed, so the assertion is about the URL
   this page asked for. */
async function stubMeet(ctx) {
  await ctx.route('https://meet.google.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Meet</title>ok' }));
}

async function openRoom(ctx, meetingId, role) {
  const page = await ctx.newPage();
  page.setViewportSize({ width: 1280, height: 900 });
  const errs = [];
  const popups = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('popup', (p) => popups.push(p));
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((r) => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: r, label: r, since: Date.now() })), role);
  await page.goto(`${BASE}/meeting?id=${encodeURIComponent(meetingId)}&role=${role}&home=/${role}`,
    { waitUntil: 'domcontentloaded' });
  return { page, errs, popups };
}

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

  const mctx = await browser.newContext();
  const fctx = await browser.newContext();
  const actx = await browser.newContext();
  await stubMeet(mctx); await stubMeet(fctx);
  const { meetingId } = await makeMeeting(mctx, fctx, actx, stamp);

  /* ══ 1 · the mentor's side ════════════════════════════════════════════ */
  console.log('\n  The mentor opens the room\n  ─────────────────────────────────────────────');
  {
    if (!ok('a real meeting exists to open', Boolean(meetingId), String(meetingId))) return;

    const { page, errs, popups } = await openRoom(mctx, meetingId, 'mentor');
    await page.waitForSelector('.stage-in', { timeout: 25000 });
    await sleep(1200);

    ok('Google Meet opens on its own — no button to find',
      popups.length === 1 && /meet\.google\.com/.test(popups[0].url()),
      popups.map((p) => p.url()).join(' | ') || 'no pop-up');
    ok('  and the card that used to ask you to press Join is gone',
      !await seen(page, '.joinbox'));
    ok('  in every wording of it',
      !/Video runs on Google Meet/.test(await page.textContent('.stage')));

    ok('the middle of the page holds the brief instead',
      await seen(page, '.briefstage'));
    ok('  headed for the person reading it',
      /Before you meet/.test(await page.textContent('.briefstage h2')));
    ok('  naming the founder whose brief it is',
      /Ravi Founder/.test(await page.textContent('.briefstage')));
    /* The line the side panel shows to the founder and, until now, to
       nobody else — least of all the mentor who just answered the call. */
    ok('  and what the founder actually asked for, which the mentor could not see before',
      /pricing page/i.test(await page.textContent('.briefstage')));
    ok('  and no blocked-pop-up warning, because it was not blocked',
      !await seen(page, '.blocked'));

    /* The way back to the call did not move — it is in the bar, where the
       other controls are. */
    ok('the bar still carries the way back into the call',
      await seen(page, '.bar a.ctl:has-text("Meet")'));

    /* A refresh is what somebody does when a call looks stuck. It must not
       cost them a second Meet tab. */
    popups.length = 0;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.stage-in', { timeout: 25000 });
    await sleep(1200);
    ok('reloading does not open a second call',
      popups.length === 0, popups.map((p) => p.url()).join(' | '));
    ok('  and the brief is still what is on the stage', await seen(page, '.briefstage'));

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await page.close();
  }

  /* ══ 2 · the founder's side ═══════════════════════════════════════════ */
  console.log('\n  The founder opens the same room\n  ─────────────────────────────────────────────');
  {
    const { page, errs, popups } = await openRoom(fctx, meetingId, 'founder');
    await page.waitForSelector('.stage-in', { timeout: 25000 });
    await sleep(1200);

    ok('the call opens for them too',
      popups.length === 1 && /meet\.google\.com/.test(popups[0].url()),
      popups.map((p) => p.url()).join(' | ') || 'no pop-up');
    ok('  and the stage is their own brief', await seen(page, '.briefstage'));
    ok('  headed as theirs, not as somebody else\'s',
      /Your brief/.test(await page.textContent('.briefstage h2')));
    ok('  offering the edit rather than doing it twice',
      await seen(page, '.briefstage button:has-text("Fill it in")')
      || await seen(page, '.briefstage button:has-text("Edit your brief")'));

    /* One editor for these fields, not two: the stage reads, the sidebar
       writes, and the button here is what connects them. */
    await page.click('.briefstage button');
    await sleep(500);
    ok('  and that button opens the panel that does the writing',
      await seen(page, '.sbody input.inp'));

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await page.close();
  }

  /* ══ 3 · answering the call, from the console ═════════════════════════ */
  console.log('\n  Accept & join, in the mentor console\n  ─────────────────────────────────────────────');
  {
    /* The room opens Meet by itself, but from a page that has just loaded —
       which is a pop-up, and a browser may refuse it. The click that answers
       the call is the one moment a browser will never refuse, so the call is
       opened there instead, and the room is told not to do it twice. This
       drives that click. */
    const m2 = await browser.newContext();
    const f2 = await browser.newContext();
    await stubMeet(m2); await stubMeet(f2);
    const s2 = `${stamp}b`;

    const mreg = await m2.request.post(`${BASE}/api/auth/mentor/register`, {
      data: {
        name: 'Anita Rao', email: `call.m.${s2}@example.test`, password: 'roomroom12345',
        phone: '9000000002', tzOff: 5.5, sessionMins: 30, priceMode: 'free',
      },
    });
    const mentorId = (await mreg.json()).mentor?.id;
    await m2.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { meetLink: LINK } });
    await actx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { status: 'active' } });
    const terms = await (await m2.request.get(`${BASE}/api/terms?role=mentor`)).json().catch(() => null);
    if (terms?.terms?.version) {
      await m2.request.post(`${BASE}/api/terms/accept`, { data: { version: terms.terms.version } });
    }
    await f2.request.post(`${BASE}/api/auth/founder/register`, {
      data: { name: 'Sana Founder', email: `call.f.${s2}@example.test`, password: 'roomroom12345' },
    });

    const page = await m2.newPage();
    page.setViewportSize({ width: 1280, height: 900 });
    const errs = []; const popups = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('popup', (p) => popups.push(p));
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
    await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tabs button.on', { timeout: 25000 });
    /* The console arms the instant board by beating while it is open. */
    await sleep(1500);

    const asked = await f2.request.post(`${BASE}/api/instant/request`,
      { data: { mentorId, goal: 'Ten minutes on onboarding.', sessionMins: 30 } });
    ok('the founder can ring a console that is open',
      [200, 201].includes(asked.status()), String(asked.status()));

    await page.waitForSelector('.arrive-go', { timeout: 25000 });
    ok('the call takes the mentor\'s screen', await seen(page, '.arrive'));

    await page.click('.arrive-go');
    await sleep(2500);
    ok('answering opens Google Meet from the click itself',
      popups.length === 1 && /meet\.google\.com/.test(popups[0].url()),
      popups.map((p) => p.url()).join(' | ') || 'no pop-up');

    await page.waitForURL(/\/meeting\?/, { timeout: 25000 });
    await page.waitForSelector('.stage-in', { timeout: 25000 });
    await sleep(1500);
    ok('  and the workspace opens beside it', await seen(page, '.briefstage'));
    ok('  without opening the call a second time',
      popups.length === 1, popups.map((p) => p.url()).join(' | '));
    ok('  so there is nothing to apologise for', !await seen(page, '.blocked'));

    ok('nothing threw in the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    await m2.close(); await f2.close();
  }

  await mctx.close();
  await fctx.close();
  await actx.close();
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
