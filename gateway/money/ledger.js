/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the ledger.

   Three records, kept apart from the booking they belong to:

     payments   what the founder paid, and what the provider says about it
     payouts    what the mentor is owed, and where it is in getting there
     refunds    what went back, why, and whether it landed

   ── why these are separate rows and not fields on the booking ────────────

   `experts.js` already carries a payment status, a payout status and a
   refunded total on every booking, and those fields stay: they are the
   BOOKING'S view of its own money, they drive the lifecycle guards, and
   removing them would be a rewrite of a working system for no gain.

   What they cannot be is the ledger. A field on a booking has no identity of
   its own, so it cannot carry a provider id, an attempt count, an error from
   a failed call, or the moment each state was reached. It cannot be looked up
   by transfer id when a webhook arrives naming only that. And it cannot hold
   a unique constraint, which is the thing that actually stops a mentor being
   paid twice.

   So: the booking says WHERE IT IS, and these rows say WHAT HAPPENED. The two
   are written in the same code path and never by different callers, which is
   what keeps them from drifting.

   ── the constraints, and where they live ────────────────────────────────

   The store is a JSON document per collection — on the `supabase` driver, one
   Postgres row holding that document, with compare-and-swap on a version
   column. There is no SQL table here to hang a UNIQUE index off, so every
   constraint below is enforced inside `mutate`, in the same critical section
   as the read that checks it:

     payments   one row per bookingId; orderId unique; paymentId unique
     payouts    one row per bookingId; transferId unique
     refunds    one row per idempotency key (bookingId + reason); refundId unique

   That is a real constraint with the same guarantee the store itself has —
   which on `supabase` is Postgres's, across every process. On the `json` and
   `memory` drivers it holds within one Node process and not across two, the
   same caveat the rest of the money layer carries.

   ── claiming ────────────────────────────────────────────────────────────

   `claimPayout` and `claimRefund` are the two functions that matter most.
   Each moves a row into a working state and reports whether IT was the one
   that moved it, in a single critical section. Everything that could pay a
   mentor or refund a founder goes through one of them first, so a webhook
   retry, a second tab, a sweep running while an administrator clicks, and a
   process restarting mid-call all converge on exactly one attempt.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id } from './store.js';

const PAYMENTS = 'payments';
const PAYOUTS  = 'payouts';
const REFUNDS  = 'refunds';
const AUDIT    = 'money_audit';

const EMPTY = { rows: [] };

/* ── the state machines ──────────────────────────────────────────────────
   Uppercase because these are the ledger's own vocabulary and they appear
   verbatim in the admin console and in the documentation. The booking's
   lowercase statuses are a different vocabulary for a different purpose and
   the two are deliberately not the same strings. */

export const PAYMENT_STATES = ['CREATED', 'PENDING', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'];
export const PAYOUT_STATES  = ['PENDING', 'ELIGIBLE', 'PROCESSING', 'PAID', 'FAILED', 'REVERSED'];
export const REFUND_STATES  = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'];

const PAYMENT_MOVES = {
  CREATED:            ['PENDING', 'CAPTURED', 'FAILED'],
  PENDING:            ['CAPTURED', 'FAILED', 'PENDING'],
  /* A captured payment can be given back, in part or in full. It cannot go
     back to pending and it cannot fail — those already happened or did not. */
  CAPTURED:           ['REFUNDED', 'PARTIALLY_REFUNDED'],
  FAILED:             ['PENDING', 'CAPTURED'],
  PARTIALLY_REFUNDED: ['REFUNDED'],
  REFUNDED:           [],
};

const PAYOUT_MOVES = {
  /* REVERSED is reachable from every state that is not already terminal,
     because the money can be clawed back at two very different moments: from
     PENDING or ELIGIBLE it is a held transfer being cancelled before it ever
     settled, and from PAID it is a genuine reversal of money the mentor had.
     Both are real; only the second needs a human to hear about it.

     Nothing leaves REVERSED. That single empty row is what makes
     "REFUNDED → MENTOR_PAID" unreachable: a refund reverses the payout, and a
     reversed payout cannot be claimed, released or paid by any code path. */
  /* PAID is reachable from PENDING and ELIGIBLE as well as PROCESSING, and
     only ever from a `transfer.processed` webhook. The provider telling us the
     money moved is not something to refuse on a technicality: refusing to
     record it does not un-move it, it just loses the record. What stops money
     moving twice is `claimPayout`, not this table. */
  PENDING:    ['ELIGIBLE', 'PROCESSING', 'PAID', 'FAILED', 'REVERSED'],
  ELIGIBLE:   ['PROCESSING', 'PAID', 'FAILED', 'REVERSED'],
  PROCESSING: ['PAID', 'FAILED', 'ELIGIBLE', 'REVERSED'],
  PAID:       ['REVERSED'],
  FAILED:     ['PROCESSING', 'ELIGIBLE', 'REVERSED'],
  REVERSED:   [],
};

const REFUND_MOVES = {
  PENDING:    ['PROCESSING', 'FAILED', 'COMPLETED'],
  PROCESSING: ['COMPLETED', 'FAILED'],
  FAILED:     ['PROCESSING', 'PENDING'],
  COMPLETED:  [],
};

function guard(table, from, to, what) {
  if (from === to) return;
  if (!(table[from] ?? []).includes(to)) {
    throw Object.assign(new Error(`${what}: cannot move from "${from}" to "${to}"`), { code: 'ILLEGAL_TRANSITION' });
  }
}

const stamp = (row, what, detail = '') => ({
  ...row,
  updatedAt: Date.now(),
  events: [...(row.events ?? []), { at: Date.now(), what, detail: String(detail).slice(0, 240) }].slice(-60),
});

/* ══════════════════════════════════════════════════════════════ audit ══
   Structured, append-only, and capped.

   Every line is one thing that happened to money, with the booking it
   happened to and the amount it moved. This is what a support conversation
   about "where is my ₹1,000" is conducted in, and it is deliberately
   separate from the per-row `events` above: those explain one record, this
   is the platform's whole financial history in order.
   ══════════════════════════════════════════════════════════════════════ */

const AUDIT_LIMIT = 5000;

export async function audit(event, { bookingId = null, actor = 'system', amountPaise = null, detail = '', ...rest } = {}) {
  return mutate(AUDIT, EMPTY, (store) => ({
    ...store,
    rows: [...store.rows, {
      id: id('aud'),
      at: Date.now(),
      event,
      bookingId,
      actor,
      amountPaise: Number.isFinite(amountPaise) ? amountPaise : null,
      detail: String(detail).slice(0, 300),
      ...rest,
    }].slice(-AUDIT_LIMIT),
  }));
}

export async function auditTrail({ bookingId = null, limit = 200 } = {}) {
  const store = await readJson(AUDIT, EMPTY);
  const rows = bookingId ? store.rows.filter((r) => r.bookingId === bookingId) : store.rows;
  return rows.slice(-limit).reverse();
}

/* ═══════════════════════════════════════════════════════════ payments ══ */

/**
 * Open the payment row for a booking, once.
 *
 * Called when the Razorpay order is created. Returns the existing row on a
 * second call with the same booking — which is what makes "the founder
 * pressed Pay twice" and "the sheet was reopened from the Pay Now bar" both
 * land on one payment record rather than two.
 */
export async function openPayment({ bookingId, founderId, mentorId, orderId, amountPaise, currency = 'INR' }) {
  if (!bookingId) throw new Error('a booking id is required');
  return mutate(PAYMENTS, EMPTY, (store) => {
    const existing = store.rows.find((r) => r.bookingId === bookingId);
    if (existing) {
      /* One booking, one order. A different order id arriving for a booking
         that already has one is the double-charge shape this constraint
         exists to refuse. */
      if (orderId && existing.razorpayOrderId && existing.razorpayOrderId !== orderId) {
        throw Object.assign(
          new Error(`booking ${bookingId} already has order ${existing.razorpayOrderId}`),
          { code: 'DUPLICATE_ORDER' },
        );
      }
      if (orderId && !existing.razorpayOrderId) {
        const next = stamp({ ...existing, razorpayOrderId: orderId }, 'order_attached', orderId);
        return { value: { ...store, rows: store.rows.map((r) => (r === existing ? next : r)) }, out: { row: next, created: false } };
      }
      return { value: undefined, out: { row: existing, created: false } };
    }

    if (orderId && store.rows.some((r) => r.razorpayOrderId === orderId)) {
      throw Object.assign(new Error(`order ${orderId} already belongs to another booking`), { code: 'ORDER_TAKEN' });
    }

    const row = stamp({
      id: id('pmt'),
      bookingId,
      founderId: founderId ?? null,
      mentorId: mentorId ?? null,
      razorpayOrderId: orderId ?? null,
      razorpayPaymentId: null,
      amountPaise: Number(amountPaise) || 0,
      currency,
      status: 'CREATED',
      method: null,
      capturedAt: null,
      refundedPaise: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      events: [],
    }, 'created', orderId ?? '');

    return { value: { ...store, rows: [...store.rows, row] }, out: { row, created: true } };
  });
}

/**
 * Move a payment row to a state the provider established.
 *
 * `paymentId` is written once and never changed: a booking is paid for by one
 * payment, and a second id arriving for the same booking means either a
 * duplicate charge at the provider or a mis-routed webhook. Both are worth
 * refusing loudly rather than overwriting quietly.
 */
export async function setPaymentStatus(bookingId, { status, paymentId = null, method = null, amountPaise = null, detail = '' }) {
  if (!PAYMENT_STATES.includes(status)) throw Object.assign(new Error(`"${status}" is not a payment state`), { code: 'BAD_STATE' });
  return mutate(PAYMENTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0) return { value: undefined, out: null };
    const row = store.rows[i];

    if (row.status === status && (!paymentId || row.razorpayPaymentId === paymentId)) {
      return { value: undefined, out: row };   // replay
    }
    if (paymentId && row.razorpayPaymentId && row.razorpayPaymentId !== paymentId) {
      throw Object.assign(
        new Error(`booking ${bookingId} is already paid by ${row.razorpayPaymentId}, not ${paymentId}`),
        { code: 'DUPLICATE_PAYMENT' },
      );
    }
    if (paymentId && store.rows.some((r) => r.razorpayPaymentId === paymentId && r.bookingId !== bookingId)) {
      throw Object.assign(new Error(`payment ${paymentId} already settles another booking`), { code: 'PAYMENT_TAKEN' });
    }
    guard(PAYMENT_MOVES, row.status, status, 'payment');

    const next = stamp({
      ...row,
      status,
      razorpayPaymentId: paymentId ?? row.razorpayPaymentId,
      method: method ?? row.method,
      amountPaise: Number.isFinite(amountPaise) && amountPaise > 0 ? amountPaise : row.amountPaise,
      capturedAt: status === 'CAPTURED' ? (row.capturedAt ?? Date.now()) : row.capturedAt,
    }, status.toLowerCase(), detail || paymentId || '');

    const rows = [...store.rows];
    rows[i] = next;
    return { value: { ...store, rows }, out: next };
  });
}

/** Add to what has come back out of this payment. */
export async function addRefunded(bookingId, paise) {
  return mutate(PAYMENTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0) return { value: undefined, out: null };
    const rows = [...store.rows];
    rows[i] = { ...rows[i], refundedPaise: Math.max(0, Number(paise) || 0), updatedAt: Date.now() };
    return { value: { ...store, rows }, out: rows[i] };
  });
}

export async function paymentFor(bookingId) {
  return (await readJson(PAYMENTS, EMPTY)).rows.find((r) => r.bookingId === bookingId) ?? null;
}

export async function paymentByOrder(orderId) {
  if (!orderId) return null;
  return (await readJson(PAYMENTS, EMPTY)).rows.find((r) => r.razorpayOrderId === orderId) ?? null;
}

export async function payments({ founderId = null, mentorId = null } = {}) {
  const rows = (await readJson(PAYMENTS, EMPTY)).rows;
  return rows.filter((r) => (!founderId || r.founderId === founderId) && (!mentorId || r.mentorId === mentorId));
}

/* ════════════════════════════════════════════════════════════ payouts ══ */

/**
 * Open the payout row for a booking, once.
 *
 * Created at the moment the payment is captured — before anybody is owed
 * anything and long before anything is sent — so that there is exactly one
 * row in existence to claim later. Creating it lazily at payout time is the
 * shape that lets two callers each create one.
 */
export async function openPayout({ bookingId, mentorId, grossPaise, mentorPaise, platformFeePaise, holdMode = 'platform' }) {
  if (!bookingId) throw new Error('a booking id is required');
  return mutate(PAYOUTS, EMPTY, (store) => {
    const existing = store.rows.find((r) => r.bookingId === bookingId);
    if (existing) return { value: undefined, out: { row: existing, created: false } };

    const row = stamp({
      id: id('pyt'),
      bookingId,
      mentorId: mentorId ?? null,
      grossPaise: Number(grossPaise) || 0,
      mentorPaise: Number(mentorPaise) || 0,
      platformFeePaise: Number(platformFeePaise) || 0,
      status: 'PENDING',
      /* 'route' — allocated to the mentor's linked account and held there.
         'platform' — still in the platform's balance because the mentor had
         no active linked account when the payment landed. Says WHERE the
         money is, which is the first question when a payout goes wrong. */
      holdMode,
      /* When the platform undertook to have paid this by. Null until the
         session is judged and the payout becomes payable — see markDue().
         Only meaningful under manual payouts, where nothing moves unless a
         person moves it, and the whole guarantee is a date. */
      dueAt: null,
      razorpayTransferId: null,
      razorpayReversalId: null,
      attempts: 0,
      lastError: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      paidAt: null,
      reversedAt: null,
      events: [],
    }, 'created');

    return { value: { ...store, rows: [...store.rows, row] }, out: { row, created: true } };
  });
}

/**
 * Take the one permit to actually move this mentor's money.
 *
 * PENDING or ELIGIBLE → PROCESSING, in one critical section, returning
 * `{ claimed: true }` to exactly one caller. Everybody else — the webhook
 * retry, the second sweep, the administrator's button pressed twice — is
 * told `claimed: false` and does nothing.
 *
 * THIS IS THE DUPLICATE-PAYOUT DEFENCE. There is no other.
 */
export async function claimPayout(bookingId, { by = 'system' } = {}) {
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0) return { value: undefined, out: { claimed: false, row: null, reason: 'no payout row' } };
    const row = store.rows[i];

    if (row.status === 'PAID')       return { value: undefined, out: { claimed: false, row, reason: 'already paid' } };
    if (row.status === 'PROCESSING') return { value: undefined, out: { claimed: false, row, reason: 'already in flight' } };
    if (row.status === 'REVERSED')   return { value: undefined, out: { claimed: false, row, reason: 'reversed' } };
    if (!['PENDING', 'ELIGIBLE', 'FAILED'].includes(row.status)) {
      return { value: undefined, out: { claimed: false, row, reason: `payout is ${row.status}` } };
    }

    const next = stamp({ ...row, status: 'PROCESSING', attempts: (row.attempts ?? 0) + 1, lastError: null }, 'processing', `by ${by}`);
    const rows = [...store.rows];
    rows[i] = next;
    return { value: { ...store, rows }, out: { claimed: true, row: next } };
  });
}

/** Hand the permit back when the attempt could not even be made. */
export async function releasePayout(bookingId, { to = 'ELIGIBLE', error = null } = {}) {
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0 || store.rows[i].status !== 'PROCESSING') return { value: undefined, out: null };
    const rows = [...store.rows];
    rows[i] = stamp({ ...rows[i], status: to, lastError: error ? String(error).slice(0, 300) : null }, to.toLowerCase(), error ?? '');
    return { value: { ...store, rows }, out: rows[i] };
  });
}

export async function setPayoutStatus(bookingId, { status, transferId = null, reversalId = null, error = null, holdMode = null, detail = '' }) {
  if (!PAYOUT_STATES.includes(status)) throw Object.assign(new Error(`"${status}" is not a payout state`), { code: 'BAD_STATE' });
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0) return { value: undefined, out: null };
    const row = store.rows[i];

    if (row.status === status && (!transferId || row.razorpayTransferId === transferId)) {
      return { value: undefined, out: row };
    }
    if (transferId && row.razorpayTransferId && row.razorpayTransferId !== transferId) {
      throw Object.assign(new Error(`payout for ${bookingId} already has transfer ${row.razorpayTransferId}`), { code: 'DUPLICATE_TRANSFER' });
    }
    if (transferId && store.rows.some((r) => r.razorpayTransferId === transferId && r.bookingId !== bookingId)) {
      throw Object.assign(new Error(`transfer ${transferId} already belongs to another payout`), { code: 'TRANSFER_TAKEN' });
    }
    guard(PAYOUT_MOVES, row.status, status, 'payout');

    const next = stamp({
      ...row,
      status,
      razorpayTransferId: transferId ?? row.razorpayTransferId,
      razorpayReversalId: reversalId ?? row.razorpayReversalId,
      holdMode: holdMode ?? row.holdMode,
      lastError: error ? String(error).slice(0, 300) : (status === 'FAILED' ? row.lastError : null),
      paidAt: status === 'PAID' ? (row.paidAt ?? Date.now()) : row.paidAt,
      reversedAt: status === 'REVERSED' ? Date.now() : row.reversedAt,
    }, status.toLowerCase(), detail || transferId || reversalId || error || '');

    const rows = [...store.rows];
    rows[i] = next;
    return { value: { ...store, rows }, out: next };
  });
}

/**
 * Start the clock on a payout somebody has to make by hand.
 *
 * Written once and never moved: a deadline that slides every time the row is
 * touched is not a deadline. A second call on a row that already has one is
 * a no-op, so a re-settle or a retry cannot buy the platform another
 * forty-eight hours.
 */
export async function markDue(bookingId, dueAt) {
  if (!bookingId || !Number.isFinite(dueAt)) return null;
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0 || store.rows[i].dueAt) return { value: undefined, out: store.rows[i] ?? null };
    const rows = [...store.rows];
    rows[i] = stamp({ ...rows[i], dueAt }, 'due', new Date(dueAt).toISOString());
    return { value: { ...store, rows }, out: rows[i] };
  });
}

/**
 * Mark that money already paid to a mentor has to come back.
 *
 * The one case the settlement layer will not act on by itself: a refund is due
 * on a session whose payout has already settled. Refunding out of the
 * platform's own pocket while the mentor keeps their share is a decision a
 * person makes, so this raises it instead of doing it.
 */
export async function flagReversalNeeded(bookingId, reason = '') {
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0 || store.rows[i].needsReversal) return { value: undefined, out: null };
    const rows = [...store.rows];
    rows[i] = stamp({ ...rows[i], needsReversal: true, reversalReason: String(reason).slice(0, 240) },
      'reversal_required', reason);
    return { value: { ...store, rows }, out: rows[i] };
  });
}

/** The reversal has happened (or was decided against). Off the list. */
export async function clearReversalFlag(bookingId) {
  return mutate(PAYOUTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0 || !store.rows[i].needsReversal) return { value: undefined, out: null };
    const rows = [...store.rows];
    rows[i] = stamp({ ...rows[i], needsReversal: false }, 'reversal_cleared');
    return { value: { ...store, rows }, out: rows[i] };
  });
}

/** Two payments captured against one booking. Never automatic to resolve. */
export async function flagDuplicatePayment(bookingId, paymentId, detail = '') {
  return mutate(PAYMENTS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.bookingId === bookingId);
    if (i < 0) return { value: undefined, out: null };
    const seen = store.rows[i].duplicatePaymentIds ?? [];
    if (!paymentId || seen.includes(paymentId)) return { value: undefined, out: null };
    const rows = [...store.rows];
    rows[i] = stamp({ ...rows[i], duplicatePaymentIds: [...seen, paymentId] }, 'duplicate_payment', detail || paymentId);
    return { value: { ...store, rows }, out: rows[i] };
  });
}

export async function payoutFor(bookingId) {
  return (await readJson(PAYOUTS, EMPTY)).rows.find((r) => r.bookingId === bookingId) ?? null;
}

export async function payoutByTransfer(transferId) {
  if (!transferId) return null;
  return (await readJson(PAYOUTS, EMPTY)).rows.find((r) => r.razorpayTransferId === transferId) ?? null;
}

export async function payouts({ mentorId = null } = {}) {
  const rows = (await readJson(PAYOUTS, EMPTY)).rows;
  return mentorId ? rows.filter((r) => r.mentorId === mentorId) : rows;
}

/* ════════════════════════════════════════════════════════════ refunds ══ */

/**
 * Open the refund row for a booking, once per reason.
 *
 * The key is `bookingId:reason`, so the mentor-no-show refund and a later
 * goodwill refund are two rows and two refunds — while two deliveries of the
 * same no-show decision are one row and one refund. A bare booking id would
 * have made the second impossible; no key at all makes the first inevitable.
 */
export async function openRefund({ bookingId, paymentId, amountPaise, reason, policy = null }) {
  if (!bookingId) throw new Error('a booking id is required');
  const key = `${bookingId}:${reason || 'refund'}`;
  return mutate(REFUNDS, EMPTY, (store) => {
    const existing = store.rows.find((r) => r.key === key);
    if (existing) return { value: undefined, out: { row: existing, created: false } };

    const row = stamp({
      id: id('rfd'),
      key,
      bookingId,
      razorpayPaymentId: paymentId ?? null,
      razorpayRefundId: null,
      amountPaise: Number(amountPaise) || 0,
      reason: String(reason ?? '').slice(0, 120),
      policy,
      status: 'PENDING',
      attempts: 0,
      lastError: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
      events: [],
    }, 'created', reason ?? '');

    return { value: { ...store, rows: [...store.rows, row] }, out: { row, created: true } };
  });
}

/** The one permit to actually send money back. Same shape as claimPayout. */
export async function claimRefund(key, { by = 'system' } = {}) {
  return mutate(REFUNDS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.key === key);
    if (i < 0) return { value: undefined, out: { claimed: false, row: null, reason: 'no refund row' } };
    const row = store.rows[i];
    if (row.status === 'COMPLETED')  return { value: undefined, out: { claimed: false, row, reason: 'already refunded' } };
    if (row.status === 'PROCESSING') return { value: undefined, out: { claimed: false, row, reason: 'already in flight' } };

    const next = stamp({ ...row, status: 'PROCESSING', attempts: (row.attempts ?? 0) + 1, lastError: null }, 'processing', `by ${by}`);
    const rows = [...store.rows];
    rows[i] = next;
    return { value: { ...store, rows }, out: { claimed: true, row: next } };
  });
}

export async function setRefundStatus(key, { status, refundId = null, error = null, detail = '' }) {
  if (!REFUND_STATES.includes(status)) throw Object.assign(new Error(`"${status}" is not a refund state`), { code: 'BAD_STATE' });
  return mutate(REFUNDS, EMPTY, (store) => {
    const i = store.rows.findIndex((r) => r.key === key);
    if (i < 0) return { value: undefined, out: null };
    const row = store.rows[i];
    if (row.status === status && (!refundId || row.razorpayRefundId === refundId)) return { value: undefined, out: row };

    if (refundId && store.rows.some((r) => r.razorpayRefundId === refundId && r.key !== key)) {
      throw Object.assign(new Error(`refund ${refundId} already belongs to another row`), { code: 'REFUND_TAKEN' });
    }
    guard(REFUND_MOVES, row.status, status, 'refund');

    const next = stamp({
      ...row,
      status,
      razorpayRefundId: refundId ?? row.razorpayRefundId,
      lastError: error ? String(error).slice(0, 300) : (status === 'FAILED' ? row.lastError : null),
      completedAt: status === 'COMPLETED' ? (row.completedAt ?? Date.now()) : row.completedAt,
    }, status.toLowerCase(), detail || refundId || error || '');

    const rows = [...store.rows];
    rows[i] = next;
    return { value: { ...store, rows }, out: next };
  });
}

export async function refundsFor(bookingId) {
  return (await readJson(REFUNDS, EMPTY)).rows.filter((r) => r.bookingId === bookingId);
}

export async function refundByProviderId(refundId) {
  if (!refundId) return null;
  return (await readJson(REFUNDS, EMPTY)).rows.find((r) => r.razorpayRefundId === refundId) ?? null;
}

export async function refunds() {
  return (await readJson(REFUNDS, EMPTY)).rows;
}

/* ═════════════════════════════════════════════════════════ exceptions ══
   Everything a human has to look at.

   Assembled rather than stored, so it can never be stale: a row that stops
   being a problem stops appearing here on the next read, and nothing has to
   remember to clear a flag.
   ══════════════════════════════════════════════════════════════════════ */

export async function exceptions() {
  const [pmt, pyt, rfd] = await Promise.all([
    readJson(PAYMENTS, EMPTY), readJson(PAYOUTS, EMPTY), readJson(REFUNDS, EMPTY),
  ]);
  const out = [];
  const STUCK_MS = 30 * 60 * 1000;
  const now = Date.now();

  for (const r of pyt.rows) {
    if (r.status === 'FAILED') out.push({ kind: 'payout_failed', bookingId: r.bookingId, detail: r.lastError ?? 'the transfer was refused', amountPaise: r.mentorPaise, at: r.updatedAt });
    if (r.status === 'PROCESSING' && now - r.updatedAt > STUCK_MS) out.push({ kind: 'payout_stuck', bookingId: r.bookingId, detail: `in flight for ${Math.round((now - r.updatedAt) / 60000)} minutes`, amountPaise: r.mentorPaise, at: r.updatedAt });
    /* Only a payout that had actually been PAID and then clawed back. A
       mentor no-show reverses a held transfer, and that is the system working
       as designed rather than something for a person to look at — flagging
       every one of those would bury the real exceptions under them. */
    if (r.status === 'REVERSED' && r.paidAt) out.push({ kind: 'payout_reversed', bookingId: r.bookingId, detail: r.razorpayReversalId ?? '', amountPaise: r.mentorPaise, at: r.reversedAt ?? r.updatedAt });
    if (r.needsReversal && r.status === 'PAID') out.push({ kind: 'reversal_required', bookingId: r.bookingId, detail: r.reversalReason ?? 'a refund is owed on a session the mentor has already been paid for', amountPaise: r.mentorPaise, at: r.updatedAt });
  }
  for (const r of rfd.rows) {
    if (r.status === 'FAILED') out.push({ kind: 'refund_failed', bookingId: r.bookingId, detail: r.lastError ?? 'the refund was refused', amountPaise: r.amountPaise, at: r.updatedAt });
    if (r.status === 'PROCESSING' && now - r.updatedAt > STUCK_MS) out.push({ kind: 'refund_stuck', bookingId: r.bookingId, detail: `in flight for ${Math.round((now - r.updatedAt) / 60000)} minutes`, amountPaise: r.amountPaise, at: r.updatedAt });
  }
  for (const r of pmt.rows) {
    if (r.status === 'CAPTURED' && !r.razorpayPaymentId) out.push({ kind: 'payment_without_id', bookingId: r.bookingId, detail: 'captured with no provider payment id', amountPaise: r.amountPaise, at: r.updatedAt });
    if (r.status === 'PENDING' && now - r.updatedAt > 24 * 3600 * 1000) out.push({ kind: 'payment_stale', bookingId: r.bookingId, detail: 'pending for over a day', amountPaise: r.amountPaise, at: r.updatedAt });
    /* Two captures against one booking. The first is the one the booking is
       settled on; the second is money at Razorpay that this product is not
       holding anything against, and somebody has to refund it. */
    if ((r.duplicatePaymentIds ?? []).length) {
      out.push({ kind: 'duplicate_payment', bookingId: r.bookingId, amountPaise: r.amountPaise, at: r.updatedAt,
        detail: `${r.razorpayPaymentId} settled it; also captured: ${r.duplicatePaymentIds.join(', ')}` });
    }
  }

  return out.sort((a, b) => b.at - a.at);
}

/** Totals for the admin console, from the ledger rather than the bookings. */
export async function totals() {
  const [pmt, pyt, rfd] = await Promise.all([
    readJson(PAYMENTS, EMPTY), readJson(PAYOUTS, EMPTY), readJson(REFUNDS, EMPTY),
  ]);
  const sum = (rows, f) => rows.reduce((t, r) => t + (Number(f(r)) || 0), 0);
  const captured = pmt.rows.filter((r) => ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(r.status));
  const paidOut = pyt.rows.filter((r) => r.status === 'PAID');
  const owed = pyt.rows.filter((r) => ['PENDING', 'ELIGIBLE', 'PROCESSING'].includes(r.status));
  const done = rfd.rows.filter((r) => r.status === 'COMPLETED');

  return {
    payments: pmt.rows.length,
    capturedCount: captured.length,
    capturedPaise: sum(captured, (r) => r.amountPaise),
    mentorPaidPaise: sum(paidOut, (r) => r.mentorPaise),
    mentorOwedPaise: sum(owed, (r) => r.mentorPaise),
    platformFeePaise: sum(paidOut, (r) => r.platformFeePaise),
    refundedPaise: sum(done, (r) => r.amountPaise),
    refundCount: done.length,
  };
}
