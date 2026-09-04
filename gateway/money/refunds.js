/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — sending money back.

   One function, and it exists because the product now has three doors that
   all have to do the same thing:

     • a founder or mentor cancels a session          (money/routes.js)
     • a mentor declines a request                    (server.js)
     • a founder rejects the time a mentor proposed   (server.js)

   Until the last two existed, the decide-and-send pair lived inline in the
   cancel route and that was fine. Copied into three places it would not stay
   fine for long: `cancelBooking` writes what is owed into the ledger, and a
   caller that forgets the second half leaves a booking whose own history
   says "refunded ₹1,200" while Razorpay has returned nothing. That is the
   worst shape a money bug takes, because both records are internally
   consistent and only the founder's bank knows.

   So: deciding and sending are one call, and there is no way to do the first
   without the second.

   ── why the money is captured and then returned ──────────────────────────

   The obvious alternative is to authorise the payment and capture it only
   when the mentor accepts — then a decline voids a hold and no money ever
   moves. Razorpay does support manual capture. It is still the wrong choice
   here, for three reasons, and this comment is where that decision is
   written down rather than rediscovered:

     1. UPI, which is how most of this product's founders will pay, has no
        meaningful authorise-and-hold. The mandate flows that come closest
        are a different product with their own onboarding.
     2. An authorised payment that is not captured within five days is
        refunded automatically by Razorpay. A mentor who takes a week to
        answer would have the payment silently vanish underneath the request.
     3. Manual capture is an account-level setting, not a per-order flag. A
        deployment whose account does not have it enabled would create orders
        that never capture at all — and the failure is invisible until
        somebody has paid for a session that the product never confirmed.

   Capture-then-refund costs the founder a few days of float when the answer
   is no. Authorise-then-capture costs some founders their booking outright.
   The first is the safer trade, and it is the one the rest of this codebase
   was already built for — `createOrder` has always set payment_capture: 1.
   ───────────────────────────────────────────────────────────────────────── */

import * as experts from './experts.js';
import * as settlement from './settlement.js';
import { formatInr } from './config.js';
import log from '../log.js';

/**
 * Cancel a booking, work out what is owed, and actually send it.
 *
 * `fullRefund` is for the two cases where the founder paid for a request that
 * never became an agreement — a decline, or a proposed time they could not
 * make. Those return everything including the platform fee, because the
 * platform delivered nothing to charge for. Everything else goes through the
 * timing policy in the price list.
 *
 * Returns `{ booking, refunded, refundStatus, refundError }`. `refundError`
 * is a sentence for a human, set only when the provider refused: the
 * cancellation itself has already happened and is not in doubt, so a failure
 * here marks the refund owed rather than sent, and never unwinds the cancel.
 *
 * Throws only what `cancelBooking` throws — an illegal transition on a
 * booking that is already cancelled or completed. Callers that are reacting
 * to somebody else's click should catch it; a session that was already
 * cancelled is not an error worth showing anybody.
 */
export async function cancelAndRefund(bookingId, { by = 'founder', reason = '', fullRefund = false } = {}) {
  let booking = await experts.cancelBooking(bookingId, { by, reason, fullRefund });

  /* Nothing to send: a free session, an unpaid draft, or a policy that owes
     zero. Simulated mode does NOT land here any more — it goes through the
     same path and records a refund row that says plainly that no money moved,
     so the whole lifecycle is exercisable without keys and a simulated refund
     can never be mistaken for a real one. */
  if (!(booking.refundedPaise > 0)) {
    return { booking, refunded: formatInr(booking.refundedPaise ?? 0), refundStatus: booking.refundStatus, refundError: null };
  }

  /* ── one refund, however many times this is called ────────────────────
     Delegated to `settlement.sendRefund`, which claims the refund row before
     it touches Razorpay. That claim is the whole of the duplicate-refund
     defence and it has to be the same one the no-show path uses — two
     functions each sending their own refund is exactly how a booking gets
     refunded twice.

     The key is `cancel:<who>`, so a cancellation refund and a later no-show
     refund on the same booking are two different rows and two different
     decisions, while two clicks on Cancel are one.

     Outside any critical section on purpose — this is a network round trip to
     somebody else's service, and holding the bookings lock across it would
     stall every other booking behind whatever timeout Razorpay is having. */
  const out = await settlement.sendRefund(booking, {
    amountPaise: booking.refundedPaise,
    reason: `cancel:${by}${fullRefund ? ':full' : ''}`,
    policy: { via: 'cancellation', by, fullRefund: Boolean(fullRefund) },
    by,
  });

  booking = await experts.getBooking(booking.id) ?? booking;

  if (!out?.ok) {
    return {
      booking,
      refunded: formatInr(booking.refundedPaise ?? 0),
      refundStatus: booking.refundStatus,
      refundError: out?.needsReversal
        ? 'The mentor has already been paid for this session — an administrator has to reverse it.'
        : 'The refund could not be sent — an administrator has to release it.',
    };
  }

  log.info(`  [PAYMENT] refund ${out.refund?.status?.toLowerCase() ?? 'sent'} · booking ${booking.id} · ${formatInr(booking.refundedPaise ?? 0)}`);
  return { booking, refunded: formatInr(booking.refundedPaise ?? 0), refundStatus: booking.refundStatus, refundError: null };
}
