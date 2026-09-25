/* ─────────────────────────────────────────────────────────────────────────
   The security layer, in a browser.

   scripts/test-security.js proves the rules over HTTP. This proves the
   screens that carry them do what they say:

     the profile        the founder's view of a mentor — the badge says only
                        what was checked, a new mentor reads as new rather than
                        as a perfect record, empty About sections are gone, and
                        the Confidentiality & safety card reports the NDA and
                        files a report
     the console        a mentor meets the NDA before the console, and a
                        request's brief stays locked until they confirm it for
                        that founder
     the room           a mentor who has not confirmed the NDA for a meeting
                        gets the agreement, not the founder's brief
     the admin          Trust & Safety shows the report and suspends the mentor

     node scripts/ui-security-test.js
     node scripts/ui-security-test.js --headed
     SHOTS=/some/dir node scripts/ui-security-test.js   (keeps screenshots)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readyMentor } from './mentor-ready.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8153);
const BASE = `http://127.0.0.1:${PORT}`;
const HEADED = process.argv.includes('--headed');
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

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
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name), fullPage: true }); };

const dataDir = mkdtempSync(join(tmpdir(), 'vwp-uisec-'));
const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_SERVICES: 'experts',
    VWP_DATA_DIR: dataDir,
    VWP_STORE: 'json',
    VWP_ADMIN_USER: 'secadmin',
    VWP_ADMIN_PASSWORD: 'sec-admin-pw-2231',
    VWP_ADMIN_ACCOUNTS: '',
    GATEWAY_PORT: String(PORT),
    PORT: String(PORT),
    HOST: '127.0.0.1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += d; });
child.stderr.on('data', (d) => { bootLog += d; });

async function waitFor(fn, ms = 40000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await fn().catch(() => false)) return true;
    await sleep(400);
  }
  return false;
}

const dayAt = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

let browser = null;

async function main() {
  const up = await waitFor(async () => {
    const h = await (await fetch(`${BASE}/api/health`)).json();
    return (h.modules ?? []).some((m) => m.id === 'experts' && m.up);
  });
  if (!up) { console.log(`\n  Gateway or Experts did not come up.\n${bootLog}`); process.exitCode = 1; return; }

  browser = await chromium.launch({ headless: !HEADED });
  const stamp = Date.now();
  const mctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const fctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const actx = await browser.newContext({ viewport: { width: 1440, height: 950 } });

  /* ── the people, over the API ─────────────────────────────────────────── */
  const mreg = await mctx.request.post(`${BASE}/api/auth/mentor/register`, {
    data: {
      name: 'Abhishek Jyothi', email: `aj.${stamp}@example.test`, password: 'mentor-pass-8812',
      occupation: 'AI&ML', company: 'ValWithProof', band: '0–2 yrs', tzOff: 5.5,
      linkedin: 'https://linkedin.com/in/abhishek-jyothi-624ab4293',
      sessionMins: 15, priceMode: 'free', meetLink: 'https://meet.google.com/abc-defg-hij',
    },
  });
  const mentorId = (await mreg.json()).mentor?.id;
  ok('a mentor applies', Boolean(mentorId), String(mreg.status()));
  await readyMentor(mctx.request, BASE, mentorId, { extra: { linkedin: 'https://linkedin.com/in/abhishek-jyothi-624ab4293' } });
  await mctx.request.patch(`${BASE}/api/mentors/${mentorId}`, {
    data: { avail: { [dayAt(2)]: [6, 7, 8], [dayAt(3)]: [6] }, meetLink: 'https://meet.google.com/abc-defg-hij' },
  });
  await actx.request.post(`${BASE}/api/auth/admin/login`, { data: { user: 'secadmin', password: 'sec-admin-pw-2231' } });
  /* Only the ID checked — the state in the screenshots this page was built
     from, where the old badge claimed all three. */
  await actx.request.patch(`${BASE}/api/mentors/${mentorId}`, { data: { status: 'active', idVerified: true } });

  await fctx.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'Farah Founder', email: `ff.${stamp}@example.test`, password: 'founder-pass-8812' },
  });

  /* ══ the mentor console: NDA gate ═══════════════════════════════════════ */
  console.log('\n  The console asks for the NDA\n  ─────────────────────────────────────────────');
  const mp = await mctx.newPage();
  const merr = [];
  mp.on('pageerror', (e) => merr.push(e.message));
  await mp.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await mp.evaluate(() => sessionStorage.setItem('vwp.session',
    JSON.stringify({ role: 'mentor', label: 'Mentor', since: Date.now() })));
  await mp.goto(`${BASE}/mentor`, { waitUntil: 'networkidle' });
  const terms = mp.locator('button', { hasText: /Agree and open my console/i }).first();
  await terms.waitFor({ state: 'visible', timeout: 25000 });
  await mp.locator('input[type=checkbox]').first().check();
  await terms.click();
  const ndaBtn = mp.locator('button', { hasText: /Sign and continue/i }).first();
  const sawGate = await ndaBtn.waitFor({ state: 'visible', timeout: 25000 }).then(() => true, () => false);
  ok('the Mentor Confidentiality Agreement stands in front of the console', sawGate);
  ok('  with its clauses', await mp.locator('.ndagate li').count() >= 5);
  ok('  and the button waits for the box', await ndaBtn.isDisabled());
  await shot(mp, '01-mentor-nda-gate.png');
  await mp.locator('.ndagate input[type=checkbox]').check();
  await ndaBtn.click();
  const later = mp.locator('button', { hasText: /I.ll do this later|Open my console/ }).first();
  if (await later.isVisible().catch(() => false)) await later.click();
  const inConsole = await waitFor(async () => (await mp.locator('.console').count()) > 0, 20000);
  ok('signing opens the console', inConsole);
  const status = await (await mctx.request.get(`${BASE}/api/security/nda`)).json();
  ok('  and the signature is on the server', status.signed === true, JSON.stringify(status.signature));

  /* ══ the founder's profile page ═════════════════════════════════════════ */
  console.log('\n  The mentor profile a founder reads\n  ─────────────────────────────────────────────');
  const fp = await fctx.newPage();
  const ferr = [];
  fp.on('pageerror', (e) => ferr.push(e.message));
  await fp.goto(`${BASE}/f/experts/#/mentor/${encodeURIComponent(mentorId)}`, { waitUntil: 'domcontentloaded' });
  await fp.locator('.hero h1').waitFor({ state: 'visible', timeout: 25000 });
  await fp.locator('.safe-status.ok').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  const heroTags = await fp.locator('.hero .tag').allTextContents();
  ok('the badge names only the check that was done', heroTags.some((t) => t.trim() === '✓ ID verified'),
    heroTags.join(' | '));
  ok('  and no longer claims LinkedIn and Company', !heroTags.some((t) => /LinkedIn/.test(t)), heroTags.join(' | '));
  ok('  and shows the NDA', heroTags.some((t) => /NDA signed/.test(t)), heroTags.join(' | '));
  const kv = await fp.locator('.hero .kv').innerText();
  ok('a mentor with no reviews reads as New, not 0.0★', /New/.test(kv) && !/0\.0★/.test(kv), kv.replace(/\s+/g, ' '));
  ok('experience shows the band rather than "0 yrs"', /0–2 yrs/.test(kv) && !/\b0 yrs/.test(kv), kv.replace(/\s+/g, ' '));
  ok('no completion rate is claimed for no sessions', /—\s*COMPLETION/i.test(kv), kv.replace(/\s+/g, ' '));
  const about = await fp.locator('.card', { hasText: 'About' }).first().innerText();
  ok('empty About sections are gone', !/Advisory areas/.test(about) && !/Works with/.test(about), about.slice(0, 160));
  ok('  and the missing bio is said once', /has not written a bio yet/.test(about));
  const safety = await fp.locator('.safecard').innerText();
  ok('the Confidentiality & safety card reports the signed agreement',
    /signed the Mentor Confidentiality Agreement/.test(safety), safety.slice(0, 200));
  const verif = await fp.locator('.card', { hasText: 'Verification' }).first().innerText();
  ok('the reliability boxes do not invent a record', /No sessions yet/.test(verif) && !/~0h/.test(verif),
    verif.replace(/\s+/g, ' ').slice(0, 200));
  ok('the booking card promises the NDA', /confirming the NDA/.test(await fp.locator('.buybar').locator('xpath=..').innerText()));
  ok('no stale Pay Now bar on a free mentor', await fp.locator('.pay-now').count() === 0);
  await shot(fp, '02-profile-1440.png');

  /* Report misuse */
  await fp.locator('.safecard button', { hasText: 'Report misuse' }).click();
  await fp.locator('#rep-cat').selectOption('off_platform');
  await fp.locator('#rep-det').fill('Asked me to pay over UPI directly and skip the platform.');
  await shot(fp, '03-report-modal.png');
  await fp.locator('.modal button', { hasText: 'Send report' }).click();
  const sent = await waitFor(async () => /administrator/i.test(await fp.locator('#toast').innerText()), 8000);
  ok('a founder can report the mentor from the profile', sent, await fp.locator('#toast').innerText());

  /* Book, so the console has a request */
  const book = await fctx.request.post(`${BASE}/f/experts/api/bookings`, {
    data: { mentorId, topic: 'Growth', goal: `Stealth pricing plan ${stamp} for the co-op pilot`, options: [{ date: dayAt(2), utcHour: 7 }] },
  });
  const bookingId = (await book.json()).id;
  ok('the founder requests a session', book.status() === 201, String(book.status()));

  /* Phone width */
  await fp.setViewportSize({ width: 390, height: 844 });
  await fp.reload({ waitUntil: 'domcontentloaded' });
  await fp.locator('.hero h1').waitFor({ state: 'visible', timeout: 25000 });
  await sleep(1200);
  const overflow = await fp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('the profile fits a phone without sideways scrolling', overflow <= 1, `overflow ${overflow}px`);
  await shot(fp, '04-profile-390.png');

  /* ══ the console: locked brief ══════════════════════════════════════════ */
  console.log('\n  A request waits for the NDA\n  ─────────────────────────────────────────────');
  await mp.reload({ waitUntil: 'domcontentloaded' });
  await mp.locator('.console').waitFor({ timeout: 20000 });
  await mp.locator('button', { hasText: /^Requests/ }).first().click();
  const lock = mp.locator('.ndalock').first();
  const locked = await lock.waitFor({ state: 'visible', timeout: 20000 }).then(() => true, () => false);
  ok('the request arrives with the brief locked', locked);
  ok('  the founder’s words are not on the page', !(await mp.content()).includes(`Stealth pricing plan ${stamp}`));
  const slotBtn = mp.locator('.item button', { hasText: /yours/ }).first();
  ok('  and the times cannot be accepted yet', await slotBtn.isDisabled());
  await shot(mp, '05-console-locked-brief.png');
  await lock.locator('button', { hasText: /Confirm NDA/ }).click();
  const opened = await waitFor(async () => (await mp.content()).includes(`Stealth pricing plan ${stamp}`), 15000);
  ok('confirming the NDA opens the brief', opened);
  ok('  and the times can be accepted', !(await slotBtn.isDisabled()));
  await shot(mp, '06-console-brief-open.png');

  /* ══ the room ════════════════════════════════════════════════════════════ */
  console.log('\n  The room asks first\n  ─────────────────────────────────────────────');
  const book2 = await fctx.request.post(`${BASE}/f/experts/api/bookings`, {
    data: { mentorId, topic: 'Hiring', goal: `Second secret ${stamp}`, options: [{ date: dayAt(3), utcHour: 6 }] },
  });
  const b2 = (await book2.json());
  const roomId = `mt-x-${b2.meet}`;
  const rp = await mctx.newPage();
  await rp.goto(`${BASE}/meeting?id=${encodeURIComponent(roomId)}&role=mentor&home=/mentor`, { waitUntil: 'domcontentloaded' });
  const gateSeen = await rp.locator('.ndacard').waitFor({ state: 'visible', timeout: 20000 }).then(() => true, () => false);
  ok('a mentor who has not confirmed the NDA for this meeting gets the agreement', gateSeen);
  ok('  and not the founder’s brief', !(await rp.content()).includes(`Second secret ${stamp}`));
  await shot(rp, '07-room-nda-gate.png');
  await rp.route('https://meet.google.com/**', (route) => route.fulfill({ status: 200, body: 'ok' }));
  await rp.locator('.ndatick input').check();
  await rp.locator('button', { hasText: /Confirm & open the room/ }).click();
  const inRoom = await waitFor(async () => (await rp.content()).includes(`Second secret ${stamp}`), 20000);
  ok('confirming opens the room with the brief', inRoom);
  ok('  under a confidentiality mark', await rp.locator('.ndamark').count() > 0);
  await shot(rp, '08-room-open.png');

  /* ══ the admin ═══════════════════════════════════════════════════════════ */
  console.log('\n  Trust & Safety\n  ─────────────────────────────────────────────');
  const ap = await actx.newPage();
  const aerr = [];
  ap.on('pageerror', (e) => aerr.push(e.message));
  await ap.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  await ap.locator('.topnav').waitFor({ timeout: 20000 });
  await ap.locator('.topnav button', { hasText: /Trust/ }).click();
  await ap.locator('h1', { hasText: 'Trust & Safety' }).waitFor({ timeout: 15000 });
  const reportRow = ap.locator('.item', { hasText: 'Off-platform payment' }).first();
  ok('the founder’s report is in the queue',
    await reportRow.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false));
  ok('the access record is intact', /Intact/.test(await ap.locator('.stat').nth(3).innerText()));
  await shot(ap, '09-admin-safety.png');
  await reportRow.locator('button', { hasText: 'Suspend mentor' }).click();
  await ap.locator('.modal button', { hasText: 'Suspend mentor' }).click();
  const suspended = await waitFor(async () => {
    const m = (await (await actx.request.get(`${BASE}/api/mentors`)).json()).mentors.find((x) => x.id === mentorId);
    return m?.status === 'suspended';
  }, 15000);
  ok('an administrator suspends the mentor from the report', suspended);
  /* The status flips first and the bookings are called off after it, so the
     founder's list is waited on rather than read once. */
  let fb = [];
  const calledOff = await waitFor(async () => {
    fb = await (await fctx.request.get(`${BASE}/f/experts/api/bookings`)).json();
    return fb.filter((b) => b.mentorId === mentorId).every((b) => ['cancelled', 'declined'].includes(b.status));
  }, 15000);
  ok('  and the founder’s sessions are called off', calledOff, fb.map((b) => b.status).join(','));
  await ap.locator('.tabs button', { hasText: 'Access record' }).click();
  await ap.locator('.item', { hasText: 'suspended mentor' }).first().waitFor({ timeout: 10000 }).catch(() => {});
  ok('the suspension is in the access record', await ap.locator('.item', { hasText: 'suspended mentor' }).count() > 0);
  await shot(ap, '10-admin-audit.png');

  ok('no JavaScript errors on any page', !merr.length && !ferr.length && !aerr.length,
    [...merr, ...ferr, ...aerr].slice(0, 3).join(' | '));
  void bookingId;
}

main().catch((err) => {
  failures.push(`the test itself threw: ${err.message}`);
  console.log(`\n  !! ${err.stack}`);
}).finally(async () => {
  try { await browser?.close(); } catch { /* closing */ }
  child.kill();
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ }
  console.log('\n  ─────────────────────────────────────────────');
  if (failures.length) {
    console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
    for (const f of failures) console.log(`    ✗ ${f}`);
    process.exit(1);
  }
  console.log(`  ${passed} passed.\n`);
  process.exit(0);
});
