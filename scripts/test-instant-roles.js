/* ─────────────────────────────────────────────────────────────────────────
   One browser, two roles, one ring.

   This is the bug this file exists to keep fixed, exactly as it happened:

     12:47  signed in as a founder
     12:48  signed in as a mentor — same browser, same person
     12:49  a request rang between the two tabs. The card appeared, because
            the live stream had been accepted minutes earlier and nothing
            had told it otherwise.
     12:49  the answer was pressed, and the gateway said "not your request"
            about a call it had just delivered.

   Nothing was wrong with the handshake. There was one session cookie for the
   whole site, so signing in as the mentor overwrote the founder's session and
   every fetch from the founder's tab went out as the mentor.

   scripts/test-instant-e2e.js cannot catch this: it gives each role its own
   cookie jar, which is two browsers, which is the one arrangement where the
   bug does not exist. So this test keeps ONE jar — a real browser — and tells
   the two roles apart the way the product now does, by the page the request
   came from.

   Run:  node scripts/test-instant-roles.js     (with a gateway up on :8080)
   ───────────────────────────────────────────────────────────────────────── */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  OK   ${t}`)) : (fail++, console.log(`  FAIL ${t}   ${d}`)); };
const head = (t) => console.log(`\n== ${t} ==`);

/* ── one browser ──────────────────────────────────────────────────────────
   Every cookie the gateway sets, in one place, the way a browser keeps them.
   Nothing here is partitioned by role: that is the whole point. */
const jar = new Map();
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

/**
 * A request from a page.
 *
 * `from` is the document making it, and it is the only thing that says which
 * role is speaking — exactly as `Referer` does in a browser.
 */
async function call(from, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(jar.size ? { cookie: cookieHeader() } : {}),
      referer: `${BASE}${from}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [name, ...rest] = c.split(';')[0].split('=');
    const value = rest.join('=');
    if (value === '') jar.delete(name); else jar.set(name, value);
  }
  const text = await res.text();
  let data = null; if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data };
}

/* Instant meetings are for PAID founders only (Sept 2026). Before an instant
   request the founder buys the session the way the payment sheet does in
   simulated mode: agree to the terms, open the order, confirm it. A request
   that goes through spends that ticket, so the next one buys another. */
const _ticket = new Map();
async function ring(who, body) {
  if (!_ticket.get(who)) {
    const doc = await call(who, 'GET', '/api/terms?role=founder');
    if (doc.data?.terms?.version) await call(who, 'POST', '/api/terms/accept', { version: doc.data.terms.version });
    const b = await call(who, 'POST', '/api/expert/book', {
      mentorId: body.mentorId, source: 'experts', topic: 'Instant', idempotencyKey: `t-${Math.random().toString(36).slice(2)}`,
    });
    const orderId = b.data?.payment?.orderId;
    if (orderId) await call(who, 'POST', '/api/payments/confirm', { orderId });
    _ticket.set(who, true);
  }
  const r = await call(who, 'POST', '/api/instant/request', body);
  if (r.status === 201 && !r.data?.replayed) _ticket.set(who, false);
  return r;
}

const stamp = Math.random().toString(36).slice(2, 9);

/* ── setup ─────────────────────────────────────────────────────────────── */
head('SETUP — three sign-ins, one browser');

const reg = await call('/mentor', 'POST', '/api/auth/mentor/register', {
  name: 'Both Hats Mentor', email: `bh.m.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP', company: 'Co', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'paid', sessionPriceInr: 500, sessionMins: 30,
});
const mentorId = reg.data?.mentor?.id;
ok('mentor applied', reg.status === 201, `status ${reg.status}`);

const adminLogin = await call('/admin', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASSWORD || process.env.VWP_ADMIN_PASS || '15081947',
});
ok('admin signed in', adminLogin.status === 200, `status ${adminLogin.status}`);

const act = await call('/admin', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 500, meetLink: 'https://meet.google.com/abc-defg-hij',
});
ok('mentor activated with a room', act.status === 200, `status ${act.status}`);
await call('/mentor', 'POST', '/api/security/nda/sign', {});   // the Mentor Confidentiality Agreement

/* And now the sign-in that used to break everything above it. */
const fr = await call('/founder', 'POST', '/api/auth/founder/register', {
  name: 'Both Hats Founder', email: `bh.f.${stamp}@example.com`, password: 'founder-pass-1',
});
const founderId = fr.data?.founder?.founderId ?? fr.data?.founder?.id;
ok('founder registered in the same browser', fr.status === 201 || fr.status === 200, `status ${fr.status}`);

for (const [where, role] of [['/founder', 'founder'], ['/mentor', 'mentor']]) {
  const doc = await call(where, 'GET', `/api/terms?role=${role}`);
  if (doc.data?.terms?.version) await call(where, 'POST', '/api/terms/accept', { version: doc.data.terms.version });
}

/* ── the fix itself ────────────────────────────────────────────────────── */
head('WHO AM I — answered per page, not per browser');

const meFounder = await call('/app', 'GET', '/api/auth/me');
ok('/app is still the founder', meFounder.data?.role === 'founder',
  `got ${JSON.stringify(meFounder.data?.role)} — the mentor sign-in evicted the founder`);

const meExperts = await call('/f/experts', 'GET', '/api/auth/me');
ok('a framed feature is the founder', meExperts.data?.role === 'founder',
  `got ${JSON.stringify(meExperts.data?.role)}`);

const meMentor = await call('/mentor', 'GET', '/api/auth/me');
ok('/mentor is still the mentor', meMentor.data?.role === 'mentor',
  `got ${JSON.stringify(meMentor.data?.role)} — the founder sign-in evicted the mentor`);

const meAdmin = await call('/admin', 'GET', '/api/auth/me');
ok('/admin is still the administrator', meAdmin.data?.role === 'admin',
  `got ${JSON.stringify(meAdmin.data?.role)}`);

const meRoom = await call('/meeting?id=x&role=mentor&home=/mentor', 'GET', '/api/auth/me');
ok('the meeting room reads its own side', meRoom.data?.role === 'mentor',
  `got ${JSON.stringify(meRoom.data?.role)}`);

/* ── the ring ──────────────────────────────────────────────────────────── */
head('THE REQUEST — the founder asks the mentor they are also signed in as');

/* Mentors no longer ring founders (that console control is gone), so the
   regression is exercised in the direction that remains: the founder tab
   asks, and the MENTOR tab must answer as the mentor — Confirm, then Start —
   in the same browser. */
const beat = await call('/mentor', 'POST', '/api/mentor/presence', {});
ok('the mentor console is on the board', beat.data?.live === true, JSON.stringify(beat.data));

const asked = await ring('/f/experts', {
  mentorId, goal: 'ten spare minutes?', sessionMins: 30,
});
const requestId = asked.data?.request?.id;
ok('the founder tab asked, as the founder', asked.status === 201 && Boolean(requestId),
  `status ${asked.status} ${JSON.stringify(asked.data).slice(0, 200)}`);

const inbox = await call('/mentor', 'GET', '/api/instant/state');
ok('the mentor console sees the request',
  (inbox.data?.incoming ?? []).some((r) => r.id === requestId),
  JSON.stringify(inbox.data).slice(0, 200));

/* THE regression. This answered 403 "not your request" before per-role
   cookies existed, because the POST went out as whoever signed in last. */
const confirmed = await call('/mentor', 'POST', `/api/instant/${requestId}/confirm`, { startMins: 5 });
ok('Confirm is accepted from the mentor tab', confirmed.status === 200 && confirmed.data?.phase === 'confirmed',
  `status ${confirmed.status} ${JSON.stringify(confirmed.data).slice(0, 200)}`);

const waiting = await call('/f/experts', 'GET', '/api/instant/state');
ok('the founder tab sees it confirmed and not started',
  (waiting.data?.outgoing ?? []).some((r) => r.id === requestId && r.status === 'accepted' && !r.startedAt),
  JSON.stringify(waiting.data).slice(0, 200));
ok('and reads back the window the mentor tab named, not one of its own',
  (waiting.data?.outgoing ?? []).some((r) => r.id === requestId && r.startMins === 5),
  JSON.stringify(waiting.data?.outgoing ?? []).slice(0, 200));

const started = await call('/mentor', 'POST', `/api/instant/${requestId}/start`);
const meetingId = started.data?.meetingId;
ok('Start meeting is accepted from the mentor tab', started.status === 200,
  `status ${started.status} ${JSON.stringify(started.data).slice(0, 200)}`);
ok('a meeting came back', Boolean(meetingId), JSON.stringify(started.data).slice(0, 200));

const joined = meetingId
  ? await call('/f/experts', 'POST', `/api/meetings/${meetingId}/join`)
  : { status: 0, data: null };
ok('the room opens for the founder', joined.status === 200 && Boolean(joined.data?.meeting?.joinUrl),
  `status ${joined.status} ${JSON.stringify(joined.data).slice(0, 200)}`);

const joinedM = meetingId
  ? await call('/mentor', 'POST', `/api/meetings/${meetingId}/join`)
  : { status: 0, data: null };
ok('and for the mentor, at the same URL',
  joinedM.status === 200
  && Boolean(joinedM.data?.meeting?.joinUrl)
  && joinedM.data.meeting.joinUrl === joined.data?.meeting?.joinUrl,
  `status ${joinedM.status} ${JSON.stringify(joinedM.data).slice(0, 200)}`);

/* ── signing out of one hat ────────────────────────────────────────────── */
head('SIGN OUT — one role at a time');

await call('/mentor', 'POST', '/api/auth/logout');
const afterM = await call('/mentor', 'GET', '/api/auth/me');
ok('the mentor is signed out', afterM.data?.role === null, JSON.stringify(afterM.data).slice(0, 120));
const stillF = await call('/app', 'GET', '/api/auth/me');
ok('the founder is not', stillF.data?.role === 'founder', JSON.stringify(stillF.data).slice(0, 120));

console.log(`\n  ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
