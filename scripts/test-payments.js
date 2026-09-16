/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the settlement suite.

     node scripts/test-payments.js

   Everything between "the founder pressed Pay" and "the mentor has the
   money", including all the ways it goes wrong.

   Run against a REAL gateway over REAL HTTP, with a scratch data directory
   that is created and removed here. Nothing reaches into a module and calls
   an export: what is being tested is the ROUTE — the thing a browser and a
   webhook actually talk to — and a test that imports `markPaid` proves the
   function works while the endpoint in front of it is wide open.

   Razorpay is in SIMULATED mode (no keys) and the webhook secret IS set, so
   signature verification, event de-duplication, the state machines, the
   claim-before-you-move discipline and every guard are exercised for real
   while nothing reaches a bank. The two things simulation cannot cover are
   Razorpay's own answers and Route activation, and both are called out in
   docs/PAYMENTS.md rather than faked here.

   The completion thresholds are set to zero for this run. Not because they
   do not matter — they are what a payout rests on — but because a suite that
   has to keep two people in a room for two minutes to assert one branch
   tests the clock rather than the rule. The rule itself (both sides present,
   long enough) is asserted by the branches below that VARY who was there.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const PORT = 8196;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = mkdtempSync(join(tmpdir(), 'vwp-pay-'));

const ADMIN_USER = 'payadmin';
const ADMIN_PASSWORD = 'test-admin-pw-4471';
const WEBHOOK_SECRET = 'test-webhook-secret-8823';

/* One paid mentor, seeded rather than registered, so the price is known
   before anybody signs in. A second one for the cases that need two. */
writeFileSync(join(DATA, 'mentors.json'), JSON.stringify([
  { id: 'mentor_a', name: 'Expert A', status: 'active', band: '10–14 yrs',
    email: 'expert.a@test.dev', priceMode: 'paid', sessionPriceInr: 1000, sessionMins: 30,
    meetLink: 'https://meet.google.com/aaa-aaaa-aaa' },
  { id: 'mentor_b', name: 'Expert B', status: 'active', band: '15+ yrs',
    email: 'expert.b@test.dev', priceMode: 'paid', sessionPriceInr: 2000, sessionMins: 30,
    meetLink: 'https://meet.google.com/bbb-bbbb-bbb' },
], null, 2));

/* ── results ─────────────────────────────────────────────────────────────── */
let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  \x1b[32m✓\x1b[0m ${name}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`); }
  else { failed++; console.log(`  \x1b[31m✗\x1b[0m ${name}  \x1b[31m${detail}\x1b[0m`); }
}
const section = (n) => console.log(`\n\x1b[1m${n}\x1b[0m`);

/* ── a cookie jar, because fetch has none ────────────────────────────────── */
class Client {
  constructor() { this.cookie = ''; }
  async go(path, { method = 'GET', body = null, headers = {}, raw = null } = {}) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body || raw ? { 'content-type': 'application/json' } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    let json = null;
    try { json = await res.json(); } catch { /* not every answer is JSON */ }
    return { status: res.status, body: json };
  }
}

/* A webhook exactly as Razorpay sends one: a raw body, and an HMAC of that
   raw body in the header. Signed here so the gateway's verification is the
   thing under test rather than something the suite works around. */
const anon = new Client();
let eventSeq = 0;
async function webhook(event, payload, { id = null, secret = WEBHOOK_SECRET } = {}) {
  const body = JSON.stringify({ entity: 'event', event, payload, created_at: Math.floor(Date.now() / 1000) });
  const eventId = id ?? `evt_test_${++eventSeq}`;
  return anon.go('/api/payments/webhook', {
    method: 'POST',
    raw: body,
    headers: {
      'x-razorpay-signature': createHmac('sha256', secret).update(body).digest('hex'),
      'x-razorpay-event-id': eventId,
    },
  });
}

const captured = (orderId, paymentId, amount) => ({
  payment: { entity: { id: paymentId, order_id: orderId, amount, status: 'captured', method: 'upi' } },
});

/* ── the gateway ─────────────────────────────────────────────────────────── */

const gateway = spawn(process.execPath, ['gateway/server.js'], {
  cwd: ROOT,
  env: {
    ...process.env,
    GATEWAY_PORT: String(PORT),
    HOST: '127.0.0.1',
    VWP_DATA_DIR: DATA,
    VWP_SERVICES: 'none',
    VWP_ADMIN_USER: ADMIN_USER,
    VWP_ADMIN_PASSWORD: ADMIN_PASSWORD,
    VWP_ADMIN_ACCOUNTS: '',
    VWP_STORE: 'json',
    VWP_EXPERT_PLATFORM_FEE_PCT: '20',
    VWP_EXPERT_FEE_MODEL: 'inclusive',
    /* ── this suite is the ROUTE suite ─────────────────────────────────
       The platform pays mentors by hand now (`payoutMode: 'manual'` in
       money/config.js): the money sits in the platform's balance and an
       administrator sends it by UPI, so there is no transfer to create, hold,
       release or reverse. Everything below this line — held transfers,
       linked-account onboarding, `transfer.processed` webhooks, reversals —
       is about the Route arrangement, which is intact, still reachable with
       one environment variable, and would otherwise go completely untested
       the day somebody switches it back on.

       So the suite pins the mode it was written for rather than being
       rewritten into a suite for a different one. The manual path is covered
       in scripts/test-money.js: owed on delivery, a deadline recorded, no
       payout without a reference, and the queue clearing when it is paid. */
    VWP_PAYOUT_MODE: 'route',
    /* Simulated payments: no keys, but a webhook secret, so signatures are
       real and money is not. */
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    /* No dispute window and no minimum duration — see the header. */
    VWP_PAYOUT_HOLD_HOURS: '0',
    VWP_MEETING_MIN_PRESENCE_SEC: '0',
    VWP_MEETING_MIN_DURATION_SEC: '0',
    VWP_MEETING_SETTLE_AFTER_MINUTES: '0',
    /* The sweep off, so every settlement in this suite is one the test asked
       for. A background sweep judging a booking between two assertions is a
       flake nobody can reproduce. */
    VWP_SETTLE_SWEEP_MS: '86400000',
    VWP_LOG_LEVEL: 'warn',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let gatewayOut = '';
gateway.stdout.on('data', (d) => { gatewayOut += d; });
gateway.stderr.on('data', (d) => { gatewayOut += d; });

async function waitForGateway() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${BASE}/api/auth/me`, { signal: AbortSignal.timeout(1000) });
      if (r.ok || r.status === 401) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

function stop() {
  try { gateway.kill(); } catch { /* already gone */ }
  try { rmSync(DATA, { recursive: true, force: true }); } catch { /* fine */ }
}

const read = (name) => {
  try { return JSON.parse(readFileSync(join(DATA, name), 'utf8')); } catch { return null; }
};

/* ── the people ──────────────────────────────────────────────────────────── */

const admin = new Client();
const founder = new Client();
const other = new Client();
const mentorA = new Client();

/** Sign a founder in and get them past the terms gate. */
async function signUpFounder(client, name, email) {
  await client.go('/api/auth/founder/register', { method: 'POST', body: { name, email, password: 'a-good-password-1' } });
  const doc = await client.go('/api/terms?role=founder');
  await client.go('/api/terms/accept', { method: 'POST', body: { version: doc.body?.terms?.version } });
  return (await client.go('/api/auth/me')).body?.founder?.founderId ?? null;
}

/**
 * Buy a session, end to end, the way a browser does — and settle it the way
 * Razorpay does, with a signed webhook.
 *
 * Returns the booking. Used by most cases below, so the interesting part of
 * each one is what happens AFTER the money arrived.
 */
async function buySession(client, mentorId, key) {
  const booked = await client.go('/api/expert/book', {
    method: 'POST', body: { mentorId, idempotencyKey: key },
  });
  const b = booked.body?.booking;
  await webhook('payment.captured', captured(b.providerOrderId, `pay_${key}`, b.founderTotalPaise));
  return (await client.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id);
}

/** Open the room for a paid booking, as the instant flow does. */
async function openRoom(client, mentorId, id) {
  const r = await client.go('/api/meetings', {
    method: 'POST',
    body: { id, mentorId, topic: 'Session', status: 'live', startedAt: Date.now(), durationMin: 30 },
  });
  return r.body?.meeting ?? null;
}

/* A mentor stands in a founder's room only under the Mentor Confidentiality
   Agreement, confirmed for that room (gateway/security.js) — the console does
   this before the room opens, so the test does it before the mentor arrives.
   Idempotent, so every arrival may ask. */
const beThere = async (client, meetingId, role) => {
  if (role === 'mentor') {
    await client.go('/api/security/nda/sign', { method: 'POST', body: { scope: `room:${meetingId}` } });
  }
  return client.go(`/api/meetings/${meetingId}`, {
    method: 'PATCH', body: { presence: { [role]: { here: true, at: Date.now() } } },
  });
};

const leave = (client, meetingId, role) => client.go(`/api/meetings/${meetingId}`, {
  method: 'PATCH', body: { presence: { [role]: { here: false, at: Date.now() } } },
});

/* ══════════════════════════════════════════════════════════════ the run ══ */

async function main() {
  if (!await waitForGateway()) {
    console.log(`\n  The gateway did not start.\n\n${gatewayOut}\n`);
    process.exitCode = 1;
    return;
  }

  await admin.go('/api/auth/admin/login', { method: 'POST', body: { user: ADMIN_USER, password: ADMIN_PASSWORD } });
  await signUpFounder(founder, 'Paying Founder', 'payer@test.dev');
  await signUpFounder(other, 'Other Founder', 'other@test.dev');

  /* A real mentor account, so the mentor-side routes are exercised by a
     mentor rather than by an administrator wearing their name. */
  await mentorA.go('/api/auth/mentor/register', {
    method: 'POST', body: { name: 'Expert A', email: 'expert.a@test.dev', password: 'mentor-password-77' },
  });
  const registeredMentor = (await mentorA.go('/api/auth/me')).body?.mentor?.id ?? null;
  await mentorA.go('/api/security/nda/sign', { method: 'POST', body: {} });

  /* Priced and verified by an administrator, because the meeting cases need a
     mentor who is BOTH the seller of a ₹1,000 session and the holder of a
     console that can stand in their own room. The seeded mentor_a is the
     first; only a registered account can be the second. */
  await admin.go(`/api/mentors/${registeredMentor}`, {
    method: 'PATCH',
    body: { status: 'active', priceMode: 'paid', sessionPriceInr: 1000, sessionMins: 30,
      meetLink: 'https://meet.google.com/ccc-cccc-ccc' },
  });
  const MENTOR = registeredMentor;

  /* ═════════════════════════════════════════════════════════ the split ══ */
  section('THE SPLIT — the founder pays the listed price, the mentor gets 80%');
  {
    const q = (await founder.go('/api/expert/quote?mentorId=mentor_a')).body.quote;
    check('the founder is charged ₹1,000', q.founderTotalPaise === 100000, q.display.total);
    check('the platform fee is ₹200', q.platformFeePaise === 20000, q.display.platformFee);
    check('the mentor is owed ₹800', q.mentorPayoutPaise === 80000, q.display.payout);
    check('the two add up to exactly the whole',
      q.mentorPayoutPaise + q.platformFeePaise === q.founderTotalPaise);
    check('every amount is an integer of paise',
      [q.founderTotalPaise, q.platformFeePaise, q.mentorPayoutPaise].every(Number.isInteger));
    check('the price sheet is worded for the model in force',
      Array.isArray(q.lines) && q.lines.some((l) => /Includes the platform fee/.test(l.label)),
      (q.lines ?? []).map((l) => l.label).join(' · '));

    const bigger = (await founder.go('/api/expert/quote?mentorId=mentor_b')).body.quote;
    check('a ₹2,000 session splits ₹1,600 / ₹400',
      bigger.mentorPayoutPaise === 160000 && bigger.platformFeePaise === 40000,
      `${bigger.display.payout} / ${bigger.display.platformFee}`);
  }

  /* ═══════════════════════════════════════════════ the order and the tab ══ */
  section('ORDER — the amount is the server’s, and one booking has one order');
  {
    const tampered = await founder.go('/api/expert/book', {
      method: 'POST',
      body: { mentorId: 'mentor_a', idempotencyKey: 'k-tamper', amount: 1, amountPaise: 1, founderTotalPaise: 1, price: 1 },
    });
    check('a booking is created', tampered.status === 201, `status ${tampered.status}`);
    check('an amount in the request body changes nothing',
      tampered.body?.booking?.founderTotalPaise === 100000,
      `${tampered.body?.booking?.founderTotalPaise}`);
    check('the payment handle carries the server’s amount',
      tampered.body?.payment?.amountPaise === 100000);

    /* Pressing Pay twice. Same key, so the same draft and the same order —
       a second order against one booking is a second thing to pay for. */
    const again = await founder.go('/api/expert/book', {
      method: 'POST', body: { mentorId: 'mentor_a', idempotencyKey: 'k-tamper' },
    });
    check('a double-submitted booking returns the first one',
      again.body?.booking?.id === tampered.body?.booking?.id, `${again.body?.booking?.id}`);
    check('and the same order, never a second one',
      again.body?.payment?.orderId === tampered.body?.payment?.orderId,
      `${again.body?.payment?.orderId}`);

    const resumed = await founder.go(`/api/expert/${tampered.body.booking.id}/pay`, { method: 'POST' });
    check('resuming from the Pay Now bar reuses that order too',
      resumed.body?.payment?.orderId === tampered.body?.payment?.orderId);

    const rows = (read('payments.json')?.rows ?? []).filter((r) => r.bookingId === tampered.body.booking.id);
    check('exactly one payment row exists for the booking', rows.length === 1, `${rows.length} rows`);
    check('it starts CREATED', rows[0]?.status === 'CREATED', rows[0]?.status);
  }

  /* ══════════════════════════════════════════════════════════ the webhook ══ */
  section('WEBHOOK — signed, de-duplicated, and the only thing that settles');
  {
    const booked = await founder.go('/api/expert/book', {
      method: 'POST', body: { mentorId: 'mentor_a', idempotencyKey: 'k-hook' },
    });
    const b = booked.body.booking;

    const forged = await anon.go('/api/payments/webhook', {
      method: 'POST',
      raw: JSON.stringify({ event: 'payment.captured', payload: captured(b.providerOrderId, 'pay_forged', 100000) }),
      headers: { 'x-razorpay-signature': 'deadbeef', 'x-razorpay-event-id': 'evt_forged' },
    });
    check('an unsigned webhook is refused', forged.status === 401, `status ${forged.status}`);
    check('and it settled nothing',
      (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id).paymentStatus !== 'paid');

    const wrongKey = await webhook('payment.captured', captured(b.providerOrderId, 'pay_wrong', 100000),
      { id: 'evt_wrongkey', secret: 'not-the-secret' });
    check('a webhook signed with the wrong secret is refused', wrongKey.status === 401, `status ${wrongKey.status}`);

    const real = await webhook('payment.captured', captured(b.providerOrderId, 'pay_hook', 100000), { id: 'evt_hook_1' });
    check('a signed capture settles the booking', real.status === 200 && real.body?.outcome?.ok === true,
      JSON.stringify(real.body?.outcome ?? {}));

    const replay = await webhook('payment.captured', captured(b.providerOrderId, 'pay_hook', 100000), { id: 'evt_hook_1' });
    check('the same event id twice is a no-op', replay.body?.duplicate === true, `duplicate ${replay.body?.duplicate}`);

    const after = (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id);
    check('the booking is paid exactly once', after.paymentStatus === 'paid', after.paymentStatus);
    check('and paying does NOT schedule the session',
      after.sessionStatus === 'not_scheduled', after.sessionStatus);

    const pmt = (read('payments.json')?.rows ?? []).find((r) => r.bookingId === b.id);
    check('the payment row is CAPTURED', pmt?.status === 'CAPTURED', pmt?.status);
    check('it carries the provider payment id', pmt?.razorpayPaymentId === 'pay_hook', pmt?.razorpayPaymentId);

    const pyt = (read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id);
    check('a payout row is opened, PENDING', pyt?.status === 'PENDING', pyt?.status);
    check('it is owed ₹800 of the ₹1,000', pyt?.mentorPaise === 80000 && pyt?.grossPaise === 100000,
      `${pyt?.mentorPaise} of ${pyt?.grossPaise}`);
    check('and nothing has been transferred', !pyt?.razorpayTransferId, pyt?.razorpayTransferId ?? 'none');

    /* A second capture naming a DIFFERENT payment id for the same booking is
       the double-charge shape. It must not overwrite the first — on either
       record, because a booking labelled with the second payment id cannot be
       used to refund the first. */
    const dup = await webhook('payment.captured', captured(b.providerOrderId, 'pay_second', 100000), { id: 'evt_hook_2' });
    check('a second payment on the same booking does not replace the first, in the ledger',
      ((read('payments.json')?.rows ?? []).find((r) => r.bookingId === b.id)).razorpayPaymentId === 'pay_hook');
    check('nor on the booking',
      (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id).providerPaymentId === 'pay_hook');
    check('and it is answered 200 so the provider stops retrying',
      dup.status === 200, `status ${dup.status}`);
    /* The second capture is real money at Razorpay that this product holds
       nothing against. It has to reach a person, not a log line. */
    const exDup = (await admin.go('/api/admin/ledger')).body?.exceptions ?? [];
    check('a second capture is raised as an exception',
      exDup.some((e) => e.kind === 'duplicate_payment' && e.bookingId === b.id),
      exDup.map((e) => e.kind).join(', ') || 'none');

    /* Capture for the wrong amount. */
    const short = await founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_a', idempotencyKey: 'k-short' } });
    const sb = short.body.booking;
    await webhook('payment.captured', captured(sb.providerOrderId, 'pay_short', 1), { id: 'evt_short' });
    const stillUnpaid = (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === sb.id);
    check('a capture for the wrong amount is refused', stillUnpaid.paymentStatus !== 'paid', stillUnpaid.paymentStatus);

    /* The browser arriving after the webhook already settled. */
    const late = await founder.go('/api/payments/confirm', {
      method: 'POST', body: { orderId: b.providerOrderId, paymentId: 'pay_hook', signature: 'x' },
    });
    check('the browser confirming an already-settled order is not an error',
      late.status === 200 && late.body?.duplicate === true, `status ${late.status}`);

    /* Somebody else's order. */
    const theirs = await other.go('/api/payments/confirm', {
      method: 'POST', body: { orderId: b.providerOrderId, paymentId: 'pay_hook', signature: 'x' },
    });
    check('another founder cannot confirm this order', theirs.status === 404, `status ${theirs.status}`);

    const unknown = await webhook('payment.captured', captured('order_nobody', 'pay_x', 100000), { id: 'evt_orphan' });
    check('a capture for an unknown order is acknowledged, not retried forever',
      unknown.status === 200, `status ${unknown.status}`);
  }

  /* ═════════════════════════════════════════════ a meeting that happened ══ */
  section('COMPLETED — both sides met, the mentor gets 80%');
  {
    const b = await buySession(founder, MENTOR, 'k-good');
    const room = await openRoom(founder, MENTOR, `mt-now-good-${Date.now()}`);
    check('the room is opened against the paid booking', room?.expertBookingId === b.id,
      room?.expertBookingId ?? 'none');

    await beThere(founder, room.id, 'founder');
    await beThere(mentorA, room.id, 'mentor');
    await new Promise((r) => setTimeout(r, 60));
    await leave(founder, room.id, 'founder');
    await leave(mentorA, room.id, 'mentor');
    await founder.go(`/api/meetings/${room.id}/end`, { method: 'POST' });

    const fake = await founder.go(`/api/expert/${b.id}/complete`, { method: 'POST', body: { outcome: 'completed' } });
    check('a founder cannot declare a meeting complete', fake.status === 403, `status ${fake.status}`);

    const done = await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    check('the server judges it completed', done.body?.outcome === 'completed',
      `${done.body?.outcome} — ${done.body?.detail}`);

    const settled = (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id);
    check('the booking records the outcome', settled.outcome === 'completed', settled.outcome);

    const pyt = () => (read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id);
    check('the payout is PAID', pyt()?.status === 'PAID', pyt()?.status);
    check('the mentor got ₹800', pyt()?.mentorPaise === 80000, `${pyt()?.mentorPaise}`);
    check('the platform kept ₹200', pyt()?.platformFeePaise === 20000, `${pyt()?.platformFeePaise}`);
    check('no refund was created', (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id).length === 0);

    /* Every way of asking for it again. */
    const twice = await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    check('completing it again changes nothing', twice.status === 200 && twice.body?.outcome === 'completed');
    const dupPayout = await admin.go(`/api/expert/${b.id}/payout`, { method: 'POST' });
    check('a duplicate payout is refused', dupPayout.status === 409, `status ${dupPayout.status}`);
    check('and the payout is still exactly one row and still ₹800',
      ((read('payouts.json')?.rows ?? []).filter((r) => r.bookingId === b.id)).length === 1 && pyt().mentorPaise === 80000);

    const mentorTry = await mentorA.go(`/api/expert/${b.id}/payout`, { method: 'POST' });
    check('a mentor cannot trigger their own payout', mentorTry.status === 403, `status ${mentorTry.status}`);
    const founderTry = await founder.go(`/api/expert/${b.id}/payout`, { method: 'POST' });
    check('nor can a founder', founderTry.status === 403, `status ${founderTry.status}`);
  }

  /* ══════════════════════════════════════════════ the mentor never came ══ */
  section('MENTOR NO-SHOW — mentor ₹0, platform ₹0, founder refunded in full');
  {
    const b = await buySession(founder, MENTOR, 'k-noshow');
    const room = await openRoom(founder, MENTOR, `mt-now-noshow-${Date.now()}`);

    /* Only the founder turns up. */
    await beThere(founder, room.id, 'founder');
    await leave(founder, room.id, 'founder');
    await founder.go(`/api/meetings/${room.id}/end`, { method: 'POST' });

    /* And Complete is pressed anyway — which is the case that matters,
       because the person with the incentive to lie is the one asking. */
    const claimed = await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    check('the server answers mentor_no_show, whatever was asked for',
      claimed.body?.outcome === 'mentor_no_show', `${claimed.body?.outcome} — ${claimed.body?.detail}`);

    const pyt = (read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id);
    check('the mentor is paid nothing', pyt?.status === 'REVERSED', pyt?.status);

    const rfd = (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id);
    check('exactly one refund exists', rfd.length === 1, `${rfd.length}`);
    check('it is for the WHOLE ₹1,000, platform fee included',
      rfd[0]?.amountPaise === 100000, `${rfd[0]?.amountPaise}`);
    check('and it completed', rfd[0]?.status === 'COMPLETED', rfd[0]?.status);
    check('the reason is on the record', rfd[0]?.reason === 'mentor_no_show', rfd[0]?.reason);

    const settled = (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === b.id);
    check('the booking says mentor_no_show', settled.outcome === 'mentor_no_show', settled.outcome);

    /* Asking again, from two directions, including a forced override. */
    await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST', body: { force: true, outcome: 'completed' } });
    check('a second judgement cannot un-refund it',
      ((read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id)).length === 1,
      `${(read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id).length} refunds`);
    check('and cannot pay the mentor after the fact',
      ((read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id)).status === 'REVERSED');

    const payAnyway = await admin.go(`/api/expert/${b.id}/payout`, { method: 'POST' });
    check('an administrator pressing Release is refused too', payAnyway.status === 409, `status ${payAnyway.status}`);

    /* The founder's own screen has to say it. */
    const receipts = await founder.go('/api/payments/setup');
    const row = receipts.body.payments.find((p) => p.bookingId === b.id);
    check('the founder’s receipt names the outcome', row?.outcome === 'mentor_no_show', row?.outcome);
    check('and shows the money coming back', Number(row?.refundedPaise) === 100000, `${row?.refundedPaise}`);
  }

  /* ═════════════════════════════════════════════ the founder never came ══ */
  section('FOUNDER NO-SHOW — the configured policy, not an assumption');
  {
    const b = await buySession(founder, MENTOR, 'k-founder-noshow');
    const room = await openRoom(founder, MENTOR, `mt-now-fns-${Date.now()}`);
    await beThere(mentorA, room.id, 'mentor');
    await leave(mentorA, room.id, 'mentor');
    await mentorA.go(`/api/meetings/${room.id}/end`, { method: 'POST' });

    const out = await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    check('the server answers founder_no_show', out.body?.outcome === 'founder_no_show',
      `${out.body?.outcome} — ${out.body?.detail}`);
    check('the default policy refunds nothing',
      (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id).length === 0);
    check('and the mentor is still paid, because they were there',
      ((read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id)).status === 'PAID');
  }

  /* ═══════════════════════════════════════════════════ nobody turned up ══ */
  section('BOTH NO-SHOW — nothing happened, so nobody is charged for it');
  {
    const b = await buySession(founder, MENTOR, 'k-both-noshow');
    const room = await openRoom(founder, MENTOR, `mt-now-both-${Date.now()}`);
    /* The room exists because somebody opened it; neither side went in. */
    await founder.go(`/api/meetings/${room.id}/end`, { method: 'POST' });

    const out = await admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' });
    check('the server answers both_no_show', out.body?.outcome === 'both_no_show',
      `${out.body?.outcome} — ${out.body?.detail}`);
    const rfd = (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id);
    check('the founder gets everything back', rfd[0]?.amountPaise === 100000, `${rfd[0]?.amountPaise}`);
    check('and the platform keeps no fee',
      ((read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id)).status === 'REVERSED');
  }

  /* ═══════════════════════════════════════════════════ two at the same time ══ */
  section('RACES — two tabs, two webhooks, two clicks, one outcome');
  {
    /* Two Pay presses landing together. The idempotency key is what the
       payment sheet holds in sessionStorage across a reopened sheet, and both
       of these carry the same one. */
    const [one, two] = await Promise.all([
      founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_b', idempotencyKey: 'k-race' } }),
      founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_b', idempotencyKey: 'k-race' } }),
    ]);
    check('two simultaneous Pay presses make one booking',
      one.body?.booking?.id === two.body?.booking?.id, `${one.body?.booking?.id} / ${two.body?.booking?.id}`);
    check('and one order', one.body?.payment?.orderId === two.body?.payment?.orderId);
    check('and one payment row',
      (read('payments.json')?.rows ?? []).filter((r) => r.bookingId === one.body.booking.id).length === 1);

    /* Two deliveries of the same webhook, together. Razorpay does this. */
    const order = one.body.booking.providerOrderId;
    const both = await Promise.all([
      webhook('payment.captured', captured(order, 'pay_race', 200000), { id: 'evt_race' }),
      webhook('payment.captured', captured(order, 'pay_race', 200000), { id: 'evt_race' }),
    ]);
    const dupes = both.filter((r) => r.body?.duplicate === true).length;
    check('exactly one of two identical webhooks does the work', dupes === 1,
      `${dupes} of 2 answered duplicate`);
    check('the booking is paid once',
      (await founder.go('/api/expert/bookings')).body.bookings.find((x) => x.id === one.body.booking.id).paymentStatus === 'paid');
    check('and there is still one payout row for it',
      (read('payouts.json')?.rows ?? []).filter((r) => r.bookingId === one.body.booking.id).length === 1);

    /* Two Complete presses, together, on a meeting that happened. */
    const room = await openRoom(founder, MENTOR, `mt-now-race-${Date.now()}`);
    check('the race booking is not what opened the room', room?.expertBookingId !== one.body.booking.id);
  }

  /* ══════════════════════════════════════════ once the mentor has it ══ */
  section('AFTER A PAYOUT — money that is already the mentor’s needs a person');
  {
    const b = await buySession(founder, MENTOR, 'k-paid-then-cancel');
    const room = await openRoom(founder, MENTOR, `mt-now-late-${Date.now()}`);
    await beThere(founder, room.id, 'founder');
    await beThere(mentorA, room.id, 'mentor');
    await leave(founder, room.id, 'founder');
    await leave(mentorA, room.id, 'mentor');
    await founder.go(`/api/meetings/${room.id}/end`, { method: 'POST' });

    /* Two Complete presses at once, which is a mentor double-clicking. */
    const both = await Promise.all([
      admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' }),
      admin.go(`/api/expert/${b.id}/complete`, { method: 'POST' }),
    ]);
    check('two simultaneous completions settle it once',
      both.every((r) => r.status === 200) && both.every((r) => r.body?.outcome === 'completed'),
      both.map((r) => `${r.status}/${r.body?.outcome}`).join(' '));
    check('and pay the mentor once',
      (read('payouts.json')?.rows ?? []).filter((r) => r.bookingId === b.id && r.status === 'PAID').length === 1);

    /* Now cancel it. The mentor already has the money, so this must NOT
       quietly refund out of the platform's pocket — it must stop and say so. */
    const cancelled = await admin.go(`/api/expert/${b.id}/cancel`, { method: 'POST', body: { reason: 'a late complaint' } });
    check('cancelling a paid-out session does not silently refund',
      cancelled.status !== 200 || Boolean(cancelled.body?.refundError),
      `status ${cancelled.status} · ${cancelled.body?.refundError ?? 'no error'}`);
    check('the mentor keeps what they were paid',
      (read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id).status === 'PAID');
    check('and no refund was sent',
      (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id && r.status === 'COMPLETED').length === 0);

    /* The out-of-policy door: an administrator deciding to refund a session
       the rules say is finished. It must NOT quietly refund out of the
       platform's pocket while the mentor keeps their share. */
    const tooMuch = await admin.go(`/api/expert/${b.id}/refund`, {
      method: 'POST', body: { amountPaise: 99999999, reason: 'a late complaint' },
    });
    check('an administrator refund is refused while the mentor holds the money',
      tooMuch.status === 409 && tooMuch.body?.error === 'reversal_required',
      `status ${tooMuch.status} · ${tooMuch.body?.error}`);

    const ex = (await admin.go('/api/admin/ledger')).body?.exceptions ?? [];
    check('and it is raised as an exception for a person to decide',
      ex.some((e) => e.kind === 'reversal_required' && e.bookingId === b.id),
      ex.map((e) => e.kind).join(', ') || 'none');

    const mentorReverse = await mentorA.go(`/api/expert/${b.id}/reverse-payout`, { method: 'POST' });
    check('a mentor cannot reverse their own payout', mentorReverse.status === 403, `status ${mentorReverse.status}`);

    const reversed = await admin.go(`/api/expert/${b.id}/reverse-payout`, {
      method: 'POST', body: { reason: 'the founder disputed it and we agreed' },
    });
    check('an administrator can, explicitly, on the record', reversed.status === 200, `status ${reversed.status}`);
    check('the payout is REVERSED',
      ((read('payouts.json')?.rows ?? []).find((r) => r.bookingId === b.id)).status === 'REVERSED');
    check('and it is off the exception list',
      !((await admin.go('/api/admin/ledger')).body?.exceptions ?? [])
        .some((e) => e.kind === 'reversal_required' && e.bookingId === b.id));

    const now = await admin.go(`/api/expert/${b.id}/refund`, {
      method: 'POST', body: { amountPaise: 99999999, reason: 'a late complaint' },
    });
    check('and now the refund goes through', now.status === 200, `status ${now.status}`);
    check('for no more than the founder actually paid',
      (read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id)
        .every((r) => r.amountPaise <= 100000),
      JSON.stringify((read('refunds.json')?.rows ?? []).filter((r) => r.bookingId === b.id).map((r) => r.amountPaise)));
    check('and a reversed payout can never be paid again',
      (await admin.go(`/api/expert/${b.id}/payout`, { method: 'POST' })).status === 409);
  }

  /* ══════════════════════════════════════════════ the payout account ══ */
  section('PAYOUT ACCOUNT — a mentor cannot be paid until Razorpay clears them');
  {
    const before = await mentorA.go('/api/payout/account');
    check('a new mentor starts NOT_STARTED', before.body?.account?.state === 'NOT_STARTED',
      before.body?.account?.state);
    check('and cannot receive anything', before.body?.account?.canReceive === false);

    const noTnc = await mentorA.go('/api/payout/account', {
      method: 'POST', body: { accountNumber: '1234567890', ifsc: 'HDFC0001234', beneficiaryName: 'Expert A' },
    });
    check('the terms have to be accepted', noTnc.status === 400 && noTnc.body?.error === 'tnc_required',
      `status ${noTnc.status}`);

    const badIfsc = await mentorA.go('/api/payout/account', {
      method: 'POST', body: { accountNumber: '1234567890', ifsc: 'NOPE', beneficiaryName: 'Expert A', tncAccepted: true },
    });
    check('a malformed IFSC is refused', badIfsc.status === 400, `status ${badIfsc.status}`);

    const saved = await mentorA.go('/api/payout/account', {
      method: 'POST',
      body: { accountNumber: '000111222333', ifsc: 'HDFC0001234', beneficiaryName: 'Expert A', bankName: 'HDFC Bank', tncAccepted: true },
    });
    check('the account is created', saved.status === 200, `status ${saved.status}`);
    check('only the last four digits are kept',
      saved.body?.account?.accountMasked === '••••2333', saved.body?.account?.accountMasked ?? 'none');

    const onDisk = JSON.stringify(read('payout_accounts.json') ?? {});
    check('the account NUMBER is nowhere on disk', !onDisk.includes('000111222333'));
    check('and there is no field that could hold one', !onDisk.includes('accountNumber'));

    const founderPeek = await founder.go('/api/payout/account');
    check('a founder cannot read a mentor’s payout account', founderPeek.status === 403, `status ${founderPeek.status}`);

    /* The state machine's own vocabulary, driven from a webhook the way
       Razorpay drives it. */
    const linked = (read('payout_accounts.json')?.mentors ?? {})[registeredMentor]?.linkedAccountId;
    check('a linked account id is recorded', Boolean(linked), linked ?? 'none');
    if (linked) {
      await webhook('product.route.needs_clarification', {
        account: { entity: { id: linked, status: 'created' } },
        product: { entity: { account_id: linked, activation_status: 'needs_clarification',
          requirements: [{ field_reference: 'settlements.beneficiary_name', reason_code: 'field_missing', status: 'needs_clarification' }] } },
      }, { id: 'evt_route_1' });
      const restricted = await mentorA.go('/api/payout/account');
      check('a needs-clarification event shows as RESTRICTED',
        restricted.body?.account?.state === 'RESTRICTED', restricted.body?.account?.state);
      check('and says what Razorpay is waiting for',
        (restricted.body?.account?.requirements ?? []).length === 1,
        JSON.stringify(restricted.body?.account?.requirements ?? []));

      await webhook('product.route.activated', {
        account: { entity: { id: linked, status: 'activated' } },
        product: { entity: { account_id: linked, activation_status: 'activated' } },
      }, { id: 'evt_route_2' });
      const active = await mentorA.go('/api/payout/account');
      check('an activation event makes it ACTIVE', active.body?.account?.state === 'ACTIVE',
        active.body?.account?.state);
      check('and only then can it receive money', active.body?.account?.canReceive === true);
    }
  }

  /* ════════════════════════════════════════════════════ who may see what ══ */
  section('AUTHORISATION — one person’s money is not another’s to look at');
  {
    const mine = await founder.go('/api/payments/setup');
    const theirs = await other.go('/api/payments/setup');
    check('a founder sees only their own payments',
      mine.body.payments.length > 0 && theirs.body.payments.length === 0,
      `${mine.body.payments.length} vs ${theirs.body.payments.length}`);

    const mentorLedger = await mentorA.go('/api/admin/ledger');
    check('a mentor cannot read the ledger', mentorLedger.status === 403, `status ${mentorLedger.status}`);
    const founderLedger = await founder.go('/api/admin/ledger');
    check('nor can a founder', founderLedger.status === 403, `status ${founderLedger.status}`);
    const anonLedger = await new Client().go('/api/admin/ledger');
    check('nor can a stranger', anonLedger.status === 401, `status ${anonLedger.status}`);

    const ledger = await admin.go('/api/admin/ledger');
    check('an administrator can', ledger.status === 200, `status ${ledger.status}`);
    check('and it carries payments, payouts and refunds',
      Array.isArray(ledger.body?.payments) && Array.isArray(ledger.body?.payouts) && Array.isArray(ledger.body?.refunds));
    check('everything paid out plus fees never exceeds what came in',
      ledger.body.totals.mentorPaidPaise + ledger.body.totals.platformFeePaise
        <= ledger.body.totals.capturedPaise,
      `${ledger.body.totals.mentorPaidPaise} + ${ledger.body.totals.platformFeePaise} vs ${ledger.body.totals.capturedPaise}`);

    const audit = await admin.go('/api/admin/ledger/audit?limit=500');
    const kinds = new Set((audit.body?.audit ?? []).map((a) => a.event));
    for (const want of ['payment.created', 'payment.captured', 'booking.confirmed',
      'meeting.completed', 'payout.initiated', 'payout.completed',
      'refund.initiated', 'refund.completed']) {
      check(`the audit trail records ${want}`, kinds.has(want));
    }
  }

  /* ═════════════════════════════════════════════════ nothing pays twice ══ */
  section('THE INVARIANT — no booking pays a mentor twice, or refunds twice');
  {
    const payouts = read('payouts.json')?.rows ?? [];
    const refunds = read('refunds.json')?.rows ?? [];
    const payments = read('payments.json')?.rows ?? [];

    const byBooking = (rows) => rows.reduce((m, r) => m.set(r.bookingId, (m.get(r.bookingId) ?? 0) + 1), new Map());
    check('one payout row per booking', [...byBooking(payouts).values()].every((n) => n === 1));
    check('one payment row per booking', [...byBooking(payments).values()].every((n) => n === 1));
    check('one refund row per booking and reason',
      new Set(refunds.map((r) => r.key)).size === refunds.length);

    check('no booking is both PAID and refunded',
      !payouts.some((p) => p.status === 'PAID'
        && refunds.some((r) => r.bookingId === p.bookingId && r.status === 'COMPLETED')));
    check('no transfer id is used twice',
      new Set(payouts.filter((p) => p.razorpayTransferId).map((p) => p.razorpayTransferId)).size
        === payouts.filter((p) => p.razorpayTransferId).length);
    check('no provider payment id settles two bookings',
      new Set(payments.filter((p) => p.razorpayPaymentId).map((p) => p.razorpayPaymentId)).size
        === payments.filter((p) => p.razorpayPaymentId).length);
    check('every payout is exactly its own gross, split',
      payouts.every((p) => p.mentorPaise + p.platformFeePaise === p.grossPaise));
  }

  /* ══════════════════════════════════════════════════ the legacy guard ══ */
  section('THE SWEEP — it does not judge bookings older than itself');
  {
    /* A second gateway, sharing this data directory, with the sweep switched
       ON and running twice a second. It has never seen any of these bookings
       before, so its watermark is written NOW and everything already on file
       is older than it.

       That is the case this guard exists for: a deployment that installs
       automatic settlement on Monday must not spend Monday night refunding
       every session it has no meeting record for. */
    const before = JSON.stringify({
      outcomes: (read('expert_bookings.json')?.bookings ?? []).map((b) => `${b.id}:${b.outcome ?? ''}`),
      refunds: (read('refunds.json')?.rows ?? []).length,
      payouts: (read('payouts.json')?.rows ?? []).map((r) => `${r.bookingId}:${r.status}`),
    });

    const second = spawn(process.execPath, ['gateway/server.js'], {
      cwd: ROOT,
      env: { ...process.env,
        GATEWAY_PORT: '8195', HOST: '127.0.0.1', VWP_DATA_DIR: DATA, VWP_SERVICES: 'none',
        VWP_ADMIN_USER: ADMIN_USER, VWP_ADMIN_PASSWORD: ADMIN_PASSWORD, VWP_ADMIN_ACCOUNTS: '',
        VWP_STORE: 'json', RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '',
        VWP_PAYOUT_MODE: 'route',
        RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET, VWP_SETTLE_SWEEP_MS: '500', VWP_LOG_LEVEL: 'error',
      },
      stdio: 'ignore',
    });
    await new Promise((r) => setTimeout(r, 4000));
    second.kill();
    await new Promise((r) => setTimeout(r, 300));

    const after = JSON.stringify({
      outcomes: (read('expert_bookings.json')?.bookings ?? []).map((b) => `${b.id}:${b.outcome ?? ''}`),
      refunds: (read('refunds.json')?.rows ?? []).length,
      payouts: (read('payouts.json')?.rows ?? []).map((r) => `${r.bookingId}:${r.status}`),
    });

    check('a sweep meeting a store for the first time changes nothing', before === after,
      before === after ? '' : 'the sweep judged bookings it had no evidence about');
    check('and it writes down when it started, once',
      Number(read('settlement_state.json')?.since) > 0, `${read('settlement_state.json')?.since}`);
  }

  /* ═══════════════════════════════════════════════════════════ the files ══ */
  section('ON DISK — the ledger is where it says it is');
  {
    for (const f of ['payments.json', 'payouts.json', 'refunds.json', 'money_audit.json', 'payout_accounts.json']) {
      check(`data/${f} exists`, existsSync(join(DATA, f)));
    }
    const all = JSON.stringify(read('payments.json')) + JSON.stringify(read('payouts.json'));
    check('no card number, CVV or UPI PIN is anywhere in the ledger',
      !/cvv|card_number|\bpin\b/i.test(all));
  }

  console.log('\n──────────────────────────────────────────────────────────────');
  if (failed) console.log(`\x1b[31m  ${failed} failed\x1b[0m, ${passed} passed.`);
  else console.log(`\x1b[32m  ${passed} checks passed.\x1b[0m  A founder's money becomes a mentor's\n  money exactly once, and only after the meeting actually happened.`);
  console.log('──────────────────────────────────────────────────────────────\n');
  if (failed) {
    console.log('  Gateway output:\n');
    console.log(gatewayOut.split('\n').slice(-40).join('\n'));
  }
  process.exitCode = failed ? 1 : 0;
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(stop);
