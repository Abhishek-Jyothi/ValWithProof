/* End-to-end check of the expert paywall.

   Walks the whole thing against a running gateway, in the order a founder
   actually meets it:

     a mentor applies and is verified with a price
     a founder signs up
     the founder tries to message them          → 402
     the founder tries to book them             → 402
     the founder pays                           → 200
     the founder messages them                  → 200, no second charge
     the founder books them                     → 200

   Run:  node scripts/test-paywall.js  (with the gateway up on :8080)
*/

const BASE = process.env.BASE || 'http://127.0.0.1:8080';

let pass = 0;
let fail = 0;

function ok(what, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✓ ${what}`); }
  else { fail++; console.log(`  ✗ ${what}${extra ? `  — ${extra}` : ''}`); }
}

/* One cookie jar per actor, so the three sessions do not stand on each
   other — which is the whole point of testing an authorisation gate. */
function jar() {
  let cookie = '';
  return {
    async call(method, path, body) {
      const res = await fetch(BASE + path, {
        method,
        headers: {
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'manual',
      });
      const set = res.headers.getSetCookie?.() ?? [];
      for (const c of set) {
        const bit = c.split(';')[0];
        if (bit.startsWith('vwp_sess=')) cookie = bit;
      }
      const text = await res.text();
      let data = null;
      if (text) { try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 200) }; } }
      return { status: res.status, body: data };
    },
  };
}

const stamp = Date.now().toString(36);

const mentor = jar();
const admin = jar();
const founder = jar();

console.log(`\n  Paywall walkthrough against ${BASE}\n`);

/* ── a mentor who charges ────────────────────────────────────────────────── */

const reg = await mentor.call('POST', '/api/auth/mentor/register', {
  name: 'Priya Raman',
  email: `priya.${stamp}@example.com`,
  password: 'mentor-pass-1',
  occupation: 'ex-VP Growth',
  company: 'GrowthLens',
  band: '10-14 yrs',
  expertise: ['Go-to-market', 'Pricing'],
  domains: ['SaaS'],
  priceMode: 'paid',
  sessionPriceInr: 2000,
  sessionMins: 45,
});
ok('a mentor can apply', reg.status === 201, `got ${reg.status} ${JSON.stringify(reg.body).slice(0, 120)}`);
const mentorId = reg.body?.mentor?.id;

const adminIn = await admin.call('POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('an administrator can sign in', adminIn.status === 200, `got ${adminIn.status}`);

const verified = await admin.call('PATCH', `/api/mentors/${mentorId}`, {
  status: 'active',
  idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 2000,
});
ok('the administrator can verify them', verified.status === 200, `got ${verified.status}`);

/* ── a founder ───────────────────────────────────────────────────────────── */

const signup = await founder.call('POST', '/api/auth/founder/register', {
  name: 'Test Founder',
  email: `founder.${stamp}@example.com`,
  password: 'founder-pass-1',
});
ok('a founder can sign up', signup.status === 201 || signup.status === 200, `got ${signup.status}`);

/* ── the terms ───────────────────────────────────────────────────────────
   Paying for a session now requires the founder to have accepted the Founder
   Terms & Conditions, enforced on the server rather than by the checkbox in
   the payment sheet. Every step below this line is a founder who has read
   them, so this walkthrough has to do what a founder does. */
const termsDoc = await founder.call('GET', '/api/terms?role=founder');
ok('the founder terms are served', termsDoc.status === 200 && termsDoc.body?.terms?.clauses?.length > 0,
  `got ${termsDoc.status}`);
const termsAccepted = await founder.call('POST', '/api/terms/accept',
  { version: termsDoc.body?.terms?.version });
ok('the founder accepts them', termsAccepted.status === 200, `got ${termsAccepted.status}`);

/* ── the quote, before anything is bought ────────────────────────────────── */

const quote = await founder.call('GET', `/api/expert/quote?mentorId=${mentorId}`);
ok('the quote is server-computed and paid',
  quote.status === 200 && quote.body?.quote?.isPaid === true,
  JSON.stringify(quote.body).slice(0, 160));
/* Under the inclusive model the founder pays the listed price and the fee
   comes out of it; under the additive model it is added on top. Both are
   supported, so the invariant that holds either way is the one to assert:
   what the mentor gets plus what the platform keeps IS what was charged. */
ok('the mentor\u2019s share plus the platform fee is exactly the total',
  quote.body?.quote?.founderTotalPaise
    === quote.body?.quote?.mentorPayoutPaise + quote.body?.quote?.platformFeePaise,
  `${quote.body?.quote?.mentorPayoutPaise} + ${quote.body?.quote?.platformFeePaise} vs ${quote.body?.quote?.founderTotalPaise}`);

const accessBefore = await founder.call('GET', `/api/expert/access?mentorId=${mentorId}`);
ok('access says chat is locked before paying',
  accessBefore.status === 200 && accessBefore.body?.chat === false,
  JSON.stringify(accessBefore.body).slice(0, 160));

/* ── refused ─────────────────────────────────────────────────────────────── */

const chatBefore = await founder.call('POST', '/api/threads', { mentorId });
ok('opening a conversation is refused with 402',
  chatBefore.status === 402 && chatBefore.body?.error === 'payment_required',
  `got ${chatBefore.status}`);
ok('the 402 carries a quote the sheet can draw',
  Boolean(chatBefore.body?.quote?.display?.total) && chatBefore.body?.unlocks === 'chat');

const bookBefore = await founder.call('POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Pricing', goal: 'Work out our pricing floor',
  options: [{ date: '2026-09-01', utcHour: 9 }],
});
ok('booking a slot is refused with 402',
  bookBefore.status === 402 && bookBefore.body?.error === 'payment_required',
  `got ${bookBefore.status}`);

const instantBefore = await founder.call('POST', '/api/instant/request', { mentorId, sessionMins: 45 });
ok('an instant meeting is refused before payment',
  instantBefore.status === 402 || instantBefore.status === 409,
  `got ${instantBefore.status} — 409 is fine, that mentor is not marked available`);

/* ── paying ──────────────────────────────────────────────────────────────── */

const order = await founder.call('POST', '/api/expert/book', {
  mentorId, sessionMins: 45, source: 'experts', topic: 'Pricing',
  idempotencyKey: `test-${stamp}`,
});
ok('an order is created for the founder', order.status === 201, `got ${order.status} ${JSON.stringify(order.body).slice(0, 160)}`);
ok('the order amount is the server total',
  order.body?.payment?.amountPaise === quote.body?.quote?.founderTotalPaise);

const replay = await founder.call('POST', '/api/expert/book', {
  mentorId, sessionMins: 45, source: 'experts', idempotencyKey: `test-${stamp}`,
});
ok('re-submitting the same intent replays one order rather than making two',
  replay.body?.payment?.orderId === order.body?.payment?.orderId,
  `${replay.body?.payment?.orderId} vs ${order.body?.payment?.orderId}`);

const confirm = await founder.call('POST', '/api/payments/confirm', {
  orderId: order.body?.payment?.orderId,
});
ok('the payment settles', confirm.status === 200 && confirm.body?.ok === true,
  JSON.stringify(confirm.body).slice(0, 160));

/* ── allowed ─────────────────────────────────────────────────────────────── */

const accessAfter = await founder.call('GET', `/api/expert/access?mentorId=${mentorId}`);
ok('access says chat is open after paying',
  accessAfter.body?.chat === true, JSON.stringify(accessAfter.body).slice(0, 160));

const chatAfter = await founder.call('POST', '/api/threads', { mentorId });
ok('the conversation opens', chatAfter.status === 200, `got ${chatAfter.status}`);

const chatAgain = await founder.call('POST', '/api/threads', { mentorId });
ok('re-opening it is idempotent and free',
  chatAgain.status === 200 && chatAgain.body?.thread?.id === chatAfter.body?.thread?.id);

/* The mentor publishes an hour so there is something real to book. */
const slotDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
await mentor.call('PATCH', `/api/mentors/${mentorId}`, { avail: { [slotDate]: [9, 10] } });

const bookAfter = await founder.call('POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Pricing', goal: 'Work out our pricing floor',
  options: [{ date: slotDate, utcHour: 9 }],
});
ok('the paywall lets a paid booking through', bookAfter.status !== 402,
  `got ${bookAfter.status} ${JSON.stringify(bookAfter.body).slice(0, 160)}`);
ok('and the feature accepts it', bookAfter.status < 300,
  `got ${bookAfter.status} ${JSON.stringify(bookAfter.body).slice(0, 160)}`);

/* One payment, one meeting: the ticket was spent above, so the next booking
   has to ask for money again. */
const bookTwice = await founder.call('POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Pricing', goal: 'A second session',
  options: [{ date: slotDate, utcHour: 10 }],
});
ok('a second meeting needs a second payment', bookTwice.status === 402, `got ${bookTwice.status}`);

/* ── a refused booking gives the ticket back ─────────────────────────────
   The ticket is spent before the request is forwarded, so a founder who pays
   and is then refused downstream must not lose the session they bought. */
const payAgain = await founder.call('POST', '/api/expert/book', {
  mentorId, sessionMins: 45, source: 'experts', idempotencyKey: `test-again-${stamp}`,
});
await founder.call('POST', '/api/payments/confirm', { orderId: payAgain.body?.payment?.orderId });

const refused = await founder.call('POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Pricing', goal: 'A slot that is not there',
  options: [{ date: '2019-01-01', utcHour: 3 }],
});
ok('a booking the feature refuses is not a 402', refused.status !== 402, `got ${refused.status}`);
ok('the feature refused it', refused.status >= 400, `got ${refused.status}`);

const retry = await founder.call('POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Pricing', goal: 'The same session, a real slot',
  options: [{ date: slotDate, utcHour: 10 }],
});
ok('the ticket was given back, so retrying does not pay twice',
  retry.status !== 402, `got ${retry.status} ${JSON.stringify(retry.body).slice(0, 160)}`);

const chatStillOpen = await founder.call('POST', '/api/threads', { mentorId });
ok('but the conversation stays open — it was bought, not rented',
  chatStillOpen.status === 200, `got ${chatStillOpen.status}`);

/* ── somebody else's ─────────────────────────────────────────────────────── */

const stranger = jar();
await stranger.call('POST', '/api/auth/founder/register', {
  name: 'Other Founder', email: `other.${stamp}@example.com`, password: 'other-pass-1',
});
const strangerChat = await stranger.call('POST', '/api/threads', { mentorId });
ok('another founder still has to pay — the unlock is per person',
  strangerChat.status === 402, `got ${strangerChat.status}`);

const strangerRead = await stranger.call('GET', `/api/threads/${chatAfter.body?.thread?.id}`);
ok('and cannot read the paid founder\'s conversation', strangerRead.status === 404,
  `got ${strangerRead.status}`);

console.log(`\n  ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
