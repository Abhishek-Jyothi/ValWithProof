/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — deciding what a meeting was worth, and moving the money.

   THE RULE THIS FILE EXISTS TO ENFORCE:

       A FOUNDER'S MONEY IS NOT A MENTOR'S MONEY.

   A successful payment means one thing only — the platform received it. It
   does not mean anybody has earned it. The mentor earns it by turning up and
   delivering the hour, and until this file has established that from records
   the SERVER wrote, the money stays where it is.

   ── the two ends ────────────────────────────────────────────────────────

     delivered       mentor 80%, platform 20%
     mentor absent   mentor ₹0, platform ₹0, founder refunded in full

   The second is the one worth writing down, because it costs the platform
   money and a system that only remembers the first will quietly keep the fee
   on a meeting that never happened.

   ── where the money physically is, between those two ────────────────────

   At capture, the mentor's share is allocated to their Razorpay linked
   account as a transfer with `on_hold: true`. Razorpay holds it. The platform
   cannot spend it and the mentor cannot withdraw it. Releasing the hold sends
   it; reversing it brings it back. Neither happens until this file says so.

   If the mentor has no active linked account yet, nothing is allocated and
   the whole payment stays in the platform's balance — recorded as
   `holdMode: 'platform'`, so the difference is visible rather than assumed —
   and the transfer is created at release time instead.

   This is a marketplace split with a settlement hold on it. It is not an
   escrow arrangement and is deliberately never described as one, here or on
   any screen: escrow means something specific and regulated, and this is not
   it.

   ── what "delivered" is allowed to mean ─────────────────────────────────

   Not "the founder's browser said so". Not "the mentor pressed Complete".
   `verdict()` reads the meeting record — the one the presence heartbeat
   writes and neither participant can post into — and applies the rules in
   the price list. A mentor pressing Complete asks for that judgement to be
   made; it does not supply the answer.
   ───────────────────────────────────────────────────────────────────────── */

import * as experts from './experts.js';
import * as ledger from './ledger.js';
import { mutate } from './store.js';
import * as accounts from './payout-accounts.js';
import * as rzp from './razorpay.js';
import { pricing, formatInr } from './config.js';
import log from '../log.js';

/* ── where meetings come from ────────────────────────────────────────────
   server.js owns the meeting list; this module owns the money. Rather than
   import one into the other — which would be a cycle, and would put the
   meeting store behind the money layer — server.js hands in a lookup at
   boot. Absent it, `verdict` answers `unknown` and the sweep does nothing,
   which is the correct behaviour for a deploy where meetings live elsewhere. */

let findMeeting = () => null;

/** server.js calls this once, at boot. */
export function useMeetingSource(fn) {
  if (typeof fn === 'function') findMeeting = fn;
}

/* ── the line before which this layer does not have an opinion ───────────
   A booking made before automatic settlement existed has no meeting record
   the attendance rules can be applied to — the room may never have been
   opened in this product at all, because for most of this product's life it
   did not have to be. Judging those on the evidence available would read
   every one of them as "nobody turned up" and refund a pile of sessions that
   actually happened.

   So the first time this module runs against a store, it writes down when
   that was, and the sweep leaves anything older alone. An administrator can
   still settle one by hand — `force` on /api/expert/:id/complete — which is
   the right shape: a human deciding about a session from before the rules
   existed, with their name on the decision.

   Written once and never moved, so a restart or a redeploy does not reopen
   the question. */
const STATE = 'settlement_state';

let watermark = null;

export async function since() {
  if (watermark !== null) return watermark;
  watermark = await mutate(STATE, { since: null }, (store) => {
    if (store.since) return { value: undefined, out: store.since };
    const now = Date.now();
    return { value: { ...store, since: now }, out: now };
  });
  return watermark;
}

/** Test hook: forget the cached watermark. */
export function __resetWatermark() { watermark = null; }

/* ═══════════════════════════════════════════════ what actually happened ══ */

const presenceMs = (meeting, role) => {
  const a = meeting?.attendance?.[role];
  if (a) return Number(a.msPresent) || 0;
  /* A meeting written before attendance was recorded. `presence.at` is the
     moment that side last changed state and is the only evidence there is;
     treated as "they were here" rather than as a duration, because inventing
     a duration from it would be making up the number that decides a payout. */
  return meeting?.presence?.[role]?.at ? Number.POSITIVE_INFINITY : 0;
};

const everJoined = (meeting, role) =>
  Boolean(meeting?.attendance?.[role]?.firstAt) || Boolean(meeting?.presence?.[role]?.at);

/**
 * When this booking's hour was supposed to be over.
 *
 * The slot if there is one; otherwise the room's own clock. Instant meetings
 * have no slot at all — they are agreed and started in the same minute — so
 * for those the meeting record is the only calendar there is.
 */
export function endsAt(booking, meeting) {
  const mins = Number(booking?.sessionMins) || Number(meeting?.durationMin) || 30;
  if (meeting?.endedAt) return Number(meeting.endedAt);
  if (booking?.slot?.startsAt) return Number(booking.slot.startsAt) + mins * 60000;
  if (meeting?.startedAt) return Number(meeting.startedAt) + mins * 60000;
  if (meeting?.createdAt) return Number(meeting.createdAt) + mins * 60000;
  return 0;
}

/**
 * Judge one booking.
 *
 * Returns `{ outcome, reason, ready }`. `ready: false` means the answer is
 * not knowable yet — the hour has not finished, or there is no room record —
 * and the caller must do nothing rather than guess.
 *
 * Every input is server-written. Nothing a participant can POST reaches this
 * function.
 */
export async function verdict(booking, { now = Date.now(), meeting = undefined } = {}) {
  const p = await pricing();
  const rules = p.completion ?? {};
  const minPresence = (Number(rules.minPresenceSec) || 0) * 1000;
  const minDuration = (Number(rules.minDurationSec) || 0) * 1000;
  const settleAfter = (Number(rules.settleAfterMinutes) || 0) * 60000;

  const room = meeting === undefined ? findMeeting(booking.id) : meeting;

  /* No room was ever opened. Once the hour and the grace period have gone by,
     that is an answer: neither side got into a meeting, and the founder is
     made whole. Before that it is simply too early. */
  if (!room) {
    const due = booking?.slot?.startsAt
      ? Number(booking.slot.startsAt) + (Number(booking.sessionMins) || 30) * 60000 + settleAfter
      : 0;
    if (!due || now < due) return { outcome: null, ready: false, reason: 'no meeting room yet' };
    return { outcome: 'both_no_show', ready: true, reason: 'no meeting room was ever opened' };
  }

  const finished = Boolean(room.endedAt) || room.status === 'done';
  const over = endsAt(booking, room);
  if (!finished && (!over || now < over + settleAfter)) {
    return { outcome: null, ready: false, reason: 'the meeting has not finished yet' };
  }

  const mentorHere  = everJoined(room, 'mentor');
  const founderHere = everJoined(room, 'founder');
  const mentorEnough  = presenceMs(room, 'mentor')  >= minPresence;
  const founderEnough = presenceMs(room, 'founder') >= minPresence;

  if (!mentorHere && !founderHere) return { outcome: 'both_no_show', ready: true, reason: 'neither side joined the room' };
  if (!mentorHere)  return { outcome: 'mentor_no_show',  ready: true, reason: 'the mentor never joined the room' };

  /* ── on time, or not at all (Sept 2026) ─────────────────────────────────
     A mentor is paid for attending the meeting AT THE SCHEDULED TIME. A
     booked slot has a start; a mentor whose first arrival in the room is
     more than `graceMinutes` after it did not attend the session the founder
     paid for, and is treated exactly like one who never came: mentor ₹0,
     platform ₹0, founder refunded in full. Read from the attendance log the
     presence heartbeat writes — nothing either side can post. Instant
     meetings have no slot and are unaffected. */
  const graceMs = (Number(rules.graceMinutes) || 0) * 60000;
  const scheduledAt = Number(booking?.slot?.startsAt) || 0;
  const mentorFirst = Number(room?.attendance?.mentor?.firstAt) || 0;
  if (graceMs && scheduledAt && mentorFirst && mentorFirst > scheduledAt + graceMs) {
    const late = Math.round((mentorFirst - scheduledAt) / 60000);
    return {
      outcome: 'mentor_no_show',
      ready: true,
      reason: `the mentor joined ${late} minutes after the scheduled start (allowed: ${Math.round(graceMs / 60000)})`,
    };
  }
  if (!founderHere) return { outcome: 'founder_no_show', ready: true, reason: 'the founder never joined the room' };

  /* Both arrived. The remaining questions are about whether a meeting
     actually took place, and a short one is a technical failure rather than
     anybody's fault — refunded, and the platform keeps nothing. */
  const started = Number(room.startedAt) || 0;
  const ended = Number(room.endedAt) || now;
  const lasted = started ? ended - started : 0;

  if (!started) return { outcome: 'technical_failure', ready: true, reason: 'the room was never opened for the call' };
  if (lasted < minDuration) return { outcome: 'technical_failure', ready: true, reason: `the call lasted ${Math.round(lasted / 1000)}s` };
  if (!mentorEnough || !founderEnough) {
    return {
      outcome: 'technical_failure',
      ready: true,
      reason: `${!mentorEnough ? 'the mentor' : 'the founder'} was only in the room briefly`,
    };
  }

  return { outcome: 'completed', ready: true, reason: `both sides met for ${Math.round(lasted / 60000)} minutes` };
}

/* ══════════════════════════════════════════════════ money at capture ══ */

/**
 * A payment has been captured. Open the ledger rows and put the mentor's
 * share on hold.
 *
 * Called from the one place a booking becomes paid. Everything here is
 * idempotent, because a webhook retry, the browser's confirmation and the
 * reconciliation route can all arrive for one payment.
 *
 * A failure to create the transfer is NOT a failure to take the payment. The
 * founder has paid, the booking is confirmed, and the mentor's share simply
 * stays in the platform's balance until release time. Recorded as such, and
 * never allowed to unwind the capture.
 */
export async function onPaymentCaptured(booking, { paymentId = null, method = null } = {}) {
  if (!booking?.id) return null;

  await ledger.openPayment({
    bookingId: booking.id,
    founderId: booking.founderId,
    mentorId: booking.mentorId,
    orderId: booking.providerOrderId,
    amountPaise: booking.founderTotalPaise,
    currency: booking.currency ?? 'INR',
  }).catch((err) => log.warn(`  [LEDGER] could not open the payment row for ${booking.id} — ${err.message}`));

  await ledger.setPaymentStatus(booking.id, {
    status: 'CAPTURED',
    paymentId: paymentId ?? booking.providerPaymentId,
    method,
    amountPaise: booking.founderTotalPaise,
  }).catch((err) => log.warn(`  [LEDGER] could not mark ${booking.id} captured — ${err.message}`));

  const { row: payout, created } = await ledger.openPayout({
    bookingId: booking.id,
    mentorId: booking.mentorId,
    grossPaise: booking.founderTotalPaise,
    mentorPaise: booking.mentorPayoutPaise,
    platformFeePaise: booking.platformFeePaise,
    holdMode: 'platform',
  });

  await ledger.audit('payment.captured', {
    bookingId: booking.id, actor: 'provider',
    amountPaise: booking.founderTotalPaise,
    detail: `${formatInr(booking.mentorPayoutPaise)} to the mentor on delivery, ${formatInr(booking.platformFeePaise)} platform fee`,
  });
  await ledger.audit('booking.confirmed', { bookingId: booking.id, actor: 'system', detail: `mentor ${booking.mentorId}` });

  /* Allocate the mentor's share and hold it — only if we already have a
     transfer for this payment (a retry) or the mentor is cleared to receive
     one. Otherwise the money stays with the platform and is transferred at
     release time instead. */
  if (created || !payout.razorpayTransferId) {
    await holdMentorShare(booking, paymentId ?? booking.providerPaymentId).catch((err) => {
      log.warn(`  [PAYOUT] could not hold the mentor's share for ${booking.id} — ${err.message}`);
    });
  }

  return ledger.payoutFor(booking.id);
}

/**
 * Put the mentor's 80% on hold at Razorpay.
 *
 * Idempotent against the PROVIDER, not merely against our own store: before
 * creating anything it asks Razorpay what transfers this payment already has.
 * A process that crashed after the POST and before the write would otherwise
 * make a second transfer on the retry, and that one is real money.
 */
async function holdMentorShare(booking, paymentId) {
  if (!paymentId || !rzp.routeEnabled()) return null;

  /* Manual payouts: nothing is allocated anywhere. The founder's whole
     payment sits in the platform's balance and the mentor's share is a debt
     recorded in the ledger rather than money parked at the provider — which
     is exactly what `holdMode: 'platform'` on the payout row already means,
     so there is nothing extra to write here. See config.js PAYOUT_MODE. */
  if ((await pricing()).payoutMode === 'manual') return null;

  const account = await accounts.accountFor(booking.mentorId);
  if (!accounts.canReceive(account)) {
    await ledger.audit('payout.deferred', {
      bookingId: booking.id, actor: 'system', amountPaise: booking.mentorPayoutPaise,
      detail: `the mentor's payout account is ${account?.state ?? 'NOT_STARTED'} — held in the platform balance`,
    });
    return null;
  }

  const already = await rzp.transfersForPayment(paymentId);
  const mine = already.find((t) => t.recipient === account.linkedAccountId);
  if (mine) {
    await ledger.setPayoutStatus(booking.id, { status: 'PENDING', transferId: mine.id, holdMode: 'route', detail: 'transfer already existed at the provider' });
    return mine;
  }

  const transfer = await rzp.createTransferFromPayment({
    paymentId,
    accountId: account.linkedAccountId,
    amountPaise: booking.mentorPayoutPaise,
    onHold: true,
    notes: { bookingId: booking.id, mentorId: booking.mentorId, platform: 'valwithproof' },
  });

  if (transfer?.id) {
    await ledger.setPayoutStatus(booking.id, { status: 'PENDING', transferId: transfer.id, holdMode: 'route', detail: 'held until the session is delivered' });
    await experts.markPayoutState(booking.id, { status: 'pending', transferId: transfer.id, detail: 'held at the provider' }).catch(() => {});
    await ledger.audit('payout.held', { bookingId: booking.id, actor: 'system', amountPaise: booking.mentorPayoutPaise, detail: transfer.id });
  }
  return transfer;
}

/* ══════════════════════════════════════════════════════ the settlement ══ */

/**
 * Decide a booking and act on the decision.
 *
 * The single entry point. A route, the sweep and an administrator all come
 * through here, and none of them may pass an amount or a percentage — only
 * an outcome, which is then checked against the price list's table.
 *
 * `force` lets an administrator settle an outcome the evidence does not
 * support (a meeting that happened outside the product, a dispute resolved by
 * hand). It is recorded as such in the audit trail, with who did it.
 */
export async function settle(bookingId, { outcome = null, by = 'system', force = false, reason = '' } = {}) {
  const booking = await experts.getBooking(bookingId);
  if (!booking) return { ok: false, reason: 'unknown booking' };

  if (booking.paymentStatus !== 'paid' && booking.paymentStatus !== 'partially_refunded') {
    return { ok: false, reason: 'this booking was never paid for' };
  }

  /* Already judged — return where it got to rather than judging it again. */
  if (booking.outcome) {
    return { ok: true, already: true, outcome: booking.outcome, booking, payout: await ledger.payoutFor(bookingId) };
  }

  let chosen = outcome;
  let why = reason;
  if (!chosen || !force) {
    const v = await verdict(booking);
    if (!v.ready && !force) return { ok: false, pending: true, reason: v.reason };
    /* A caller's outcome is a request, not an answer. Without `force`, the
       server's own verdict wins — which is what stops "meeting_completed:
       true" from a browser meaning anything at all. */
    chosen = v.outcome ?? chosen;
    why = why || v.reason;
  }
  if (!chosen) return { ok: false, reason: 'no outcome could be established' };

  const next = await experts.markOutcome(bookingId, { outcome: chosen, detail: why, by });
  await ledger.audit(chosen === 'completed' ? 'meeting.completed' : `meeting.${chosen}`, {
    bookingId, actor: by, detail: `${why}${force ? ' (forced by an administrator)' : ''}`,
  });

  const p = await pricing();
  const policy = p.outcomes?.[chosen] ?? {};

  /* Money out to the founder first, money on to the mentor second. The order
     matters: a refund reverses the held transfer, and doing it the other way
     round would race a release against a reversal. */
  let refund = null;
  if (Number(policy.refundPct) > 0) {
    refund = await refundOutcome(next, { outcome: chosen, by });
  }

  let payout = null;
  if (policy.payMentor) {
    payout = { deferred: true, eligibleAt: next.payoutEligibleAt };
    /* Released by the clock, not here — `payoutHoldHours` is the dispute
       window and setting it to 0 is how a deployment opts out of one. */
    if ((p.payoutHoldHours ?? 0) <= 0) payout = await releaseToMentor(bookingId, { by });
  } else {
    await withholdPayout(bookingId, { reason: why });
  }

  return { ok: true, outcome: chosen, reason: why, booking: await experts.getBooking(bookingId), refund, payout };
}

/* ═══════════════════════════════════════════════════════════ the payout ══ */

/**
 * Send the mentor their share.
 *
 * Claimed before anything is attempted, so exactly one caller ever gets past
 * the first line. A retry that arrives while the first attempt is in flight
 * is told "already in flight" and returns; a retry that arrives after it
 * succeeded is told "already paid".
 */
export async function releaseToMentor(bookingId, { by = 'system' } = {}) {
  const booking = await experts.getBooking(bookingId);
  if (!booking) return { ok: false, reason: 'unknown booking' };

  const p = await pricing();
  const policy = p.outcomes?.[booking.outcome] ?? {};
  /* A booking from before outcomes existed falls back to the rule that was in
     force when it was made: a completed session is payable. Without this an
     administrator could not release a payout on anything older than this
     layer, which would strand real money owed to real mentors. */
  const payable = booking.outcome ? Boolean(policy.payMentor) : booking.sessionStatus === 'completed';
  if (!payable) return { ok: false, reason: 'this booking owes the mentor nothing' };

  /* Never pay out of a payment that has gone back. Checked against the
     ledger's own refund rows rather than the booking's summary, because the
     rows are what a refund in flight is written into. */
  const refunds = await ledger.refundsFor(bookingId);
  if (refunds.some((r) => ['PENDING', 'PROCESSING', 'COMPLETED'].includes(r.status))) {
    return { ok: false, reason: 'a refund exists for this booking' };
  }
  if (booking.payoutEligibleAt && booking.payoutEligibleAt > Date.now()) {
    return { ok: false, reason: 'the payout hold window has not elapsed', eligibleAt: booking.payoutEligibleAt };
  }

  /* A booking paid before the ledger existed has no payout row. Opened here
     rather than refused, so the first release is also the first record. */
  await ledger.openPayout({
    bookingId,
    mentorId: booking.mentorId,
    grossPaise: booking.founderTotalPaise,
    mentorPaise: booking.mentorPayoutPaise,
    platformFeePaise: booking.platformFeePaise,
    holdMode: 'platform',
  }).catch(() => { /* it exists, which is the normal case */ });

  /* ── manual payouts: "release" means "it is now owed" ──────────────────
     There is no transfer to make from here, because the money moves when a
     person moves it. What this call does instead is the honest half of the
     same act: it puts the payout into ELIGIBLE — owed, cleared, nothing
     standing in its way — and stamps the date by which the platform said it
     would have paid.

     Deliberately NOT claimed. `claimPayout` exists to guarantee that exactly
     one caller ever gets to move money, and taking that permit here would
     park the row in PROCESSING with nothing in flight: a payout that looks
     like it is being sent, for ever, because the thing that would finish it
     is a human being who has not opened their laptop. The permit is taken by
     the route that records the hand transfer.

     Idempotent by construction: ELIGIBLE → ELIGIBLE is a no-op in
     setPayoutStatus, and markDue refuses to move a deadline it already set. */
  if (p.payoutMode === 'manual') {
    const dueAt = Date.now() + Math.max(0, Number(p.payoutDueHours) || 0) * 3600_000;
    await ledger.setPayoutStatus(bookingId, {
      status: 'ELIGIBLE', holdMode: 'platform',
      detail: `payable by hand · due ${new Date(dueAt).toISOString()}`,
    }).catch(() => {});
    await ledger.markDue(bookingId, dueAt);
    await experts.markPayoutState(bookingId, { status: 'eligible', detail: 'payable — the platform pays this by hand' }).catch(() => {});
    await ledger.audit('payout.due', {
      bookingId, actor: by, amountPaise: booking.mentorPayoutPaise,
      detail: `manual payout · due ${new Date(dueAt).toISOString()}`,
    });
    const row = await ledger.payoutFor(bookingId);
    log.info(`  [PAYOUT] owed · booking ${bookingId} · ${formatInr(booking.mentorPayoutPaise)}`
      + ` to mentor ${booking.mentorId} · due ${new Date(dueAt).toISOString()}`);
    return { ok: true, manual: true, due: true, payout: row };
  }

  const claim = await ledger.claimPayout(bookingId, { by });
  if (!claim.claimed) return { ok: false, reason: claim.reason, payout: claim.row };

  await ledger.audit('payout.initiated', {
    bookingId, actor: by, amountPaise: booking.mentorPayoutPaise,
    detail: claim.row.holdMode === 'route' ? `releasing transfer ${claim.row.razorpayTransferId}` : 'creating a transfer',
  });

  try {
    let transfer = null;

    if (!rzp.routeEnabled()) {
      /* Simulated. The lifecycle runs end to end and nothing moves. */
      await ledger.setPayoutStatus(bookingId, { status: 'PAID', detail: 'simulated — no Razorpay keys configured' });
    } else if (claim.row.razorpayTransferId) {
      transfer = await rzp.releaseTransfer(claim.row.razorpayTransferId);
      const settled = transfer?.status === 'processed';
      await ledger.setPayoutStatus(bookingId, {
        status: settled ? 'PAID' : 'PROCESSING',
        transferId: claim.row.razorpayTransferId,
        detail: settled ? 'released and settled' : 'released — settling on the provider’s schedule',
      });
    } else {
      const account = await accounts.accountFor(booking.mentorId);
      if (!accounts.canReceive(account)) {
        await ledger.releasePayout(bookingId, { to: 'ELIGIBLE', error: `the mentor's payout account is ${account?.state ?? 'NOT_STARTED'}` });
        return { ok: false, reason: 'the mentor has not finished setting up their payout account', state: account?.state ?? 'NOT_STARTED' };
      }
      /* No held transfer: the mentor was not cleared when the payment landed.
         Create it now, unheld. From the payment when Razorpay will still
         split it, and from the platform balance when it will not. */
      try {
        transfer = await rzp.createTransferFromPayment({
          paymentId: booking.providerPaymentId,
          accountId: account.linkedAccountId,
          amountPaise: booking.mentorPayoutPaise,
          onHold: false,
          notes: { bookingId, mentorId: booking.mentorId, platform: 'valwithproof' },
        });
      } catch (err) {
        log.warn(`  [PAYOUT] splitting the payment failed for ${bookingId} (${err.message}) — falling back to a direct transfer`);
        transfer = await rzp.createDirectTransfer({
          accountId: account.linkedAccountId,
          amountPaise: booking.mentorPayoutPaise,
          notes: { bookingId, mentorId: booking.mentorId, platform: 'valwithproof' },
        });
      }
      await ledger.setPayoutStatus(bookingId, {
        status: transfer?.status === 'processed' ? 'PAID' : 'PROCESSING',
        transferId: transfer?.id ?? null,
        holdMode: 'route',
        detail: transfer?.id ?? 'transfer created',
      });
    }

    const row = await ledger.payoutFor(bookingId);
    if (row.status === 'PAID') {
      await experts.markPayoutState(bookingId, { status: 'paid', transferId: row.razorpayTransferId, detail: 'released to the mentor' }).catch(() => {});
      await ledger.audit('payout.completed', { bookingId, actor: by, amountPaise: row.mentorPaise, detail: row.razorpayTransferId ?? 'simulated' });
    } else {
      await experts.markPayoutState(bookingId, { status: 'processing', transferId: row.razorpayTransferId }).catch(() => {});
    }
    log.info(`  [PAYOUT] ${row.status.toLowerCase()} · booking ${bookingId} · ${formatInr(row.mentorPaise)} to mentor ${booking.mentorId}`);
    return { ok: true, payout: row, transfer };
  } catch (err) {
    await ledger.setPayoutStatus(bookingId, { status: 'FAILED', error: err.message }).catch(() => {});
    await experts.markPayoutState(bookingId, { status: 'failed', error: err.message }).catch(() => {});
    await ledger.audit('payout.failed', { bookingId, actor: by, amountPaise: booking.mentorPayoutPaise, detail: err.message });
    log.error(`  [PAYOUT] failed · booking ${bookingId} — ${err.message}`);
    return { ok: false, reason: err.message, failed: true };
  }
}

/** Nobody is owed anything here. Recorded rather than left pending. */
async function withholdPayout(bookingId, { reason = '' } = {}) {
  const row = await ledger.payoutFor(bookingId);
  if (!row) return null;
  if (['PAID', 'REVERSED'].includes(row.status)) return row;
  return ledger.setPayoutStatus(bookingId, { status: 'REVERSED', detail: reason || 'the session was not delivered' })
    .catch((err) => log.warn(`  [PAYOUT] could not withhold ${bookingId} — ${err.message}`));
}

/* ═══════════════════════════════════════════════════════════ the refund ══ */

/**
 * Send money back for a settled outcome.
 *
 * The amount comes from the outcome table and the booking's own snapshot. No
 * caller names a figure.
 */
export async function refundOutcome(booking, { outcome, by = 'system' } = {}) {
  const p = await pricing();
  const policy = p.outcomes?.[outcome] ?? {};
  const pct = Math.min(100, Math.max(0, Number(policy.refundPct) || 0));
  if (!pct) return null;

  /* 100% means everything the founder paid, platform fee included — that is
     what "the platform keeps nothing" is. A partial refund is a percentage of
     the whole, and whether the fee survives it is `keepPlatformFee`. */
  const base = pct >= 100 || !policy.keepPlatformFee
    ? booking.founderTotalPaise
    : (booking.mentorPayoutPaise ?? booking.founderTotalPaise);
  const amountPaise = Math.round((base * pct) / 100);
  if (amountPaise <= 0) return null;

  return sendRefund(booking, {
    amountPaise,
    reason: outcome,
    policy: { pct, keepPlatformFee: Boolean(policy.keepPlatformFee) },
    by,
  });
}

/**
 * Actually refund — the only function in the product that does.
 *
 * Claimed first, exactly like a payout, so a webhook retry, a second sweep
 * and an administrator's button cannot each send one. The claim is keyed on
 * booking AND reason, so two different reasons to refund the same booking are
 * two refunds and two deliveries of one reason are one.
 *
 * Reverses the mentor's held transfer in the same call when there is one:
 * `reverse_all` is what makes "mentor ₹0, platform ₹0, founder everything"
 * a single atomic instruction at the provider rather than three of ours.
 */
export async function sendRefund(booking, { amountPaise, reason, policy = null, by = 'system' }) {
  if (!booking?.id) return null;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) return null;

  const payout = await ledger.payoutFor(booking.id);
  if (payout?.status === 'PAID') {
    /* The mentor already has it. Refusing here rather than refunding is
       deliberate: paying the founder back out of the platform's own pocket
       while the mentor keeps their share is a decision a person should make,
       not a sweep. Surfaced as an exception in the admin console. */
    await ledger.flagReversalNeeded(booking.id,
      `${reason}: ${amountPaise} paise is owed back but the mentor has already been paid`).catch(() => {});
    await ledger.audit('refund.blocked', {
      bookingId: booking.id, actor: by, amountPaise,
      detail: 'the mentor has already been paid — a reversal has to be authorised by an administrator',
    });
    return { ok: false, reason: 'the mentor has already been paid for this session', needsReversal: true };
  }

  const { row } = await ledger.openRefund({
    bookingId: booking.id,
    paymentId: booking.providerPaymentId,
    amountPaise,
    reason,
    policy,
  });

  const claim = await ledger.claimRefund(row.key, { by });
  if (!claim.claimed) return { ok: claim.row?.status === 'COMPLETED', reason: claim.reason, refund: claim.row };

  await ledger.audit('refund.initiated', { bookingId: booking.id, actor: by, amountPaise, detail: reason });

  try {
    if (!rzp.isLive() || !booking.providerPaymentId) {
      /* Simulated, or a booking that was never charged at the provider. The
         ledger records what the policy owes and says plainly that nothing
         left Razorpay. */
      await ledger.setRefundStatus(row.key, { status: 'COMPLETED', detail: 'simulated — no money moved' });
    } else {
      const reverseTransfers = Boolean(payout?.razorpayTransferId) && payout.status !== 'REVERSED';
      const refund = await rzp.createRefund({
        paymentId: booking.providerPaymentId,
        amountPaise,
        notes: { bookingId: booking.id, reason: String(reason).slice(0, 200), platform: 'valwithproof' },
        reverseTransfers,
      });
      await ledger.setRefundStatus(row.key, {
        /* Razorpay queues most refunds. 'processed' is settled; anything else
           is accepted and on its way, and refund.processed confirms it. */
        status: refund?.status === 'processed' ? 'COMPLETED' : 'PROCESSING',
        refundId: refund?.id ?? null,
        detail: refund?.status ?? 'accepted',
      });
      if (reverseTransfers) {
        await ledger.setPayoutStatus(booking.id, { status: 'REVERSED', detail: `reversed with refund ${refund?.id ?? ''}` }).catch(() => {});
        await ledger.audit('transfer.reversed', { bookingId: booking.id, actor: by, amountPaise: payout.mentorPaise, detail: payout.razorpayTransferId });
      }
    }

    /* The booking's own summary, so a founder's receipt and a mentor's
       earnings page agree with the ledger without either of them reading it. */
    const final = await ledger.refundsFor(booking.id);
    const settled = final.filter((r) => r.status === 'COMPLETED').reduce((t, r) => t + r.amountPaise, 0);
    await ledger.addRefunded(booking.id, settled);
    const current = final.find((r) => r.key === row.key);
    await experts.recordRefund(booking.id, {
      refundId: current?.razorpayRefundId ?? null,
      amountPaise,
      status: current?.status === 'COMPLETED' ? 'processed' : 'pending',
    }).catch((err) => log.warn(`  [REFUND] could not stamp booking ${booking.id} — ${err.message}`));

    if (current?.status === 'COMPLETED') {
      await ledger.audit('refund.completed', { bookingId: booking.id, actor: by, amountPaise, detail: current.razorpayRefundId ?? 'simulated' });
    }
    log.info(`  [REFUND] ${current?.status?.toLowerCase() ?? 'sent'} · booking ${booking.id} · ${formatInr(amountPaise)} · ${reason}`);
    return { ok: true, refund: current ?? row };
  } catch (err) {
    await ledger.setRefundStatus(row.key, { status: 'FAILED', error: err.message }).catch(() => {});
    await ledger.audit('refund.failed', { bookingId: booking.id, actor: by, amountPaise, detail: err.message });
    log.error(`  [REFUND] failed · booking ${booking.id} — ${err.message}`);
    return { ok: false, reason: err.message, failed: true };
  }
}

/**
 * Take back money the mentor has already been paid.
 *
 * THE EXPLICIT REVERSAL, and the only way `MENTOR_PAID` ever becomes anything
 * else. Nothing automatic reaches this function: not the sweep, not a webhook,
 * not a cancellation. An administrator asks for it, by name, on one booking,
 * and it is recorded with their name on it.
 *
 * That is deliberate. A settled payout is money in somebody's bank account,
 * and clawing it back on a rule is how a mentor discovers they have been
 * overdrawn by a product they trusted. It is a decision, so a person makes it.
 *
 * Clears `needsReversal`, which is what took the booking off the admin
 * console's exception list.
 */
export async function reversePayout(bookingId, { by = 'system', reason = '' } = {}) {
  const [booking, payout] = await Promise.all([experts.getBooking(bookingId), ledger.payoutFor(bookingId)]);
  if (!booking) return { ok: false, reason: 'unknown booking' };
  if (!payout) return { ok: false, reason: 'there is no payout for this booking' };
  if (payout.status === 'REVERSED') return { ok: true, already: true, payout };
  if (payout.status !== 'PAID') return { ok: false, reason: `the payout is ${payout.status}, not PAID` };

  try {
    let reversal = null;
    if (rzp.routeEnabled() && payout.razorpayTransferId) {
      reversal = await rzp.reverseTransfer(payout.razorpayTransferId, {
        notes: { bookingId, reason: String(reason).slice(0, 200), platform: 'valwithproof' },
      });
    }
    const row = await ledger.setPayoutStatus(bookingId, {
      status: 'REVERSED',
      reversalId: reversal?.id ?? null,
      detail: reason || 'reversed by an administrator',
    });
    await ledger.clearReversalFlag(bookingId).catch(() => {});
    await experts.markPayoutState(bookingId, { status: 'reversed', reversalId: reversal?.id ?? null, detail: reason })
      .catch(() => {});
    await ledger.audit('transfer.reversed', {
      bookingId, actor: by, amountPaise: payout.mentorPaise,
      detail: reversal?.id ?? reason ?? 'reversed by hand',
    });
    log.info(`  [PAYOUT] reversed · booking ${bookingId} · ${formatInr(payout.mentorPaise)} · by ${by}`);
    return { ok: true, payout: row, reversal };
  } catch (err) {
    await ledger.audit('transfer.reversal_failed', { bookingId, actor: by, amountPaise: payout.mentorPaise, detail: err.message });
    log.error(`  [PAYOUT] reversal failed · booking ${bookingId} — ${err.message}`);
    return { ok: false, reason: err.message, failed: true };
  }
}

/**
 * An administrator sending money back outside the outcome table.
 *
 * A goodwill refund, a dispute settled by hand, a session that went wrong in a
 * way no rule anticipated. The amount is clamped to what the founder actually
 * paid minus what has already come back — an administrator can decide to
 * refund, and cannot decide to refund more than exists.
 */
export async function refundByHand(bookingId, { amountPaise = null, reason = 'goodwill', by = 'admin' } = {}) {
  const booking = await experts.getBooking(bookingId);
  if (!booking) return { ok: false, reason: 'unknown booking' };
  if (booking.paymentStatus === 'draft' || booking.paymentStatus === 'payment_cancelled') {
    return { ok: false, reason: 'this booking was never paid for' };
  }

  const already = (await ledger.refundsFor(bookingId))
    .filter((r) => ['PENDING', 'PROCESSING', 'COMPLETED'].includes(r.status))
    .reduce((t, r) => t + r.amountPaise, 0);
  const room = booking.founderTotalPaise - already;
  if (room <= 0) return { ok: false, reason: 'this booking has already been refunded in full' };

  const want = Number.isFinite(Number(amountPaise)) && Number(amountPaise) > 0
    ? Math.min(Math.round(Number(amountPaise)), room)
    : room;

  return sendRefund(booking, {
    amountPaise: want,
    /* Keyed by the administrator's reason, so two different decisions are two
       refunds and two clicks on one decision are one. */
    reason: `admin:${String(reason).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'goodwill'}`,
    policy: { via: 'administrator', by },
    by,
  });
}

/* ═════════════════════════════════════════════════════ reconciliation ══ */

/**
 * Ask the provider where a stuck payout or refund actually got to.
 *
 * The counterpart to the payment reconciliation route: webhooks are not
 * guaranteed, and a transfer released or a refund sent while the endpoint was
 * misconfigured leaves a row saying PROCESSING forever.
 */
export async function reconcile(bookingId) {
  const [payout, refunds] = await Promise.all([ledger.payoutFor(bookingId), ledger.refundsFor(bookingId)]);
  const out = { payout: null, refunds: [] };

  if (payout?.status === 'PROCESSING' && payout.razorpayTransferId && rzp.routeEnabled()) {
    const t = await rzp.fetchTransfer(payout.razorpayTransferId);
    if (t?.status === 'processed') {
      out.payout = await ledger.setPayoutStatus(bookingId, { status: 'PAID', detail: 'confirmed by the provider' });
      await experts.markPayoutState(bookingId, { status: 'paid', transferId: payout.razorpayTransferId }).catch(() => {});
      await ledger.audit('payout.completed', { bookingId, actor: 'reconcile', amountPaise: payout.mentorPaise, detail: payout.razorpayTransferId });
    } else if (t?.status === 'failed') {
      out.payout = await ledger.setPayoutStatus(bookingId, { status: 'FAILED', error: t?.error?.description ?? 'the transfer failed' });
    } else if (t?.status === 'reversed') {
      out.payout = await ledger.setPayoutStatus(bookingId, { status: 'REVERSED', detail: 'reversed at the provider' });
    }
  }

  for (const r of refunds) {
    if (r.status !== 'PROCESSING' || !r.razorpayRefundId || !rzp.isLive()) continue;
    const fresh = await rzp.fetchRefund(r.razorpayRefundId);
    if (fresh?.status === 'processed') {
      out.refunds.push(await ledger.setRefundStatus(r.key, { status: 'COMPLETED', detail: 'confirmed by the provider' }));
      await ledger.audit('refund.completed', { bookingId, actor: 'reconcile', amountPaise: r.amountPaise, detail: r.razorpayRefundId });
    } else if (fresh?.status === 'failed') {
      out.refunds.push(await ledger.setRefundStatus(r.key, { status: 'FAILED', error: 'the refund failed at the provider' }));
    }
  }
  return out;
}

/* ═════════════════════════════════════════════════════════════ the sweep ══
   A minute at a time, the world is re-read and anything that has become
   decidable is decided.

   A sweep rather than a timer per meeting, for the same reasons reminders.js
   gives: a timer does not survive a restart, does not know about a booking
   made after it was set, and fires for meetings that were cancelled in
   between. This reads what is actually true now.

   Three things it does, in order:

     1. judge every paid booking whose hour has finished and which has no
        outcome yet — this is where a mentor no-show becomes a refund without
        anybody having to complain;
     2. release payouts whose hold window has elapsed;
     3. chase anything left PROCESSING at the provider.
   ══════════════════════════════════════════════════════════════════════ */

let timer = null;

export async function sweep({ now = Date.now() } = {}) {
  const summary = { judged: 0, paid: 0, reconciled: 0, errors: 0, skippedLegacy: 0 };

  let bookings;
  let from;
  try {
    [bookings, from] = await Promise.all([experts.allBookings(), since()]);
  } catch { return summary; }

  for (const b of bookings) {
    if (b.paymentStatus !== 'paid' && b.paymentStatus !== 'partially_refunded') continue;
    /* Older than this layer. See `since()`. */
    if (!b.outcome && Number(b.createdAt) < from) { summary.skippedLegacy++; continue; }

    try {
      if (!b.outcome) {
        const v = await verdict(b, { now });
        if (v.ready && v.outcome) {
          await settle(b.id, { by: 'sweep' });
          summary.judged++;
          continue;
        }
      }
    } catch (err) {
      summary.errors++;
      log.warn(`  [SETTLE] could not judge ${b.id} — ${err.message}`);
    }
  }

  /* Time is what releases money, not a button. `refreshPayouts` moves the
     booking's own status; the ledger row is what actually gets claimed. */
  try { await experts.refreshPayouts(); } catch { /* not fatal */ }

  for (const b of await experts.allBookings()) {
    if (b.payoutStatus !== 'eligible') continue;
    try {
      const out = await releaseToMentor(b.id, { by: 'sweep' });
      if (out.ok) summary.paid++;
    } catch (err) {
      summary.errors++;
      log.warn(`  [PAYOUT] sweep could not release ${b.id} — ${err.message}`);
    }
  }

  for (const row of await ledger.payouts()) {
    if (row.status !== 'PROCESSING') continue;
    try { await reconcile(row.bookingId); summary.reconciled++; } catch { summary.errors++; }
  }

  return summary;
}

const SWEEP_MS = Number(process.env.VWP_SETTLE_SWEEP_MS || 60_000);

export function startSettlement() {
  if (timer) return;
  timer = setInterval(() => {
    sweep().catch((err) => log.warn(`  [SETTLE] sweep failed — ${err.message}`));
  }, SWEEP_MS);
  timer.unref?.();
  log.info(`  Settlement sweep every ${Math.round(SWEEP_MS / 1000)}s — outcomes, payouts and refunds.`);
}

export function stopSettlement() {
  if (timer) clearInterval(timer);
  timer = null;
}
