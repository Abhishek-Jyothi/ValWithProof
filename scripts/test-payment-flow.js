/* Verification harness for the payment work added in this session.
   Drives the real gateway over HTTP. Not committed to the repo. */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  \x1b[32m✓\x1b[0m ${t}`)) : (fail++, console.log(`  \x1b[31m✗\x1b[0m ${t}  \x1b[2m${d}\x1b[0m`)); };
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

const jars = new Map();
async function call(who, method, path, body, extraHeaders = {}) {
  const jar = jars.get(who) ?? '';
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(jar ? { cookie: jar } : {}), ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const sc = res.headers.getSetCookie?.() ?? [];
  for (const c of sc) { const bit = c.split(';')[0]; if (bit.startsWith('vwp_sess=')) jars.set(who, bit); }
  const text = await res.text();
  let data = null; if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data };
}

const uniq = () => Math.random().toString(36).slice(2, 9);

/* ── set the stage: a verified paid mentor and two founders ─────────────── */

head('SETUP');
const stamp = uniq();

const apply = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Paid Mentor', email: `m.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP Ops', company: 'OpsCo', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'],
  priceMode: 'paid', sessionPriceInr: 2000, sessionMins: 45,
});
ok('mentor applied', apply.status === 201, `status ${apply.status}`);
const mentorId = apply.data?.mentor?.id;

const adm = await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('admin signed in', adm.status === 200, `status ${adm.status}`);

const ver = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 2000,
});
ok('mentor verified', ver.status === 200, `status ${ver.status}`);

const s1 = await call('f1', 'POST', '/api/auth/founder/register', { name: 'F One', email: `f1.${stamp}@example.com`, password: 'founder-pass-1' });
const s2 = await call('f2', 'POST', '/api/auth/founder/register', { name: 'F Two', email: `f2.${stamp}@example.com`, password: 'founder-pass-1' });
ok('two founders signed up', s1.status < 300 && s2.status < 300, `${s1.status}/${s2.status}`);

/* The terms gate stands in front of every order. Both founders accept, so
   what this file tests is the payment machinery rather than the gate — the
   gate has its own coverage in test-booking-flow.js. */
const tdoc = await call('f1', 'GET', '/api/terms?role=founder');
const t1 = await call('f1', 'POST', '/api/terms/accept', { version: tdoc.data?.terms?.version });
const t2 = await call('f2', 'POST', '/api/terms/accept', { version: tdoc.data?.terms?.version });
ok('both accepted the founder terms', t1.status === 200 && t2.status === 200, `${t1.status}/${t2.status}`);

/* ── 1. Pay Now surface ─────────────────────────────────────────────────── */

head('PAY NOW — an unfinished booking is findable again');

const empty = await call('f1', 'GET', '/api/payments/pending');
ok('a founder with nothing outstanding gets an empty list', empty.status === 200 && empty.data.pending.length === 0, JSON.stringify(empty.data).slice(0, 120));

const booked = await call('f1', 'POST', '/api/expert/book', { mentorId, source: 'experts', topic: 'Session', idempotencyKey: `k-${uniq()}` });
ok('an order is created', booked.status === 201 && Boolean(booked.data.payment?.orderId), `status ${booked.status}`);
const bookingId = booked.data.payment?.bookingId ?? booked.data.booking?.id;
const orderId = booked.data.payment?.orderId;
ok('the payment handle names its booking', Boolean(bookingId), 'paymentHandle.bookingId');
ok('the handle carries a breakdown the sheet can draw', Boolean(booked.data.payment?.breakdown?.total), JSON.stringify(booked.data.payment?.breakdown ?? {}));
/* Look for secret VALUES, not the words. The simulated-mode note tells the
   operator to "set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env", which is
   an instruction and not a leak. What must never appear is an actual key or
   an HMAC. */
{
  const body = JSON.stringify(booked.data);
  const leaked = [
    process.env.RAZORPAY_KEY_SECRET && body.includes(process.env.RAZORPAY_KEY_SECRET) && 'the API secret',
    process.env.RAZORPAY_WEBHOOK_SECRET && body.includes(process.env.RAZORPAY_WEBHOOK_SECRET) && 'the webhook secret',
    /"(keySecret|secret|webhookSecret)"\s*:\s*"[^"]+"/.test(body) && 'a secret-shaped field',
  ].filter(Boolean);
  ok('no secret value rides along with the order', leaked.length === 0, leaked.join(', '));
  ok('only the publishable key id is handed out', 'keyId' in (booked.data.provider ?? {}), JSON.stringify(Object.keys(booked.data.provider ?? {})));
}

const pend = await call('f1', 'GET', '/api/payments/pending');
ok('the abandoned booking shows up under Pay Now', pend.status === 200 && pend.data.pending.some((p) => p.bookingId === bookingId), JSON.stringify(pend.data.pending).slice(0, 160));
ok('and is not marked as already in flight', pend.data.pending[0]?.awaiting === false, `awaiting=${pend.data.pending[0]?.awaiting}`);

const others = await call('f2', 'GET', '/api/payments/pending');
ok('another founder cannot see it', others.data.pending.length === 0, JSON.stringify(others.data.pending));

/* ── 2. resume ──────────────────────────────────────────────────────────── */

head('RESUME — one booking, one order, however many times you come back');

const again = await call('f1', 'POST', `/api/expert/${bookingId}/pay`, {});
ok('resuming returns the SAME order rather than a second one', again.status === 200 && again.data.payment.orderId === orderId, `${again.data.payment?.orderId} vs ${orderId}`);
ok('and says it was a replay', again.data.replayed === true, `replayed=${again.data.replayed}`);

const notMine = await call('f2', 'POST', `/api/expert/${bookingId}/pay`, {});
ok('another founder cannot resume it (404, not 403)', notMine.status === 404, `status ${notMine.status}`);

const anon = await call('anon', 'POST', `/api/expert/${bookingId}/pay`, {});
ok('signed out, it is refused', anon.status === 401, `status ${anon.status}`);

/* ── 3. confirm: ownership ──────────────────────────────────────────────── */

head('CONFIRM — the order has to be yours');

const stolen = await call('f2', 'POST', '/api/payments/confirm', { orderId });
ok("a stranger cannot confirm somebody else's order", stolen.status === 404, `status ${stolen.status} ${JSON.stringify(stolen.data).slice(0, 100)}`);

const stillUnpaid = await call('f1', 'GET', '/api/payments/pending');
ok('and the booking is still unpaid afterwards', stillUnpaid.data.pending.some((p) => p.bookingId === bookingId), 'still pending');

const noOrder = await call('f1', 'POST', '/api/payments/confirm', {});
ok('a confirm with no order id is refused', noOrder.status === 400, `status ${noOrder.status}`);

const bogus = await call('f1', 'POST', '/api/payments/confirm', { orderId: 'order_does_not_exist' });
ok('a confirm for an order that does not exist is refused', bogus.status === 404, `status ${bogus.status}`);

/* ── 4. reconcile ───────────────────────────────────────────────────────── */

head('RECONCILE — asking the provider, not the browser');

const recStranger = await call('f2', 'POST', '/api/payments/reconcile', { bookingId });
ok("a stranger cannot reconcile somebody else's booking", recStranger.status === 404, `status ${recStranger.status}`);

const rec = await call('f1', 'POST', '/api/payments/reconcile', { bookingId });
ok('reconciling your own booking answers', rec.status === 200, `status ${rec.status}`);
ok('simulated mode refuses to invent a payment', rec.data.state !== 'paid', `state=${rec.data.state}`);
ok('and changed nothing', rec.data.changed === false, `changed=${rec.data.changed}`);

/* ── 5. the happy path still settles ────────────────────────────────────── */

head('SETTLE — and only once');

const paid = await call('f1', 'POST', '/api/payments/confirm', { orderId });
ok('the founder can confirm their own order', paid.status === 200 && paid.data.ok, `status ${paid.status} ${JSON.stringify(paid.data).slice(0, 140)}`);
ok('the booking is paid', paid.data.paymentStatus === 'paid', `paymentStatus=${paid.data.paymentStatus}`);

const twice = await call('f1', 'POST', '/api/payments/confirm', { orderId });
ok('confirming a second time is a no-op, not a second charge', twice.status === 200 && twice.data.duplicate === true, JSON.stringify(twice.data).slice(0, 140));

const gone = await call('f1', 'GET', '/api/payments/pending');
ok('a paid booking leaves the Pay Now list', !gone.data.pending.some((p) => p.bookingId === bookingId), JSON.stringify(gone.data.pending).slice(0, 120));

const recPaid = await call('f1', 'POST', '/api/payments/reconcile', { bookingId });
ok('reconciling a paid booking says paid and changes nothing', recPaid.data.state === 'paid' && recPaid.data.changed === false, JSON.stringify(recPaid.data).slice(0, 120));

const payPaid = await call('f1', 'POST', `/api/expert/${bookingId}/pay`, {});
ok('you cannot re-open a paid booking for payment', payPaid.data.alreadyPaid === true && payPaid.data.payment === null, JSON.stringify(payPaid.data).slice(0, 120));

/* ── 6. abandon ─────────────────────────────────────────────────────────── */

head('ABANDON — a cancelled attempt stays cancelled');

const b2 = await call('f1', 'POST', '/api/expert/book', { mentorId, source: 'experts', topic: 'Second', idempotencyKey: `k-${uniq()}` });
const id2 = b2.data.payment?.bookingId;
ok('a second booking is a new order', b2.status === 201 && b2.data.payment.orderId !== orderId, `status ${b2.status}`);

const notYours = await call('f2', 'POST', `/api/expert/${id2}/abandon`, {});
ok("a stranger cannot abandon somebody else's booking", notYours.status === 404, `status ${notYours.status}`);

const ab = await call('f1', 'POST', `/api/expert/${id2}/abandon`, { reason: 'changed my mind' });
ok('the founder can abandon their own', ab.status === 200 && ab.data.booking.paymentStatus === 'payment_cancelled', `${ab.status} ${ab.data.booking?.paymentStatus}`);

const afterAb = await call('f1', 'GET', '/api/payments/pending');
ok('an abandoned booking leaves the Pay Now list', !afterAb.data.pending.some((p) => p.bookingId === id2), JSON.stringify(afterAb.data.pending).slice(0, 120));

const reopen = await call('f1', 'POST', `/api/expert/${id2}/pay`, {});
ok('and cannot be reopened', reopen.status === 409 && reopen.data.error === 'payment_closed', `${reopen.status} ${reopen.data?.error}`);

const abPaid = await call('f1', 'POST', `/api/expert/${bookingId}/abandon`, {});
ok('a PAID booking cannot be abandoned', abPaid.status === 409 && abPaid.data.error === 'ALREADY_PAID', `${abPaid.status} ${abPaid.data?.error}`);

/* ── 7. webhook vocabulary ──────────────────────────────────────────────── */

head('WEBHOOK — the events that were being dropped');

const b3 = await call('f1', 'POST', '/api/expert/book', { mentorId, source: 'experts', topic: 'Third', idempotencyKey: `k-${uniq()}` });
const id3 = b3.data.payment?.bookingId;
const order3 = b3.data.payment?.orderId;
/* What the SERVER decided this booking costs. Read off the booking rather
   than written out here, because the split is configurable — the amount a
   capture has to carry is whatever the server quoted, and a literal in a test
   is a second source of truth that goes stale the day the fee model does. */
const amount3 = b3.data.payment?.amountPaise;

const hook = (event, payload, evId) => call('hook', 'POST', '/api/payments/webhook',
  { event, payload }, { 'x-razorpay-event-id': evId ?? `ev_${uniq()}` });

const pendingEv = await hook('payment.pending', { payment: { entity: { id: `pay_${uniq()}`, order_id: order3, method: 'upi', amount: amount3 } } });
ok('payment.pending is understood', pendingEv.status === 200 && pendingEv.data.outcome?.kind === 'expert_session_pending', JSON.stringify(pendingEv.data).slice(0, 140));

const pendList = await call('f1', 'GET', '/api/payments/pending');
const row3 = pendList.data.pending.find((p) => p.bookingId === id3);
ok('the booking is now marked as being paid right now', row3?.awaiting === true, `awaiting=${row3?.awaiting}`);
ok('and says what it is waiting on', /UPI/i.test(row3?.pendingReason ?? ''), row3?.pendingReason);

const authEv = await hook('payment.authorized', { payment: { entity: { id: `pay_${uniq()}`, order_id: order3, amount: amount3 } } });
ok('payment.authorized does NOT settle the booking', authEv.data.outcome?.kind === 'expert_session_pending', JSON.stringify(authEv.data.outcome).slice(0, 120));

const capEv = await hook('payment.captured', { payment: { entity: { id: `pay_cap_${uniq()}`, order_id: order3, amount: amount3 } } });
ok('payment.captured settles it', capEv.data.outcome?.ok === true && capEv.data.outcome?.paymentStatus === 'paid', JSON.stringify(capEv.data.outcome).slice(0, 140));

const dupEvId = `ev_dup_${uniq()}`;
await hook('payment.captured', { payment: { entity: { id: `pay_x`, order_id: order3, amount: amount3 } } }, dupEvId);
const dupe = await hook('payment.captured', { payment: { entity: { id: `pay_x`, order_id: order3, amount: amount3 } } }, dupEvId);
ok('a redelivered event does nothing', dupe.status === 200 && dupe.data.duplicate === true, JSON.stringify(dupe.data).slice(0, 120));

const wrongAmount = await hook('payment.captured', { payment: { entity: { id: `pay_${uniq()}`, order_id: order3, amount: 100 } } });
ok('a capture for the wrong amount is refused', wrongAmount.data.outcome?.ok === false, JSON.stringify(wrongAmount.data.outcome).slice(0, 140));

const refundEv = await hook('refund.processed', { refund: { entity: { id: `rfnd_${uniq()}`, payment_id: 'pay_x', amount: 120000, notes: { orderId: order3 } } } });
ok('refund.processed is recorded', refundEv.data.outcome?.kind === 'refund_processed', JSON.stringify(refundEv.data.outcome).slice(0, 140));

const disputeEv = await hook('payment.dispute.created', { payment: { entity: { id: 'pay_x', order_id: order3 } }, dispute: { entity: { id: `disp_${uniq()}`, reason_code: 'fraud' } } });
ok('a chargeback is recorded', disputeEv.data.outcome?.kind === 'dispute_open', JSON.stringify(disputeEv.data.outcome).slice(0, 140));

const junk = await hook('subscription.charged', { subscription: { entity: { id: 'sub_1' } } });
ok('an event this product has no opinion about is acknowledged, not retried', junk.status === 200 && junk.data.outcome?.kind === 'ignored', JSON.stringify(junk.data.outcome).slice(0, 120));

/* ── 8. the booking after all that ──────────────────────────────────────── */

head('LEDGER — the refund and the dispute landed on the right booking');
const mine = await call('f1', 'GET', '/api/expert/bookings');
const final = mine.data.bookings.find((b) => b.id === id3);
ok('the refund is on the booking', (final?.refunds ?? []).length > 0, JSON.stringify(final?.refunds ?? []).slice(0, 140));
ok('it is a partial refund, not a full one', final?.refundStatus === 'partial' && final?.paymentStatus === 'partially_refunded', `${final?.refundStatus} / ${final?.paymentStatus}`);
ok('the dispute is on it too', (final?.disputes ?? []).length > 0, JSON.stringify(final?.disputes ?? []).slice(0, 120));
ok("the mentor's payout is withheld", final?.payoutStatus === 'withheld', `payoutStatus=${final?.payoutStatus}`);

console.log(`\n──────────────────────────────────────────────`);
console.log(fail ? `\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.` : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m`);
process.exit(fail ? 1 : 0);
