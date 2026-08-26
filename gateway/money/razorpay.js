/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the payment provider.

   Razorpay, because the product prices in rupees. node:crypto and fetch only,
   no SDK — the two things actually needed here are an HMAC and one POST, and
   a dependency that does both would be the largest thing in a codebase whose
   gateway currently has zero.

   Three rules this file exists to enforce:

     1. THE AMOUNT COMES FROM THE SERVER. An order is created from a booking
        record the server computed. The browser never sends an amount, so
        there is nothing to tamper with.

     2. A CALLBACK IS NOT A PAYMENT. The browser's "payment succeeded" is a
        hint; the webhook, signed with a secret only Razorpay and this process
        hold, is the fact. Nothing becomes paid on the browser's word.

     3. A DUPLICATE EVENT DOES NOTHING. Providers retry — that is correct
        behaviour on their side and a double-booking on ours if we let it be.
        Every event id is recorded, and a second delivery of the same id
        returns the first outcome.

   With no keys configured the module runs in SIMULATED mode: orders are
   minted locally and the lifecycle is fully exercisable, clearly labelled as
   simulated everywhere it surfaces. Going live is two values in .env; no code
   changes.
   ───────────────────────────────────────────────────────────────────────── */

import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { mutate, readJson } from './store.js';

const EVENTS = 'payment_events';
const FALLBACK = { seen: {} };

/* ── the secrets ─────────────────────────────────────────────────────────
   Read once, here, into module scope, and never re-exported. `KEY_ID` is
   public by design — the browser needs it to open Checkout, and
   `providerInfo()` hands out that one field alone. `KEY_SECRET` and
   `WEBHOOK_SECRET` have no accessor at all: nothing outside this file can
   read them, no route can return them, and the redaction rules in
   gateway/log.js mean neither can reach a log line by accident either.

   This is the whole of "keep the secret keys on the backend". It is not a
   convention anybody has to follow; there is no expression anywhere in this
   codebase that could send them to a browser. */
const KEY_ID     = process.env.RAZORPAY_KEY_ID || '';
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

/** Live only when there is a real key to be live with. */
export const isLive = () => Boolean(KEY_ID && KEY_SECRET);

/** Whether webhooks can be trusted at all. */
export const hasWebhookSecret = () => Boolean(WEBHOOK_SECRET);

/**
 * One line for the boot banner, and the one warning that has to be loud.
 *
 * A live deployment with no webhook secret is the dangerous middle state:
 * Checkout works, money moves, and every webhook Razorpay sends is rejected
 * as unsigned — so a payment the browser never got to confirm (the tab
 * closed, the network dropped, UPI took ninety seconds) is captured at the
 * provider and invisible here. It looks like it is working right up until
 * somebody has paid for a session the product does not know about.
 *
 * Said at boot rather than discovered later.
 */
export function paymentsMode() {
  if (!isLive()) return 'simulated (no RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET — no money moves)';
  if (!WEBHOOK_SECRET) return 'LIVE, but RAZORPAY_WEBHOOK_SECRET is not set — webhooks will be refused';
  return `live · ${KEY_ID.startsWith('rzp_test_') ? 'test keys' : 'production keys'}`;
}

export function providerInfo() {
  return {
    provider: 'razorpay',
    mode: isLive() ? 'live' : 'simulated',
    keyId: isLive() ? KEY_ID : null,
    /* Said out loud so a simulated payment can never be mistaken for a real
       one by whoever is looking at the screen. */
    note: isLive() ? null : 'Simulated payments — set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env to take real money.',
  };
}

/* ──────────────────────────────────────────────────────────────── orders ── */

/**
 * Create an order for an amount the SERVER decided.
 *
 * `amountPaise` comes from a booking record, never from a request body. The
 * receipt is the booking id, which is how a webhook finds its way back to the
 * right row without trusting anything in the payload's own notes.
 */
export async function createOrder({ amountPaise, receipt, notes = {} }) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('amountPaise must be a positive integer');

  if (!isLive()) {
    return {
      id: `order_sim_${randomBytes(8).toString('hex')}`,
      amount: amountPaise,
      currency: 'INR',
      receipt,
      status: 'created',
      simulated: true,
    };
  }

  const order = await api('POST', '/orders', { amount: amountPaise, currency: 'INR', receipt, notes, payment_capture: 1 });
  return { ...order, simulated: false };
}

/* ─────────────────────────────────────────────────────────── the API ──── */

/**
 * One authenticated call to Razorpay.
 *
 * The Basic credential is assembled here and nowhere else, so there is a
 * single line in the product where the secret is put into a header. Errors
 * carry the provider's status but NOT the request that produced it — the
 * request contains the authorization header, and an error message is the
 * easiest way for a credential to reach a log.
 */
async function api(method, path, body = null) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      authorization: `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')}`,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Razorpay answered ${res.status}: ${detail.slice(0, 300)}`);
    err.status = res.status;
    err.provider = true;
    throw err;
  }
  return res.json();
}

/**
 * Ask Razorpay what actually happened to an order.
 *
 * This is the function that makes the difference between "the browser said
 * it paid" and "it is paid". The browser's handler signature proves the
 * browser talked to Razorpay about this order; it does not prove the money
 * was captured, and the two come apart for every asynchronous method — a UPI
 * collect the payer approves ninety seconds later, a netbanking redirect that
 * lands after the tab is gone.
 *
 * Returns a normalised verdict rather than the raw payload, so the caller
 * never has to know which of `order.status`, `payment.status` and
 * `amount_paid` disagree with each other:
 *
 *     { state: 'paid' | 'pending' | 'failed' | 'unpaid',
 *       paymentId, amountPaise, method, reason }
 *
 * `pending` is a real answer and not an error. It is what an honest product
 * shows a founder who has authorised a UPI payment that has not settled: the
 * booking is not paid for yet, nothing has gone wrong, and both of those are
 * true at once.
 */
export async function orderVerdict(orderId) {
  if (!orderId) return { state: 'unpaid', reason: 'no order id' };

  if (!isLive()) {
    /* Simulated: there is no upstream to ask, and inventing a 'paid' here
       would make the reconciliation route a way to settle any order for
       free. Unknown is the truthful answer. */
    return { state: 'unpaid', simulated: true, reason: 'simulated mode — nothing to reconcile' };
  }

  const [order, list] = await Promise.all([
    api('GET', `/orders/${encodeURIComponent(orderId)}`),
    api('GET', `/orders/${encodeURIComponent(orderId)}/payments`).catch(() => ({ items: [] })),
  ]);

  const payments = Array.isArray(list?.items) ? list.items : [];
  /* Captured first — that is money in the account. Then authorized, which for
     an auto-capture order is a step that has not completed yet. */
  const captured = payments.find((p) => p.status === 'captured');
  if (captured) {
    return {
      state: 'paid',
      paymentId: captured.id,
      amountPaise: Number(captured.amount),
      method: captured.method ?? null,
      orderStatus: order?.status ?? null,
    };
  }

  const authorized = payments.find((p) => p.status === 'authorized');
  if (authorized) {
    return {
      state: 'pending',
      paymentId: authorized.id,
      amountPaise: Number(authorized.amount),
      method: authorized.method ?? null,
      reason: 'authorised, awaiting capture',
      orderStatus: order?.status ?? null,
    };
  }

  const created = payments.find((p) => p.status === 'created' || p.status === 'pending');
  if (created) {
    return {
      state: 'pending',
      paymentId: created.id,
      amountPaise: Number(created.amount),
      method: created.method ?? null,
      reason: 'awaiting confirmation from the payer',
      orderStatus: order?.status ?? null,
    };
  }

  const failed = payments.find((p) => p.status === 'failed');
  if (failed) {
    return {
      state: 'failed',
      paymentId: failed.id,
      amountPaise: Number(failed.amount),
      method: failed.method ?? null,
      reason: failed.error_description || failed.error_reason || 'the payment was declined',
      orderStatus: order?.status ?? null,
    };
  }

  return { state: 'unpaid', reason: 'no payment has been attempted on this order', orderStatus: order?.status ?? null };
}

/** A single payment, straight from the provider. */
export async function fetchPayment(paymentId) {
  if (!paymentId || !isLive()) return null;
  return api('GET', `/payments/${encodeURIComponent(paymentId)}`).catch(() => null);
}

/**
 * Send money back.
 *
 * Called when a booking is cancelled and the policy says something is owed.
 * Before this existed, `cancelBooking` wrote a refund into the ledger and
 * nothing left Razorpay — the product's own records said a founder had been
 * refunded and the founder's bank disagreed, which is the worst shape a money
 * bug can take because both sides are internally consistent.
 *
 * Returns null in simulated mode, where there is nothing to return.
 */
export async function createRefund({ paymentId, amountPaise, notes = {} }) {
  if (!paymentId || !isLive()) return null;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) return null;
  return api('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, {
    amount: amountPaise,
    speed: 'normal',
    notes,
  });
}

/* ───────────────────────────────────────────────────────────── signatures ── */

/** Constant-time compare of two hex digests of possibly different lengths. */
function sameDigest(a, b) {
  const x = Buffer.from(String(a), 'utf8');
  const y = Buffer.from(String(b), 'utf8');
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

/**
 * Verify a webhook body against `x-razorpay-signature`.
 *
 * Runs on the RAW body, before parsing. A payload that fails here is never
 * turned into an object, so a malicious one gets no further than a string.
 */
export function verifyWebhook(rawBody, signature) {
  if (!WEBHOOK_SECRET) {
    /* No secret configured. In simulated mode that is expected and the
       lifecycle stays testable; live, it is a misconfiguration that must not
       be silently accepted. */
    return { ok: !isLive(), reason: isLive() ? 'RAZORPAY_WEBHOOK_SECRET is not set' : 'simulated' };
  }
  if (!signature) return { ok: false, reason: 'no signature header' };
  const expected = createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
  return sameDigest(expected, signature)
    ? { ok: true }
    : { ok: false, reason: 'signature mismatch' };
}

/**
 * Verify the checkout handler's own signature — order_id|payment_id, signed
 * with the API secret. Used for the browser's optimistic confirmation, which
 * is treated as a hint that lets the UI move on, never as proof of payment.
 */
export function verifyCheckout({ orderId, paymentId, signature }) {
  if (!isLive()) return { ok: true, simulated: true };
  if (!signature) return { ok: false, reason: 'no signature' };
  const expected = createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  return sameDigest(expected, signature) ? { ok: true } : { ok: false, reason: 'signature mismatch' };
}

/* ─────────────────────────────────────────────── event de-duplication ──── */

/**
 * Record an event id and report whether it is new.
 *
 * The check and the record happen in ONE critical section, so two copies of
 * the same webhook arriving together cannot both see "new". This is the whole
 * of the duplicate-payment defence, and it is why it lives in a serialized
 * mutate rather than in a Set somebody reads and then writes.
 */
export async function claimEvent(eventId, outcome = null) {
  if (!eventId) return { fresh: true, previous: null };
  return mutate(EVENTS, FALLBACK, (store) => {
    const seen = store.seen[eventId];
    if (seen) return { value: undefined, out: { fresh: false, previous: seen } };
    const record = { at: Date.now(), outcome };
    return {
      value: { ...store, seen: { ...store.seen, [eventId]: record } },
      out: { fresh: true, previous: null },
    };
  });
}

/**
 * Un-claim an event that was claimed and then could not be processed.
 *
 * The claim is taken BEFORE the work, which is what makes two simultaneous
 * deliveries safe. The cost of that ordering is this function: if the work
 * then fails for a reason that is not the event's fault — Razorpay
 * unreachable while we were verifying an order — the claim would otherwise
 * stand forever and every retry of a payment that really did succeed would
 * be answered "duplicate, nothing to do".
 *
 * Narrow on purpose. It removes a claim; it cannot alter an outcome that was
 * already recorded, so a genuinely processed event can never be reopened.
 */
export async function releaseEvent(eventId) {
  if (!eventId) return;
  return mutate(EVENTS, FALLBACK, (store) => {
    const seen = store.seen[eventId];
    if (!seen || seen.outcome) return { value: undefined, out: false };   // processed — leave it claimed
    const { [eventId]: _gone, ...rest } = store.seen;
    return { value: { ...store, seen: rest }, out: true };
  });
}

/** Attach the result of processing to an already-claimed event. */
export async function recordOutcome(eventId, outcome) {
  if (!eventId) return;
  return mutate(EVENTS, FALLBACK, (store) => ({
    ...store,
    seen: { ...store.seen, [eventId]: { ...(store.seen[eventId] ?? { at: Date.now() }), outcome } },
  }));
}

export async function seenEvents() {
  return Object.keys((await readJson(EVENTS, FALLBACK)).seen).length;
}
