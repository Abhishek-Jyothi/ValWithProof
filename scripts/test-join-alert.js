/* ─────────────────────────────────────────────────────────────────────────
   Does the other side actually get told?

   The claim under test is one sentence: when one person's workspace opens,
   the other person is notified — stored, counted and ringing — even though
   they are not connected to anything.

   That last clause is the whole point and it is why this test does not simply
   listen on the SSE stream and watch for a `presence` event. An open stream
   proves the easy half. The half that was missing is the person in another
   tab, so the assertion here is made against `GET /api/notifications`, which
   is what a console reads when it comes back.

     node scripts/test-join-alert.js            against a running gateway
     node scripts/test-join-alert.js --boot     start one, test it, stop it

   Exits non-zero on the first failure.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
function dirname(p) { return p.slice(0, p.lastIndexOf('/')); }

const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8123 : 8080));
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

/* The gateway waits this long before believing somebody has really left, so
   that a reload is not mistaken for a departure. Turned down to a second here
   — the test asserts on both sides of the window and the default is 45s. */
const GRACE = Number(process.env.VWP_DEPART_GRACE_MS || 1000);

/* A tiny cookie jar. Two accounts act in this test and each needs its own
   session; sharing fetch's default cookie handling would make the second
   sign-in silently overwrite the first, and every assertion after that would
   be about one person pretending to be two. */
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

async function run() {
  console.log('\n  Meeting arrival notifications\n  ─────────────────────────────────────────────');

  const admin = agent();
  const mentor = agent();
  const founder = agent();
  const stamp = Date.now();

  /* ── the cast ───────────────────────────────────────────────────────── */

  const mEmail = `mentor.${stamp}@example.test`;
  const apply = await mentor('/api/auth/mentor/register', {
    method: 'POST',
    body: {
      name: 'Priya Raman', email: mEmail, password: 'mentor-pass-1234',
      role: 'Operator', company: 'Northwind', expertise: 'growth',
      meetLink: 'https://meet.google.com/abc-defg-hij',
      /* New mentors now start on Paid; this suite is about the free path. */
      priceMode: 'free', sessionPriceInr: 0,
    },
  });
  if (!ok('a mentor can apply', apply.status === 201 || apply.status === 200,
    `HTTP ${apply.status} ${apply.text.slice(0, 200)}`)) return;
  const mentorId = apply.json?.mentor?.id;
  ok('the application has an id', Boolean(mentorId));

  /* Verified by an administrator, because an unverified mentor is invisible
     and cannot be met — the notification would be correct and pointless. */
  const signInAdmin = await admin('/api/auth/admin/login', {
    method: 'POST', body: { user: '000001', password: '15081947' },
  });
  ok('an administrator can sign in', signInAdmin.status === 200,
    `HTTP ${signInAdmin.status} ${signInAdmin.text.slice(0, 160)}`);

  const verify = await admin(`/api/mentors/${encodeURIComponent(mentorId)}`, {
    method: 'PATCH', body: { status: 'active' },
  });
  ok('the administrator can verify them', verify.status === 200,
    `HTTP ${verify.status} ${verify.text.slice(0, 160)}`);

  const fEmail = `founder.${stamp}@example.test`;
  const reg = await founder('/api/auth/founder/register', {
    method: 'POST',
    body: { name: 'Arjun Mehta', email: fEmail, password: 'founder-pass-1234' },
  });
  ok('a founder can register', reg.status === 200 || reg.status === 201,
    `HTTP ${reg.status} ${reg.text.slice(0, 200)}`);
  const founderId = reg.json?.founder?.founderId || reg.json?.founder?.id || reg.json?.sub;
  ok('the founder has an id', Boolean(founderId), JSON.stringify(reg.json)?.slice(0, 200));

  await mentor('/api/auth/mentor/login', {
    method: 'POST', body: { email: mEmail, password: 'mentor-pass-1234' },
  });
  /* A mentor walks into a founder's room under the Mentor Confidentiality
     Agreement, and confirms it for that room — see gateway/security.js. The
     console asks for both; this test does what the console does. */
  const signed = await mentor('/api/security/nda/sign', { method: 'POST', body: {} });
  ok('the mentor signs the confidentiality agreement', signed.status === 201 || signed.status === 200,
    `HTTP ${signed.status} ${signed.text.slice(0, 160)}`);
  const confirmFor = (roomId) => mentor('/api/security/nda/sign', {
    method: 'POST', body: { scope: `room:${roomId}` },
  });

  /* ── the room ───────────────────────────────────────────────────────── */

  /* Created by the FOUNDER, which is both the real flow and the only one that
     produces a room with a founder on it. `POST /api/meetings` strips any
     founderId the caller asserts and fills it from the session — an identity
     a request claims about itself is not an identity — so a room opened by
     the mentor has no founder to address a notification to. That is correct
     behaviour, and it means this test has to open the room the way the
     product does. */
  const meetingId = `mt_test_${stamp}`;
  const made = await founder('/api/meetings', {
    method: 'POST',
    body: {
      id: meetingId,
      mentorId,
      mentorName: 'Priya Raman',
      founderName: 'Arjun Mehta',
      topic: 'Growth review',
      durationMin: 30,
    },
  });
  ok('a meeting can be created', made.status === 201 || made.status === 200,
    `HTTP ${made.status} ${made.text.slice(0, 200)}`);
  ok('it carries both people',
    made.json?.meeting?.founderId === founderId && made.json?.meeting?.mentorId === mentorId,
    `founderId=${made.json?.meeting?.founderId} mentorId=${made.json?.meeting?.mentorId}`);
  const confirmed = await confirmFor(meetingId);
  ok('the mentor confirms the NDA for this room', confirmed.status === 201,
    `HTTP ${confirmed.status} ${confirmed.text.slice(0, 160)}`);

  /* Everything either side had before anybody walked in. The assertions below
     are about the DIFFERENCE, so a feed that already had rows in it from
     another test cannot make this one pass. */
  const before = {
    founder: (await founder('/api/notifications')).json?.items ?? [],
    mentor: (await mentor('/api/notifications')).json?.items ?? [],
  };

  const arrivals = (items) => items.filter(
    (n) => n.kind === 'meeting-joined' && n.meta?.meetingId === meetingId,
  );
  const departures = (items) => items.filter(
    (n) => n.kind === 'meeting-left' && n.meta?.meetingId === meetingId,
  );

  ok('nobody has been told anything yet',
    arrivals(before.founder).length === 0 && arrivals(before.mentor).length === 0);

  /* ── the mentor walks in ────────────────────────────────────────────── */

  const mentorIn = await mentor(`/api/meetings/${encodeURIComponent(meetingId)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: true, at: Date.now() }, founder: { here: false, at: 0 } } },
  });
  ok('the mentor can mark themselves present', mentorIn.status === 200,
    `HTTP ${mentorIn.status} ${mentorIn.text.slice(0, 200)}`);

  const fFeed = (await founder('/api/notifications')).json?.items ?? [];
  const toFounder = arrivals(fFeed)[0];

  if (ok('THE FOUNDER IS TOLD the mentor joined', Boolean(toFounder),
    `founder feed kinds: ${fFeed.map((n) => n.kind).join(', ') || '(empty)'}`)) {
    ok('  it names the mentor', /Priya Raman/.test(toFounder.title),
      `title was: ${toFounder.title}`);
    ok('  it says they joined', /joined/i.test(toFounder.title));
    ok('  it rings', toFounder.ring === true);
    ok('  it is unread', toFounder.read === false);
    ok('  it links into the room',
      toFounder.href.includes(meetingId) && toFounder.href.includes('role=founder'),
      `href was: ${toFounder.href}`);
    ok('  it counts as unread', ((await founder('/api/notifications')).json?.unread ?? 0) > 0);
  }

  ok('the mentor is NOT told about their own arrival',
    arrivals((await mentor('/api/notifications')).json?.items ?? []).length === 0);

  /* ── the heartbeat must not ring again ──────────────────────────────── */

  for (let i = 0; i < 3; i++) {
    await mentor(`/api/meetings/${encodeURIComponent(meetingId)}`, {
      method: 'PATCH',
      body: { presence: { mentor: { here: true, at: Date.now() }, founder: { here: false, at: 0 } } },
    });
  }
  ok('a repeated heartbeat does not stack up notifications',
    arrivals((await founder('/api/notifications')).json?.items ?? []).length === 1);

  /* ── a reload inside the cool-down must not ring again ──────────────── */

  await mentor(`/api/meetings/${encodeURIComponent(meetingId)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: false, at: Date.now() }, founder: { here: false, at: 0 } } },
  });
  await mentor(`/api/meetings/${encodeURIComponent(meetingId)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: true, at: Date.now() }, founder: { here: false, at: 0 } } },
  });
  await sleep(GRACE * 2.5);
  const afterFlap = (await founder('/api/notifications')).json?.items ?? [];
  ok('a reload does not become a second alert',
    arrivals(afterFlap).length === 1,
    `arrivals=${arrivals(afterFlap).length}`);
  /* The bug this replaced: both notices share a dedupe key, so an
     immediately-sent departure REPLACED the arrival — a mentor pressing F5
     turned "Priya has joined" into "Priya left the meeting room". */
  ok('a reload does not overwrite the arrival with a departure',
    departures(afterFlap).length === 0,
    `departures=${departures(afterFlap).length}`);

  /* ── but a real departure IS reported ───────────────────────────────── */

  await mentor(`/api/meetings/${encodeURIComponent(meetingId)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: false, at: Date.now() }, founder: { here: false, at: 0 } } },
  });
  ok('nothing is said while the grace window is open',
    departures((await founder('/api/notifications')).json?.items ?? []).length === 0);
  await sleep(GRACE * 2.5);
  const afterGone = (await founder('/api/notifications')).json?.items ?? [];
  ok('leaving and staying gone IS reported', departures(afterGone).length === 1,
    `departures=${departures(afterGone).length}`);
  ok('  and it does not ring', departures(afterGone)[0]?.ring === false);

  /* ── and the other direction ────────────────────────────────────────── */

  /* The founder arriving while the mentor is present must NOT notify the
     mentor — they are looking at the room. Then the mentor leaves, the
     founder arrives again, and the mentor should be told. */
  const founderIn = await founder(`/api/meetings/${encodeURIComponent(meetingId)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: true, at: Date.now() }, founder: { here: true, at: Date.now() } } },
  });
  ok('the founder can mark themselves present', founderIn.status === 200,
    `HTTP ${founderIn.status}`);
  ok('a mentor already in the room is not interrupted',
    arrivals((await mentor('/api/notifications')).json?.items ?? []).length === 0);

  /* Now do it properly: a second meeting, founder first, mentor away. */
  const m2 = `mt_test_${stamp}_b`;
  await founder('/api/meetings', {
    method: 'POST',
    body: {
      id: m2, mentorId, mentorName: 'Priya Raman',
      founderName: 'Arjun Mehta', topic: 'Second session', durationMin: 30,
    },
  });
  await confirmFor(m2);
  await founder(`/api/meetings/${encodeURIComponent(m2)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: false, at: 0 }, founder: { here: true, at: Date.now() } } },
  });
  const mFeed = (await mentor('/api/notifications')).json?.items ?? [];
  const toMentor = mFeed.filter((n) => n.kind === 'meeting-joined' && n.meta?.meetingId === m2)[0];
  if (ok('THE MENTOR IS TOLD the founder joined', Boolean(toMentor),
    `mentor feed kinds: ${mFeed.map((n) => n.kind).join(', ') || '(empty)'}`)) {
    ok('  it names the founder', /Arjun Mehta/.test(toMentor.title), `title was: ${toMentor.title}`);
    ok('  it rings', toMentor.ring === true);
    ok('  it links into the room as the mentor',
      toMentor.href.includes(m2) && toMentor.href.includes('role=mentor'),
      `href was: ${toMentor.href}`);
  }

  /* ── an ended meeting says nothing ──────────────────────────────────── */

  const m3 = `mt_test_${stamp}_c`;
  await founder('/api/meetings', {
    method: 'POST',
    body: {
      id: m3, mentorId, mentorName: 'Priya Raman',
      founderName: 'Arjun Mehta', topic: 'Finished', durationMin: 30,
    },
  });
  await confirmFor(m3);
  await mentor(`/api/meetings/${encodeURIComponent(m3)}`, {
    method: 'PATCH', body: { status: 'done', endedAt: Date.now() },
  });
  await founder(`/api/meetings/${encodeURIComponent(m3)}`, {
    method: 'PATCH',
    body: { presence: { mentor: { here: false, at: 0 }, founder: { here: true, at: Date.now() } } },
  });
  ok('an ended meeting does not announce arrivals',
    ((await mentor('/api/notifications')).json?.items ?? [])
      .filter((n) => n.meta?.meetingId === m3).length === 0);
}

/* ───────────────────────────────────────────────────────────────────────── */

let child = null;
let dataDir = null;

async function main() {
  if (BOOT) {
    dataDir = mkdtempSync(join(tmpdir(), 'vwp-join-'));
    child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
      cwd: ROOT,
      env: {
        ...process.env,
        VWP_SERVICES: 'none',
        VWP_DATA_DIR: dataDir,
        GATEWAY_PORT: String(PORT),
        PORT: String(PORT),
        /* Loopback explicitly. The gateway refuses to start on 0.0.0.0 with
           the shipped administrator passwords — correctly — and this test
           signs in as one of them, so it has to be the kind of process that
           guard is happy about rather than the kind that waves it through. */
        HOST: '127.0.0.1',
        VWP_DEPART_GRACE_MS: String(GRACE),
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
    console.log(`\n  Nothing is answering on ${BASE}.`);
    console.log('  Start the product with `npm start`, or run this with --boot.\n');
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
  console.log(`  ${passed} passed — both sides are told.\n`);
  process.exit(0);
});
