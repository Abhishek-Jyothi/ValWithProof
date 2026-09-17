/* ─────────────────────────────────────────────────────────────────────────
   A mentor with an open console is on the instant board.

   This exists because of a bug report that said "ringing does not work, and
   not every time", and because the "not every time" was the whole diagnosis.
   The ring was fine. The board was wrong.

   Production logs showed [PRESENCE] on/off pairs seconds apart — one of them
   0.6s apart — and stretches where "off" was the last thing a mentor's
   console said while it was still open. Every founder who pressed Start now
   inside one of those windows was told the mentor was not at their desk.

   Two faults produced it, and this file pins both:

     the ordering   the console sends its leaving beat with `keepalive`, which
                    a browser may deliver on a slower path than an ordinary
                    fetch. A console that tore its beat down and rebuilt it —
                    which React does on any dependency change, not only on
                    unmount — could land the pair out of order: re-arm first,
                    stale leave second. availableUntil 0, console open, and
                    nothing to put it back until the next beat.

     the window     the console published a beatMs it then ignored, beating on
                    whatever the interval captured at creation.

   What is asserted here is the SERVER half, over real HTTP: a leaving beat
   that arrives on the heels of a live one changes nothing, and one that
   arrives on its own still works. The client half is asserted in a browser by
   scripts/ui-notes-test.js, which saves a Meet link — a change that used to
   tear the loop down — and requires the mentor to still be on the board.

     node scripts/test-presence.js          (needs a gateway on BASE)
     node scripts/test-presence.js --boot   (starts its own)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8151 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;

/* Booting its own gateway means owning its own administrator. Seeded into the
   child's environment below and used to sign in, so this test does not depend
   on whatever .env happens to say — the first version of it did, sailed past a
   failed admin login, and reported eleven confusing assertion failures instead
   of the one real problem. Against a gateway somebody else started, fall back
   to the same defaults every other suite here uses. */
const ADMIN_USER = BOOT ? '000001' : (process.env.VWP_ADMIN_USER || '000001');
const ADMIN_PASSWORD = BOOT ? 'presence-admin-pw-1' : (process.env.VWP_ADMIN_PASS || '15081947');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1;
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`);
  return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-presence-')),
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: ADMIN_USER,
      VWP_ADMIN_PASSWORD: ADMIN_PASSWORD,
      VWP_ADMIN_ACCOUNTS: '',
      VWP_SETTLE_SWEEP_MS: '86400000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let boot = '';
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  const until = Date.now() + 25000;
  let up = false;
  while (Date.now() < until && !up) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      up = r.ok;
    } catch { /* not yet */ }
    if (!up) await sleep(250);
  }
  if (!up) {
    console.log(`\n  the gateway did not come up on ${PORT}.\n${boot}`);
    process.exit(1);
  }
}

/* One cookie jar per role, exactly as the other suites do it. */
const jars = new Map();
async function call(who, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(jars.get(who) ? { cookie: jars.get(who) } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) {
    const jar = new Map((jars.get(who) ?? '').split('; ').filter(Boolean)
      .map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]));
    for (const c of set) {
      const kv = c.split(';')[0];
      jar.set(kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1));
    }
    jars.set(who, [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

try {
  const stamp = Date.now();

  head('SETUP — a mentor who can be rung');
  const reg = await call('m', 'POST', '/api/auth/mentor/register', {
    name: 'Presence Mentor', email: `presence.${stamp}@example.test`, password: 'mentor-pass-991',
  });
  const mentorId = reg.data?.mentor?.id;
  ok('the mentor applies', reg.status === 201 && Boolean(mentorId), `status ${reg.status}`);
  /* A mentor who has not signed the Mentor Confidentiality Agreement cannot be
     rung (instantBlocker says 'nda'); the console gates on it before any
     heartbeat, so this does too. */
  const nda = await call('m', 'POST', '/api/security/nda/sign', {});
  ok('the mentor signs the confidentiality agreement', nda.status === 201, `status ${nda.status}`);

  /* Asserted, not assumed. Everything below needs an active mentor, and an
     active mentor needs an administrator — so a failed sign-in here has to
     read as one broken thing rather than as every later assertion failing for
     reasons of its own. */
  const adm = await call('a', 'POST', '/api/auth/admin/login', {
    user: ADMIN_USER, password: ADMIN_PASSWORD,
  });
  if (!ok('an administrator signs in', adm.status === 200,
    `status ${adm.status} — nothing below can pass without this`)) {
    console.log('\n  ─────────────────────────────────────────────');
    console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.  Stopped: no administrator.`);
    if (child) child.kill('SIGTERM');
    process.exit(1);
  }
  /* Active, with a room, and instant not switched off — the three things
     instantBlocker() reads. Presence is the fourth and is what this is about. */
  const activate = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
    status: 'active', meetLink: 'https://meet.google.com/abc-defg-hij',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
  });
  ok('  an administrator makes them active, with a room', activate.status === 200,
    `status ${activate.status}`);
  ok('  and the record really says active, with a link on it',
    activate.data?.mentor?.status === 'active' && Boolean(activate.data?.mentor?.meetLink),
    JSON.stringify({ status: activate.data?.mentor?.status,
      meetLink: activate.data?.mentor?.meetLink }));

  head('THE BEAT — one puts them on the board');
  const b1 = await call('m', 'POST', '/api/mentor/presence', {});
  ok('a beat is answered with the mentor’s own status', b1.status === 200,
    `status ${b1.status}`);
  ok('  it says they are live', b1.data?.live === true, JSON.stringify(b1.data));
  ok('  with no reason they could not be rung', b1.data?.blocker === null,
    String(b1.data?.blocker));
  ok('  and a window in the future', Number(b1.data?.availableUntil) > Date.now(),
    `availableUntil ${b1.data?.availableUntil}`);
  ok('  and it PUBLISHES the beat interval rather than leaving it assumed',
    Number(b1.data?.beatMs) >= 15000 && Number(b1.data?.beatMs) <= Number(b1.data?.windowMs),
    `beatMs ${b1.data?.beatMs} of windowMs ${b1.data?.windowMs}`);

  head('THE BUG — a stale leave must not empty the board');
  /* This is the exact sequence a torn-down effect produces: a live beat, and
     then the leaving beat that was issued BEFORE it arriving afterwards
     because it was sent with keepalive. Before the fix the second one won and
     the mentor was off the board with their console open. */
  const stale = await call('m', 'POST', '/api/mentor/presence', { leaving: true });
  ok('a leaving beat arriving right after a live one is REFUSED',
    stale.data?.ignoredStaleLeave === true, JSON.stringify(stale.data));
  ok('  and the mentor is still live', stale.data?.live === true, String(stale.data?.live));
  ok('  with the window it already had', Number(stale.data?.availableUntil) > Date.now(),
    `availableUntil ${stale.data?.availableUntil}`);

  /* And the founder's view of the same fact, which is the one that decides
     whether Start now works. */
  const board = await call('a', 'GET', `/api/mentors`);
  const row = (board.data?.mentors ?? board.data ?? []).find?.((m) => m.id === mentorId);
  ok('  the record itself still carries the window', Number(row?.availableUntil) > Date.now(),
    `availableUntil ${row?.availableUntil}`);

  head('AND A REAL LEAVE STILL WORKS');
  /* Past the grace window, a leaving beat is what it says it is. Waiting it
     out rather than reaching into the module: the whole point of this file is
     that it goes over the wire. */
  const graceMs = 4000;
  await sleep(graceMs + 600);
  const bye = await call('m', 'POST', '/api/mentor/presence', { leaving: true });
  ok('a leaving beat on its own takes them off', bye.data?.live === false,
    JSON.stringify(bye.data));
  ok('  it was not treated as stale', !bye.data?.ignoredStaleLeave,
    String(bye.data?.ignoredStaleLeave));
  ok('  and the window is cleared', Number(bye.data?.availableUntil) === 0,
    `availableUntil ${bye.data?.availableUntil}`);

  head('AND COMING BACK WORKS');
  const back = await call('m', 'POST', '/api/mentor/presence', {});
  ok('a beat after leaving puts them back on', back.data?.live === true,
    JSON.stringify(back.data));
  ok('  with a fresh window', Number(back.data?.availableUntil) > Date.now(),
    `availableUntil ${back.data?.availableUntil}`);

  head('THE GATES ARE THE ROOM AND THE RECORD — NOT A HIDDEN SWITCH');
  /* The console's on/off switch was removed with the "Founders can ring you
     now" card. A mentor with the console open can be asked — every request
     is theirs to confirm or decline — so the old flag, which nobody can see
     or change any more, must not keep them off the board. */
  await call('a', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: true });
  const offBeat = await call('m', 'POST', '/api/mentor/presence', {});
  ok('a leftover instantOff flag does not take a mentor off the board',
    offBeat.data?.live === true, JSON.stringify(offBeat.data));
  ok('  and is not named as a reason', offBeat.data?.blocker === null,
    String(offBeat.data?.blocker));
  ok('  so founders still see them', Number(offBeat.data?.availableUntil) > Date.now(),
    `availableUntil ${offBeat.data?.availableUntil}`);

  await call('a', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: false, meetLink: '' });
  const noRoom = await call('m', 'POST', '/api/mentor/presence', {});
  ok('a beat from a mentor with no room does not make them live either',
    noRoom.data?.live === false, JSON.stringify(noRoom.data));
  ok('  naming the room as the reason', noRoom.data?.blocker === 'no_link',
    String(noRoom.data?.blocker));

  console.log('\n  ─────────────────────────────────────────────');
  console.log(fail
    ? `\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`
    : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m  A console that is open is a mentor\n  who can be rung.`);
} finally {
  if (child) child.kill('SIGTERM');
}

process.exit(fail ? 1 : 0);
