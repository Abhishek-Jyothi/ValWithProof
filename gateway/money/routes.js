/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the money API.

   Every endpoint for expert bookings and payments. One
   dispatcher, mounted in server.js before the static handler, in the same
   `if (path === …)` style the rest of the gateway is written in — this is an
   addition to that file's vocabulary, not a second framework beside it.

     GET  /api/expert/quote?mentorId=  the split, computed server-side
     GET  /api/expert/bookings         this founder's bookings
     POST /api/expert/book             create a booking + a payment order
     POST /api/expert/:id/pay          resume — the order for an unpaid booking
     POST /api/expert/:id/abandon      give up on an unpaid booking
     POST /api/expert/:id/complete     mentor/admin — starts the payout clock
     POST /api/expert/:id/cancel       cancel, refunded per policy
     POST /api/expert/:id/payout       admin — record the mentor was paid

     GET  /api/payments/pending        what this founder started and did not finish
     POST /api/payments/webhook        signed, de-duplicated, idempotent
     POST /api/payments/confirm        the browser's hint, verified upstream
     POST /api/payments/reconcile      ask Razorpay what really happened

     GET  /api/admin/pricing           the live price list
     PATCH /api/admin/pricing          change it, no deploy
     GET  /api/admin/money             bookings and revenue

   Authorisation is checked on every one of them, at the top, before anything
   is read or written. There is no route here that trusts a caller's claim
   about who they are.

   ── the rule the whole file is arranged around ───────────────────────────

   A BOOKING BECOMES PAID IN EXACTLY ONE FUNCTION, `settleOrder`, AND ONLY
   FROM A FACT THE SERVER ESTABLISHED ITSELF.

   Three things can reach that function — a signed webhook, the browser's
   post-checkout confirmation, and reconciliation — and none of them is
   trusted on its own account:

     • the webhook is trusted because it carries an HMAC of its own raw body
       computed with a secret only Razorpay and this process hold;
     • the browser's confirmation is NOT trusted. Its signature proves the
       browser spoke to Razorpay about this order; it does not prove capture,
       and for UPI and netbanking those are minutes apart. So when the keys
       are live, `confirm` puts the order id to the Razorpay API and settles
       on THAT answer. The browser's message is a trigger, not evidence;
     • reconciliation is the same API read without a browser involved, which
       is what recovers a payment whose webhook was never delivered.

   The amount is checked against the booking on every path (`markPaid` throws
   on a mismatch), and the order must belong to the founder asking about it.
   ───────────────────────────────────────────────────────────────────────── */

import * as experts from './experts.js';
import * as rzp from './razorpay.js';
import { pricing, invalidatePricing, ADMIN_EDITABLE, formatInr } from './config.js';
import { mutate, readJson, id } from './store.js';
import log from '../log.js';

/* ──────────────────────────────────────────────────────────────── guards ── */

const founderOnly = (session) =>
  session?.role === 'founder' ? null : { status: session ? 403 : 401, body: { error: 'founder sign-in required' } };

const adminOnly = (session) =>
  session?.role === 'admin' ? null : { status: session ? 403 : 401, body: { error: 'administrators only' } };

/**
 * The dispatcher. Returns true when it answered, false when the path is not
 * ours and server.js should keep looking.
 *
 * `ctx` carries what the gateway already knows how to do — reply with JSON,
 * read a body, find a mentor, resolve the session — so this module borrows
 * the gateway's own helpers rather than growing near-copies of them.
 */
export async function handleMoney(req, res, url, path, ctx) {
  const { json, readBody, session, mentorById, mentors } = ctx;

  const deny = (g) => { json(res, g.status, g.body); return true; };

  /* ── the terms gate ───────────────────────────────────────────────────
     A founder cannot create a payment order without having agreed to the
     current Founder Terms & Conditions.

     Enforced HERE, on the server, and not only by the checkbox in the
     payment sheet. A checkbox is a courtesy to the person reading it; it is
     not a control, because the request it guards can be made without ever
     rendering it. The refund clause in those terms — 50% back on a
     cancellation — is the platform keeping half of somebody's money, and
     "they ticked a box" has to be something the server established rather
     than something the browser asserted.

     Answered as 428 Precondition Required, which is precisely what this is:
     a well-formed, legitimate request with a step that has to happen first.
     Not 403 — nothing here is forbidden — and not 402, which this file
     already uses to mean "there is a price to pay". */
  const termsGate = async () => {
    if (typeof ctx.hasAcceptedTerms !== 'function') return null;   // terms module not mounted
    if (session?.role !== 'founder') return null;
    if (await ctx.hasAcceptedTerms('founder', session.sub)) return null;
    return {
      status: 428,
      body: {
        error: 'terms_not_accepted',
        detail: 'Please read and accept the Founder Terms & Conditions before paying for a session.',
        termsUrl: '/api/terms?role=founder',
      },
    };
  };

  /* ══════════════════════════════════════════════════ expert sessions ══ */

  if (path === '/api/expert/quote' && req.method === 'GET') {
    const mentorId = url.searchParams.get('mentorId') ?? '';
    const mentor = mentorById(mentorId);
    if (!mentor) { json(res, 404, { error: 'unknown mentor' }); return true; }
    const q = await experts.quote(mentor, { sessionMins: url.searchParams.get('mins') });
    json(res, 200, { quote: q, provider: rzp.providerInfo() });
    return true;
  }

  /* What this founder may already do with this mentor, so the profile can say
     so before anything is clicked rather than after.

     A button that opens a payment sheet is fine. A button that looks free and
     then opens a payment sheet is not, and that is the whole reason this
     route exists: the Message and Book buttons read it and label themselves
     honestly. */
  if (path === '/api/expert/access' && req.method === 'GET') {
    const mentorId = url.searchParams.get('mentorId') ?? '';
    const mentor = mentorById(mentorId);
    if (!mentor) { json(res, 404, { error: 'unknown mentor' }); return true; }
    const q = await experts.quote(mentor, { sessionMins: url.searchParams.get('mins') });

    /* Not signed in, or signed in as somebody who does not buy sessions.
       Truthful rather than optimistic: "you would have to pay for this". */
    if (session?.role !== 'founder') {
      json(res, 200, { isPaid: q.isPaid, chat: !q.isPaid, meeting: !q.isPaid, signedIn: false, quote: q });
      return true;
    }

    const paid = q.isPaid ? await experts.hasPaidSessionWith(session.sub, mentorId) : true;
    const bookings = await experts.listBookings({ founderId: session.sub, mentorId });
    /* An unspent paid booking is a meeting already bought and not yet walked
       into — the difference between "you may talk to them" and "you may walk
       in right now". */
    const unspent = bookings.some((b) => b.paymentStatus === 'paid' && !b.consumedAt);

    json(res, 200, {
      isPaid: q.isPaid,
      signedIn: true,
      chat: paid,          // may open / continue the conversation
      meeting: unspent || !q.isPaid,   // may walk into a room without paying again
      paidBefore: paid,
      sessionsBought: bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded').length,
      quote: q,
    });
    return true;
  }

  if (path === '/api/expert/bookings' && req.method === 'GET') {
    if (session?.role === 'admin') { json(res, 200, { bookings: await experts.listBookings() }); return true; }
    if (session?.role === 'mentor') { json(res, 200, { bookings: await experts.listBookings({ mentorId: session.sub }) }); return true; }
    const g = founderOnly(session); if (g) return deny(g);
    json(res, 200, { bookings: await experts.listBookings({ founderId: session.sub }) });
    return true;
  }

  if (path === '/api/expert/book' && req.method === 'POST') {
    const g = founderOnly(session); if (g) return deny(g);
    const body = await readBody(req).catch(() => ({}));
    const mentor = mentorById(String(body?.mentorId ?? ''));
    if (!mentor) { json(res, 404, { error: 'unknown mentor' }); return true; }

    /* Before an order exists, not after. A booking created and then refused
       at the terms step would leave a draft nobody asked for sitting in the
       founder's Pay Now list. */
    const t = await termsGate(); if (t) return deny(t);

    const { booking, replayed } = await experts.createBooking({
      founderId: session.sub,
      mentor,
      source: body?.source,
      sessionMins: body?.sessionMins,
      topic: body?.topic,
      goal: body?.goal,
      slot: body?.slot,
      idempotencyKey: String(body?.idempotencyKey ?? req.headers['x-vwp-idempotency-key'] ?? '') || null,
      /* WHICH terms this founder was under when they bought this session.

         The account-level acceptance in terms.js answers "has this person
         agreed". It cannot answer "what did they agree to when they paid for
         THIS session", because the day the terms are revised every old
         acceptance is superseded — and the question a refund dispute asks is
         always the second one. So the version is copied onto the booking,
         where it stays true regardless of what is published later. */
      terms: ctx.termsStamp?.() ?? null,
    });

    /* A free mentor's booking is already settled; there is nothing to charge
       and no order to create. */
    if (booking.paymentStatus === 'paid') {
      json(res, replayed ? 200 : 201, { booking, payment: null, replayed });
      return true;
    }

    if (booking.providerOrderId) {
      json(res, 200, { booking, payment: paymentHandle(booking), provider: rzp.providerInfo(), replayed: true });
      return true;
    }

    const order = await rzp.createOrder({
      amountPaise: booking.founderTotalPaise,     // the SERVER's number
      receipt: `expert:${booking.id}`,
      notes: { kind: 'expert_session', bookingId: booking.id, mentorId: mentor.id, founderId: session.sub },
    });
    const withOrder = await experts.attachOrder(booking.id, { provider: 'razorpay', orderId: order.id });

    json(res, 201, {
      booking: withOrder,
      payment: paymentHandle(withOrder, { simulated: Boolean(order.simulated) }),
      provider: rzp.providerInfo(),
      replayed: false,
    });
    return true;
  }

  /* ── what this founder started and did not finish ──────────────────────
     The route behind "Pay Now".

     Before it existed, an abandoned payment was invisible: the booking sat in
     `payment_pending` with an order against it and the only way back to it
     was to walk the same mentor's profile again and hope the idempotency key
     in sessionStorage had survived. It usually had not, so the founder either
     never finished or paid for a second booking.

     Everything here is read from the founder's OWN bookings — the founder id
     comes from the session, never from the query — so there is no shape of
     this request that returns somebody else's unpaid session. */
  if (path === '/api/payments/pending' && req.method === 'GET') {
    const g = founderOnly(session); if (g) return deny(g);
    const rows = await experts.listUnpaid(session.sub);
    json(res, 200, {
      pending: rows.map((b) => ({
        bookingId: b.id,
        mentorId: b.mentorId,
        mentorName: b.mentorName,
        sessionMins: b.sessionMins,
        paymentStatus: b.paymentStatus,
        /* `awaiting` is the distinction the UI needs and the status alone
           cannot make: a booking somebody is actively paying for right now
           must not be offered a second Pay button. */
        awaiting: Boolean(b.pendingSince) && b.paymentStatus === 'payment_pending',
        pendingReason: b.pendingReason ?? null,
        createdAt: b.createdAt,
        amountPaise: b.founderTotalPaise,
        display: {
          expertFee: formatInr(b.expertBasePaise),
          platformFee: formatInr(b.platformFeePaise),
          total: formatInr(b.founderTotalPaise),
        },
      })),
      provider: rzp.providerInfo(),
    });
    return true;
  }

  if (path.startsWith('/api/expert/') && req.method === 'POST') {
    const [bookingId, action] = path.slice('/api/expert/'.length).split('/');
    const booking = await experts.getBooking(bookingId);
    if (!booking) { json(res, 404, { error: 'unknown booking' }); return true; }

    /* ── resume ──────────────────────────────────────────────────────────
       Hand back the order for a booking that was created and never paid
       for, minting one only if there is not one already.

       Reusing the order rather than making a new one is the whole point.
       Razorpay treats an order as the thing being paid for, and a second
       order against the same booking is a second thing a founder can
       accidentally pay for — which is exactly the double charge this route
       exists to prevent. So: one booking, one order, however many times
       somebody comes back to it. */
    if (action === 'pay') {
      const g = founderOnly(session); if (g) return deny(g);
      if (booking.founderId !== session.sub) { json(res, 404, { error: 'unknown booking' }); return true; }

      if (booking.paymentStatus === 'paid') {
        json(res, 200, { booking, payment: null, alreadyPaid: true });
        return true;
      }
      /* Checked on the resume door too, not only on the first one. A founder
         who was gated at booking time and reopened an older draft from the
         Pay Now bar would otherwise walk straight past it. */
      const t = await termsGate(); if (t) return deny(t);
      if (['payment_cancelled', 'refunded'].includes(booking.paymentStatus)) {
        json(res, 409, {
          error: 'payment_closed',
          detail: 'This attempt was closed. Book the session again to pay for it.',
          booking,
        });
        return true;
      }

      if (booking.providerOrderId) {
        json(res, 200, { booking, payment: paymentHandle(booking), provider: rzp.providerInfo(), replayed: true });
        return true;
      }

      const order = await rzp.createOrder({
        amountPaise: booking.founderTotalPaise,        // still the SERVER's number
        receipt: `expert:${booking.id}`,
        notes: { kind: 'expert_session', bookingId: booking.id, mentorId: booking.mentorId, founderId: session.sub },
      });
      const withOrder = await experts.attachOrder(booking.id, { provider: 'razorpay', orderId: order.id });
      json(res, 201, {
        booking: withOrder,
        payment: paymentHandle(withOrder, { simulated: Boolean(order.simulated) }),
        provider: rzp.providerInfo(),
        replayed: false,
      });
      return true;
    }

    /* ── give up on it ───────────────────────────────────────────────────
       An unpaid booking a founder has decided against. Refused outright once
       it is paid for: undoing a payment is a refund, which is a different
       route with a policy behind it, and the two must not share a door. */
    if (action === 'abandon') {
      const g = founderOnly(session); if (g) return deny(g);
      if (booking.founderId !== session.sub) { json(res, 404, { error: 'unknown booking' }); return true; }
      const body = await readBody(req).catch(() => ({}));
      try {
        json(res, 200, { booking: await experts.markPaymentCancelled(bookingId, { by: 'founder', reason: body?.reason ?? 'the founder closed it' }) });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }

    /* Completion is the transition that eventually moves money, so it is the
       one with the tightest gate: the mentor whose session it is, or an
       administrator. A founder's browser cannot reach it, which is the whole
       point — "the meeting ended" is not a claim the paying side gets to make
       about the paid side's money. */
    if (action === 'complete') {
      const allowed = session?.role === 'admin' || (session?.role === 'mentor' && session.sub === booking.mentorId);
      if (!allowed) { json(res, session ? 403 : 401, { error: 'only the mentor on this booking, or an administrator, can complete it' }); return true; }
      try {
        json(res, 200, { booking: await experts.markCompleted(bookingId) });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }

    if (action === 'cancel') {
      const isFounder = session?.role === 'founder' && session.sub === booking.founderId;
      const isMentor = session?.role === 'mentor' && session.sub === booking.mentorId;
      if (!isFounder && !isMentor && session?.role !== 'admin') {
        json(res, session ? 403 : 401, { error: 'not your booking' }); return true;
      }
      const body = await readBody(req).catch(() => ({}));
      try {
        let next = await experts.cancelBooking(bookingId, {
          by: session.role === 'admin' ? (body?.by ?? 'admin') : session.role,
          reason: body?.reason,
        });

        /* ── and now actually send the money back ────────────────────────
           `cancelBooking` decides what the policy owes and writes it down.
           Writing it down is not sending it. Until this block existed, a
           cancelled booking said "refunded ₹1,200" in the founder's history
           and in the admin console while Razorpay had returned nothing — two
           internally consistent records that disagreed with a bank statement,
           which is the worst way for a money bug to present.

           Deliberately OUTSIDE the store's critical section: `cancelBooking`
           has already committed, and holding a per-collection lock across a
           network call to a payment provider would stall every other booking
           behind whatever timeout Razorpay is having.

           A provider failure here does not fail the cancellation — the
           session IS cancelled, that part is done and is not in doubt. It
           marks the refund failed so it shows up as owed rather than sent,
           and says so in the response. */
        let refundError = null;
        if (rzp.isLive() && next.refundedPaise > 0 && next.providerPaymentId) {
          try {
            const refund = await rzp.createRefund({
              paymentId: next.providerPaymentId,
              amountPaise: next.refundedPaise,
              notes: { bookingId: next.id, reason: String(body?.reason ?? 'cancelled').slice(0, 200) },
            });
            /* Razorpay queues most refunds: 'processed' means settled,
               'pending' means accepted and on its way. Recorded as it is
               rather than assumed complete — the refund webhook confirms it. */
            next = await experts.recordRefund(next.id, {
              refundId: refund?.id,
              amountPaise: next.refundedPaise,
              status: refund?.status === 'processed' ? 'processed' : 'pending',
            });
          } catch (err) {
            refundError = err.message;
            log.error(`  [PAYMENT] refund failed for booking ${next.id} — ${err.message}`);
            next = await experts.recordRefund(next.id, {
              refundId: null, amountPaise: next.refundedPaise, status: 'failed',
            });
          }
        }

        json(res, 200, {
          booking: next,
          refunded: formatInr(next.refundedPaise),
          refundStatus: next.refundStatus,
          ...(refundError ? { refundError: 'The refund could not be sent — an administrator has to release it.' } : {}),
        });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }

    if (action === 'payout') {
      const g = adminOnly(session); if (g) return deny(g);
      const body = await readBody(req).catch(() => ({}));
      try {
        json(res, 200, { booking: await experts.markPayoutPaid(bookingId, { by: session.sub, reference: body?.reference ?? '' }) });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }
  }

  /* ═══════════════════════════════════════════════════ payment setup ══
     What each side needs to see about money in one place, reachable from
     under Edit profile in both portals.

     Two different pages behind one idea, because the two sides have opposite
     questions. A founder asks "what have I paid for and can I get a receipt
     for it". A mentor asks "where is my money going and how much is coming".
     Neither is served by the other's screen. */

  /* ── the founder: payments and receipts ────────────────────────────────
     Assembled from bookings and nothing else. There is no saved card here
     and deliberately no place to put one — Razorpay Checkout holds the
     instrument, this product never sees it, and a "manage cards" screen
     over an API that stores nothing would be a page that pretends. */
  if (path === '/api/payments/setup' && req.method === 'GET') {
    const g = founderOnly(session); if (g) return deny(g);
    const rows = await experts.listBookings({ founderId: session.sub });

    const settled = rows.filter((b) => ['paid', 'partially_refunded', 'refunded'].includes(b.paymentStatus));
    const spentPaise = settled.reduce((t, b) => t + b.founderTotalPaise, 0);
    const refundedPaise = rows.reduce((t, b) => t + (b.refundedPaise ?? 0), 0);

    json(res, 200, {
      /* Newest first — the receipt somebody wants is almost always the last
         thing they paid for. */
      payments: rows
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => ({
          bookingId: b.id,
          mentorName: b.mentorName,
          sessionMins: b.sessionMins,
          createdAt: b.createdAt,
          paidAt: b.paidAt,
          paymentStatus: b.paymentStatus,
          sessionStatus: b.sessionStatus,
          awaiting: Boolean(b.pendingSince) && b.paymentStatus === 'payment_pending',
          /* Which terms this session was sold under. On the receipt because
             the refund a founder may later argue about is defined by them,
             and "the ones in force in August" is not something they should
             have to reconstruct. */
          terms: b.terms ?? null,
          amountPaise: b.founderTotalPaise,
          refundedPaise: b.refundedPaise ?? 0,
          paymentId: b.providerPaymentId ?? null,
          display: {
            expertFee: formatInr(b.expertBasePaise),
            platformFee: formatInr(b.platformFeePaise),
            total: formatInr(b.founderTotalPaise),
            refunded: formatInr(b.refundedPaise ?? 0),
          },
        })),
      totals: {
        sessions: settled.length,
        spentPaise,
        refundedPaise,
        display: { spent: formatInr(spentPaise), refunded: formatInr(refundedPaise) },
      },
      provider: rzp.providerInfo(),
    });
    return true;
  }

  /* ── the mentor: where the 80% goes ────────────────────────────────────
     Read and write. The mentor's own payout details, and what they have
     earned against what is actually payable.

     Nothing here is a bank integration and nothing here moves money — the
     platform pays out by hand and records it through /api/expert/:id/payout.
     What this replaces is a mentor having no way to tell the platform where
     to send it except by email. */
  if (path === '/api/payout/setup' && req.method === 'GET') {
    if (session?.role !== 'mentor') { json(res, session ? 403 : 401, { error: 'mentors only' }); return true; }
    await experts.refreshPayouts();
    const rows = await experts.listBookings({ mentorId: session.sub });
    const p = await pricing();

    const earned = rows.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
    const sum = (list) => list.reduce((t, b) => t + b.mentorPayoutPaise, 0);
    const due = rows.filter((b) => b.payoutStatus === 'eligible');
    const held = rows.filter((b) => b.payoutStatus === 'pending' && b.sessionStatus === 'completed');
    const settledOut = rows.filter((b) => b.payoutStatus === 'paid');

    json(res, 200, {
      payout: await experts.payoutDetails(session.sub),
      platformFeePct: p.expertPlatformFeePct,
      payoutHoldHours: p.payoutHoldHours,
      earnings: {
        sessions: earned.length,
        earnedPaise: sum(earned),
        duePaise: sum(due),
        heldPaise: sum(held),
        paidPaise: sum(settledOut),
        display: {
          earned: formatInr(sum(earned)),
          due: formatInr(sum(due)),
          held: formatInr(sum(held)),
          paid: formatInr(sum(settledOut)),
        },
      },
      /* The individual sessions, so a number a mentor disagrees with can be
         traced to the hour that produced it. */
      sessions: rows
        .filter((b) => b.paymentStatus !== 'draft' && b.paymentStatus !== 'payment_cancelled')
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => ({
          bookingId: b.id,
          at: b.paidAt ?? b.createdAt,
          sessionStatus: b.sessionStatus,
          payoutStatus: b.payoutStatus,
          payoutEligibleAt: b.payoutEligibleAt ?? null,
          display: {
            founderPaid: formatInr(b.founderTotalPaise),
            platformFee: formatInr(b.platformFeePaise),
            yours: formatInr(b.mentorPayoutPaise),
          },
        })),
    });
    return true;
  }

  if (path === '/api/payout/setup' && (req.method === 'PUT' || req.method === 'POST')) {
    if (session?.role !== 'mentor') { json(res, session ? 403 : 401, { error: 'mentors only' }); return true; }
    const body = await readBody(req).catch(() => ({}));
    try {
      json(res, 200, { payout: await experts.savePayoutDetails(session.sub, body ?? {}) });
    } catch (err) {
      json(res, 400, { error: err.code ?? 'invalid', detail: err.message });
    }
    return true;
  }

  /* ══════════════════════════════════════════════════════════ payments ══ */

  /**
   * The webhook. The only thing in the product that may declare a payment
   * successful.
   *
   * Order of operations matters and is deliberate:
   *   raw body → verify signature → parse → claim event id → act.
   * A payload that fails the signature check is never parsed, and an event id
   * that has been seen before never reaches the action.
   */
  if (path === '/api/payments/webhook' && req.method === 'POST') {
    let raw = '';
    try {
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 200000) { req.destroy(); json(res, 413, { error: 'too large' }); return true; }
      }
    } catch { json(res, 400, { error: 'unreadable body' }); return true; }

    const check = rzp.verifyWebhook(raw, req.headers['x-razorpay-signature']);
    if (!check.ok) { json(res, 401, { error: 'invalid signature', detail: check.reason }); return true; }

    let event;
    try { event = JSON.parse(raw || '{}'); } catch { json(res, 400, { error: 'not JSON' }); return true; }

    const eventId = String(req.headers['x-razorpay-event-id'] || event.id || '');
    const claim = await rzp.claimEvent(eventId);
    if (!claim.fresh) {
      /* A retry. Answer 200 so the provider stops retrying, and do nothing —
         the first delivery already did the work. */
      json(res, 200, { ok: true, duplicate: true, outcome: claim.previous?.outcome ?? null });
      return true;
    }

    const outcome = await applyPaymentEvent(event);
    await rzp.recordOutcome(eventId, outcome);
    json(res, 200, { ok: true, duplicate: false, outcome });
    return true;
  }

  /**
   * The browser, back from Checkout.
   *
   * Three checks stand between this request and a paid booking, and each one
   * closes a different hole:
   *
   *   1. THE SIGNATURE. `order_id|payment_id` HMAC'd with the API secret.
   *      Proves the browser really completed Checkout for this order.
   *
   *   2. THE OWNER. The booking behind the order must belong to the founder
   *      making the request. Without this, any signed-in founder who learned
   *      an order id could settle somebody else's booking — not a way to
   *      steal money, but a way to consume another person's session and to
   *      make the ledger say a thing that did not happen.
   *
   *   3. THE PROVIDER. When the keys are live, the order id goes to the
   *      Razorpay API and the answer decides. This is the check that matters
   *      most and the one that was missing: a valid signature means Checkout
   *      completed, NOT that money was captured. A UPI collect sits
   *      authorised for a minute; netbanking lands after the tab has gone.
   *      Settling on the signature alone marks those paid before they are —
   *      and marks the ones that then fail paid forever.
   *
   * The outcome can therefore be `pending`, and pending is a success: the
   * request worked, the payment has not landed yet, and the UI says so
   * instead of lying in either direction.
   */
  if (path === '/api/payments/confirm' && req.method === 'POST') {
    const g = founderOnly(session); if (g) return deny(g);
    const body = await readBody(req).catch(() => ({}));
    const { orderId, paymentId, signature } = body ?? {};
    if (!orderId) { json(res, 400, { error: 'no order id' }); return true; }

    const sig = rzp.verifyCheckout({ orderId, paymentId, signature });
    if (!sig.ok) { json(res, 400, { error: 'invalid payment signature', detail: sig.reason }); return true; }

    /* (2) Whose order is this. Answered from the store, before anything is
       claimed or settled — and answered as 404, because "that order exists
       and is not yours" is a sentence that tells a stranger something. */
    const owned = await experts.findByOrderId(orderId);
    if (!owned || owned.founderId !== session.sub) {
      json(res, 404, { error: 'unknown order', detail: 'No unpaid booking of yours matches that order.' });
      return true;
    }

    /* Already settled — by the webhook, or by this founder's other tab. Not
       an error, and not a second settlement. */
    if (owned.paymentStatus === 'paid') {
      json(res, 200, { ok: true, kind: 'expert_session', bookingId: owned.id, paymentStatus: 'paid', duplicate: true });
      return true;
    }

    const claim = await rzp.claimEvent(`confirm:${orderId}`);
    if (!claim.fresh) { json(res, 200, { ok: true, duplicate: true, outcome: claim.previous?.outcome ?? null }); return true; }

    /* (3) Ask the provider, when there is one to ask. */
    let outcome;
    if (rzp.isLive()) {
      let verdict;
      try {
        verdict = await rzp.orderVerdict(orderId);
      } catch (err) {
        /* Razorpay unreachable. The payment may well have succeeded, so this
           must not become "failed" — it becomes "we do not know yet", which
           the reconciliation route and the webhook both resolve. The event
           claim is released so a retry is not swallowed as a duplicate. */
        log.warn(`  [PAYMENT] could not verify order ${orderId} — ${err.message}`);
        await rzp.releaseEvent(`confirm:${orderId}`);
        await experts.markPaymentPending(owned.id, { paymentId, reason: 'confirming with your bank' });
        json(res, 202, { ok: true, kind: 'expert_session', bookingId: owned.id, paymentStatus: 'payment_pending', pending: true, detail: 'We could not reach the payment provider. Your payment is being confirmed.' });
        return true;
      }

      if (verdict.state === 'paid') {
        outcome = await settleOrder({ orderId, paymentId: verdict.paymentId ?? paymentId, amountPaise: verdict.amountPaise });
      } else if (verdict.state === 'pending') {
        await experts.markPaymentPending(owned.id, { paymentId: verdict.paymentId ?? paymentId, reason: verdict.reason, method: verdict.method });
        outcome = { ok: true, kind: 'expert_session', bookingId: owned.id, paymentStatus: 'payment_pending', pending: true, detail: verdict.reason };
      } else if (verdict.state === 'failed') {
        await experts.markPaymentFailed(owned.id, { reason: verdict.reason });
        outcome = { ok: false, kind: 'expert_session', bookingId: owned.id, paymentStatus: 'payment_failed', reason: verdict.reason };
      } else {
        outcome = { ok: false, kind: 'expert_session', bookingId: owned.id, reason: verdict.reason ?? 'no payment on that order' };
      }
    } else {
      /* Simulated. There is no upstream, the amount is the booking's own, and
         everything downstream of here is exercised exactly as it is live. */
      outcome = await settleOrder({ orderId, paymentId: paymentId ?? `pay_sim_${Date.now().toString(36)}` });
    }

    await rzp.recordOutcome(`confirm:${orderId}`, outcome);
    json(res, outcome.ok ? 200 : 409, outcome);
    return true;
  }

  /**
   * Ask Razorpay what really happened, and make the booking agree with it.
   *
   * The webhook is the product's normal source of truth and it is not
   * guaranteed. Deliveries are dropped, endpoints are misconfigured, a
   * deployment is mid-restart when one arrives, the secret was rotated on one
   * side. Every one of those leaves the same wreckage: money captured at the
   * provider and a booking that still says unpaid.
   *
   * This is the way out, and it is a READ. It takes no amount and no status
   * from its caller — only an order id, which must already belong to a
   * booking of theirs — and settles on what the provider says. A founder can
   * therefore press "Check again" as many times as they like and the worst
   * case is a wasted API call.
   *
   * Also what the payment sheet polls while a UPI collect is outstanding.
   */
  if (path === '/api/payments/reconcile' && req.method === 'POST') {
    if (!session) { json(res, 401, { error: 'sign in first' }); return true; }
    const body = await readBody(req).catch(() => ({}));
    const bookingId = String(body?.bookingId ?? '');
    const orderId = String(body?.orderId ?? '');

    const booking = bookingId ? await experts.getBooking(bookingId) : await experts.findByOrderId(orderId);
    if (!booking) { json(res, 404, { error: 'unknown booking' }); return true; }
    if (session.role !== 'admin' && booking.founderId !== session.sub) {
      json(res, 404, { error: 'unknown booking' }); return true;
    }
    if (booking.paymentStatus === 'paid') {
      json(res, 200, { ok: true, state: 'paid', booking, changed: false });
      return true;
    }
    if (!booking.providerOrderId) {
      json(res, 200, { ok: true, state: 'unpaid', booking, changed: false, detail: 'No payment has been started for this booking.' });
      return true;
    }

    let verdict;
    try {
      verdict = await rzp.orderVerdict(booking.providerOrderId);
    } catch (err) {
      log.warn(`  [PAYMENT] reconcile failed for ${booking.id} — ${err.message}`);
      json(res, 503, { error: 'provider_unreachable', detail: 'Could not reach the payment provider. Nothing has changed; try again shortly.' });
      return true;
    }

    let next = booking;
    if (verdict.state === 'paid') {
      const out = await settleOrder({ orderId: booking.providerOrderId, paymentId: verdict.paymentId, amountPaise: verdict.amountPaise });
      next = await experts.getBooking(booking.id);
      json(res, 200, { ok: out.ok, state: out.ok ? 'paid' : 'conflict', booking: next, changed: true, detail: out.reason ?? null });
      return true;
    }
    if (verdict.state === 'pending') next = await experts.markPaymentPending(booking.id, { paymentId: verdict.paymentId, reason: verdict.reason, method: verdict.method });
    if (verdict.state === 'failed')  next = await experts.markPaymentFailed(booking.id, { reason: verdict.reason });

    json(res, 200, { ok: true, state: verdict.state, detail: verdict.reason ?? null, booking: next, changed: next !== booking });
    return true;
  }

  /* ═════════════════════════════════════════════════════════════ admin ══ */

  if (path === '/api/admin/pricing' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    json(res, 200, { pricing: await pricing(), editable: [...ADMIN_EDITABLE] });
    return true;
  }

  if (path === '/api/admin/pricing' && (req.method === 'PATCH' || req.method === 'POST')) {
    const g = adminOnly(session); if (g) return deny(g);
    const body = await readBody(req).catch(() => ({}));
    const changes = {};
    for (const [k, v] of Object.entries(body ?? {})) {
      /* An allow-list, not a deny-list. A key nobody thought about is
         refused rather than accepted. */
      if (ADMIN_EDITABLE.has(k)) changes[k] = v;
    }
    if (!Object.keys(changes).length) { json(res, 400, { error: 'nothing editable in that body', editable: [...ADMIN_EDITABLE] }); return true; }

    await mutate('pricing', { values: {}, history: [] }, (store) => ({
      values: { ...store.values, ...changes },
      /* Every change keeps its own record: what, by whom, when. A price that
         changed with nobody's name on it is the one you cannot explain later. */
      history: [...store.history, { at: Date.now(), by: session.sub, changes }].slice(-200),
    }));
    invalidatePricing();
    json(res, 200, { pricing: await pricing(), changed: Object.keys(changes) });
    return true;
  }

  /* ── every founder on the platform ────────────────────────────────────
     The administrator's console had a mentor queue and a support inbox and
     no way to see the other half of the marketplace at all. This is that
     half: who signed up, what they are building, what they have spent, and
     whether they have actually met anybody.

     Assembled here rather than in server.js because most of it is money —
     bookings, spend, refunds — and the parts that are not (the profile, the
     account) are two cheap lookups the caller hands in. */
  if (path === '/api/admin/founders' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    const { accounts = [], profileFor = () => null, threadsFor = () => 0 } = ctx.founders ?? {};
    const bookings = await experts.listBookings();

    const rows = await Promise.all(accounts.map(async (a) => {
      const mine = bookings.filter((b) => b.founderId === a.founderId);
      const paid = mine.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
      const spentPaise = paid.reduce((t, b) => t + b.founderTotalPaise, 0);
      const refundedPaise = mine.reduce((t, b) => t + (b.refundedPaise ?? 0), 0);
      const profile = await profileFor(a.founderId);

      return {
        id: a.founderId,
        name: a.name || 'Founder',
        email: a.email,
        since: a.since ?? null,
        profile,
        threads: threadsFor(a.founderId),
        bookings: mine.length,
        paidBookings: paid.length,
        completedSessions: mine.filter((b) => b.sessionStatus === 'completed').length,
        mentorsMet: new Set(paid.map((b) => b.mentorId)).size,
        spentPaise,
        refundedPaise,
        lastActiveAt: mine.reduce((t, b) => Math.max(t, b.createdAt ?? 0), 0) || (a.since ?? 0),
        display: { spent: formatInr(spentPaise), refunded: formatInr(refundedPaise) },
        /* Whether an administrator has switched this account off, and what
           they wrote down when they did. Carried on the credential, which is
           what `accounts` already holds — so this is four fields being passed
           through rather than a second lookup. Named explicitly instead of
           spreading `a`, because the whole point of building this row by hand
           is that nothing reaches the console without somebody deciding it
           should. */
        locked: Boolean(a.locked),
        lockedAt: a.lockedAt ?? 0,
        lockedBy: a.lockedBy ?? '',
        lockReason: a.lockReason ?? '',
      };
    }));

    rows.sort((a, b) => b.spentPaise - a.spentPaise || b.lastActiveAt - a.lastActiveAt);

    json(res, 200, {
      founders: rows,
      totals: {
        accounts: rows.length,
        withProfile: rows.filter((r) => r.profile?.completeness > 0).length,
        paying: rows.filter((r) => r.paidBookings > 0).length,
        locked: rows.filter((r) => r.locked).length,
        spentPaise: rows.reduce((t, r) => t + r.spentPaise, 0),
        display: { spent: formatInr(rows.reduce((t, r) => t + r.spentPaise, 0)) },
      },
    });
    return true;
  }

  if (path === '/api/admin/money' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    await experts.refreshPayouts();
    const [bookings, rev] = await Promise.all([
      experts.listBookings(), experts.revenue(),
    ]);
    json(res, 200, {
      bookings,
      revenue: { ...rev, display: { gross: formatInr(rev.grossPaise), platform: formatInr(rev.platformPaise), mentors: formatInr(rev.mentorPaise), payoutsDue: formatInr(rev.payoutsDuePaise) } },
      provider: rzp.providerInfo(),
      events: await rzp.seenEvents(),
    });
    return true;
  }

  return false;
}

/* ─────────────────────────────────────────────────────── display helper ── */

/**
 * What the browser needs to open Checkout, and nothing else.
 *
 * Assembled in one place because three routes hand it out — book, resume, and
 * the pending list — and a payment sheet that gets a different shape from
 * each of them is a sheet with three code paths for the same screen.
 *
 * Note what is NOT here: no key secret, no webhook secret, no provider
 * response. `providerInfo()` supplies the publishable key id separately and
 * is the only thing in the money layer that hands out anything key-shaped.
 */
function paymentHandle(booking, { simulated = null } = {}) {
  return {
    bookingId: booking.id,
    orderId: booking.providerOrderId,
    amountPaise: booking.founderTotalPaise,
    display: formatInr(booking.founderTotalPaise),
    status: booking.paymentStatus,
    awaiting: Boolean(booking.pendingSince) && booking.paymentStatus === 'payment_pending',
    pendingReason: booking.pendingReason ?? null,
    ...(simulated === null ? {} : { simulated }),
    breakdown: {
      expertFee: formatInr(booking.expertBasePaise),
      platformFee: formatInr(booking.platformFeePaise),
      total: formatInr(booking.founderTotalPaise),
    },
  };
}

/* ──────────────────────────────────────────────────── payment settlement ── */

/**
 * Route a verified provider event to the thing it changes.
 *
 * Everything reaching here has already had its signature checked against the
 * raw body and its event id claimed exactly once, so this function's whole
 * job is translation: Razorpay's vocabulary into this product's lifecycle.
 *
 * An event this product has no opinion about is answered `ignored` and 200 —
 * not an error. Razorpay sends a wide set by subscription and retries
 * anything that is not acknowledged, so treating an uninteresting event as a
 * failure buys an infinite retry loop and nothing else.
 */
async function applyPaymentEvent(event) {
  const kind = String(event?.event ?? '');
  const payment = event?.payload?.payment?.entity ?? null;
  const order   = event?.payload?.order?.entity ?? null;
  const refund  = event?.payload?.refund?.entity ?? null;
  const dispute = event?.payload?.dispute?.entity ?? null;

  /* A refund event carries its own payment_id; a payment event's order_id is
     on the payment; an order event's id IS the order. Resolved once here so
     each branch below reads the field it means. */
  const orderId = refund?.notes?.orderId ?? payment?.order_id ?? order?.id ?? null;

  /* ── refunds ──────────────────────────────────────────────────────────
     Reached both for refunds this product asked for on a cancellation, and
     for ones an administrator issued in the Razorpay dashboard — which is
     the case that matters, because that one has no other way of getting
     back into the ledger. */
  if (kind.startsWith('refund.')) {
    const paymentId = refund?.payment_id ?? payment?.id ?? null;
    const booking = orderId
      ? await experts.findByOrderId(orderId)
      : (paymentId ? (await experts.listBookings()).find((b) => b.providerPaymentId === paymentId) ?? null : null);
    if (!booking) return { ok: true, kind: 'noop', reason: 'no booking for that refund' };

    const status = kind === 'refund.processed' ? 'processed'
      : kind === 'refund.failed' ? 'failed'
        : 'pending';
    await experts.recordRefund(booking.id, { refundId: refund?.id, amountPaise: Number(refund?.amount), status });
    return { ok: true, kind: `refund_${status}`, bookingId: booking.id };
  }

  /* ── chargebacks ─────────────────────────────────────────────────────
     Recorded, and the mentor's payout withheld. Never treated as a refund:
     the money has not gone back yet and may not. */
  if (kind.startsWith('payment.dispute.')) {
    const booking = orderId ? await experts.findByOrderId(orderId) : null;
    if (!booking) return { ok: true, kind: 'noop', reason: 'no booking for that dispute' };
    const state = kind.endsWith('.won') ? 'won'
      : kind.endsWith('.lost') ? 'lost'
        : kind.endsWith('.closed') ? 'closed' : 'open';
    await experts.recordDispute(booking.id, { disputeId: dispute?.id, reason: dispute?.reason_code ?? '', state });
    return { ok: true, kind: `dispute_${state}`, bookingId: booking.id };
  }

  if (!orderId) return { ok: true, kind: 'ignored', event: kind, reason: 'no order id on the event' };

  /* ── captured ─────────────────────────────────────────────────────────
     Money is in the account. The only event that settles a booking. */
  if (kind === 'payment.captured' || kind === 'order.paid') {
    const amount = Number(payment?.amount ?? order?.amount_paid);
    return settleOrder({ orderId, paymentId: payment?.id ?? null, amountPaise: Number.isFinite(amount) ? amount : null });
  }

  /* ── authorized ───────────────────────────────────────────────────────
     NOT settled. Orders are created with payment_capture: 1, so an
     authorisation is a step on the way to a capture that has not arrived —
     and the gap between them is exactly where a payment can still fail.
     Recorded as pending so the founder sees "confirming" rather than either
     a false success or a silent nothing; `payment.captured` follows within
     seconds and settles it. */
  if (kind === 'payment.authorized') {
    const booking = await experts.findByOrderId(orderId);
    if (!booking) return { ok: true, kind: 'noop' };
    await experts.markPaymentPending(booking.id, {
      paymentId: payment?.id ?? null,
      method: payment?.method ?? null,
      reason: 'authorised — waiting for it to be captured',
    });
    return { ok: true, kind: 'expert_session_pending', bookingId: booking.id };
  }

  /* ── pending ──────────────────────────────────────────────────────────
     UPI collect awaiting approval in a banking app, a netbanking redirect
     still in flight. The founder has done their part and the money has not
     moved; both are true and the product now says so. */
  if (kind === 'payment.pending' || kind === 'order.notification.delivered') {
    const booking = await experts.findByOrderId(orderId);
    if (!booking) return { ok: true, kind: 'noop' };
    await experts.markPaymentPending(booking.id, {
      paymentId: payment?.id ?? null,
      method: payment?.method ?? null,
      reason: payment?.method === 'upi' ? 'waiting for you to approve it in your UPI app' : 'waiting for your bank to confirm it',
    });
    return { ok: true, kind: 'expert_session_pending', bookingId: booking.id };
  }

  /* ── failed ───────────────────────────────────────────────────────────
     Declined, expired, or cancelled at the bank. `markPaymentFailed` refuses
     to touch a booking that is already paid, so a late failure event for one
     attempt cannot un-pay a booking a second attempt succeeded on. */
  if (kind === 'payment.failed') {
    const booking = await experts.findByOrderId(orderId);
    if (!booking) return { ok: true, kind: 'noop' };
    await experts.markPaymentFailed(booking.id, {
      reason: payment?.error_description ?? payment?.error_reason ?? 'the payment was declined',
    });
    return { ok: true, kind: 'expert_session_failed', bookingId: booking.id };
  }

  return { ok: true, kind: 'ignored', event: kind };
}

/**
 * Give the buyer what they paid for — exactly once.
 *
 * Every path that can declare a payment successful ends here, and this is
 * where the last check lives: `markPaid` throws AMOUNT_MISMATCH unless the
 * captured amount equals the total the server computed when the booking was
 * created. A tampered order, a partial capture, a price that changed
 * underneath — all of them stop at that line rather than becoming a session
 * somebody underpaid for.
 *
 * Idempotent on two levels: the event id was claimed before this was called,
 * and `markPaid` returns a booking already paid with the same payment id
 * unchanged rather than throwing.
 */
async function settleOrder({ orderId, paymentId, amountPaise = null }) {
  const booking = await experts.findByOrderId(orderId);
  if (!booking) return { ok: false, reason: 'no booking matches that order id' };

  try {
    const next = await experts.markPaid(booking.id, {
      paymentId,
      amountPaise: amountPaise ?? booking.founderTotalPaise,
    });
    log.info(`  [PAYMENT] paid · booking ${next.id} · ${formatInr(next.founderTotalPaise)} · mentor ${next.mentorId}`);
    return { ok: true, kind: 'expert_session', bookingId: next.id, paymentStatus: next.paymentStatus };
  } catch (err) {
    /* An amount mismatch is the one failure here worth an error line: it
       means what was captured is not what was quoted, and somebody has to
       look at it. */
    if (err.code === 'AMOUNT_MISMATCH') {
      log.error(`  [PAYMENT] AMOUNT MISMATCH on booking ${booking.id} — ${err.message}`);
    }
    return { ok: false, kind: 'expert_session', bookingId: booking.id, reason: err.code ?? err.message };
  }
}
