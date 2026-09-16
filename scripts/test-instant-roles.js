/* ─────────────────────────────────────────────────────────────────────────
   One browser, two roles, one ring.

   This is the bug this file exists to keep fixed, exactly as it happened:

     12:47  signed in as a founder
     12:48  signed in as a mentor — same browser, same person
     12:49  the mentor rang the founder. The card appeared, because the
            founder's live stream had been accepted as the founder minutes
            earlier and nothing had told it otherwise.
     12:49  the founder pressed Join now, and the gateway answered
            "not your request" about a call it had just delivered to them.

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

const stamp = Math.random().toString(36).slice(2, 9);

/* ── setup ─────────────────────────────────────────────────────────────── */
head('SETUP — three sign-ins, one browser');

const reg = await call('/mentor', 'POST', '/api/auth/mentor/register', {
  name: 'Both Hats Mentor', email: `bh.m.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP', company: 'Co', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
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
  priceMode: 'free', sessionPriceInr: 0, meetLink: 'https://meet.google.com/abc-defg-hij',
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
head('THE RING — mentor invites the founder they are also signed in as');

/* A mentor may only ring somebody they have actually met or spoken to. One
   message from the founder is the cheapest real relationship there is. */
const thread = await call('/f/experts', 'POST', '/api/threads', { mentorId });
ok('founder opened a conversation', thread.status === 200 || thread.status === 201, `status ${thread.status}`);

const contacts = await call('/mentor', 'GET', '/api/mentor/contacts');
ok('founder is on the mentor contact list',
  (contacts.data?.contacts ?? []).some((c) => c.founderId === founderId),
  JSON.stringify(contacts.data).slice(0, 200));

/* A mentor's invitation opens the FOUNDER's room — the person being called is
   the one who can admit the other — so the founder needs a room of their own
   before anybody can ring them. One PATCH, the same one their Session setup
   page makes. This test is about which SESSION answers which request, not
   about the setup gate (scripts/test-instant-e2e.js covers that), so it is
   satisfied here rather than asserted. */
const room = await call('/f/experts', 'PATCH', '/api/founder/profile', { meetLink: 'meet.google.com/rol-etst-abc' });
ok('the founder has a room of their own',
  room.status === 200 && Boolean(room.data?.profile?.meetLink),
  `status ${room.status} ${JSON.stringify(room.data).slice(0, 200)}`);

const invited = await call('/mentor', 'POST', '/api/instant/invite', {
  founderId, goal: 'ten spare minutes', sessionMins: 45,
});
const requestId = invited.data?.request?.id;
ok('mentor rang the founder', invited.status === 201 && Boolean(requestId),
  `status ${invited.status} ${JSON.stringify(invited.data).slice(0, 200)}`);

const inbox = await call('/f/experts', 'GET', '/api/instant/state');
ok('the founder console sees the ring',
  (inbox.data?.incoming ?? []).some((r) => r.id === requestId),
  JSON.stringify(inbox.data).slice(0, 200));

/* THE regression. This answered 403 "not your request" before per-role
   cookies existed, because the POST went out as the mentor. */
const accepted = await call('/f/experts', 'POST', `/api/instant/${requestId}/accept`);
const meetingId = accepted.data?.meetingId;
ok('Join now is accepted', accepted.status === 200,
  `status ${accepted.status} ${JSON.stringify(accepted.data).slice(0, 200)}`);
ok('a meeting came back', Boolean(meetingId), JSON.stringify(accepted.data).slice(0, 200));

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
