/* ─────────────────────────────────────────────────────────────────────────
   The administrator's new screens, in a browser.

   test-admin.js proves the same routes over HTTP, including the one that
   matters: a private idea comes back without its text. This proves the
   screens that draw them — that Home opens first, that System says which
   engines are answering, and that a founder's record shows an open idea
   whole and a private one as a row with no words.

   It also holds the top bar to its width. Eleven sections used to run off
   the right-hand edge of a phone with nothing to say so, which is how
   Support and Trust & Safety became unreachable there.

     node scripts/stub-reports.js &
     VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=http://127.0.0.1:8159 \
       VWP_DATA_DIR=/tmp/vwp GATEWAY_PORT=8182 \
       PORT=8182 HOST=127.0.0.1 VWP_ADMIN_PASSWORD=x node gateway/server.js
     BASE=http://127.0.0.1:8182 VWP_ADMIN_PASS=x node scripts/ui-admin-record-test.js
   ───────────────────────────────────────────────────────────────────────── */

import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:8182';
const ADMIN_USER = process.env.VWP_ADMIN_USER || '000001';
const ADMIN_PASSWORD = process.env.VWP_ADMIN_PASS || '15081947';

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1;
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`);
  return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

const OPEN_IDEA = 'A platform where pet owners in India book veterinarians online, '
  + 'with video consultations, prescription delivery and a shared pet medical history.';
const SHUT_IDEA = 'A quiet marketplace for second-hand laboratory equipment, sold between '
  + 'university departments, with condition grading and escrow on the transfer.';

const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const errors = [];

try {
  const stamp = Date.now();

  head('SETUP — a founder with one open idea and one private one');
  const fp = await (await browser.newContext()).newPage();
  const reg = await (await fp.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'Screen Founder', email: `sf.${stamp}@example.test`, password: 'founder-pass-991' },
  })).json();
  ok('the founder registers', Boolean(reg?.founder?.founderId), String(reg?.founder?.founderId));

  const runOne = async () => {
    await fp.request.post(`${BASE}/api/journey/run`, { data: { steps: ['score'] } });
    for (let i = 0; i < 80; i += 1) {
      const v = await (await fp.request.get(`${BASE}/api/journey`)).json();
      if ((v.steps ?? []).some((x) => x.id === 'score' && x.status === 'done')) return true;
      await fp.waitForTimeout(400);
    }
    return false;
  };

  await fp.request.post(`${BASE}/api/idea`, { data: { idea: SHUT_IDEA } });
  ok('  the private one is validated', await runOne());
  const openSaved = await (await fp.request.post(`${BASE}/api/idea`, { data: { idea: OPEN_IDEA } })).json();
  ok('  and so is the one they open', await runOne());
  await fp.request.patch(`${BASE}/api/ideas/${openSaved.current.id}`, { data: { open: true } });

  const mreg = await (await fp.request.post(`${BASE}/api/auth/mentor/register`, {
    data: { name: 'Screen Mentor', email: `sm.${stamp}@example.test`, password: 'mentor-pass-991' },
  })).json();
  const mentorId = mreg?.mentor?.id;

  head('THE CONSOLE — it opens on Home');
  const page = await (await browser.newContext({ viewport: { width: 1360, height: 1100 } })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    errors.push(t);
  });

  await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="password"]', { timeout: 20000 });
  await page.fill('input[inputmode="numeric"]', ADMIN_USER);
  await page.fill('input[type="password"]', ADMIN_PASSWORD);
  await page.click('button[type="submit"]');

  await page.waitForSelector('nav.topnav', { timeout: 20000 });
  const active = await page.textContent('nav.topnav button.on');
  ok('the first screen is Home, not a queue', /home/i.test(active ?? ''), String(active));
  await page.waitForSelector('h1', { timeout: 15000 });
  ok('  it is the overview', /overview/i.test(await page.textContent('h1') ?? ''),
    await page.textContent('h1'));
  await page.waitForFunction(() => document.querySelectorAll('.card.stat').length > 4,
    null, { timeout: 15000 });
  ok('  with the three windows and the all-time band',
    (await page.$$('.card.stat')).length >= 12, String((await page.$$('.card.stat')).length));
  ok('  and it counts the founder who just signed up',
    /New founders/i.test(await page.innerText('.app')));

  /* Every section reachable at laptop width — the bug this replaced was the
     last two being off the edge with nothing to say so. */
  const navFits = await page.evaluate(() => {
    const n = document.querySelector('nav.topnav');
    return n ? n.scrollWidth - n.clientWidth : -1;
  });
  ok('  every section fits on the bar at 1360px', navFits <= 1, `${navFits}px hidden`);

  head('SYSTEM — which engines are answering');
  await page.click('nav.topnav button:text("System")');
  await page.waitForFunction(() => /System/i.test(document.querySelector('h1')?.textContent ?? ''),
    null, { timeout: 15000 });
  await page.waitForSelector('.dot.ok, .dot.off', { timeout: 15000 });
  const sysText = await page.innerText('.app');
  ok('the engines are listed', /Reports engine|reports-api/i.test(sysText));
  ok('  the one this image does not ship reads as a choice, not a fault',
    /not deployed/i.test(sysText));
  ok('  the store is named', /Store driver/i.test(sysText));
  ok('  and the validation counts are there', /Validation/i.test(sysText));
  ok('  with no idea text anywhere on the page', !/veterinarians|laboratory/i.test(sysText));

  head('A FOUNDER’S RECORD — open whole, private as a row');
  await page.click('nav.topnav button:text("Founders")');
  await page.waitForSelector('button:text("Open")', { timeout: 20000 });
  await page.click('button:text("Open")');
  await page.waitForSelector('.drawer.rec .rec-idea', { timeout: 20000 });
  ok('the record drawer opens', true);

  const cards = await page.$$('.drawer.rec .rec-idea');
  ok('  both ideas are drawn', cards.length === 2, String(cards.length));
  const drawer = await page.innerText('.drawer.rec');
  ok('  the open idea is readable', /veterinarians/i.test(drawer));
  ok('  the private one is NOT', !/laboratory/i.test(drawer), drawer.slice(0, 200));
  ok('  and it says why', /not opened to mentors/i.test(drawer));
  ok('  while still showing it was validated', /of 2 run/i.test(drawer));
  ok('  sessions, conversations and activity are on the page',
    /Sessions/i.test(drawer) && /Conversations and tickets/i.test(drawer) && /Activity/i.test(drawer));

  await page.click('.drawer.rec .dhead button');
  await page.waitForTimeout(300);

  head('A MENTOR’S RECORD');
  await page.click('nav.topnav button:text("Mentors")');
  await page.waitForSelector('button:text("Record")', { timeout: 20000 });
  await page.click('button:text("Record")');
  await page.waitForSelector('.drawer.rec', { timeout: 20000 });
  const mdrawer = await page.innerText('.drawer.rec');
  ok('the mentor record opens', Boolean(mentorId) && mdrawer.length > 40);
  ok('  with what they have signed', /What they have signed/i.test(mdrawer));
  ok('  their earnings', /Paid out/i.test(mdrawer) && /Owed now/i.test(mdrawer));
  ok('  and their verification state', /Verification/i.test(mdrawer));

  head('THE PHONE — 390px');
  await page.click('.drawer.rec .dhead button');
  await page.click('nav.topnav button:text("Home")');
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok('nothing spills sideways', overflow <= 1, `${overflow}px`);

  head('THE CONSOLE — nothing thrown');
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  fail += 1;
  console.log(`\n  \x1b[31munexpected\x1b[0m ${err?.stack ?? err}`);
}

await browser.close();
console.log('\n  ─────────────────────────────────────────────');
if (fail) console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`);
else console.log(`\x1b[32m  all ${pass} passed.\x1b[0m`);
process.exit(fail ? 1 : 0);
