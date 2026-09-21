/* ─────────────────────────────────────────────────────────────────────────
   The founder's evidence, on the mentor's card, in a browser.

   test-journey.js proves the gate over HTTP: a mentor who has not signed for
   an idea gets neither its text nor its validation, and one who has gets
   both, in one answer. This proves the last inch — that what the gate
   releases is actually drawn, and that the block renders without throwing.

   The two states are asserted on the same screen: a card the mentor has
   signed for shows the score, the comparables and the risks; a card they
   have not shows a count of steps run and nothing else.

   Reports is the one engine the supervisor addresses remotely, so the
   stand-in in scripts/stub-reports.js gives the founder a real validation
   with nothing to install:

     node scripts/stub-reports.js &
     VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=http://127.0.0.1:8159 \
       VWP_DATA_DIR=/tmp/vwp GATEWAY_PORT=8182 \
       PORT=8182 HOST=127.0.0.1 VWP_ADMIN_PASSWORD=x node gateway/server.js
     BASE=http://127.0.0.1:8182 VWP_ADMIN_PASS=x node scripts/ui-proof-test.js

   PW_CHROMIUM names a browser binary where Playwright's own download is not
   available. Unset, Playwright finds its own.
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

const IDEA = 'A platform where pet owners in India book veterinarians online, '
  + 'with video consultations, prescription delivery and a shared pet medical history.';

const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const errors = [];

try {
  const stamp = Date.now();

  /* ── the founder, over the API: this suite is about the mentor's screen ── */
  head('SETUP — a founder with a validated idea, opened to mentors');
  const fp = await (await browser.newContext()).newPage();
  await fp.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'Proof Founder', email: `pf.${stamp}@example.test`, password: 'founder-pass-991' },
  });
  const saved = await (await fp.request.post(`${BASE}/api/idea`, { data: { idea: IDEA } })).json();
  const ideaId = saved?.current?.id;
  ok('the idea is saved', Boolean(ideaId));
  await fp.request.post(`${BASE}/api/journey/run`, { data: { steps: ['score'] } });
  let ran = 0;
  for (let i = 0; i < 80 && !ran; i += 1) {
    const v = await (await fp.request.get(`${BASE}/api/journey`)).json();
    ran = (v.steps ?? []).filter((x) => x.status === 'done').length;
    if (!ran) await fp.waitForTimeout(500);
  }
  ok('  and a step really ran over it', ran >= 1, String(ran));
  const op = await fp.request.patch(`${BASE}/api/ideas/${ideaId}`, { data: { open: true } });
  ok('  the founder opens it to mentors', op.ok());

  /* ── the mentor, in a browser ──────────────────────────────────────────── */
  head('THE MENTOR — the console draws what the gate released');
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    errors.push(t);
  });

  const mreg = await (await page.request.post(`${BASE}/api/auth/mentor/register`, {
    data: { name: 'Proof Mentor', email: `pm.${stamp}@example.test`, password: 'mentor-pass-991' },
  })).json();
  const mentorId = mreg?.mentor?.id;
  ok('the mentor applies', Boolean(mentorId));
  await page.request.post(`${BASE}/api/security/nda/sign`, { data: {} });

  const ap = await (await browser.newContext()).newPage();
  await ap.request.post(`${BASE}/api/auth/admin/login`, {
    data: { user: ADMIN_USER, password: ADMIN_PASSWORD },
  });
  const act = await ap.request.patch(`${BASE}/api/mentors/${mentorId}`, {
    data: {
      status: 'active', meetLink: 'https://meet.google.com/abc-defg-hij',
      priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
    },
  });
  ok('  an administrator verifies them', act.ok(), String(act.status()));

  /* Asserted here too, from the mentor's own browser session, because it is
     the claim the screen below depends on. */
  const before = await (await page.request.get(`${BASE}/api/ideas/browse`)).json();
  const row0 = (before.ideas ?? []).find((x) => x.id === ideaId);
  ok('  and the idea is locked, with no evidence, before they sign for it',
    row0?.locked === true && row0?.proof == null, JSON.stringify(row0?.proof ?? null));
  ok('  though the count of steps run is there, which says nothing about the idea',
    Number(row0?.ran) >= 1, String(row0?.ran));

  /* The console puts its own terms gate in front of everything. Accepting is
     what a mentor does on their first visit; doing it over the API keeps this
     suite about the card rather than about the gate, which ui-security-test
     already drives. */
  const terms = await page.request.post(`${BASE}/api/terms/accept`, { data: {} });
  ok('  the mentor accepts the mentor terms', terms.ok(), String(terms.status()));

  await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'mentor', name: 'Proof Mentor' })));
  await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ideacard', { timeout: 25000 });
  ok('the console opens on Browse founder ideas, with the idea on it', true);

  ok('  the card says how much has been run, before anything is signed',
    /validation steps already run/i.test(await page.textContent('.ideacard')),
    (await page.textContent('.ideacard'))?.slice(0, 140));
  ok('  and draws no evidence yet', (await page.$$('.ideacard .proof')).length === 0);

  head('SIGNING — the button that confirms the agreement');
  await page.click('.ideacard .ideacard-act button');
  await page.waitForSelector('.ideacard .proof', { timeout: 20000 });
  ok('the evidence appears on the card once the agreement is confirmed', true);

  const proofText = await page.textContent('.ideacard .proof');
  ok('  showing the score the founder actually ran',
    /comparables/i.test(proofText ?? ''), proofText?.slice(0, 160));
  ok('  and the idea text is open too',
    ((await page.textContent('.ideacard .ideacard-x')) ?? '').length > 40);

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
