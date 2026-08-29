/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — expert sessions, paid in real money.

   The only thing in the product that costs anything. Reports, Prototypes and
   APIs are free, so this file has no sibling and no shared balance to reason
   about: a rupee here is a rupee owed to a real person for a real hour.

   Money is INTEGER PAISE throughout. ₹1,000 is 100000. Every arithmetic
   operation here is on integers, and the only division is the percentage,
   which is rounded once, immediately, and stored.

   The split, which the browser never computes:

       mentor_price  = the mentor's own price      (per-expert, not a constant)
       platform_fee  = mentor_price × fee%          (fee% configurable)
       founder_total = mentor_price + platform_fee
       mentor_payout = mentor_price

   Two snapshots are taken when a booking is created, and neither is ever
   recomputed:

     • the mentor's price at that moment, because a mentor raising their rate
       tomorrow must not change what is owed for a session sold today;
     • the platform fee percentage at that moment, because changing the
       business model must not rewrite the history of what was charged.

   That is also why refunds append rather than edit. A refunded booking is a
   booking that happened and was then refunded — two facts, both true.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id } from './store.js';
import { pricing, formatInr } from './config.js';

const BOOKINGS = 'expert_bookings';
const FALLBACK = { bookings: [] };

/* ── the lifecycle ───────────────────────────────────────────────────────
   Written out as tables rather than as scattered if-statements, so the legal
   moves are a thing you can read in one place and an illegal one throws
   instead of quietly passing. */

export const PAYMENT_STATUS = ['draft', 'payment_pending', 'paid', 'payment_failed', 'payment_cancelled', 'refunded', 'partially_refunded'];
export const SESSION_STATUS = ['not_scheduled', 'scheduled', 'completed', 'cancelled', 'no_show'];
export const PAYOUT_STATUS  = ['pending', 'eligible', 'paid', 'withheld'];

const PAYMENT_MOVES = {
  draft:             ['payment_pending', 'payment_cancelled'],
  payment_pending:   ['paid', 'payment_failed', 'payment_cancelled'],
  paid:              ['refunded', 'partially_refunded'],
  payment_failed:    ['payment_pending', 'payment_cancelled'],
  payment_cancelled: [],
  refunded:          [],
  partially_refunded:['refunded'],
};

const SESSION_MOVES = {
  /* `completed` is reachable from not_scheduled, and that is deliberate
     rather than an oversight. Since payment stopped scheduling a session, a
     paid booking sits here until somebody accepts it — and there are real
     sessions that are delivered without ever passing through `scheduled`: an
     instant meeting whose bookkeeping line failed to write, a ticket bought
     and walked in on, an administrator closing out a session that happened.
     Refusing to complete those would strand a delivered session and a
     mentor's money in a state with no way out.

     What guards the payout is `paymentStatus === 'paid'`, checked in
     markCompleted, not the session status. That is the check that means
     "somebody actually paid for this", and it is the one that matters. */
  not_scheduled: ['scheduled', 'cancelled', 'completed'],
  scheduled:     ['completed', 'cancelled', 'no_show'],
  completed:     [],
  cancelled:     [],
  no_show:       ['cancelled'],
};

function assertMove(table, from, to, what) {
  if (from === to) return;
  if (!(table[from] ?? []).includes(to)) {
    const err = new Error(`${what}: cannot move from "${from}" to "${to}"`);
    err.code = 'ILLEGAL_TRANSITION';
    throw err;
  }
}

/* ────────────────────────────────────────────────────────────── pricing ── */

/**
 * What a session with this mentor costs, computed server-side, always.
 *
 * `mentor` is a record from the gateway's own registry (data/mentors.json).
 * It already carries `sessionPriceInr`, `priceMode` and `sessionMins` —
 * those fields predate this system, which is why per-expert pricing needs no
 * new columns: expert A at ₹1,000 and expert B at ₹1,500 are already
 * expressible, and the fee falls out of the arithmetic rather than a table.
 *
 * A mentor whose priceMode is 'free' is free. The platform does not force a
 * price onto somebody who chose not to charge one.
 */
export async function quote(mentor, { sessionMins = null } = {}) {
  const p = await pricing();

  const isPaid = mentor?.priceMode === 'paid';
  const inr = isPaid
    ? (Number(mentor.sessionPriceInr) > 0 ? Number(mentor.sessionPriceInr) : p.expertDefaultPriceInr)
    : 0;

  const expertBasePaise = Math.round(inr * 100);
  const platformFeePct  = p.expertPlatformFeePct;
  /* One rounding, here, on integers. Never re-derived anywhere else. */
  const platformFeePaise = Math.round((expertBasePaise * platformFeePct) / 100);

  const mins = p.expertSessionMinutes.includes(Number(sessionMins ?? mentor?.sessionMins))
    ? Number(sessionMins ?? mentor.sessionMins)
    : p.expertDefaultSessionMins;

  return {
    mentorId: mentor?.id ?? null,
    mentorName: mentor?.name ?? 'Mentor',
    sessionMins: mins,
    currency: 'INR',
    isPaid,
    expertBasePaise,
    platformFeePct,
    platformFeePaise,
    founderTotalPaise: expertBasePaise + platformFeePaise,
    mentorPayoutPaise: expertBasePaise,
    /* Pre-formatted for display so the browser never does money arithmetic —
       it prints what the server computed. */
    display: {
      expertFee:   formatInr(expertBasePaise),
      platformFee: formatInr(platformFeePaise),
      total:       formatInr(expertBasePaise + platformFeePaise),
      payout:      formatInr(expertBasePaise),
      note: 'The mentor sets their price. The platform fee is added on top of it, never deducted from it.',
    },
  };
}

/* ───────────────────────────────────────────────────────────── bookings ── */

export async function getBooking(bookingId) {
  const store = await readJson(BOOKINGS, FALLBACK);
  return store.bookings.find((b) => b.id === bookingId) ?? null;
}

export async function listBookings({ founderId = null, mentorId = null } = {}) {
  const store = await readJson(BOOKINGS, FALLBACK);
  return store.bookings.filter((b) =>
    (!founderId || b.founderId === founderId) && (!mentorId || b.mentorId === mentorId));
}

/**
 * Create a booking from a server-computed quote.
 *
 * `idempotencyKey` makes a double-submitted booking form return the FIRST
 * booking rather than creating a second one with a second payment attached.
 */
export async function createBooking({ founderId, mentor, source, sessionMins, topic, goal, slot, idempotencyKey, terms = null }) {
  if (!founderId) throw new Error('founderId is required');
  if (!mentor?.id) throw new Error('a mentor is required');

  const q = await quote(mentor, { sessionMins });

  return mutate(BOOKINGS, FALLBACK, (store) => {
    const dup = idempotencyKey && store.bookings.find((b) => b.idempotencyKey === idempotencyKey);
    if (dup) return { value: undefined, out: { booking: dup, replayed: true } };

    const booking = {
      id: id('eb'),
      founderId,
      mentorId: mentor.id,
      mentorName: q.mentorName,
      source: source === 'meetings' ? 'meetings' : 'experts',
      topic: String(topic ?? '').slice(0, 160),
      goal: String(goal ?? '').slice(0, 1200),
      slot: slot ?? null,
      sessionMins: q.sessionMins,

      /* The snapshot. None of these five is ever recomputed. */
      currency: 'INR',
      expertBasePaise:   q.expertBasePaise,
      platformFeePct:    q.platformFeePct,
      platformFeePaise:  q.platformFeePaise,
      founderTotalPaise: q.founderTotalPaise,
      mentorPayoutPaise: q.mentorPayoutPaise,

      paymentStatus: q.isPaid ? 'draft' : 'paid',   // a free session is settled on creation
      sessionStatus: q.isPaid ? 'not_scheduled' : 'scheduled',
      refundStatus: 'none',
      refundedPaise: 0,
      payoutStatus: 'pending',

      provider: null,
      providerOrderId: null,
      providerPaymentId: null,
      idempotencyKey: idempotencyKey ?? null,

      /* The terms this session was sold under — id, version, and when they
         were agreed to. A snapshot for the same reason the price is one: the
         document can be revised tomorrow, and what this founder bought under
         must not change with it. Null on a free session, which has nothing to
         refund and therefore nothing the refund clause could apply to. */
      terms: terms ?? null,

      createdAt: Date.now(),
      paidAt: q.isPaid ? null : Date.now(),
      scheduledAt: null,
      completedAt: null,
      cancelledAt: null,
      payoutEligibleAt: null,
      payoutPaidAt: null,
      events: [{ at: Date.now(), what: 'created', detail: q.isPaid ? formatInr(q.founderTotalPaise) : 'free session' }],
    };

    return {
      value: { ...store, bookings: [...store.bookings, booking] },
      out: { booking, replayed: false },
    };
  });
}

/** Attach a provider order once one has been created for this booking. */
export async function attachOrder(bookingId, { provider, orderId }) {
  return patch(bookingId, (b) => {
    assertMove(PAYMENT_MOVES, b.paymentStatus, 'payment_pending', 'payment');
    return {
      ...b,
      provider,
      providerOrderId: orderId,
      paymentStatus: 'payment_pending',
      events: [...b.events, { at: Date.now(), what: 'order_created', detail: orderId }],
    };
  });
}

/**
 * Payment succeeded — the only place a booking becomes paid.
 *
 * Called from the webhook after the signature has been verified and the event
 * de-duplicated. Idempotent on its own account too: a booking already marked
 * paid with this same payment id returns unchanged rather than throwing, so a
 * duplicate delivery is a no-op instead of a 500 the provider will retry.
 */
export async function markPaid(bookingId, { paymentId, amountPaise }) {
  return patch(bookingId, (b) => {
    if (b.paymentStatus === 'paid' && b.providerPaymentId === paymentId) return b;   // replay
    assertMove(PAYMENT_MOVES, b.paymentStatus, 'paid', 'payment');
    /* The amount the provider actually captured must equal what the server
       decided to charge. If it does not, something between the two was
       tampered with or misconfigured, and the right answer is to refuse the
       booking rather than to trust the smaller number. */
    if (Number.isFinite(amountPaise) && amountPaise !== b.founderTotalPaise) {
      const err = new Error(`captured ${amountPaise} paise but the booking is ${b.founderTotalPaise}`);
      err.code = 'AMOUNT_MISMATCH';
      throw err;
    }
    return {
      ...b,
      paymentStatus: 'paid',
      providerPaymentId: paymentId,
      paidAt: Date.now(),
      /* ── payment does NOT schedule the session ─────────────────────────
         This line used to read `sessionStatus: 'scheduled'`, and that was
         the whole bug: a founder's card said the meeting was booked the
         instant their card cleared, before the mentor had seen the request.
         Paying buys a claim on somebody's hour. Only that person can agree
         to give it, and `markScheduled` — called when the mentor accepts —
         is now the only place that agreement is recorded.

         A free session is still scheduled on creation, because there is
         nothing to pay and `createBooking` sets it there directly. */
      events: [...b.events, { at: Date.now(), what: 'paid', detail: paymentId }],
    };
  });
}

/**
 * The mentor said yes.
 *
 * The only thing that moves a paid booking from `not_scheduled` to
 * `scheduled`, and therefore the only thing that makes it completable and
 * eventually payable. Separate from `markPaid` on purpose: money arriving and
 * a person agreeing are two facts, they happen minutes or hours apart, and
 * collapsing them into one was what let a payment confirm a meeting.
 *
 * Idempotent — a mentor who double-clicks Accept, or an SSE retry, finds the
 * booking already scheduled and gets it back unchanged rather than an
 * ILLEGAL_TRANSITION.
 */
export async function markScheduled(bookingId, { slot = null } = {}) {
  return patch(bookingId, (b) => {
    if (b.sessionStatus === 'scheduled') {
      /* Already agreed. A later slot change (the mentor proposed a different
         time and the founder took it) still updates the slot, because that is
         new information about the same agreement. */
      return slot && JSON.stringify(slot) !== JSON.stringify(b.slot) ? { ...b, slot } : b;
    }
    if (b.paymentStatus !== 'paid') {
      const err = new Error('this session has not been paid for');
      err.code = 'NOT_PAID';
      throw err;
    }
    assertMove(SESSION_MOVES, b.sessionStatus, 'scheduled', 'session');
    return {
      ...b,
      sessionStatus: 'scheduled',
      slot: slot ?? b.slot,
      scheduledAt: Date.now(),
      events: [...b.events, { at: Date.now(), what: 'scheduled', detail: 'the mentor accepted' }],
    };
  });
}

export async function markPaymentFailed(bookingId, { reason = '' } = {}) {
  return patch(bookingId, (b) => {
    if (b.paymentStatus === 'payment_failed') return b;
    assertMove(PAYMENT_MOVES, b.paymentStatus, 'payment_failed', 'payment');
    return {
      ...b,
      paymentStatus: 'payment_failed',
      pendingSince: null,
      pendingReason: null,
      events: [...b.events, { at: Date.now(), what: 'payment_failed', detail: String(reason).slice(0, 200) }],
    };
  });
}

/**
 * The payer has started paying and it has not landed.
 *
 * This is UPI collect and netbanking: the founder approves in a banking app
 * ninety seconds after the browser has moved on, or the redirect completes
 * after the tab is gone. The booking is already `payment_pending` from
 * `attachOrder`, so nothing about the STATE changes here — what changes is
 * that the product now knows the difference between "an order exists and
 * nobody has touched it" and "somebody is paying right now".
 *
 * That distinction is the whole reason this exists: the first should offer a
 * Pay button and the second must not, because pressing it opens a second
 * attempt against an order that is about to succeed.
 */
export async function markPaymentPending(bookingId, { paymentId = null, reason = '', method = null } = {}) {
  return patch(bookingId, (b) => {
    if (b.paymentStatus === 'paid') return b;                       // already settled; nothing to wait for
    if (!['draft', 'payment_pending', 'payment_failed'].includes(b.paymentStatus)) return b;

    const already = Boolean(b.pendingSince);
    if (!already && b.paymentStatus !== 'payment_pending') {
      assertMove(PAYMENT_MOVES, b.paymentStatus, 'payment_pending', 'payment');
    }
    const detail = String(reason || 'awaiting confirmation from your bank').slice(0, 160);
    const next = {
      ...b,
      paymentStatus: 'payment_pending',
      providerPaymentId: paymentId ?? b.providerPaymentId,
      paymentMethod: method ?? b.paymentMethod ?? null,
      pendingSince: b.pendingSince ?? Date.now(),
      pendingReason: detail,
    };
    /* Only worth an event line the first time. A UPI payment reconciled six
       times in two minutes should not write six identical rows into the
       history a founder can read. */
    return already ? next : { ...next, events: [...b.events, { at: Date.now(), what: 'payment_pending', detail }] };
  });
}

/**
 * The founder walked away, or an administrator wrote the attempt off.
 *
 * Terminal by design — `payment_cancelled` has no moves out of it in the
 * table at the top of this file. A founder who changes their mind gets a NEW
 * booking and a new order, which is the honest shape: the old attempt is a
 * thing that happened and stopped, not a thing to be quietly reopened weeks
 * later against a price that has since changed.
 */
export async function markPaymentCancelled(bookingId, { reason = 'cancelled before payment', by = 'founder' } = {}) {
  return patch(bookingId, (b) => {
    if (b.paymentStatus === 'payment_cancelled') return b;
    if (b.paymentStatus === 'paid') {
      const err = new Error('this booking is paid for — cancel the session instead, which refunds it by policy');
      err.code = 'ALREADY_PAID';
      throw err;
    }
    assertMove(PAYMENT_MOVES, b.paymentStatus, 'payment_cancelled', 'payment');
    return {
      ...b,
      paymentStatus: 'payment_cancelled',
      sessionStatus: b.sessionStatus === 'not_scheduled' ? 'cancelled' : b.sessionStatus,
      cancelledAt: Date.now(),
      cancelledBy: by,
      pendingSince: null,
      pendingReason: null,
      events: [...b.events, { at: Date.now(), what: 'payment_cancelled', detail: `by ${by} — ${String(reason).slice(0, 160)}` }],
    };
  });
}

/**
 * A refund the PROVIDER has confirmed.
 *
 * `cancelBooking` decides what is owed and asks Razorpay to send it; this
 * records that it arrived. The two are separate because they are separate
 * facts and they can be hours apart — a refund is queued at the provider and
 * settles into a bank on its own schedule.
 *
 * Amounts accumulate rather than overwrite: a booking can be refunded twice
 * (a partial, then the rest), so `refundedPaise` is the sum of what actually
 * settled, not whichever event arrived last.
 */
export async function recordRefund(bookingId, { refundId, amountPaise, status = 'processed' }) {
  return patch(bookingId, (b) => {
    const seen = b.refunds ?? [];
    if (refundId && seen.some((r) => r.id === refundId && r.status === status)) return b;   // replay

    const refunds = refundId && seen.some((r) => r.id === refundId)
      ? seen.map((r) => (r.id === refundId ? { ...r, status, at: Date.now() } : r))
      : [...seen, {
        id: refundId ?? `rfnd_local_${Date.now().toString(36)}`,
        amountPaise: Number(amountPaise) || 0, status, at: Date.now(),
      }];

    const settled = refunds.filter((r) => r.status === 'processed');
    const refundedPaise = settled.reduce((t, r) => t + (Number(r.amountPaise) || 0), 0);
    const full = refundedPaise >= b.founderTotalPaise;

    return {
      ...b,
      refunds,
      refundedPaise,
      refundStatus: refundedPaise === 0 ? (status === 'failed' ? 'failed' : 'none') : full ? 'full' : 'partial',
      /* Only a SETTLED refund moves the payment status. A refund that failed
         at the provider leaves the booking paid, because that is what it is. */
      paymentStatus: refundedPaise === 0
        ? b.paymentStatus
        : (b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded')
          ? (full ? 'refunded' : 'partially_refunded')
          : b.paymentStatus,
      payoutStatus: refundedPaise >= b.expertBasePaise ? 'withheld' : b.payoutStatus,
      events: [...b.events, {
        at: Date.now(), what: `refund_${status}`,
        detail: `${formatInr(Number(amountPaise) || 0)}${refundId ? ` · ${refundId}` : ''}`,
      }],
    };
  });
}

/**
 * Somebody has charged this back.
 *
 * No payment-status transition — a dispute is not a refund, and recording it
 * as one would write money out of the ledger that has not left. What it does
 * do is stop the payout, because paying a mentor out of a payment that is
 * being clawed back means the platform absorbs it twice.
 */
export async function recordDispute(bookingId, { disputeId, reason = '', state = 'open' }) {
  return patch(bookingId, (b) => {
    const seen = b.disputes ?? [];
    if (disputeId && seen.some((d) => d.id === disputeId && d.state === state)) return b;
    return {
      ...b,
      disputes: disputeId && seen.some((d) => d.id === disputeId)
        ? seen.map((d) => (d.id === disputeId ? { ...d, state, at: Date.now() } : d))
        : [...seen, { id: disputeId ?? `disp_${Date.now().toString(36)}`, state, reason: String(reason).slice(0, 200), at: Date.now() }],
      payoutStatus: (state === 'won' || state === 'closed') ? b.payoutStatus : 'withheld',
      events: [...b.events, { at: Date.now(), what: `dispute_${state}`, detail: String(reason).slice(0, 160) }],
    };
  });
}

/** The booking an order id belongs to. */
export async function findByOrderId(orderId) {
  if (!orderId) return null;
  const store = await readJson(BOOKINGS, FALLBACK);
  return store.bookings.find((b) => b.providerOrderId === orderId) ?? null;
}

/**
 * Everything this founder started paying for and did not finish.
 *
 * What backs the "Pay Now" surface. Newest first, because the attempt they
 * abandoned two minutes ago is the one they came back for — and capped,
 * because a founder who has walked away from thirty attempts does not need
 * thirty buttons.
 */
export async function listUnpaid(founderId, { limit = 10 } = {}) {
  if (!founderId) return [];
  const store = await readJson(BOOKINGS, FALLBACK);
  return store.bookings
    .filter((b) => b.founderId === founderId
      && ['draft', 'payment_pending', 'payment_failed'].includes(b.paymentStatus))
    .sort((a, b2) => b2.createdAt - a.createdAt)
    .slice(0, limit);
}

/**
 * The session was delivered.
 *
 * Deliberately NOT reachable from a founder's browser saying the meeting
 * ended. This is called by the mentor console or an administrator, both of
 * which hold a real server-side session — and even then it only starts the
 * payout clock rather than releasing the money.
 */
export async function markCompleted(bookingId) {
  const p = await pricing();
  return patch(bookingId, (b) => {
    assertMove(SESSION_MOVES, b.sessionStatus, 'completed', 'session');
    if (b.paymentStatus !== 'paid') {
      const err = new Error('a session that was never paid for cannot become payout-eligible');
      err.code = 'NOT_PAID';
      throw err;
    }
    const eligibleAt = Date.now() + p.payoutHoldHours * 3600 * 1000;
    return {
      ...b,
      sessionStatus: 'completed',
      completedAt: Date.now(),
      payoutEligibleAt: eligibleAt,
      /* Still 'pending'. It becomes 'eligible' when the hold window has
         actually elapsed — see refreshPayouts() — not the moment somebody
         clicks Complete. */
      payoutStatus: 'pending',
      events: [...b.events, { at: Date.now(), what: 'completed', detail: `payout holds until ${new Date(eligibleAt).toISOString()}` }],
    };
  });
}

/**
 * Cancel, and refund whatever the policy says.
 *
 * The refund amount is computed from the snapshot on the booking and the
 * policy in the price list. The caller does not get to name an amount.
 */
export async function cancelBooking(bookingId, { by = 'founder', reason = '', fullRefund = false } = {}) {
  const p = await pricing();
  return patch(bookingId, (b) => {
    assertMove(SESSION_MOVES, b.sessionStatus, 'cancelled', 'session');

    let refundPaise = 0;
    let note = 'nothing to refund';
    if (b.paymentStatus === 'paid') {
      /* ── a meeting that never existed is not a late cancellation ───────
         `fullRefund` is set by the two paths where the founder paid for a
         request that never became an agreement: the mentor declined it, or
         the mentor proposed a different time and the founder could not make
         it. Neither is somebody backing out of a meeting, so neither gets
         the timing policy applied to it — and the platform fee comes back
         too, because the platform delivered nothing to charge for.

         Deliberately not folded into the `by === 'mentor'` branch below:
         that branch is about a mentor cancelling a session that WAS agreed,
         which is a different event with a different reason for refunding. */
      if (fullRefund) {
        refundPaise = b.founderTotalPaise;
        note = 'in full — the session was never agreed';
      } else {
        const hoursOut = b.slot?.startsAt ? (b.slot.startsAt - Date.now()) / 3600000 : Infinity;
        let pct;
        if (by === 'mentor') pct = p.refundPolicy.mentorNoShowRefundPct;
        else if (hoursOut >= p.refundPolicy.fullRefundHours) pct = 100;
        else pct = p.refundPolicy.lateRefundPct;

        const base = pct === 100 && p.refundPolicy.refundPlatformFee
          ? b.founderTotalPaise
          : b.expertBasePaise;
        refundPaise = Math.round((base * pct) / 100);
        note = `${pct}% of ${pct === 100 && p.refundPolicy.refundPlatformFee ? 'total' : 'expert fee'}`;
      }
    }

    const full = refundPaise >= b.founderTotalPaise;
    return {
      ...b,
      sessionStatus: 'cancelled',
      cancelledAt: Date.now(),
      cancelledBy: by,
      ...(refundPaise > 0 ? {
        paymentStatus: full ? 'refunded' : 'partially_refunded',
        refundStatus: full ? 'full' : 'partial',
        refundedPaise: refundPaise,
      } : {}),
      /* A cancelled session pays nobody. Withheld rather than pending, so it
         never drifts into an eligibility sweep later. */
      payoutStatus: refundPaise >= b.expertBasePaise ? 'withheld' : b.payoutStatus,
      events: [...b.events, {
        at: Date.now(), what: 'cancelled',
        detail: `by ${by}${reason ? ` — ${reason}` : ''}; refund ${formatInr(refundPaise)} (${note})`,
      }],
    };
  });
}

/**
 * Move every completed booking whose hold window has passed to 'eligible'.
 * Time-based, so it is the clock that releases money, not a button.
 */
export async function refreshPayouts() {
  const now = Date.now();
  return mutate(BOOKINGS, FALLBACK, (store) => {
    let changed = 0;
    const bookings = store.bookings.map((b) => {
      if (b.payoutStatus !== 'pending') return b;
      if (b.sessionStatus !== 'completed' || b.paymentStatus !== 'paid') return b;
      if (!b.payoutEligibleAt || b.payoutEligibleAt > now) return b;
      changed++;
      return { ...b, payoutStatus: 'eligible', events: [...b.events, { at: now, what: 'payout_eligible', detail: formatInr(b.mentorPayoutPaise) }] };
    });
    return { value: changed ? { ...store, bookings } : undefined, out: { changed } };
  });
}

/** An administrator records that the mentor has actually been paid. */
export async function markPayoutPaid(bookingId, { by, reference = '' }) {
  return patch(bookingId, (b) => {
    if (b.payoutStatus !== 'eligible') {
      const err = new Error(`payout is "${b.payoutStatus}", not "eligible"`);
      err.code = 'PAYOUT_NOT_ELIGIBLE';
      throw err;
    }
    return {
      ...b,
      payoutStatus: 'paid',
      payoutPaidAt: Date.now(),
      payoutReference: String(reference).slice(0, 120),
      events: [...b.events, { at: Date.now(), what: 'payout_paid', detail: `by ${by}${reference ? ` · ${reference}` : ''}` }],
    };
  });
}

/* ─────────────────────────────────────────────────────────────── helper ── */

/* One critical section per booking mutation. `fn` returns the next booking or
   throws; throwing leaves the file untouched. */
async function patch(bookingId, fn) {
  return mutate(BOOKINGS, FALLBACK, (store) => {
    const i = store.bookings.findIndex((b) => b.id === bookingId);
    if (i < 0) {
      const err = new Error('unknown booking');
      err.code = 'NOT_FOUND';
      throw err;
    }
    const next = fn(store.bookings[i]);
    if (next === store.bookings[i]) return { value: undefined, out: next };   // no-op replay
    const bookings = [...store.bookings];
    bookings[i] = next;
    return { value: { ...store, bookings }, out: next };
  });
}

/**
 * Find a paid, unspent booking this founder holds with this mentor, and spend
 * it — in one critical section, so the same payment cannot admit two meetings.
 *
 * This is what a paid session actually *is* at the moment somebody walks into
 * a room: not a status on a record somewhere, but a claim that gets consumed.
 * The gateway calls it from two places — the Experts feature's booking route,
 * and the instant-meeting route — and both of them are doors into the same
 * room, so both have to spend the same ticket.
 *
 * Returns the booking, or null if there is nothing paid for to spend.
 */
export async function claimPaidBooking(founderId, mentorId) {
  if (!founderId || !mentorId) return null;
  return mutate(BOOKINGS, FALLBACK, (store) => {
    const i = store.bookings.findIndex((b) =>
      b.founderId === founderId
      && b.mentorId === mentorId
      && b.paymentStatus === 'paid'
      && !b.consumedAt);
    if (i < 0) return { value: undefined, out: null };

    const claimed = {
      ...store.bookings[i],
      consumedAt: Date.now(),
      events: [...store.bookings[i].events, { at: Date.now(), what: 'admitted', detail: 'session opened' }],
    };
    const bookings = [...store.bookings];
    bookings[i] = claimed;
    return { value: { ...store, bookings }, out: claimed };
  });
}

/**
 * Give a claimed ticket back.
 *
 * `claimPaidBooking` spends the ticket BEFORE the request is forwarded,
 * because the alternative — forward first, charge after — is a session held
 * by somebody who has not paid. The cost of that ordering is this function:
 * when the thing the ticket was spent on is then refused upstream (the slot
 * went while the page was open, the feature did not like the body), the
 * founder has paid and has nothing, and nobody has told them.
 *
 * So a refusal puts it back. The booking becomes spendable again, and the
 * next attempt — a different slot, a minute later — finds it. Money is not
 * moved either way; a ticket is a claim on a session, and this is the claim
 * being un-made.
 *
 * Deliberately narrow: it only un-consumes, and only a booking that is still
 * paid. It cannot resurrect a refund and it cannot mint a session.
 */
export async function releasePaidBooking(bookingId, { reason = 'the request was refused' } = {}) {
  if (!bookingId) return null;
  return mutate(BOOKINGS, FALLBACK, (store) => {
    const i = store.bookings.findIndex((b) => b.id === bookingId);
    if (i < 0) return { value: undefined, out: null };
    const b = store.bookings[i];
    if (!b.consumedAt || b.paymentStatus !== 'paid') return { value: undefined, out: b };

    const released = {
      ...b,
      consumedAt: null,
      events: [...b.events, { at: Date.now(), what: 'released', detail: String(reason).slice(0, 160) }],
    };
    const bookings = [...store.bookings];
    bookings[i] = released;
    return { value: { ...store, bookings }, out: released };
  });
}

/**
 * Has this founder ever paid for a session with this mentor?
 *
 * Different question from `claimPaidBooking`, and deliberately so. That one
 * asks "is there a ticket to spend" and spends it: one payment, one meeting.
 * This one asks "are these two people known to each other on paying terms",
 * and answering it consumes nothing.
 *
 * It is what unlocks the conversation. Messaging is not a second thing to be
 * sold — it is the part of a session that happens before and after it, and
 * charging separately for the sentence "can we move it to Thursday" would be
 * absurd. So: pay for one session with a mentor and the thread with that
 * mentor stays open, for good.
 *
 * A refunded booking does not count. The session was undone, and with it the
 * relationship it bought. `partially_refunded` does count — that is a session
 * that happened and was partly given back, not one that never happened.
 */
export async function hasPaidSessionWith(founderId, mentorId) {
  if (!founderId || !mentorId) return false;
  const store = await readJson(BOOKINGS, FALLBACK);
  return store.bookings.some((b) =>
    b.founderId === founderId
    && b.mentorId === mentorId
    && (b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded'));
}

/* ═══════════════════════════════════════════════════════ payout details ══
   Where a mentor's 80% is sent.

   A store of its own rather than a field on the mentor registry record, and
   that separation is the point: the registry is what an ADMINISTRATOR reads
   and edits when they verify somebody, and what every mentor profile is
   rendered from. A bank account has no business in the same object as a
   headline and a bio, where one careless spread operator puts it on a public
   page.

   What is kept is the minimum a human needs to make a transfer: a UPI
   address, or an account number with an IFSC, plus the name on the account
   and optionally a PAN. Not a card, not a token — nothing here could be used
   to TAKE money, only to send it.

   Account numbers are stored in full because a payout needs one, and masked
   on the way out by `payoutDetails`, so a mentor can confirm WHICH account
   without the number going back onto a screen. */

const PAYOUTS = 'mentor_payouts';
const PAYOUT_FALLBACK = { mentors: {} };

const mask = (s) => {
  const v = String(s ?? '').replace(/\s+/g, '');
  return v.length > 4 ? `${'•'.repeat(Math.min(8, v.length - 4))}${v.slice(-4)}` : v;
};

/** What the mentor's own console may see: masked, never the raw number. */
export async function payoutDetails(mentorId) {
  const store = await readJson(PAYOUTS, PAYOUT_FALLBACK);
  const d = store.mentors?.[mentorId];
  if (!d) return { configured: false, method: null };
  return {
    configured: true,
    method: d.method,
    holderName: d.holderName ?? '',
    upiId: d.method === 'upi' ? d.upiId : null,
    accountMasked: d.method === 'bank' ? mask(d.accountNumber) : null,
    ifsc: d.method === 'bank' ? d.ifsc : null,
    bankName: d.bankName ?? '',
    panMasked: d.pan ? mask(d.pan) : null,
    updatedAt: d.updatedAt,
  };
}

/** The unmasked record. For an actual payout run — never returned over HTTP. */
export async function payoutSecret(mentorId) {
  const store = await readJson(PAYOUTS, PAYOUT_FALLBACK);
  return store.mentors?.[mentorId] ?? null;
}

/**
 * Save a mentor's payout details.
 *
 * Validated to the SHAPE of each thing rather than merely non-empty, because
 * the failure mode of a wrong IFSC is a transfer that bounces days later
 * with nobody obviously at fault. A UPI id that is not `name@handle`, and an
 * IFSC that is not four letters, a zero and six characters, are both refused
 * here — while the mentor is still looking at the form and can fix it.
 */
export async function savePayoutDetails(mentorId, input) {
  if (!mentorId) throw Object.assign(new Error('no mentor'), { code: 'NO_MENTOR' });
  const method = input?.method === 'bank' ? 'bank' : 'upi';
  const holderName = String(input?.holderName ?? '').trim().slice(0, 120);
  if (holderName.length < 2) {
    throw Object.assign(new Error('The name on the account is needed.'), { code: 'NO_HOLDER' });
  }

  const pan = String(input?.pan ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    throw Object.assign(new Error('That PAN does not look right — five letters, four digits, one letter.'), { code: 'BAD_PAN' });
  }

  const record = {
    method, holderName, pan,
    bankName: String(input?.bankName ?? '').trim().slice(0, 120),
    updatedAt: Date.now(),
  };

  if (method === 'upi') {
    const upiId = String(input?.upiId ?? '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,}@[a-z]{2,}$/.test(upiId)) {
      throw Object.assign(new Error('That does not look like a UPI id — they are of the form name@bank.'), { code: 'BAD_UPI' });
    }
    record.upiId = upiId;
  } else {
    const accountNumber = String(input?.accountNumber ?? '').replace(/\s+/g, '');
    const ifsc = String(input?.ifsc ?? '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^\d{6,20}$/.test(accountNumber)) {
      throw Object.assign(new Error('An account number is 6 to 20 digits.'), { code: 'BAD_ACCOUNT' });
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw Object.assign(new Error('That IFSC does not look right — four letters, a zero, then six characters.'), { code: 'BAD_IFSC' });
    }
    record.accountNumber = accountNumber;
    record.ifsc = ifsc;
  }

  await mutate(PAYOUTS, PAYOUT_FALLBACK, (store) => ({
    ...store,
    mentors: { ...store.mentors, [mentorId]: record },
  }));

  return payoutDetails(mentorId);
}

/** Platform earnings, for the admin console. */
export async function revenue() {
  const store = await readJson(BOOKINGS, FALLBACK);
  const paid = store.bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
  const sum = (f) => paid.reduce((t, b) => t + f(b), 0);
  return {
    bookings: paid.length,
    grossPaise: sum((b) => b.founderTotalPaise),
    platformPaise: sum((b) => b.platformFeePaise),
    mentorPaise: sum((b) => b.mentorPayoutPaise),
    refundedPaise: sum((b) => b.refundedPaise),
    payoutsDuePaise: store.bookings.filter((b) => b.payoutStatus === 'eligible').reduce((t, b) => t + b.mentorPayoutPaise, 0),
  };
}
