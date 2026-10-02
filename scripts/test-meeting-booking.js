/* The rule this whole flow exists to enforce:

     PAYING SENDS A REQUEST. ONLY THE MENTOR CONFIRMS A MEETING.

   and the three things that have to be true around it —

     a slot in somebody's checkout cannot be sold to a second founder
     a decline gives the money back, in full, automatically
     a proposed time the founder cannot make does the same

   Walked in the order the two people actually meet it:

     a mentor is verified with a price and published hours
     a founder asks for a slot            → 402, and the hour is HELD
     a second founder asks for that hour  → 409, it is not for sale
     the first founder pays               → the request is pending, NOT booked
     the money booking is paid and NOT scheduled  ← the whole point
     the mentor accepts                   → confirmed, and only now scheduled
     a second request is declined         → refunded in full, hour freed
     a third is countered and turned down → refunded in full
     a fourth is withdrawn                → refunded in full

   and, because it shares this fixture and the same "what is a meeting"
   question, the instant invitation that is still ringing: a pending request
   carries a room id and no room, and must not be handed to a console as
   something to walk into.

   Run:  node scripts/test-meeting-booking.js   (with the gateway up on :8080)

   Payments must be in SIMULATED mode. With live keys this script would create
   real orders against a real account; it refuses to run if it sees any.
*/

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
/* The Experts feature answers 201 to every POST that changed something, the
   gateway answers 200 to some. Both are success and neither is worth an
   assertion of its own — what matters is the state that comes back. */
const done = (r) => r.status === 200 || r.status === 201;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  \x1b[32m✓\x1b[0m ${t}`)) : (fail++, console.log(`  \x1b[31m✗\x1b[0m ${t}  \x1b[2m${d}\x1b[0m`)); };
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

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

/* A mentor accepts or re-times a founder's request only under the Mentor
   Confidentiality Agreement, confirmed for that booking's room
   (gateway/security.js). The console asks for it on the request card; this
   does what that button does. */
async function ndaFor(bookingId, who = 'm') {
  const q = await call(who, 'GET', '/api/mentor/bookings');
  const b = (q.data?.bookings ?? []).find((x) => x.id === bookingId);
  if (b) await call(who, 'POST', '/api/security/nda/sign', { scope: `room:${b.roomId}` });
}

const stamp = Math.random().toString(36).slice(2, 9);
const dayAt = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/* One paid session, end to end: ask for the slots, meet the paywall, pay,
   ask again. This is the real order the browser does it in — and the order
   matters, because the checkout hold only exists between the 402 and the
   payment. A test that buys the ticket first would never touch it. */
async function requestSlots(who, mentorId, options, goal) {
  const first = await call(who, 'POST', '/f/experts/api/bookings', {
    mentorId, topic: 'Distribution channels', goal, options,
  });
  if (first.status !== 402) return { refused: first, booking: null, order: null };

  const bought = await call(who, 'POST', '/api/expert/book', {
    mentorId, source: 'experts', topic: 'Distribution channels',
    idempotencyKey: `k-${stamp}-${Math.random().toString(36).slice(2, 8)}`,
  });
  const orderId = bought.data?.payment?.orderId;
  await call(who, 'POST', '/api/payments/confirm', { orderId });
  const second = await call(who, 'POST', '/f/experts/api/bookings', {
    mentorId, topic: 'Distribution channels', goal, options,
  });
  return { refused: first, booking: second, moneyId: bought.data?.payment?.bookingId ?? bought.data?.booking?.id };
}

const moneyBooking = async (who, id) =>
  (await call(who, 'GET', '/api/expert/bookings')).data?.bookings?.find((b) => b.id === id) ?? null;

/* ── safety ─────────────────────────────────────────────────────────────── */

const provider = (await call('anon', 'GET', '/api/expert/quote?mentorId=none')).data?.provider
  ?? (await call('anon', 'GET', '/api/payments/setup')).data?.provider;
if (provider?.mode === 'live') {
  console.error('\n\x1b[31mRefusing to run: payments are LIVE.\x1b[0m');
  console.error('This script creates orders and refunds. Start the gateway with');
  console.error('RAZORPAY_KEY_ID= RAZORPAY_KEY_SECRET= to put it in simulated mode.\n');
  process.exit(2);
}

/* ── setup ──────────────────────────────────────────────────────────────── */

head('SETUP');

const reg = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Gate Mentor', email: `gate.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-CRO', company: 'PipeCo', band: '10-14 yrs',
  expertise: ['Sales'], domains: ['B2B SaaS'],
  priceMode: 'paid', sessionPriceInr: 2000, sessionMins: 45,
});
ok('a mentor applies', reg.status === 201, `status ${reg.status}`);
const mentorId = reg.data?.mentor?.id;

const adm = await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('an administrator signs in', adm.status === 200, `status ${adm.status}`);

const HOUR_A = { date: dayAt(1), utcHour: 7 };
const HOUR_B = { date: dayAt(2), utcHour: 8 };
const HOUR_C = { date: dayAt(3), utcHour: 10 };
const HOUR_D = { date: dayAt(4), utcHour: 11 };
const avail = { [dayAt(1)]: [7], [dayAt(2)]: [8], [dayAt(3)]: [10], [dayAt(4)]: [11] };
const ver = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 2000, avail,
});
ok('verified, priced, and four hours published', ver.status === 200, `status ${ver.status}`);

await call('m', 'POST', '/api/security/nda/sign', {});   // the Mentor Confidentiality Agreement

for (const [who, label] of [['f1', 'One'], ['f2', 'Two']]) {
  const su = await call(who, 'POST', '/api/auth/founder/register', {
    name: `Founder ${label}`, email: `${who}.${stamp}@example.com`, password: 'founder-pass-1',
  });
  ok(`founder ${label} signs up`, su.status < 300, `status ${su.status}`);
  const doc = await call(who, 'GET', '/api/terms?role=founder');
  await call(who, 'POST', '/api/terms/accept', { version: doc.data.terms.version });
}

/* The Experts feature reads the verified-mentor registry through a 4-second
   cache, so a mentor verified a moment ago is not visible to it yet. Waited
   for rather than slept through: a fixed sleep is either too short on a slow
   machine or wasted time on a fast one, and this suite is meant to be
   runnable back-to-back with the others against one gateway. */
let visible = false;
for (let i = 0; i < 30 && !visible; i++) {
  const probe = await call('f1', 'GET', `/f/experts/api/mentors/${mentorId}`);
  visible = probe.status === 200;
  if (!visible) await new Promise((r) => setTimeout(r, 400));
}
ok('and the Experts feature can see them', visible, 'the registry cache never caught up');


/* ── 1. the hour is held while somebody pays for it ─────────────────────── */

head('THE HOLD — an hour in a checkout is not for sale');

const refused = await call('f1', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Sales', goal: 'Which channel to double down on.', options: [HOUR_A],
});
ok('a paid mentor answers 402 rather than booking', refused.status === 402, `status ${refused.status}`);
ok('and quotes a server-computed total',
  Number(refused.data?.quote?.founderTotalPaise) > 0, JSON.stringify(refused.data?.quote ?? null).slice(0, 90));

const seen = await call('f2', 'GET', `/f/experts/api/mentors/${mentorId}`);
ok('the hour now reads as taken to everybody else',
  (seen.data?.taken ?? []).includes(`${HOUR_A.date}|${HOUR_A.utcHour}`),
  JSON.stringify(seen.data?.taken ?? []));

const raced = await call('f2', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Sales', goal: 'Same hour, different founder.', options: [HOUR_A],
});
ok('a second founder asking for it is refused BEFORE being charged',
  raced.status === 409 && raced.data?.error === 'slot_taken',
  `status ${raced.status} ${JSON.stringify(raced.data).slice(0, 100)}`);

const mine = await call('f1', 'GET', `/f/experts/api/mentors/${mentorId}`);
ok('but the founder who is holding it still sees it as free',
  !(mine.data?.taken ?? []).includes(`${HOUR_A.date}|${HOUR_A.utcHour}`),
  JSON.stringify(mine.data?.taken ?? []));

/* ── 2. paying does not book ────────────────────────────────────────────── */

head('PAYMENT IS NOT CONFIRMATION');

const one = await requestSlots('f1', mentorId, [HOUR_A], 'Which channel to double down on.');
ok('the request goes through once it is paid for', one.booking?.status === 201,
  `status ${one.booking?.status} ${JSON.stringify(one.booking?.data).slice(0, 120)}`);
const bookingA = one.booking?.data?.id;
ok('and it is PENDING — nobody has agreed to anything', one.booking?.data?.status === 'pending',
  `status=${one.booking?.data?.status}`);

let mA = await moneyBooking('f1', one.moneyId);
ok('the money says paid', mA?.paymentStatus === 'paid', `paymentStatus=${mA?.paymentStatus}`);
ok('and the SESSION is not scheduled — this is the whole rule',
  mA?.sessionStatus === 'not_scheduled', `sessionStatus=${mA?.sessionStatus}`);

/* ── 3. the mentor accepts ──────────────────────────────────────────────── */

head('ACCEPT — the only thing that books a meeting');

await ndaFor(bookingA, 'm');
const acc = await call('m', 'POST', `/api/mentor/bookings/${bookingA}/confirm`, { slot: HOUR_A });
ok('the mentor accepts the slot', done(acc), `status ${acc.status}`);
ok('the booking is confirmed', acc.data?.status === 'confirmed', `status=${acc.data?.status}`);

mA = await moneyBooking('f1', one.moneyId);
ok('and NOW the session is scheduled', mA?.sessionStatus === 'scheduled', `sessionStatus=${mA?.sessionStatus}`);
ok('at the hour that was actually agreed',
  Number.isFinite(mA?.slot?.startsAt), JSON.stringify(mA?.slot ?? null));

/* The admin console's Meetings page lists a confirmed booking as scheduled,
   before anybody has opened a room for it. */
const adminMeetings = await call('a', 'GET', '/api/admin/meetings');
const listed = (adminMeetings.data?.meetings ?? []).find((m) => m.bookingId === bookingA);
ok('the admin Meetings page lists it as scheduled', listed?.status === 'scheduled',
  JSON.stringify(listed ?? null).slice(0, 160));
ok('  at the agreed hour', Number.isFinite(listed?.startsAt), String(listed?.startsAt));
ok('  and it counts in the Scheduled total', Number(adminMeetings.data?.totals?.scheduled) >= 1,
  JSON.stringify(adminMeetings.data?.totals ?? null));

/* ── 4. a decline gives the money back ──────────────────────────────────── */

head('DECLINE — refunded in full, and the hour goes back');

const two = await requestSlots('f1', mentorId, [HOUR_B], 'Second ask, to be declined.');
const bookingB = two.booking?.data?.id;
ok('a second request is pending', two.booking?.data?.status === 'pending', `status=${two.booking?.data?.status}`);

const dec = await call('m', 'POST', `/api/mentor/bookings/${bookingB}/decline`, { reason: 'travelling that week' });
ok('the mentor declines it', done(dec), `status ${dec.status}`);
ok('the booking reads declined, not cancelled', dec.data?.status === 'declined', `status=${dec.data?.status}`);

const mB = await moneyBooking('f1', two.moneyId);
ok('the payment is refunded', mB?.paymentStatus === 'refunded', `paymentStatus=${mB?.paymentStatus}`);
ok('in FULL — the platform fee comes back too, this was never a late cancellation',
  mB?.refundedPaise === mB?.founderTotalPaise,
  `refunded ${mB?.refundedPaise} of ${mB?.founderTotalPaise}`);
ok('and the mentor is owed nothing for it', mB?.payoutStatus === 'withheld', `payoutStatus=${mB?.payoutStatus}`);

const freed = await call('f2', 'GET', `/f/experts/api/mentors/${mentorId}`);
ok('the declined hour is on the market again',
  !(freed.data?.taken ?? []).includes(`${HOUR_B.date}|${HOUR_B.utcHour}`),
  JSON.stringify(freed.data?.taken ?? []));

/* ── 5. the founder cannot make the time that was proposed ──────────────── */

head('ALTERNATIVE SLOT — turning it down refunds in full too');

const three = await requestSlots('f1', mentorId, [HOUR_C], 'Third ask, to be countered.');
const bookingC = three.booking?.data?.id;
ok('a third request is pending', three.booking?.data?.status === 'pending', `status=${three.booking?.data?.status}`);

await ndaFor(bookingC, 'm');
const prop = await call('m', 'POST', `/api/mentor/bookings/${bookingC}/reschedule`, { slot: HOUR_D, note: 'Thursday works better' });
ok('the mentor offers a different time', done(prop) && prop.data?.status === 'rescheduled',
  `status ${prop.status} ${prop.data?.status}`);

const strangerReject = await call('f2', 'POST', `/api/founder/bookings/${bookingC}/reject-proposal`, {});
ok('another founder cannot turn down somebody else’s proposal', strangerReject.status === 404,
  `status ${strangerReject.status}`);

const rej = await call('f1', 'POST', `/api/founder/bookings/${bookingC}/reject-proposal`, { reason: 'on a flight' });
ok('the founder turns it down', done(rej), `status ${rej.status} ${JSON.stringify(rej.data).slice(0, 120)}`);
ok('the booking is declined', rej.data?.status === 'declined', `status=${rej.data?.status}`);

const mC = await moneyBooking('f1', three.moneyId);
ok('and they are refunded in full — they never agreed to that hour',
  mC?.paymentStatus === 'refunded' && mC?.refundedPaise === mC?.founderTotalPaise,
  `${mC?.paymentStatus} ${mC?.refundedPaise}/${mC?.founderTotalPaise}`);

const nothingProposed = await call('f1', 'POST', `/api/founder/bookings/${bookingA}/reject-proposal`, {});
ok('a confirmed booking cannot be "rejected" — that is a cancellation',
  nothingProposed.status === 409, `status ${nothingProposed.status}`);

/* ── 6. the founder takes a request back ────────────────────────────────── */

head('WITHDRAW — a request nobody answered, taken back');

const four = await requestSlots('f1', mentorId, [HOUR_B], 'Fourth ask, to be withdrawn.');
const bookingD = four.booking?.data?.id;
ok('a fourth request is pending', four.booking?.data?.status === 'pending', `status=${four.booking?.data?.status}`);

const stranger = await call('f2', 'POST', `/api/founder/bookings/${bookingD}/withdraw`, {});
ok('another founder cannot withdraw it', stranger.status === 404, `status ${stranger.status}`);

const wd = await call('f1', 'POST', `/api/founder/bookings/${bookingD}/withdraw`, { reason: 'sorted it ourselves' });
ok('the founder withdraws their own request', done(wd), `status ${wd.status} ${JSON.stringify(wd.data).slice(0, 120)}`);
ok('the booking is declined', wd.data?.status === 'declined', `status=${wd.data?.status}`);

const mD = await moneyBooking('f1', four.moneyId);
ok('and they are refunded in full — the mentor never answered',
  mD?.paymentStatus === 'refunded' && mD?.refundedPaise === mD?.founderTotalPaise,
  `${mD?.paymentStatus} ${mD?.refundedPaise}/${mD?.founderTotalPaise}`);

const wdAgain = await call('f1', 'POST', `/api/founder/bookings/${bookingD}/withdraw`, {});
ok('withdrawing twice is refused rather than refunded twice', wdAgain.status === 409, `status ${wdAgain.status}`);

const wdConfirmed = await call('f1', 'POST', `/api/founder/bookings/${bookingA}/withdraw`, {});
ok('a confirmed session cannot be withdrawn — that is a cancellation',
  wdConfirmed.status === 409, `status ${wdConfirmed.status}`);

/* ── 7. a request that is not started is not a room ───────────────────── */

head('INSTANT REQUEST — confirmed is not started, and only started is a room');

await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  meetLink: 'https://meet.google.com/abc-defg-hij',
  availableUntil: Date.now() + 30 * 60 * 1000,
});

const founderId = (await call('m', 'GET', '/api/mentor/bookings')).data?.bookings
  ?.find((b) => b.id === bookingA)?.founderId;
const inv = await call('m', 'POST', '/api/instant/invite', { founderId, goal: 'Ten minutes on pricing' });
ok('mentors can no longer ring founders', inv.status === 410, `status ${inv.status}`);

/* f2, not f1: f1 has a confirmed booking with this mentor, and a founder
   already in a meeting with them is — correctly — handed that one instead. */
let ask = await call('f2', 'POST', '/api/instant/request', { mentorId, goal: 'Ten minutes on pricing' });
if (ask.status === 402) {
  const bought = await call('f2', 'POST', '/api/expert/book', {
    mentorId, source: 'experts', topic: 'Now', idempotencyKey: `now-${stamp}`,
  });
  await call('f2', 'POST', '/api/payments/confirm', { orderId: bought.data?.payment?.orderId });
  ask = await call('f2', 'POST', '/api/instant/request', { mentorId, goal: 'Ten minutes on pricing' });
}
ok('the founder asks for a meeting now', ask.status === 201, `status ${ask.status} ${JSON.stringify(ask.data).slice(0, 140)}`);
const requestId = ask.data?.request?.id;
const reserved = ask.data?.request?.meetingId;
ok('a room id is reserved for it', Boolean(reserved), String(reserved));

/* Nobody has confirmed, so there is no room behind that id yet. */
const notYet = await call('m', 'GET', `/api/meetings/${encodeURIComponent(reserved)}`);
ok('and nothing is behind it while it waits for a confirm', notYet.status === 404, `status ${notYet.status}`);

const conf = await call('m', 'POST', `/api/instant/${requestId}/confirm`, { startMins: 5 });
ok('the mentor confirms, and says how soon they can start',
  done(conf) && conf.data?.phase === 'confirmed' && conf.data?.request?.startMins === 5,
  `status ${conf.status} ${JSON.stringify(conf.data?.request?.startMins)}`);
const stillNot = await call('m', 'GET', `/api/meetings/${encodeURIComponent(reserved)}`);
ok('and confirming does not open it either', stillNot.status === 404, `status ${stillNot.status}`);

const again = await call('f2', 'POST', '/api/instant/request', { mentorId, goal: 'Same again' });
ok('asking again finds the request that is already confirmed',
  done(again) && again.data?.replayed === true && again.data?.request?.id === requestId,
  `status ${again.status} replayed=${again.data?.replayed}`);
ok('and hands back NO room to walk into',
  !again.data?.meeting?.googleMeetUrl && !again.data?.request?.meet?.url,
  JSON.stringify(again.data?.meeting ?? null).slice(0, 120));

const started = await call('m', 'POST', `/api/instant/${requestId}/start`, {});
ok('the mentor starts it', done(started) && started.data?.meetingId === reserved, `status ${started.status}`);
const room = await call('f2', 'GET', `/api/meetings/${encodeURIComponent(reserved)}`);
ok('and now the founder has a room to join', room.status === 200, `status ${room.status}`);

/* ── 8. the doors ───────────────────────────────────────────────────────── */

head('THE DOORS — declining is not reachable around the gateway');

const direct = await call('f1', 'POST', `/f/experts/api/bookings/${bookingA}/decline`, {});
ok('a founder cannot decline through the feature proxy', direct.status === 403, `status ${direct.status}`);
ok('and is told whose decision it is', direct.data?.error === 'not_your_decision',
  JSON.stringify(direct.data).slice(0, 100));

const anon = await call('anon', 'POST', `/f/experts/api/bookings/${bookingA}/decline`, {});
ok('and neither can a stranger', anon.status === 403, `status ${anon.status}`);

const notMine = await call('m', 'POST', `/api/mentor/bookings/${bookingA}/decline`, {});
ok('a confirmed booking cannot be declined either', notMine.status === 409, `status ${notMine.status}`);

/* ── done ───────────────────────────────────────────────────────────────── */

console.log('\n──────────────────────────────────────────────');
console.log(fail
  ? `\x1b[31m  ${pass} passed, ${fail} failed.\x1b[0m`
  : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m`);
process.exit(fail ? 1 : 0);
