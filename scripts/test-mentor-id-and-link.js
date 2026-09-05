/* ─────────────────────────────────────────────────────────────────────────
   Two promises this product now makes, tested rather than assumed.

   ONE — A SESSION THAT IS OVER IS NOT A DOOR.

   A confirmed booking used to carry the mentor's own Google Meet link
   forever. Nothing on the ordinary path ever ends anything: the two of them
   talk on Meet and never open this product's room, so no meeting record is
   written, no `endedAt` is set, and the founder's card kept offering a live
   way into the mentor's personal room a week later. The rule under test is
   that the SLOT expires the link on its own, with a grace window for a
   session that overruns.

   TWO — THE TICK HAS A DOCUMENT BEHIND IT.

   "Government ID ✓" was a flag an administrator set with nothing attached.
   A mentor can now send the document, and the three things worth asserting
   are that it reaches the administrator, that replacing it un-ticks the
   check it was the evidence for, and — the one that matters most — that
   nobody else can open it. A founder who has booked this mentor is still
   nobody else.

     node scripts/test-mentor-id-and-link.js --boot

   Exits non-zero on the first failure.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
function dirname(p) { return p.slice(0, p.lastIndexOf('/')); }

const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8127 : 8080));
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* The mentor the seeded bookings belong to. Fixed rather than the one the
   test registers, because the store has to be written before the gateway —
   and therefore before any registration — exists. */
const SEED_MENTOR_ID = 'm_seed_test';

function agent() {
  let cookie = '';
  return async function call(path, opts = {}) {
    const res = await fetch(BASE + path, {
      ...opts,
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not json */ }
    return { status: res.status, json, text };
  };
}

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

/* A one-pixel PNG, as the browser would send it. Real bytes, because the
   file store checks the leading ones and a base64 blob of zeroes is exactly
   what it is supposed to refuse. */
const PNG_1PX = 'data:image/png;base64,'
  + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function run() {
  console.log('\n  The ID document, and the link that expires\n  ─────────────────────────────────────────────');

  const admin = agent();
  const mentor = agent();
  const founder = agent();
  const stamp = Date.now();

  const mEmail = `mentor.${stamp}@example.test`;
  const apply = await mentor('/api/auth/mentor/register', {
    method: 'POST',
    body: {
      name: 'Priya Raman', email: mEmail, password: 'mentor-pass-1234',
      company: 'Northwind', meetLink: 'https://meet.google.com/abc-defg-hij',
    },
  });
  if (!ok('a mentor can apply', apply.status === 201 || apply.status === 200,
    `HTTP ${apply.status} ${apply.text.slice(0, 200)}`)) return;
  const mentorId = apply.json?.mentor?.id;

  const signedIn = await admin('/api/auth/admin/login', {
    method: 'POST', body: { user: '000001', password: '15081947' },
  });
  if (!ok('an administrator can sign in', signedIn.status === 200,
    `HTTP ${signedIn.status} ${signedIn.text.slice(0, 160)}`)) return;
  await admin(`/api/mentors/${encodeURIComponent(mentorId)}`, {
    method: 'PATCH', body: { status: 'active' },
  });

  const fEmail = `founder.${stamp}@example.test`;
  await founder('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Arjun Mehta', email: fEmail, password: 'founder-pass-1234' },
  });

  /* ══════════════════════════════ the government ID ══ */
  console.log('\n  A document behind the tick');

  const seen = await admin('/api/mentors');
  const before = (seen.json?.mentors ?? []).find((m) => m.id === mentorId);
  ok('an administrator sees no document to begin with', before?.idDoc == null,
    JSON.stringify(before?.idDoc));

  /* Pointing the record at a file that does not exist is the forgery this
     route exists to refuse. */
  const ghost = await mentor('/api/mentor/id-document', {
    method: 'POST', body: { fileId: 'f_nosuchfile', docType: 'passport' },
  });
  ok('a file id that names nothing is refused', ghost.status === 400, `HTTP ${ghost.status}`);

  const up = await mentor('/api/files', {
    method: 'POST', body: { files: [{ name: 'passport.png', dataUrl: PNG_1PX }] },
  });
  if (!ok('the mentor can upload the document', up.status === 201,
    `HTTP ${up.status} ${up.text.slice(0, 200)}`)) return;
  const fileId = up.json?.files?.[0]?.id;

  const claimed = await mentor('/api/mentor/id-document', {
    method: 'POST', body: { fileId, docType: 'passport' },
  });
  ok('and attach it to their record', claimed.status === 200,
    `HTTP ${claimed.status} ${claimed.text.slice(0, 200)}`);
  ok('  it keeps a reference, never the bytes',
    claimed.json?.idDoc?.fileId === fileId && !('dataUrl' in (claimed.json?.idDoc ?? {})));
  ok('  and the type they said it was', claimed.json?.idDoc?.docType === 'passport');

  const afterUpload = await admin('/api/mentors');
  const adminSees = (afterUpload.json?.mentors ?? []).find((m) => m.id === mentorId);
  ok('THE ADMINISTRATOR SEES IT', adminSees?.idDoc?.fileId === fileId,
    JSON.stringify(adminSees?.idDoc));
  ok('  with the file name, so they know what they are opening',
    adminSees?.idDoc?.name === 'passport.png', adminSees?.idDoc?.name);

  const adminOpens = await admin(`/api/files/${encodeURIComponent(fileId)}?inline=1`);
  ok('  and can open it', adminOpens.status === 200, `HTTP ${adminOpens.status}`);

  /* The gate. A founder is a signed-in user with a legitimate reason to know
     this mentor exists, and that is not a reason to see their passport. */
  const founderTries = await founder(`/api/files/${encodeURIComponent(fileId)}`);
  ok('A FOUNDER CANNOT OPEN IT', founderTries.status === 404, `HTTP ${founderTries.status}`);

  const stranger = agent();
  const strangerTries = await stranger(`/api/files/${encodeURIComponent(fileId)}`);
  ok('  and neither can somebody holding the id', strangerTries.status === 404,
    `HTTP ${strangerTries.status}`);

  /* Replacing the evidence retires the verdict. */
  await admin(`/api/mentors/${encodeURIComponent(mentorId)}`, {
    method: 'PATCH', body: { idVerified: true },
  });
  const up2 = await mentor('/api/files', {
    method: 'POST', body: { files: [{ name: 'aadhaar.png', dataUrl: PNG_1PX }] },
  });
  const replaced = await mentor('/api/mentor/id-document', {
    method: 'POST', body: { fileId: up2.json?.files?.[0]?.id, docType: 'aadhaar' },
  });
  ok('replacing the document is allowed', replaced.status === 200, `HTTP ${replaced.status}`);
  ok('  AND IT UN-TICKS THE CHECK it was the evidence for',
    replaced.json?.idVerified === false, String(replaced.json?.idVerified));

  /* A mentor must not be able to assert one through the ordinary profile
     PATCH — that is the door the file-ownership check is behind. */
  await mentor(`/api/mentors/${encodeURIComponent(mentorId)}`, {
    method: 'PATCH', body: { idDoc: { fileId: 'f_someone_elses' }, idVerified: true },
  });
  const afterForge = await admin('/api/mentors');
  const forged = (afterForge.json?.mentors ?? []).find((m) => m.id === mentorId);
  ok('a profile PATCH cannot point the record at another file',
    forged?.idDoc?.fileId === up2.json?.files?.[0]?.id, JSON.stringify(forged?.idDoc));
  ok('  nor tick its own ID check', forged?.idVerified === false, String(forged?.idVerified));

  const dropped = await mentor('/api/mentor/id-document', { method: 'DELETE' });
  ok('the mentor can withdraw it', dropped.status === 200 && dropped.json?.idDoc === null,
    `HTTP ${dropped.status} ${dropped.text.slice(0, 120)}`);

  /* ══════════════════════════════ the link that expires ══ */
  console.log('\n  A session that is over is not a door');

  /* Three bookings were seeded before the gateway started — one yesterday,
     one in the hour just gone, one tomorrow — all confirmed, all with
     the same mentor and the same Meet link, and none of them ever opened as
     a meeting in this product. That last part is the case that was broken:
     nothing had ever ended, so nothing ever took the link away. */
  const experts = await founder('/f/experts/api/state');
  if (!ok('the Experts feature answers', experts.status === 200 && Array.isArray(experts.json?.bookings),
    `HTTP ${experts.status} ${experts.text.slice(0, 160)}`)) return;

  const byId = Object.fromEntries((experts.json.bookings ?? []).map((b) => [b.id, b]));
  const future = byId['bk_future'];
  const overrun = byId['bk_overrun'];
  const stale = byId['bk_yesterday'];

  ok('tomorrow\'s booking is there', Boolean(future));
  ok('  and it still has its link', Boolean(future?.meetUrl), String(future?.meetUrl));
  ok('  and is not marked ended', future?.ended !== true);

  ok('a session in the hour just gone is still open',
    Boolean(overrun?.meetUrl),
    'the grace window is what lets a conversation run long');

  ok('YESTERDAY\'S SESSION HAS NO LINK', stale?.meetUrl === null, String(stale?.meetUrl));
  ok('  it is marked ended, not hidden', stale?.ended === true && stale?.status === 'confirmed');
  ok('  and no calendar link either', stale?.calendarUrl === null, String(stale?.calendarUrl));
  ok('  the workspace survives — that is the point of not hiding the row',
    Boolean(stale?.roomUrl), String(stale?.roomUrl));
}

/* The bookings the gateway will be asked about. Written into the Experts
   feature's own scratch store before it boots, because the case under test —
   a session nobody ever ended — cannot be produced through the API: every
   route that creates a booking creates one in the future. */
function seedFixtures(dataDir, mentorId) {
  /* The Experts engine resolves a booking's Meet link through the gateway's
     own registry, and only for mentors an administrator has made active. So
     the mentor has to exist on disk before either process starts — a booking
     pointing at nobody has no link to lose, which would make this test pass
     for the wrong reason. */
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, 'mentors.json'), JSON.stringify([{
    id: mentorId,
    name: 'Seeded Mentor',
    status: 'active',
    email: 'seeded@example.test',
    occupation: 'Operator',
    company: 'Northwind',
    band: '6-9',
    sessionMins: 45,
    meetLink: 'https://meet.google.com/abc-defg-hij',
  }], null, 2));
  seedBookings(join(dataDir, 'experts'), mentorId);
}

function seedBookings(dir, mentorId) {
  const day = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
  /* A slot is a UTC date plus a UTC HOUR — whole hours, nothing finer — so
     the only slot whose position relative to now is knowable at any minute of
     the day is the current one. It starts at the top of this hour, so at
     worst it ended 14 minutes ago (a 45-minute session, at :59) and at best
     it has not started. Either way it is inside the grace window, which is
     the case this assertion is about. */
  const now = new Date();

  const base = (id, date, utcHour) => ({
    id, mentorId, topic: 'Growth review', goal: 'test',
    status: 'confirmed', options: [{ date, utcHour }], date, utcHour,
    meet: `abc-${id.slice(-4)}-xyz`, rated: false,
    createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString(),
  });

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'bookings.json'), JSON.stringify([
    base('bk_yesterday', day(-1), 9),
    base('bk_overrun', now.toISOString().slice(0, 10), now.getUTCHours()),
    base('bk_future', day(1), 9),
  ], null, 2));
}

let child = null;
let dataDir = null;

async function main() {
  if (BOOT) {
    dataDir = mkdtempSync(join(tmpdir(), 'vwp-id-'));
    /* The Experts engine reads its own store, and config.js points it at
       <VWP_DATA_DIR>/experts for exactly this reason. Seeded before boot: the
       feature loads the file once, on start. */
    seedFixtures(dataDir, SEED_MENTOR_ID);
    child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
      cwd: ROOT,
      env: {
        ...process.env,
        VWP_SERVICES: 'experts',
        VWP_DATA_DIR: dataDir,
        GATEWAY_PORT: String(PORT),
        PORT: String(PORT),
        HOST: '127.0.0.1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let boot = '';
    child.stdout.on('data', (d) => { boot += d; });
    child.stderr.on('data', (d) => { boot += d; });
    if (!await waitForBoot()) {
      console.log(`\n  Gateway did not come up on ${PORT}.\n${boot}`);
      process.exit(1);
    }
  } else if (!await waitForBoot(3000)) {
    console.log(`\n  Nothing is answering on ${BASE}. Run this with --boot.\n`);
    process.exit(1);
  }

  try {
    await run();
  } catch (err) {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  }
}

main().finally(() => {
  if (child) child.kill();
  if (dataDir) { try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ } }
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
