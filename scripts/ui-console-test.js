/* ─────────────────────────────────────────────────────────────────────────
   The five things a person does before they do anything else.

   Every one of these was reported as "it does nothing", and every one of
   them is a place where an API test passes and the product is still broken:
   the route works, the button is not wired to it, or the button is wired and
   something moves out from under the cursor. Only a browser can tell.

     the front door     two roles, not three. Investor accounts are made by an
                        administrator, so a third tile was a door that answers
                        "apply and wait" to everyone who tries it.
     the password       the eye reveals it — and the click has to LAND, which
                        is the half that was broken: the global :active
                        transform replaced the one centring the button, it
                        jumped out from under the pointer mid-press, and the
                        click was dispatched on the wrapper instead.
     availability       one click opens one hour and it STAYS open. Mousedown
                        painting plus a click handler toggled it twice, so a
                        click did nothing at all; and a drag PATCHed once per
                        cell from a stale map, so most of the run was lost to
                        the race.
     the photograph     a founder has a face now, and the save carries a real
                        one — 400 KB of base64, six times the old body cap
                        that was silently rejecting every mentor's photo too.
     Join meeting       an instant request runs Request → Confirm → Start →
                        Join. The founder asks, is told the minutes the MENTOR
                        named, and only then gets Join — and the room opens as
                        the TOP document. This app is framed at /f/experts, so
                        navigating `window.location` opened a whole meeting
                        room inside the feature pane, which reads as nothing
                        happening.
     the mentor side    no "Founders can ring you now" card; a request is
                        answered with WHEN — 2, 5 or 10 minutes — and then
                        Start meeting.

     node scripts/ui-console-test.js
     node scripts/ui-console-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readyMentor } from './mentor-ready.js';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8137);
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

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-console-'));
const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_DATA_DIR: dataDir,
    VWP_STORE: 'json',
    GATEWAY_PORT: String(PORT),
    PORT: String(PORT),
    HOST: '127.0.0.1',
    /* The Experts app has to be real: the founder half of this file is about
       what happens INSIDE the frame the shell puts it in. */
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

/* A 64×64 PNG, written rather than committed: a binary fixture in the repo
   for one test is a file nobody can read in a diff. */
function makePng(path) {
  const crcTable = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc = (buf) => {
    let c = 0xFFFFFFFF;
    for (const b of buf) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const w = 64;
  const rows = [];
  for (let y = 0; y < w; y += 1) {
    const row = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x += 1) {
      row[1 + x * 3] = (x * 4) % 256;
      row[2 + x * 3] = (y * 4) % 256;
      row[3 + x * 3] = 120;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(w, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
  return path;
}

let browser = null;

async function main() {
  if (!await waitForBoot()) {
    console.log(`\n  Gateway did not come up on ${PORT}.\n${bootLog}`);
    process.exit(1);
  }
  browser = await chromium.launch({ headless: !HEADED });
  const stamp = Date.now();

  /* ══ 1 · the front door ═══════════════════════════════════════════════ */
  console.log('\n  The front door\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    /* The role picker is at /sign-in. `/` is the marketing page in front of
       it — the front door was split in two, and for a while this block was
       counting role tiles on the half that has none. */
    await page.goto(`${BASE}/sign-in`, { waitUntil: 'domcontentloaded' });
    const roles = await page.$$eval('.role[data-role]', (ns) => ns.map((n) => n.dataset.role));
    ok('two doors, not three', roles.length === 2, roles.join(','));
    ok('  founder', roles.includes('founder'));
    ok('  mentor', roles.includes('mentor'));
    ok('NO investor tile — an administrator makes those accounts',
      !roles.includes('investor'));
    ok('but /investor is still a real door for the people who have one',
      (await fetch(`${BASE}/investor`)).status === 200);
    const note = await page.textContent('.foot .note');
    ok('and the small print no longer promises otherwise', !/investor/i.test(note), note);
    await ctx.close();
  }

  /* ══ 2 · showing a password ═══════════════════════════════════════════ */
  console.log('\n  Showing a password\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/founder`, { waitUntil: 'domcontentloaded' });
    ok('the founder door has an eye', await page.isVisible('#pwReveal'));
    await page.fill('#password', 'hunter2hunter2');
    ok('  it starts hidden', await page.getAttribute('#password', 'type') === 'password');
    /* A real click, not element.click(): the bug was that the button moved
       between mousedown and mouseup, so only a trusted press finds it. */
    await page.click('#pwReveal');
    ok('CLICKING IT REVEALS THE PASSWORD',
      await page.getAttribute('#password', 'type') === 'text');
    ok('  and the button carries the state', await page.getAttribute('#pwReveal', 'aria-pressed') === 'true');
    ok('  and what was typed survives', await page.inputValue('#password') === 'hunter2hunter2');
    await page.click('#pwReveal');
    ok('  clicking again hides it', await page.getAttribute('#password', 'type') === 'password');
    await page.click('#pwReveal');
    await page.click('#tabIn');
    ok('changing form never leaves a password on screen',
      await page.getAttribute('#password', 'type') === 'password');

    await page.goto(`${BASE}/investor`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#iv-pw', { timeout: 20000 });
    ok('the investor door has one too', await page.isVisible('.pwreveal'));
    await page.fill('#iv-pw', 'abcd1234');
    await page.click('.pwreveal');
    ok('  and it works', await page.getAttribute('#iv-pw', 'type') === 'text');
    await ctx.close();
  }

  /* ══ 3 · the mentor's availability grid ═══════════════════════════════ */
  console.log('\n  Weekly availability\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const reg = await ctx.request.post(`${BASE}/api/auth/mentor/register`, {
      data: {
        name: 'Ada Slotwright', email: `slots.${stamp}@example.test`, password: 'slots12345',
        occupation: 'VP Product', company: 'Acme', years: 9,
        tzOff: 5.5, tzLabel: 'IST (UTC+5:30)', sessionMins: 45, priceMode: 'free',
      },
    });
    ok('a mentor account can be made', reg.status() === 201, String(reg.status()));
    await readyMentor(ctx.request, BASE, (await reg.json().catch(() => ({}))).mentor?.id);

    /* What the SERVER holds. Half of these checks exist because the paint and
       the record used to disagree. */
    const openHours = async () => {
      const me = await (await ctx.request.get(`${BASE}/api/auth/me`)).json();
      return Object.values(me.mentor?.avail ?? {}).reduce((n, hs) => n + hs.length, 0);
    };

    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
    /* Not `networkidle`: this console holds a live stream open and beats a
       presence heartbeat, so the network is never idle, and the page pulls a
       font from a CDN a sandbox may not reach. Everything below waits for the
       thing it needs. */
    await page.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });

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
    /* Session setup stands in front of the console for a mentor with no Meet
       link — the intended first screen, and not what this block is about. Take
       the escape hatch and carry on into the console behind it. */
    /* Onboarding (profile, then session setup) was completed over the API
       above — see scripts/mentor-ready.js. */

    await page.locator('button:text-is("Availability")').waitFor({ state: 'visible', timeout: 25000 });
    await page.click('button:text-is("Availability")');
    await sleep(600);

    ok('the week is drawn', (await page.$$('.slot')).length === 7 * 24,
      String((await page.$$('.slot')).length));
    ok('  and nothing is open yet', (await page.$$('.slot.mine')).length === 0);

    const slots = await page.$$('.dayscroll .slot');
    const one = slots[8];
    await one.click();
    await sleep(400);
    ok('ONE CLICK OPENS ONE HOUR', (await one.getAttribute('class')).includes('mine'),
      await one.getAttribute('class'));
    ok('  and says so to a screen reader', await one.getAttribute('aria-pressed') === 'true');
    await sleep(900);
    ok('  and it is still open a beat later — nothing toggled it back',
      (await page.$$('.slot.mine')).length === 1, String((await page.$$('.slot.mine')).length));
    ok('  and the server has it', (await openHours()) === 1, String(await openHours()));

    await one.click();
    await sleep(700);
    ok('clicking it again closes it', (await page.$$('.slot.mine')).length === 0);
    ok('  on the server too', (await openHours()) === 0, String(await openHours()));

    await slots[3].scrollIntoViewIfNeeded();
    await sleep(300);
    const boxes = [];
    for (let i = 3; i <= 7; i += 1) boxes.push(await slots[i].boundingBox());
    ok('  the run to drag is on screen',
      boxes.every((b) => b && b.y > 0 && b.y + b.height < page.viewportSize().height),
      JSON.stringify(boxes.map((b) => b && Math.round(b.y))));

    const drag = async () => {
      await page.mouse.move(boxes[0].x + 10, boxes[0].y + boxes[0].height / 2);
      await page.mouse.down();
      for (const b of boxes.slice(1)) {
        await page.mouse.move(b.x + 10, b.y + b.height / 2, { steps: 3 });
        await sleep(40);
      }
      await page.mouse.up();
      await sleep(900);
    };
    await drag();
    ok('A DRAG OPENS THE WHOLE RUN', (await page.$$('.slot.mine')).length === 5,
      String((await page.$$('.slot.mine')).length));
    ok('  and ALL FIVE reach the server, not whichever request landed last',
      (await openHours()) === 5, String(await openHours()));
    await drag();
    ok('dragging back over an open run closes it',
      (await page.$$('.slot.mine')).length === 0, String((await page.$$('.slot.mine')).length));
    ok('  and empties the record', (await openHours()) === 0, String(await openHours()));

    await slots[12].focus();
    await page.keyboard.press('Enter');
    await sleep(500);
    ok('Enter on a focused hour opens it', (await page.$$('.slot.mine')).length === 1,
      String((await page.$$('.slot.mine')).length));
    await page.keyboard.press(' ');
    await sleep(500);
    ok('  and Space closes it', (await page.$$('.slot.mine')).length === 0);

    await page.click('button:text-is("Apply to these days")');
    await sleep(1200);
    const painted = (await page.$$('.slot.mine')).length;
    ok('the weekly pattern fills the grid', painted > 0, String(painted));
    ok('  and is saved whole', (await openHours()) === painted,
      `screen ${painted} / server ${await openHours()}`);

    /* Whichever day the pattern actually opened. `Clear` is correctly disabled
       on a day with nothing on it, and "Apply to these days" applies to the
       days that are SELECTED — which need not include the first column. The
       old `[0]` waited thirty seconds on a disabled button and called the
       product broken. */
    const clears = page.locator('.daytools button:text-is("Clear")');
    let clearedOne = false;
    for (let i = 0, n = await clears.count(); i < n; i += 1) {
      if (!await clears.nth(i).isEnabled()) continue;
      await clears.nth(i).click();
      clearedOne = true;
      break;
    }
    ok('a day the pattern opened offers Clear', clearedOne,
      'every Clear was disabled, so the pattern opened nothing');
    await sleep(900);
    const after = (await page.$$('.slot.mine')).length;
    ok('Clear empties one day and leaves the rest', after > 0 && after < painted,
      `${painted} → ${after}`);
    ok('  and that is what is on file', (await openHours()) === after,
      `screen ${after} / server ${await openHours()}`);
    await ctx.close();
  }

  /* ══ 4 · the founder's photograph ═════════════════════════════════════ */
  console.log('\n  A founder has a face\n  ─────────────────────────────────────────────');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await ctx.request.post(`${BASE}/api/auth/founder/register`, {
      data: { name: 'Ravi Founder', email: `face.${stamp}@example.test`, password: 'photos12345' },
    });
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'founder', label: 'Founder', since: Date.now() })));
    await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
    await sleep(1500);
    await page.evaluate(() => window.VWPProfile.open());
    await page.waitForSelector('.fp-photo', { timeout: 15000 });

    ok('the wizard asks for one, first thing', await page.isVisible('#fp-photo-btn'));
    ok('  and shows initials until there is one',
      (await page.textContent('#fp-face')).trim() === 'RF', await page.textContent('#fp-face'));

    const png = join(dataDir, 'face.png');
    makePng(png);
    await page.setInputFiles('#fp-photo-file', png);
    await page.waitForSelector('#fp-face img', { timeout: 15000 });
    const src = await page.getAttribute('#fp-face img', 'src');
    ok('THE CHOSEN PHOTOGRAPH IS SHOWN BACK', Boolean(src));
    ok('  re-encoded in the browser, so the network never carries the original',
      src.startsWith('data:image/jpeg;base64,'), src.slice(0, 40));
    ok('  and small enough for the record',
      src.length * 0.75 < 512 * 1024, `${Math.round(src.length * 0.75 / 1024)} KB`);
    ok('  with a way to take it off again', await page.isVisible('#fp-photo-rm'));

    const before = await (await ctx.request.get(`${BASE}/api/founder/profile`)).json();
    ok('nothing is stored until the step is saved', !before.profile.photo);

    await page.fill('#fp-company', 'Loomly Ops');
    await page.click('[data-act="next"]');
    await sleep(1600);
    const saved = await (await ctx.request.get(`${BASE}/api/founder/profile`)).json();
    ok('SAVING THE STEP STORES IT', saved.profile.photo === src,
      (saved.profile.photo || '(empty)').slice(0, 40));
    ok('  along with the rest of the step', saved.profile.company === 'Loomly Ops');
    ok('  and the meter counts it', !saved.completeness.missing.includes('photo'),
      JSON.stringify(saved.completeness.missing));
    ok('the corner of the shell shows the face', await page.isVisible('#whoIni img'));

    await page.evaluate(() => window.VWPProfile.close());
    await page.evaluate(() => window.VWPProfile.open());
    await page.waitForSelector('.fp-photo', { timeout: 15000 });
    ok('reopening the wizard still has it', await page.isVisible('#fp-face img'));
    await page.click('#fp-photo-rm');
    await page.click('[data-act="next"]');
    await sleep(1400);
    const gone = await (await ctx.request.get(`${BASE}/api/founder/profile`)).json();
    ok('and Remove really removes it', gone.profile.photo === '');
    ok('nothing threw in the page', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ══ 5 · Request → Confirm → Start → Join ═══════════════════════════ */
  console.log('\n  Join meeting\n  ─────────────────────────────────────────────');
  {
    const mctx = await browser.newContext();
    const mreg = await mctx.request.post(`${BASE}/api/auth/mentor/register`, {
      data: {
        name: 'Priya Raman', email: `ring.${stamp}@example.test`, password: 'ringing12345',
        tzOff: 0, sessionMins: 30, priceMode: 'free',
      },
    });
    const mentorId = (await mreg.json()).mentor.id;
    await readyMentor(mctx.request, BASE, mentorId);
    /* An instant meeting opens the mentor's own room; the gateway refuses to
       ring without one. */
    await mctx.request.patch(`${BASE}/api/mentors/${mentorId}`, {
      data: { meetLink: 'https://meet.google.com/abc-defg-hij', availableUntil: Date.now() + 3600_000 },
    });
    /* Only an approved mentor who has signed the Mentor Confidentiality
       Agreement may ring a founder (gateway/security.js). */
    const actx = await browser.newContext();
    await actx.request.post(`${BASE}/api/auth/admin/login`, {
      data: { user: process.env.VWP_ADMIN_USER || '000001', password: process.env.VWP_ADMIN_PASS || '15081947' },
    });
    await actx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { status: 'active' } });
    await actx.close();
    await mctx.request.post(`${BASE}/api/security/nda/sign`, { data: {} });

    const fctx = await browser.newContext();
    const page = await fctx.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await fctx.request.post(`${BASE}/api/auth/founder/register`, {
      data: { name: 'Ravi Founder', email: `ringf.${stamp}@example.test`, password: 'ringing12345' },
    });
    const meF = await (await fctx.request.get(`${BASE}/api/auth/me`)).json();
    const founderId = meF.founder?.founderId ?? meF.founder?.id ?? '';
    ok('both people exist', Boolean(mentorId && founderId), `${mentorId} / ${founderId}`);

    /* A mentor may always open a conversation, and a conversation is what
       makes somebody a contact they are allowed to ring. */
    const th = await mctx.request.post(`${BASE}/api/threads`, { data: { founderId } });
    ok('the mentor can start a conversation', [200, 201].includes(th.status()), String(th.status()));

    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'founder', label: 'Founder', since: Date.now() })));
    /* The shell frames a feature only once the supervisor says it is running,
       and the Experts engine takes a few seconds to come up on a cold boot.
       Waiting on the frame rather than on a fixed sleep. */
    await page.goto(`${BASE}/app/experts`, { waitUntil: 'domcontentloaded' });
    let framed = null;
    for (let i = 0; i < 60 && !framed; i += 1) {
      await sleep(1000);
      framed = page.frames().find((f) => f.url().includes('/f/experts')) ?? null;
    }
    if (!ok('the founder is inside the FRAMED app — which is the whole point',
      Boolean(framed), page.frames().map((f) => f.url()).join(' | '))) {
      console.log('      (the Experts engine did not come up — the rest of this section needs it)');
      await mctx.close(); await fctx.close();
      return;
    }
    /* And the app inside it has to have booted its own modules. */
    await framed.waitForSelector('body *', { timeout: 20000 }).catch(() => {});
    await sleep(1500);

    /* ── the founder asks, from the mentor's profile ─────────────────── */
    /* The shell offers the profile wizard on a first visit and its scrim sits
       in the TOP document, over the frame. Out of the way first. */
    const noWizard = async () => {
      for (let i = 0; i < 10; i += 1) {
        await page.evaluate(() => { try { window.VWPProfile?.close(); } catch { /* not a founder */ } });
        if (!(await page.locator('.fp-scrim').count())) return;
        await sleep(400);
      }
    };
    await sleep(1500);
    await noWizard();
    await framed.evaluate((id) => { location.hash = `#/mentor/${id}`; }, mentorId);
    /* The meeting options live in the Book Session sheet since the profile
       became three tabs and a button — open it first. */
    const bookBtn = framed.locator('button.hero-book');
    await bookBtn.waitFor({ state: 'visible', timeout: 25000 });
    await noWizard();
    await bookBtn.click();
    const instantRow = framed.locator('.bs-body button.mtype', { hasText: 'Instant meeting' });
    await instantRow.waitFor({ state: 'visible', timeout: 25000 });
    await noWizard();
    await instantRow.click();
    const ask = framed.locator('.bs-body .cwin');
    const hasAsk = await ask.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
    ok('choosing Instant says what the waiting will look like', hasAsk);
    const askText = (await ask.innerText().catch(() => '')).replace(/\s+/g, ' ');
    ok('  the mentor answers within two minutes', /2 minutes to answer/.test(askText), askText.slice(0, 220));
    ok('  and their answer says how soon they can start',
      /2, 5 or 10 minutes/.test(askText), askText.slice(0, 220));
    ok('  THE FOUNDER IS ASKED TO CHOOSE NOTHING',
      await framed.locator('.cwin-opt').count() === 0);
    await framed.locator('.bs-body textarea.cwin-goal').fill('Fifteen minutes on your pricing page.');
    const askBtn = framed.locator('.bs-body .buybar button.btn.p').last();
    ok('  the button says what it does', /instant/i.test(await askBtn.textContent()), await askBtn.textContent());
    await askBtn.click();

    await framed.locator('.ringcard').waitFor({ state: 'visible', timeout: 25000 });
    ok('THE REQUEST TAKES THE SCREEN', await framed.locator('.ringcard').isVisible());
    ok('  it names who is being asked', /Priya/.test(await framed.textContent('.ring-name')));
    ok('  and that they are being asked to confirm',
      /asked to confirm/.test(await framed.textContent('.ring-what')), await framed.textContent('.ring-what'));
    const clock0 = await framed.textContent('.ring-clock');
    ok('  with the 2-minute clock to answer', /^[12]:\d\d$/.test(clock0), clock0);
    ok('  and no Join yet', await framed.locator('.ring-yes').count() === 0);

    const mineRow = (await (await fctx.request.get(`${BASE}/api/instant/mine`)).json()).requests?.[0];
    const reqId = mineRow?.id;
    ok('the request is on the server', Boolean(reqId));
    ok('  carrying no window yet — the mentor names it', mineRow?.startMins == null,
      String(mineRow?.startMins));

    await noWizard();

    /* ── the mentor confirms ─────────────────────────────────────────── */
    const conf = await mctx.request.post(`${BASE}/api/instant/${reqId}/confirm`, {
      data: { startMins: 10 },
    });
    ok('the mentor confirms, and says when', conf.status() === 200, String(conf.status()));
    const sawConfirmed = await framed.locator('.ring-status', { hasText: 'Confirmed' })
      .waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false);
    ok('THE FOUNDER SEES "CONFIRMED", AND THE MINUTES THEY WERE PROMISED', sawConfirmed,
      await framed.locator('.ringcard').innerText().catch(() => ''));
    ok('  naming them, rather than describing the wait',
      /can start in 10 min/.test(await framed.textContent('.ring-status').catch(() => '')),
      await framed.textContent('.ring-status').catch(() => ''));
    ok('  still with no Join button', await framed.locator('.ring-yes').count() === 0);
    ok('  and a clock counting down to it',
      /until they start/.test(await framed.textContent('.ring-left')),
      await framed.textContent('.ring-left'));
    ok('  and the top window is still the app shell', /\/app\/experts$/.test(page.url()), page.url());

    /* ── the mentor starts ───────────────────────────────────────────── */
    const go = await mctx.request.post(`${BASE}/api/instant/${reqId}/start`);
    ok('the mentor starts the meeting', go.status() === 200, String(go.status()));
    const join = framed.locator('.ring-yes', { hasText: 'Join meeting' });
    const sawJoin = await join.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false);
    ok('ONLY NOW IS THERE A JOIN BUTTON', sawJoin);
    await noWizard();

    await join.click();
    await page.waitForURL(/\/meeting\?/, { timeout: 25000 }).catch(() => {});
    await sleep(1200);
    ok('JOIN OPENS THE MEETING ROOM', /\/meeting\?/.test(page.url()), page.url());
    ok('  as the TOP document, not inside the feature pane',
      !page.frames().some((f) => f.url().includes('/f/experts')),
      page.frames().map((f) => f.url()).join(' | '));
    ok('  knowing which side the founder is on', /role=founder/.test(page.url()), page.url());
    ok('  and how to get back', /home=%2Fapp|home=\/app/.test(page.url()), page.url());
    const meetingId = (await go.json()).meetingId;
    ok('  into the meeting the mentor started', page.url().includes(encodeURIComponent(meetingId)), page.url());

    /* Mentors no longer ring founders. */
    const inv = await mctx.request.post(`${BASE}/api/instant/invite`, {
      data: { founderId, goal: 'Fifteen minutes', sessionMins: 30 },
    });
    ok('the mentor invite route is gone', inv.status() === 410, String(inv.status()));

    /* ══ 6 · the mentor console: Confirm, then Start ══════════════════════ */
    console.log('\n  The mentor console\n  ─────────────────────────────────────────────');
    await mctx.request.post(`${BASE}/api/meetings/${encodeURIComponent(meetingId)}/end`);
    const mp = await mctx.newPage();
    const merr = [];
    mp.on('pageerror', (e) => merr.push(e.message));
    await mp.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await mp.evaluate(() => sessionStorage.setItem('vwp.session',
      JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
    await mp.goto(`${BASE}/mentor`, { waitUntil: 'domcontentloaded' });
    const terms = mp.locator('button', { hasText: /Agree and open my console/i }).first();
    if (await terms.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) {
      await mp.locator('input[type=checkbox]').first().check();
      await terms.click();
    }
    for (let i = 0; i < 20; i += 1) {
      if (await mp.locator('.console').count()) break;
      const later = mp.locator('button', { hasText: /I.ll do this later|Open my console/ }).first();
      if (await later.isVisible().catch(() => false)) await later.click().catch(() => {});
      await sleep(700);
    }
    ok('the console opens', await mp.locator('.console').count() > 0);
    await sleep(1500);
    const body = await mp.locator('body').innerText();
    ok('THE "FOUNDERS CAN RING YOU NOW" CARD IS GONE',
      !/Founders can ring you now/.test(body) && await mp.locator('.now-card').count() === 0);
    ok('  with its on/off switch', !/Instant meetings are off/.test(body)
      && await mp.locator('button', { hasText: /^Turn (off|on)$/ }).count() === 0);
    ok('  its "open a room and send a link"', !/open a room and send a link/i.test(body));
    ok('  and "Start an instant meeting with someone"', !/Start an instant meeting with someone/i.test(body)
      && await mp.locator('.invite-open').count() === 0);

    const ask2 = await fctx.request.post(`${BASE}/api/instant/request`, {
      data: { mentorId, goal: 'A second look at pricing.', sessionMins: 30 },
    });
    ok('the founder asks again', ask2.status() === 201, `${ask2.status()} ${(await ask2.text()).slice(0, 120)}`);

    const sheet = mp.locator('.ringsheet');
    await sheet.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    ok('THE REQUEST TAKES THE MENTOR\'S SCREEN', await sheet.isVisible().catch(() => false));
    const sheetText = await sheet.innerText().catch(() => '');
    ok('  on a clock to answer, not to confirm a window the founder chose',
      /left to answer/.test(sheetText) && !/left to confirm/.test(sheetText),
      sheetText.replace(/\s+/g, ' ').slice(0, 200));

    /* The mentor's half of the handshake: yes, and WHEN. */
    const win = sheet.locator('.startwin-opt');
    ok('  ASKING WHEN THEY CAN START', /When can you start/i.test(sheetText));
    ok('  with 2, 5 and 10 minutes to choose from', await win.count() === 3
      && (await win.allInnerTexts()).join(' ').replace(/\s+/g, ' ') === '2 min 5 min 10 min',
      (await win.allInnerTexts()).join(' | '));
    ok('  five preselected, so a mentor who just presses Confirm promises something sane',
      await sheet.locator('.startwin-opt.on[data-mins="5"]').count() === 1);
    ok('  and Confirm says what it is about to promise',
      await sheet.locator('button', { hasText: /^Confirm · start in 5 min$/ }).count() === 1,
      (await sheet.locator('.ringsheet-act button').allInnerTexts()).join(' | '));
    ok('  with Decline beside it', await sheet.locator('button', { hasText: /^Decline$/ }).count() === 1);
    ok('  and no Start before the confirm', await sheet.locator('button', { hasText: 'Start meeting' }).count() === 0);
    ok('the strip lists it too', await mp.locator('.arrive[data-phase="waiting"]').count() === 1);
    ok('  and can be answered there without going back to full screen',
      await mp.locator('.arrive .startwin-opt').count() === 3);

    /* Pick ten, and the promise on the button follows the pick. */
    await sheet.locator('.startwin-opt[data-mins="10"]').click();
    ok('PICKING TEN CHANGES THE PROMISE',
      await sheet.locator('button', { hasText: /^Confirm · start in 10 min$/ }).count() === 1,
      (await sheet.locator('.ringsheet-act button').allInnerTexts()).join(' | '));
    ok('  and the strip underneath agrees — one answer, drawn twice',
      await mp.locator('.arrive .startwin-opt.on[data-mins="10"]').count() === 1);

    await sheet.locator('button', { hasText: /^Confirm · start in 10 min$/ }).click();
    const startBtn = sheet.locator('button', { hasText: 'Start meeting' });
    const sawStart = await startBtn.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
    ok('CONFIRMING TURNS THE SHEET INTO START MEETING', sawStart);
    const confirmedText = await sheet.innerText().catch(() => '');
    ok('  saying it is confirmed', /Confirmed/.test(confirmedText));
    ok('  reading back the ten minutes they promised', /You said\s+10 min/.test(confirmedText),
      confirmedText.replace(/\s+/g, ' ').slice(0, 220));
    ok('  and the question is not asked twice', await sheet.locator('.startwin-opt').count() === 0);
    ok('  with a start clock', /left to start/.test(confirmedText));
    ok('  and a way to back out', await sheet.locator('button', { hasText: /Can.t make it/ }).count() === 1);
    ok('the strip shows it confirmed', await mp.locator('.arrive[data-phase="confirmed"]').count() === 1);
    const fState = await (await fctx.request.get(`${BASE}/api/instant/mine`)).json();
    ok('the founder is waiting on the start',
      (fState.requests ?? []).some((r) => r.status === 'accepted' && !r.startedAt), JSON.stringify(fState).slice(0, 160));
    ok('  on the clock the mentor named, not a default',
      (fState.requests ?? []).some((r) => r.status === 'accepted' && r.startMins === 10),
      JSON.stringify((fState.requests ?? []).map((r) => r.startMins)));

    const popup = mctx.waitForEvent('page', { timeout: 8000 }).catch(() => null);
    await startBtn.click();
    await mp.waitForURL(/\/meeting\?/, { timeout: 20000 }).catch(() => {});
    ok('START MEETING TAKES THE MENTOR INTO THE ROOM', /\/meeting\?.*role=mentor/.test(mp.url()), mp.url());
    const fAfter = await (await fctx.request.get(`${BASE}/api/instant/mine`)).json();
    ok('  and the founder can now join', (fAfter.requests ?? []).some((r) => r.startedAt && r.meet?.url),
      JSON.stringify(fAfter).slice(0, 160));
    const extra = await popup;
    if (extra) await extra.close().catch(() => {});
    ok('nothing threw in the console', merr.length === 0, merr.slice(0, 3).join(' | '));

    ok('nothing threw in the page', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
    await mctx.close();
    await fctx.close();
  }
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
