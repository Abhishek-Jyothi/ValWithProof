/* ─────────────────────────────────────────────────────────────────────────
   The four screens the notebook pages changed, in a real browser.

     the sidebar        ten sections down the left on a laptop, and the same
                        component back as a scrolling strip on a phone
     session setup      the field and the three steps, side by side, on the
                        mentor console AND in the founder app
     payment setup      the UPI form, the 80/20 split, and the 48-hour promise
     the founder tab    Session setup is a section of the founder app, and it
                        wears a dot until there is a link in it

   Screenshots are written to the directory given by SHOTS so a person can
   look at what the assertions only describe.

     node scripts/ui-notes-test.js
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readyMentor } from './mentor-ready.js';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const PORT = Number(process.env.PORT || 8141);
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS || join(tmpdir(), 'vwp-shots');
mkdirSync(SHOTS, { recursive: true });

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('\n  Playwright is not installed — skipping the browser test.\n');
  process.exit(0);
}

let passed = 0; const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  failures.push(label); console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  ${detail}` : ''}`);
  return false;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-notes-'));
const MENTOR_EMAIL = `asha.${Date.now()}@test.dev`;

const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    /* The Experts app has to be really running: half of this file is about
       a section of the FOUNDER's app, which is served from that feature. */
    VWP_DATA_DIR: dataDir, VWP_STORE: 'json',
    GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
    VWP_ADMIN_USER: 'uiadmin', VWP_ADMIN_PASSWORD: 'ui-admin-pw-1',
    VWP_LOG_LEVEL: 'error',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });

async function waitForBoot(ms = 25000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) return true; }
    catch { /* not yet */ }
    await sleep(250);
  }
  return false;
}

/* Sign in inside the page, so the cookie the gateway sets is the cookie the
   page then uses — rather than minting one here and hoping they match. */
const signIn = (page, path, body) => page.evaluate(([p, b]) =>
  fetch(p, { method: 'POST', credentials: 'same-origin',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
    .then((r) => r.status), [path, body]);

let browser = null;
try {
  if (!await waitForBoot()) { console.log(`gateway did not boot\n${bootLog}`); process.exit(1); }
  browser = await chromium.launch();

  /* ══ the mentor console ═══════════════════════════════════════════════ */
  console.log('\n  Mentor console — sidebar\n  ─────────────────────────────────────────────');
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 1000 } });
  /* The role marker the sign-in page writes. The portal's own guard bounces
     anybody without one to the picker, so a harness that opens /mentor
     directly has to arrive the way a person does. */
  await ctx.addInitScript(() => {
    try {
      sessionStorage.setItem('vwp.session',
        JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() }));
    } catch { /* the guard re-checks and bounces, which the test will show */ }
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  const reg = await page.evaluate((email) => fetch('/api/auth/mentor/register', {
    method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Asha Rao', email, password: 'mentor-pass-77',
      occupation: 'ex-VP Growth', company: 'Northwind', band: '10–14 yrs',
      expertise: ['Pricing & packaging'], domains: ['B2B SaaS'],
      priceMode: 'paid', sessionPriceInr: 1000, sessionMins: 45,
    }),
  }).then((r) => r.json().then((d) => ({ status: r.status, id: d?.mentor?.id }))), MENTOR_EMAIL);
  ok('the mentor account is created', reg.status === 201 && Boolean(reg.id), JSON.stringify(reg));
  await readyMentor(page.request, BASE, reg.id);

  /* Verified by an administrator, which is what puts the console into its
     ordinary state — an unverified applicant sees a waiting banner and a
     console with most of it greyed out, which is not the screen under test. */
  const jar = [];
  const admin = async (method, path, body) => {
    const r = await fetch(BASE + path, {
      method,
      headers: { 'content-type': 'application/json', ...(jar.length ? { cookie: jar.join('; ') } : {}),
        referer: `${BASE}/admin` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of r.headers.getSetCookie?.() ?? []) jar.push(c.split(';')[0]);
    return { status: r.status, data: await r.json().catch(() => null) };
  };
  await admin('POST', '/api/auth/admin/login', { user: 'uiadmin', password: 'ui-admin-pw-1' });
  const act = await admin('PATCH', `/api/mentors/${reg.id}`, {
    status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
    minPrice: 800, maxPrice: 2500, currency: 'INR',
  });
  ok('and verified by an administrator', act.status === 200, `status ${act.status}`);

  /* The price and the room belong to the mentor, so they are set the way a
     mentor sets them — through the console's own PATCH. An administrator
     asserting them would be testing a route nobody uses. */
  await page.evaluate(([id]) => fetch(`/api/mentors/${id}`, {
    method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ priceMode: 'paid', sessionPriceInr: 1000, sessionMins: 45,
      meetLink: 'https://meet.google.com/abc-defg-hij' }),
  }).then((r) => r.status), [reg.id]);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2500);

  /* Two gates stand in front of the console on a first sign-in — the terms,
     then session setup — and both are part of the product rather than
     obstacles to route around. Stepped through the way a mentor does: tick
     the box, agree, then leave setup for later (its own screen is asserted
     from the Session setup tab below, where a returning mentor meets it). */
  const tick = page.locator('.setup-in input[type="checkbox"], input[type="checkbox"]').first();
  if (await tick.count() && await tick.isVisible()) { await tick.check().catch(() => {}); await sleep(300); }
  const agree = page.locator('button:has-text("Agree and open my console")').first();
  if (await agree.count()) { await agree.click().catch(() => {}); await sleep(1500); }
  /* Then the Mentor Confidentiality Agreement. */
  const ndaTick = page.locator('.ndagate input[type="checkbox"]').first();
  if (await ndaTick.count() && await ndaTick.isVisible()) {
    await ndaTick.check().catch(() => {}); await sleep(200);
    await page.locator('button:has-text("Sign and continue")').first().click().catch(() => {});
    await sleep(1500);
  }
  const later = page.locator('button:has-text("I\'ll do this later"), button:has-text("Open my console")').first();
  if (await later.count() && await later.isVisible()) { await later.click().catch(() => {}); await sleep(1200); }
  await sleep(1200);

  ok('no JavaScript error on the console', errors.length === 0, errors[0] ?? '');
  if (process.env.DEBUG_UI) {
    await page.screenshot({ path: join(SHOTS, '00-debug.png'), fullPage: true });
    console.log('    url:', page.url());
    console.log('    tabs:', await page.evaluate(() => document.querySelectorAll('.tabs button').length),
      'console:', await page.evaluate(() => Boolean(document.querySelector('.console'))));
    console.log('    debug:', (await page.evaluate(() => document.body.innerText)).slice(0, 700));
  }

  const nav = page.locator('.console > .tabwrap .tabs button');
  const labels = await nav.allTextContents().catch(() => []);
  ok('the console draws its ten sections', labels.length === 10, `${labels.length}: ${labels.join(' | ').slice(0, 160)}`);
  ok('and in the order from the notes',
    labels.join('|').includes('Browse founder ideas')
    && labels.join('|').includes('Payment setup')
    && labels.join('|').includes('Profile'),
    labels.join(' | ').slice(0, 200));

  /* The sidebar is a sidebar: the nav sits to the LEFT of the panels rather
     than above them. Measured, not assumed — this is the whole change. */
  const geo = await page.evaluate(() => {
    const n = document.querySelector('.console > .tabwrap');
    const m = document.querySelector('.console-main');
    if (!n || !m) return null;
    const a = n.getBoundingClientRect(); const b = m.getBoundingClientRect();
    return { navRight: Math.round(a.right), mainLeft: Math.round(b.left), navWidth: Math.round(a.width) };
  });
  ok('the navigation is beside the main screen, not above it',
    Boolean(geo) && geo.navRight <= geo.mainLeft + 2, JSON.stringify(geo));
  ok('and it is a column of a sane width', Boolean(geo) && geo.navWidth > 150 && geo.navWidth < 260,
    JSON.stringify(geo));
  await page.screenshot({ path: join(SHOTS, '01-console-sidebar.png') });

  /* ══ session setup ════════════════════════════════════════════════════ */
  console.log('\n  Session setup — the field and the steps\n  ─────────────────────────────────────────────');
  await page.locator('.console .tabs button:has-text("Session setup")').first().click();
  await sleep(800);
  const howto = page.locator('.howto li');
  ok('three steps are drawn beside the field', await howto.count() === 3, String(await howto.count()));
  ok('step one names meet.google.com/new',
    (await page.locator('.howto a').first().getAttribute('href')) === 'https://meet.google.com/new');
  const sideBySide = await page.evaluate(() => {
    const cards = document.querySelectorAll('.console-main .grid.g2 > .card');
    if (cards.length < 2) return null;
    const a = cards[0].getBoundingClientRect(); const b = cards[1].getBoundingClientRect();
    return { aRight: Math.round(a.right), bLeft: Math.round(b.left), sameRow: Math.abs(a.top - b.top) < 8 };
  });
  ok('the field and the instructions are side by side',
    Boolean(sideBySide) && sideBySide.sameRow && sideBySide.aRight <= sideBySide.bLeft + 2,
    JSON.stringify(sideBySide));
  ok('and it says why the link is required',
    /attend an online meeting|cannot join|leads nowhere|founders cannot ring/i
      .test(await page.locator('.console-main').innerText()));
  await page.screenshot({ path: join(SHOTS, '02-session-setup.png') });

  /* ══ payment setup ════════════════════════════════════════════════════ */
  console.log('\n  Payment setup — manual payouts\n  ─────────────────────────────────────────────');
  await page.locator('.console .tabs button:has-text("Payment setup")').first().click();
  await sleep(1500);
  const pay = await page.locator('.console-main').innerText();
  ok('the UPI field is the form', await page.locator('#poUpi').count() === 1);
  ok('no Razorpay account number is asked for', await page.locator('#poAcct').count() === 0);
  ok('it states the 48-hour promise', /48 hours/.test(pay), pay.slice(0, 120));
  ok('and the ₹1,000 → ₹800 split', /₹1,000/.test(pay) && /₹800/.test(pay),
    (pay.match(/₹[\d,]+/g) || []).join(' ').slice(0, 80));
  ok('it says a person makes the transfer', /by hand/i.test(pay));
  await page.screenshot({ path: join(SHOTS, '03-payment-setup.png'), fullPage: true });

  /* ══ the same console on a phone ══════════════════════════════════════ */
  console.log('\n  The console at 400px\n  ─────────────────────────────────────────────');
  await page.setViewportSize({ width: 400, height: 900 });
  await sleep(900);
  const narrow = await page.evaluate(() => {
    const n = document.querySelector('.console > .tabwrap');
    const m = document.querySelector('.console-main');
    if (!n || !m) return null;
    return { navBottom: Math.round(n.getBoundingClientRect().bottom),
      mainTop: Math.round(m.getBoundingClientRect().top),
      scrollsSideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
  });
  ok('the sidebar goes back to being a strip above the panels',
    Boolean(narrow) && narrow.navBottom <= narrow.mainTop + 4, JSON.stringify(narrow));
  ok('and the page does not scroll sideways', Boolean(narrow) && !narrow.scrollsSideways,
    JSON.stringify(narrow));
  await page.screenshot({ path: join(SHOTS, '04-console-phone.png') });
  /* The console stays OPEN and goes back to laptop width. Its presence
     heartbeat is what puts this mentor on the instant board, and the ring
     test below needs somebody actually at their desk — a mentor marked
     available by a fixture is exactly the lie presence was written to
     remove. */
  await page.setViewportSize({ width: 1360, height: 1000 });
  await sleep(600);

  /* ══ the board does not flicker when the record changes ════════════════
     The bug behind "ringing does not work, and not every time".

     The console's beat used to live in an effect keyed on the mentor's
     status, instantOff and meetLink as well as their id — and React runs an
     effect's cleanup on any dependency change, not only on unmount. The
     cleanup sends a leaving beat. So saving a Meet link took the mentor OFF
     the instant board and put them back, and because the leaving beat is sent
     with `keepalive` the pair could land out of order and leave them off it
     with the console wide open.

     Driven here as the mentor actually does it: change the record, then ask
     the server whether they are still reachable. scripts/test-presence.js
     pins the server's half of the same fix over HTTP. */
  const onBoard = async () => {
    const d = await page.evaluate(async () => {
      const r = await fetch('/api/mentor/presence', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      return r.ok ? r.json() : null;
    });
    return d;
  };
  const before = await onBoard();
  ok('the open console puts this mentor on the instant board',
    Boolean(before) && before.live === true && before.availableUntil > Date.now(),
    JSON.stringify(before));

  /* A change to one of the three values the ring is gated on. */
  await page.evaluate(async () => {
    const me = await (await fetch('/api/auth/me')).json();
    await fetch('/api/mentors/' + encodeURIComponent(me.mentor.id), {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ meetLink: 'https://meet.google.com/xyz-abcd-efg' }),
    });
  });
  await sleep(2500);

  const after = await onBoard();
  ok('AND CHANGING THE MEET LINK DOES NOT KNOCK THEM OFF IT',
    Boolean(after) && after.live === true && after.availableUntil > Date.now(),
    JSON.stringify(after));
  ok('  with no reason given for not being rungable',
    Boolean(after) && after.blocker === null, String(after && after.blocker));

  /* ══ the founder's own session setup ══════════════════════════════════ */
  console.log('\n  Founder app — Session setup\n  ─────────────────────────────────────────────');
  const fctx = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  /* The Experts engine is a child process the gateway starts, so it comes up
     a beat after the gateway answers /api/health. Waited for rather than
     slept past: "not answering" is the failure this section would otherwise
     report as "the tab is missing". */
  let expertsUp = false;
  for (let i = 0; i < 60; i += 1) {
    const h = await fetch(`${BASE}/api/health`).then((r) => r.json()).catch(() => null);
    if ((h?.modules ?? []).some((m) => m.id === 'experts' && m.up)) { expertsUp = true; break; }
    await sleep(1000);
  }
  ok('the Experts engine came up', expertsUp);

  const fp = await fctx.newPage();
  const ferrors = [];
  fp.on('pageerror', (e) => ferrors.push(String(e)));
  await fp.goto(`${BASE}/f/experts/`, { waitUntil: 'domcontentloaded' });
  await sleep(800);
  await signIn(fp, '/api/auth/founder/register',
    { name: 'Dev Founder', email: `dev.${Date.now()}@test.dev`, password: 'founder-pass-77' });
  await fp.goto(`${BASE}/f/experts/#/session`, { waitUntil: 'domcontentloaded' });
  /* A hash change is not a page load, and the app booted above while signed
     out — which the Experts engine now refuses (gateway/security.js). The
     product only ever opens this app for somebody signed in, so it is loaded
     again, as that person. */
  await fp.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2500);

  ok('no JavaScript error in the founder app', ferrors.length === 0, ferrors[0] ?? '');
  if (process.env.DEBUG_UI) {
    console.log('    furl:', fp.url());
    console.log('    fbody:', (await fp.evaluate(() => document.body.innerText)).slice(0, 500));
  }
  const tabs = await fp.locator('#tabs button').allTextContents();
  /* Session setup left the founder tab row (Sept 2026); /session still
     resolves for old links, which is what this block goes on to read. */
  ok('Session setup is no longer a founder tab',
    !tabs.some((t) => /Session setup/.test(t)), tabs.join(' | '));
  ok('the founder gets the same three steps', await fp.locator('.howto li').count() === 3);
  ok('and is told it is required to meet a mentor',
    /required to attend an online meeting/i.test(await fp.locator('#view').innerText()));
  await fp.screenshot({ path: join(SHOTS, '05-founder-session-setup.png') });

  /* Saving it clears the dot — the one piece of state this page owns. */
  await fp.fill('.card.pad input.inp', 'meet.google.com/qwe-rtyu-iop');
  await fp.locator('button:has-text("Save link")').first().click();
  await sleep(1500);
  ok('saving a real Meet link is accepted',
    /Mentors you have met/i.test(await fp.locator('#view').innerText()),
    (await fp.locator('#view').innerText()).slice(0, 140));
  ok('and the unfinished mark comes off the tab', await fp.locator('#tabs .count.dot').count() === 0);
  await fp.screenshot({ path: join(SHOTS, '06-founder-session-saved.png') });

  /* ══ Start now, from the directory ════════════════════════════════════
     The row of mentors who are at their desk has a Start now button, and it
     used to mint a room and open it in a new tab — no request, no clock, no
     Cancel, and a mentor who had agreed to nothing. It now opens the profile
     with Instant selected, where the founder chooses how long the mentor has
     to confirm (2, 5 or 10 minutes) and asks — through call.js.

     This drives BOTH ends: the founder presses the button, and the assertion
     that matters is that a card appears on the mentor's console. A ring that
     only shows the caller a spinner is the failure this replaces. */
  console.log('\n  Browse — Start now rings\n  ─────────────────────────────────────────────');

  /* Free for this one, so the paywall is not what is under test. */
  await page.evaluate(([id]) => fetch(`/api/mentors/${id}`, {
    method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ priceMode: 'free', sessionPriceInr: 0 }),
  }).then((r) => r.status), [reg.id]);
  await sleep(2500);

  await fp.goto(`${BASE}/f/experts/#/browse`, { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const startNow = fp.locator('button:has-text("Start now")').first();
  ok('the mentor is on the at-their-desk row', await startNow.count() === 1,
    `${await startNow.count()} found`);

  if (await startNow.count()) {
    await startNow.click();
    /* Start now opens the Book Session sheet with the Instant row chosen.
       The founder no longer picks a 2/5/10 window — the MENTOR answers with
       when (instant handshake, Sept 2026) — so the goal is the only input. */
    const instantOn = fp.locator('.bs-body button.mtype.on', { hasText: /Instant meeting/i });
    await instantOn.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    ok('Start now opens the profile with Instant chosen', await instantOn.count() === 1);
    if (await instantOn.count()) {
      await fp.locator('.bs-body textarea.cwin-goal').fill('Fifteen minutes on pricing.');
      await fp.locator('.bs-body button', { hasText: /Request instant meeting/i }).last().click();
    }
    await sleep(3000);
  }

  const ring = fp.locator('.ringlayer .ringcard');
  ok('pressing it puts the ringing card on the founder screen', await ring.count() === 1,
    `${await ring.count()} cards`);
  const ringText = await ring.count() ? await ring.innerText() : '';
  ok('the card names who is being rung', /Asha/.test(ringText), ringText.slice(0, 120).replace(/\n/g, ' · '));
  ok('and says it is waiting for a confirm rather than that it is over',
    /Waiting for confirmation|being asked to confirm/i.test(ringText), ringText.slice(0, 160).replace(/\n/g, ' · '));
  ok('with a way out that is not an answer',
    await fp.locator('.ringlayer .ring-no:has-text("Cancel")').count() === 1);
  ok('no new tab was opened behind it', fctx.pages().length === 1, `${fctx.pages().length} pages`);
  await fp.screenshot({ path: join(SHOTS, '08-founder-ringing.png') });

  /* The other end. This is the whole point of the change. */
  await sleep(1500);
  const arrive = page.locator('.arrive');
  ok('and the mentor console is rung', await arrive.count() >= 1, `${await arrive.count()} cards`);
  if (await arrive.count()) {
    const a = await arrive.first().innerText();
    ok('naming the founder and what they want', /wants to meet now/i.test(a),
      a.slice(0, 120).replace(/\n/g, ' · '));
  }
  await page.screenshot({ path: join(SHOTS, '09-mentor-rung.png') });

  /* ══ the mentor is rung on the WHOLE screen ════════════════════════════
     The strip above is the queue and stays. What the founder had and the
     mentor did not was a call that takes the window — so a mentor reading
     Earnings, or scrolled past the top of Browse, had somebody waiting on a
     three-minute fuse somewhere off-screen. */
  const sheet = page.locator('.ringwrap .ringsheet');
  ok('THE MENTOR GETS THE FULL-SCREEN SHEET, not only the strip',
    await sheet.count() === 1, `${await sheet.count()} sheets`);

  const sheetText = await sheet.count() ? await sheet.innerText() : '';
  ok('  it names the founder', /Ravi|wants to meet right now/i.test(sheetText),
    sheetText.slice(0, 140).replace(/\n/g, ' · '));
  ok('  the answer is CONFIRM',
    await page.locator('.ringsheet-act button:has-text("Confirm")').count() === 1);
  ok('  with a decline beside it',
    await page.locator('.ringsheet-act button:has-text("Decline")').count() === 1);
  /* Case-insensitive on purpose: `.ringsheet-brand b` is uppercased in CSS,
     so innerText reads VALWITHPROOF. What matters is that the mark and the
     words are on the card, not their casing. */
  ok('  and it carries the brand, so it is not a browser dialog',
    /valwithproof/i.test(sheetText) && /instant session/i.test(sheetText));

  /* The clock, asserted as a clock rather than as a string that looks like
     one: read it twice, a second and a half apart, and require it to have
     gone DOWN. A frozen 2:59 is the failure this catches. */
  const clock = page.locator('.ringsheet-clock');
  const readClock = async () => {
    const t = (await clock.innerText()).trim();
    const m = /^(\d+):(\d{2})$/.exec(t);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  ok('  the countdown is on the sheet, in m:ss', (await readClock()) !== null,
    await clock.innerText().catch(() => '(none)'));
  const t1 = await readClock();
  await sleep(1600);
  const t2 = await readClock();
  ok('  AND IT IS ACTUALLY COUNTING DOWN', t1 !== null && t2 !== null && t2 < t1,
    `${t1}s → ${t2}s`);
  ok('  from inside the two-minute window the founder chose', t1 !== null && t1 > 0 && t1 <= 120,
    `${t1}s`);

  /* The reason the sheet exists, asserted as geometry and modality rather
     than by changing tab. The strip it replaces was rendered inside one
     tab's own panel, so a mentor on Earnings never saw it; this is a fixed
     layer over the window that the console cannot be used behind. Which is
     what being on a call should mean — and is why the tab underneath is
     unreachable until it is answered or hidden. */
  const layer = await page.evaluate(() => {
    const l = document.querySelector('.ringwrap');
    if (!l) return null;
    const r = l.getBoundingClientRect();
    const cs = getComputedStyle(l);
    return {
      fixed: cs.position === 'fixed',
      coversW: r.width >= window.innerWidth - 1,
      coversH: r.height >= window.innerHeight - 1,
      modal: l.getAttribute('aria-modal') === 'true',
      labelled: (l.getAttribute('aria-label') || '').length > 0,
    };
  });
  ok('  IT IS A FIXED LAYER OVER THE WHOLE WINDOW, not a panel inside a tab',
    Boolean(layer) && layer.fixed && layer.coversW && layer.coversH, JSON.stringify(layer));
  ok('  announced as a modal dialog naming who is calling',
    Boolean(layer) && layer.modal && layer.labelled, JSON.stringify(layer));

  /* And the console behind it really is out of reach. A tab that still takes
     a click under a ringing call is a call somebody walks away from without
     answering. */
  const earnings = page.locator('button[data-label="Earnings"]').first();
  let blocked = false;
  try {
    await earnings.click({ timeout: 1500 });
  } catch {
    blocked = true;
  }
  ok('  and the console underneath cannot be clicked while it rings', blocked,
    'the Earnings tab took a click through the ring');
  await page.screenshot({ path: join(SHOTS, '10-mentor-ring-sheet.png') });

  /* Hide is an escape hatch, not an answer. Closing the sheet must leave the
     request live and in the queue — a mentor who presses Hide has not
     declined anybody and has not refunded their money. */
  const hide = page.locator('.ringsheet button:has-text("Hide")').first();
  ok('  there is a way out that is not an answer', await hide.count() === 1);
  if (await hide.count()) {
    await hide.click();
    await sleep(700);
  }
  ok('  Hide takes the sheet down', await page.locator('.ringwrap .ringsheet').count() === 0,
    'the sheet stayed up');
  const stillQueued = await page.evaluate(async () => {
    const r = await fetch('/api/instant/inbox', { cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    return Array.isArray(d.requests) ? d.requests.length : -1;
  });
  ok('  and the request is STILL LIVE — Hide declined nobody', stillQueued >= 1,
    `${stillQueued} in the inbox`);
  /* The other half of Hide: the console comes back. A layer that blocks the
     page and a Hide that does not release it is a trap. */
  let freed = true;
  try {
    await page.locator('button[data-label="Earnings"]').first().click({ timeout: 3000 });
  } catch {
    freed = false;
  }
  ok('  and the console is usable again once it is hidden', freed,
    'the console was still blocked after Hide');
  ok('  while the request stays in the strip, where it can still be answered',
    await page.locator('.arrive').count() >= 1, `${await page.locator('.arrive').count()} cards`);

  /* Put it back — a live request left ringing would outlive this run. */
  await fp.locator('.ringlayer .ring-no:has-text("Cancel")').first().click().catch(() => {});
  await sleep(1200);

  await fctx.close();
  await ctx.close();

  /* ══ the admin's payout queue ═════════════════════════════════════════
     The list a person works through. Asserted for what it SAYS rather than
     for a populated row: getting a real payout onto it means driving a
     simulated Razorpay payment and a delivered meeting, which is exactly what
     scripts/test-money.js already does against the route. What a browser adds
     here is that the console reads the mode and offers the right control —
     Record payment, not Release payout, which under manual payouts would be
     a button that changed a colour and paid nobody. */
  console.log('\n  Admin — the payout queue\n  ─────────────────────────────────────────────');
  const actx = await browser.newContext({ viewport: { width: 1360, height: 1000 } });
  await actx.addInitScript(() => {
    try {
      sessionStorage.setItem('vwp.session',
        JSON.stringify({ role: 'admin', label: 'Admin', since: Date.now() }));
    } catch { /* the guard bounces, which the test will show */ }
  });
  const ap = await actx.newPage();
  const aerrors = [];
  ap.on('pageerror', (e) => aerrors.push(String(e)));
  await ap.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  await sleep(1000);
  await signIn(ap, '/api/auth/admin/login', { user: 'uiadmin', password: 'ui-admin-pw-1' });
  await ap.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const money = ap.locator('button:has-text("Money")').first();
  if (await money.count()) { await money.click().catch(() => {}); await sleep(2000); }
  const atext = await ap.evaluate(() => document.body.innerText);
  ok('no JavaScript error in the admin console', aerrors.length === 0, aerrors[0] ?? '');
  ok('the Money screen says payouts are sent by hand', /sent by hand/i.test(atext),
    atext.slice(0, 160).replace(/\n/g, ' '));
  ok('and names the 48-hour window', /within 48 hours/i.test(atext));
  await ap.screenshot({ path: join(SHOTS, '07-admin-money.png'), fullPage: true });
  await actx.close();
} finally {
  if (browser) await browser.close();
  child.kill('SIGTERM');
}

console.log(`\n  ─────────────────────────────────────────────\n  ${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`    ✗ ${f}`); process.exit(1); }
console.log(`  screenshots in ${SHOTS}\n`);
process.exit(0);
