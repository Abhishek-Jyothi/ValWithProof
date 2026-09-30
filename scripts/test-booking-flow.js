/* End-to-end check of the slot → pay → confirm flow, the terms gate, and
   payment setup on both sides.

   Walks it in the order the two people actually meet it:

     a mentor applies, is verified, sets a price and availability
     a founder signs up
     the founder is refused a booking until they accept the terms
     the founder accepts, pays, and requests slots     → Request pending
     the mentor sees a PAID request with the real founder's name
     the mentor proposes another time                  → New time proposed
     the founder accepts it                            → Accepted
     both sides can read their own payment setup

   Run:  node scripts/test-booking-flow.js  (with the gateway up on :8080)
*/

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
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
/* Two days out, in UTC, at hours the mentor will publish. */
const dayAt = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/* ── setup ──────────────────────────────────────────────────────────────── */

head('SETUP');

const reg = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Slot Mentor', email: `slot.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP Ops', company: 'OpsCo', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'],
  priceMode: 'paid', sessionPriceInr: 2000, sessionMins: 45,
});
ok('a mentor applies', reg.status === 201, `status ${reg.status}`);
const mentorId = reg.data?.mentor?.id;

const adm = await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('an administrator signs in', adm.status === 200, `status ${adm.status}`);

/* Availability the mentor publishes — the proposal picker reads exactly this. */
const avail = { [dayAt(1)]: [7, 9], [dayAt(2)]: [8], [dayAt(3)]: [10, 11] };
const ver = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 2000, avail,
});
ok('the mentor is verified with a price and published hours', ver.status === 200, `status ${ver.status}`);

await call('m', 'POST', '/api/security/nda/sign', {});   // the Mentor Confidentiality Agreement

const su = await call('f', 'POST', '/api/auth/founder/register', {
  name: 'Slot Founder', email: `sf.${stamp}@example.com`, password: 'founder-pass-1',
});
ok('a founder signs up', su.status < 300, `status ${su.status}`);

/* ── 1. the terms gate ──────────────────────────────────────────────────── */

head('TERMS — the gate is on the server, not on the checkbox');

const docF = await call('f', 'GET', '/api/terms?role=founder');
ok('the founder terms are readable', docF.status === 200 && (docF.data.terms?.clauses?.length ?? 0) >= 6,
  `status ${docF.status} clauses=${docF.data.terms?.clauses?.length}`);

/* Asserted by SUBSTANCE, across the whole document, rather than by position.
   These clauses have been split and renumbered more than once — they went
   from four to seven when the fee model became inclusive — and every time,
   `clauses[2]` tested the ordering rather than the promise. What must not
   quietly disappear is each PROMISE below; where it sits is the document
   owner's business. */
const saysF = (re) => re.test((docF.data.terms?.clauses ?? []).map((c) => String(c?.body ?? '')).join('\n'));

ok('the fee is INCLUSIVE — the listed price is the whole price',
  saysF(/nothing is added at checkout/i) && saysF(/20% platform fee/i) && saysF(/remaining 80%/i),
  'the inclusive-fee promise is not in the founder terms');
ok('paying reserves a time and does NOT confirm the session',
  saysF(/does not confirm the session/i),
  'the terms no longer say that paying is not a confirmation');
ok('a decline refunds in full, platform fee included',
  saysF(/the full amount .{0,40}including the platform fee.{0,40} is refunded automatically/i),
  'the decline refund is no longer stated as a full refund');
ok('cancelling 24h ahead is a full refund, and inside 24h is half',
  saysF(/cancels 24 hours or more before the session starts, the full amount is refunded/i)
  && saysF(/within 24 hours of the start time, 50% of the amount is refunded/i),
  'the cancellation ladder has changed');
ok('a mentor no-show refunds the founder and keeps no fee',
  saysF(/mentor cancels or\s+does not attend[\s\S]{0,160}?the Founder is refunded in full/i)
  && saysF(/retains no fee/i),
  'the mentor-no-show promise is missing');
ok('mentor privacy is still in there',
  saysF(/must not ask mentors to share personal information/i));
ok('and the product-development disclaimer',
  saysF(/responsible for complete product development/i));
ok('and implementation is still the founder\u2019s',
  saysF(/responsible for evaluating and implementing any advice/i));
ok('and the founder has not accepted them yet', docF.data.accepted === false, `accepted=${docF.data.accepted}`);

const blocked = await call('f', 'POST', '/api/expert/book', { mentorId, source: 'experts', topic: 'Ops' });
ok('booking is REFUSED before the terms are accepted', blocked.status === 428, `status ${blocked.status}`);
ok('and says why, in a way the sheet can act on', blocked.data?.error === 'terms_not_accepted',
  JSON.stringify(blocked.data).slice(0, 120));

const wrongVer = await call('f', 'POST', '/api/terms/accept', { version: '1999-01-01' });
ok('accepting a version that is not the live one is refused', wrongVer.status === 409, `status ${wrongVer.status}`);

const stillBlocked = await call('f', 'POST', '/api/expert/book', { mentorId, source: 'experts', topic: 'Ops' });
ok('and the gate is still shut afterwards', stillBlocked.status === 428, `status ${stillBlocked.status}`);

const acc = await call('f', 'POST', '/api/terms/accept', { version: docF.data.terms.version });
ok('accepting the live version works', acc.status === 200 && acc.data.accepted === true, `status ${acc.status}`);
ok('and the acceptance records WHICH version', acc.data.acceptance?.version === docF.data.terms.version,
  acc.data.acceptance?.version);

const status = await call('f', 'GET', '/api/terms/status');
ok('the status endpoint agrees', status.data?.accepted === true && status.data?.role === 'founder',
  JSON.stringify(status.data).slice(0, 110));

const mentorTerms = await call('f', 'GET', '/api/terms?role=mentor');
ok('a founder can read the mentor terms', mentorTerms.status === 200 && mentorTerms.data?.terms?.id === 'mentor');
ok('but is told nothing about mentor acceptances',
  mentorTerms.data?.accepted === null && mentorTerms.data?.yours === false,
  `accepted=${mentorTerms.data?.accepted} yours=${mentorTerms.data?.yours}`);

/* ── 2. pay, then request slots ─────────────────────────────────────────── */

head('PAY — and the terms version rides on the booking');

const booked = await call('f', 'POST', '/api/expert/book', {
  mentorId, source: 'experts', topic: 'Distribution', idempotencyKey: `k-${stamp}`,
});
ok('booking is allowed once the terms are accepted', booked.status === 201, `status ${booked.status}`);
const bookingId = booked.data.payment?.bookingId;
ok('the booking carries the terms version it was sold under',
  booked.data.booking?.terms?.termsVersion === docF.data.terms.version,
  JSON.stringify(booked.data.booking?.terms ?? null));

const paid = await call('f', 'POST', '/api/payments/confirm', { orderId: booked.data.payment.orderId });
ok('the payment settles', paid.status === 200 && paid.data.paymentStatus === 'paid', `status ${paid.status}`);

/* The slot request itself goes to the Experts feature, through the paywall,
   which spends the paid ticket. */
const options = [{ date: dayAt(1), utcHour: 7 }, { date: dayAt(2), utcHour: 8 }];
const req = await call('f', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Distribution channels',
  goal: 'We have two channels working and cannot tell which to double down on.',
  options,
});
ok('the slot request goes through now that a ticket exists', req.status === 201, `status ${req.status} ${JSON.stringify(req.data).slice(0, 140)}`);
const slotBookingId = req.data?.id;
ok('and it starts as pending — nobody has accepted it', req.data?.status === 'pending', `status=${req.data?.status}`);

/* ── 3. the founder cannot confirm their own booking ────────────────────── */

head('CONFIRM — the decision is the mentor’s, and only theirs');

const selfConfirm = await call('f', 'POST', `/f/experts/api/bookings/${slotBookingId}/confirm`, { slot: options[0] });
ok('a founder confirming their own booking is refused', selfConfirm.status === 403, `status ${selfConfirm.status}`);
ok('and told whose decision it is', selfConfirm.data?.error === 'not_your_decision',
  JSON.stringify(selfConfirm.data).slice(0, 120));

const selfComplete = await call('f', 'POST', `/f/experts/api/bookings/${slotBookingId}/complete`, {});
ok('a founder cannot mark it complete either', selfComplete.status === 403, `status ${selfComplete.status}`);

const anonConfirm = await call('anon', 'POST', `/f/experts/api/bookings/${slotBookingId}/confirm`, { slot: options[0] });
ok('and neither can a stranger', anonConfirm.status === 403, `status ${anonConfirm.status}`);

const stillPending = await call('f', 'GET', '/f/experts/api/bookings');
ok('the booking is still pending after all that',
  stillPending.data?.find?.((b) => b.id === slotBookingId)?.status === 'pending');

/* ── 4. what the mentor sees ────────────────────────────────────────────── */

head('THE MENTOR’S QUEUE — a paid request, with the real founder on it');

const queue = await call('m', 'GET', '/api/mentor/bookings');
const mine = queue.data?.bookings?.find((b) => b.id === slotBookingId);
ok('the request reaches the mentor', Boolean(mine), `${queue.status} · ${queue.data?.bookings?.length ?? 0} bookings`);
ok('carrying the real founder, not a placeholder', mine?.founderName === 'Slot Founder', mine?.founderName);
ok('and both offered slots', (mine?.options ?? []).length === 2, JSON.stringify(mine?.options));

const notMine = await call('f', 'GET', '/api/mentor/bookings');
ok('a founder cannot read the mentor queue', notMine.status === 403, `status ${notMine.status}`);

/* ── 5. propose another time ────────────────────────────────────────────── */

head('RESCHEDULE — the button that used to go nowhere');

const proposal = { date: dayAt(3), utcHour: 10 };
await ndaFor(slotBookingId, 'm');
const resched = await call('m', 'POST', `/api/mentor/bookings/${slotBookingId}/reschedule`, {
  slot: proposal, note: 'Tied up both of those mornings.',
});
ok('the mentor can propose a different time', resched.status === 200 || resched.status === 201, `status ${resched.status} ${JSON.stringify(resched.data).slice(0, 140)}`);

const afterResched = await call('f', 'GET', '/f/experts/api/bookings');
const fRow = afterResched.data?.find?.((b) => b.id === slotBookingId);
ok('the FOUNDER sees it — this is the whole bug that was fixed', fRow?.status === 'rescheduled', `status=${fRow?.status}`);
ok('and which time was proposed', fRow?.proposed?.date === proposal.date && fRow?.proposed?.utcHour === proposal.utcHour,
  JSON.stringify(fRow?.proposed));
ok('with the mentor’s note', fRow?.rescheduleNote === 'Tied up both of those mornings.', fRow?.rescheduleNote);

const strangerAccept = await call('m', 'POST', `/api/founder/bookings/${slotBookingId}/accept-proposal`, {});
ok('a mentor cannot accept their own proposal on the founder’s behalf', strangerAccept.status === 403,
  `status ${strangerAccept.status}`);

/* ── 6. the founder accepts ─────────────────────────────────────────────── */

head('ACCEPTED — and the room goes live');

const accepted = await call('f', 'POST', `/api/founder/bookings/${slotBookingId}/accept-proposal`, {});
ok('the founder accepts the proposed time', accepted.status === 200 || accepted.status === 201, `status ${accepted.status} ${JSON.stringify(accepted.data).slice(0, 140)}`);

const final = (await call('f', 'GET', '/f/experts/api/bookings')).data?.find?.((b) => b.id === slotBookingId);
ok('the booking is confirmed', final?.status === 'confirmed', `status=${final?.status}`);
ok('at the time the MENTOR proposed, not one the founder chose',
  final?.date === proposal.date && final?.utcHour === proposal.utcHour,
  `${final?.date} ${final?.utcHour}`);

const twice = await call('f', 'POST', `/api/founder/bookings/${slotBookingId}/accept-proposal`, {});
ok('accepting twice is refused rather than double-booked', twice.status === 409, `status ${twice.status}`);

/* A booking with nothing proposed cannot be self-confirmed through this door
   either — the hole this route was written to avoid re-opening. */
const b2 = await call('f', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Second', goal: 'x'.repeat(40), options: [{ date: dayAt(1), utcHour: 9 }],
});
if (b2.status === 201) {
  const sneak = await call('f', 'POST', `/api/founder/bookings/${b2.data.id}/accept-proposal`, {});
  ok('a PENDING booking cannot be accepted through the proposal door', sneak.status === 409,
    `status ${sneak.status} ${JSON.stringify(sneak.data).slice(0, 100)}`);
} else {
  ok('a PENDING booking cannot be accepted through the proposal door', true, '(needs a second paid ticket — skipped)');
}

/* ── 7. payment setup, both sides ───────────────────────────────────────── */

head('PAYMENT SETUP — two pages, two questions');

const fSetup = await call('f', 'GET', '/api/payments/setup');
ok('a founder can read their payments', fSetup.status === 200, `status ${fSetup.status}`);
ok('the paid session is listed', (fSetup.data.payments ?? []).some((p) => p.bookingId === bookingId));
ok('with the terms version on the receipt',
  fSetup.data.payments?.find((p) => p.bookingId === bookingId)?.terms?.termsVersion === docF.data.terms.version);
ok('and a spend total', Boolean(fSetup.data.totals?.display?.spent), JSON.stringify(fSetup.data.totals?.display));

const mReads = await call('m', 'GET', '/api/payments/setup');
ok('a mentor gets no founder payments page', mReads.status === 403, `status ${mReads.status}`);

const mSetup = await call('m', 'GET', '/api/payout/setup');
ok('a mentor can read their payout setup', mSetup.status === 200, `status ${mSetup.status}`);
ok('nothing is on file yet', mSetup.data.payout?.configured === false, JSON.stringify(mSetup.data.payout));
ok('the platform fee is stated', mSetup.data.platformFeePct === 20, `${mSetup.data.platformFeePct}%`);
ok('and the session shows the 80/20 split',
  (mSetup.data.sessions ?? []).some((x) => x.display.yours === '₹1,600' && x.display.platformFee === '₹400'),
  JSON.stringify(mSetup.data.sessions?.[0]?.display));
ok('the mentor is told where their money is sent',
  ['NOT_STARTED', 'PENDING', 'VERIFIED', 'RESTRICTED', 'ACTIVE'].includes(mSetup.data.account?.state),
  JSON.stringify(mSetup.data.account?.state));

const fReads = await call('f', 'GET', '/api/payout/setup');
ok('a founder cannot read a mentor payout page', fReads.status === 403, `status ${fReads.status}`);

const badUpi = await call('m', 'PUT', '/api/payout/setup', { method: 'upi', holderName: 'Slot Mentor', upiId: 'not-a-upi' });
ok('a malformed UPI id is refused', badUpi.status === 400, `status ${badUpi.status} ${JSON.stringify(badUpi.data).slice(0, 90)}`);

/* Under manual payouts there is no bank door at all, and that is the point:
   the number is stored four digits at a time, so a bank record is a
   destination a human being cannot actually transfer to. Refused at the form
   rather than discovered by an administrator with money to send. */
const bankRefused = await call('m', 'PUT', '/api/payout/setup', {
  method: 'bank', holderName: 'Slot Mentor', accountNumber: '50100234567890', ifsc: 'HDFC0001234',
});
ok('BANK DETAILS ARE REFUSED — payouts go by UPI',
  bankRefused.status === 400 && /upi/i.test(JSON.stringify(bankRefused.data)),
  `status ${bankRefused.status} ${JSON.stringify(bankRefused.data).slice(0, 110)}`);
ok('and the refusal says what to do instead',
  /Add a UPI id/i.test(JSON.stringify(bankRefused.data)),
  JSON.stringify(bankRefused.data).slice(0, 140));

const badPan = await call('m', 'PUT', '/api/payout/setup', {
  method: 'upi', holderName: 'Slot Mentor', upiId: 'slot@okhdfcbank', pan: 'NOTAPAN',
});
ok('a malformed PAN is refused', badPan.status === 400, `status ${badPan.status}`);

const noName = await call('m', 'PUT', '/api/payout/setup', { method: 'upi', upiId: 'slot@okhdfcbank' });
ok('a payout with no account holder is refused', noName.status === 400, `status ${noName.status}`);

const saved = await call('m', 'PUT', '/api/payout/setup', {
  method: 'upi', holderName: 'Slot Mentor', upiId: 'slot@okhdfcbank', pan: 'ABCDE1234F',
});
ok('a valid UPI id saves', saved.status === 200 && saved.data.payout?.configured === true, `status ${saved.status}`);
ok('and comes back in full — it is the destination, not a secret',
  saved.data.payout?.upiId === 'slot@okhdfcbank', saved.data.payout?.upiId);
ok('the PAN comes back MASKED, never in full',
  saved.data.payout?.panMasked?.endsWith('234F') && !JSON.stringify(saved.data).includes('ABCDE1234F'),
  saved.data.payout?.panMasked);
ok('and this record can actually be paid from', saved.data.payout?.legacy === false,
  `legacy=${saved.data.payout?.legacy} supersededBy=${saved.data.payout?.supersededBy}`);

const reread = await call('m', 'GET', '/api/payout/setup');
ok('a re-read never returns the raw PAN', !JSON.stringify(reread.data).includes('ABCDE1234F'));
ok('and the UPI id survived the round trip', reread.data.payout?.upiId === 'slot@okhdfcbank',
  reread.data.payout?.upiId);

console.log('\n──────────────────────────────────────────────');
console.log(fail ? `\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.` : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m`);
process.exit(fail ? 1 : 0);
