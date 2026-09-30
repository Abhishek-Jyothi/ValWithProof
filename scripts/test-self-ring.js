/* ─────────────────────────────────────────────────────────────────────────
   Ringing yourself.

   The founder who reported this was looking at /app/experts when their own
   screen was taken over by a card reading "Abhishek Jyothi wants to meet
   right now" — their own name, over a blurred page, with a three-minute
   clock on it. There was nobody on the other end. There was no other end.

   How it was reachable: founder credentials and mentor credentials live in
   separate buckets keyed by email, so one person who signs up on both sides
   of their own marketplace holds two ids in two namespaces. Every guard in
   the instant flow compared ids. Two ids that are not equal are two people
   as far as an id comparison is concerned, so the store happily created a
   request, addressed it to the founder id, and the founder's own tab rang.

   This checks the three places that had to learn otherwise:

     THE PICKER    a mentor's contact list does not offer them themselves,
                   even though a self-booking leaves a thread, a booking and
                   a meeting for it to be built from.
     BOTH ROUTES   founder → mentor and mentor → founder both answer 409
                   self_ring, because a list rendered in a browser is not a
                   permission and the id can arrive from anywhere.
     THE CONTROL   a second, unrelated founder can still ring the same
                   mentor. A guard that refuses real meetings is worse than
                   the bug it fixes.

   Run:  node scripts/test-self-ring.js     (with the gateway up on :8080)
   ───────────────────────────────────────────────────────────────────────── */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  OK   ${t}`)) : (fail++, console.log(`  FAIL ${t}   ${d}`)); };
const head = (t) => console.log(`\n== ${t} ==`);

const jars = new Map();
async function call(who, method, path, body) {
  const jar = jars.get(who) ?? '';
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(jar ? { cookie: jar } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const bit = c.split(';')[0];
    if (bit.startsWith('vwp_sess=')) jars.set(who, bit);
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
const dayAt = (n) => { const d = new Date(); d.setUTCHours(0,0,0,0); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };

/* ONE email, two accounts. This is the whole setup: everything below follows
   from the product letting somebody be on both sides of it, which it should
   — a founder who has built something is exactly who makes a good mentor.
   Being both is fine. Ringing yourself is not. */
const shared = `both.${stamp}@example.com`;

head('SETUP');
const reg = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Two Hats', email: shared, password: 'mentor-pass-1',
  occupation: 'founder', company: 'Co', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'paid', sessionPriceInr: 500, sessionMins: 30,
});
const mentorId = reg.data?.mentor?.id;
ok('the same person can apply as a mentor', reg.status === 201, `status ${reg.status} ${JSON.stringify(reg.data).slice(0,200)}`);

const adminLogin = await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('admin signed in', adminLogin.status === 200, `status ${adminLogin.status}`);

await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 500, avail: { [dayAt(1)]: [7, 9] },
});

const fr = await call('f', 'POST', '/api/auth/founder/register', {
  name: 'Two Hats', email: shared, password: 'founder-pass-1',
});
ok('and register as a founder under the same email', fr.status === 201 || fr.status === 200,
  `status ${fr.status} ${JSON.stringify(fr.data).slice(0,200)}`);
const fDoc = await call('f', 'GET', '/api/terms?role=founder');
if (fDoc.data?.terms?.version) await call('f', 'POST', '/api/terms/accept', { version: fDoc.data.terms.version });

await call('m', 'POST', '/api/auth/mentor/login', { email: shared, password: 'mentor-pass-1' });

await call('m', 'POST', '/api/security/nda/sign', {});   // the Mentor Confidentiality Agreement
const mDoc = await call('m', 'GET', '/api/terms?role=mentor');
if (mDoc.data?.terms?.version) await call('m', 'POST', '/api/terms/accept', { version: mDoc.data.terms.version });

/* On the board, with a room: every OTHER reason to refuse is removed, so a
   409 below can only be the one being tested. */
await call('m', 'PATCH', `/api/mentors/${mentorId}`, { meetLink: 'https://meet.google.com/abc-defg-hij' });
const beat = await call('m', 'POST', '/api/mentor/presence', {});
ok('the mentor is on the instant board', beat.data?.live === true, JSON.stringify(beat.data));

head('FOUNDER -> THEMSELVES');
const self = await ring('f', { mentorId, goal: 'testing my own product', sessionMins: 30 });
ok('ringing your own mentor account is refused', self.status === 409 && self.data?.error === 'self_ring',
  `status ${self.status} ${JSON.stringify(self.data).slice(0,240)}`);
ok('and the reason says why rather than blaming availability',
  /same person/i.test(String(self.data?.detail ?? '')), String(self.data?.detail));

const state = await call('f', 'GET', '/api/instant/state');
ok('so nothing is ringing them', (state.data?.incoming ?? []).length === 0,
  JSON.stringify(state.data?.incoming ?? []).slice(0,240));

head('MENTOR -> THEMSELVES');
const contacts = await call('m', 'GET', '/api/mentor/contacts');
const offered = (contacts.data?.contacts ?? []).map((c) => c.founderName).join(', ');
ok('the picker does not offer them themselves',
  !(contacts.data?.contacts ?? []).some((c) => c.founderName === 'Two Hats'),
  `offered: ${offered || 'nobody'}`);

const me = await call('f', 'GET', '/api/founder/profile');
const founderId = fr.data?.founder?.id ?? fr.data?.id ?? me.data?.account?.id ?? '';
const invite = await call('m', 'POST', '/api/mentor/invite', { founderId, goal: 'testing' });
ok('inviting yourself is refused even with the id in hand',
  invite.status === 409 || invite.status === 404,
  `status ${invite.status} ${JSON.stringify(invite.data).slice(0,240)}`);

head('THE CONTROL');
const other = await call('o', 'POST', '/api/auth/founder/register', {
  name: 'Someone Else', email: `else.${stamp}@example.com`, password: 'founder-pass-1',
});
ok('a second founder registers', other.status === 201 || other.status === 200, `status ${other.status}`);
const oDoc = await call('o', 'GET', '/api/terms?role=founder');
if (oDoc.data?.terms?.version) await call('o', 'POST', '/api/terms/accept', { version: oDoc.data.terms.version });

await call('m', 'POST', '/api/mentor/presence', {});
const real = await ring('o', { mentorId, goal: 'a real question', sessionMins: 30 });
ok('and CAN ring the same mentor — the guard refuses one person, not everyone',
  real.status === 201, `status ${real.status} ${JSON.stringify(real.data).slice(0,240)}`);

console.log(`\n${pass}/${pass + fail} checks passed\n`);
process.exit(fail ? 1 : 0);
