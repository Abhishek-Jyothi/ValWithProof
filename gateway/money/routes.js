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
     POST /api/expert/:id/payout       admin — release the mentor's share
     POST /api/expert/:id/refund       admin — send money back, out of policy
     POST /api/expert/:id/reverse-payout  admin — take back a settled payout
     POST /api/expert/:id/reconcile    admin — ask Razorpay what really happened

     GET  /api/payments/pending        what this founder started and did not finish
     POST /api/payments/webhook        signed, de-duplicated, idempotent
     POST /api/payments/confirm        the browser's hint, verified upstream
     POST /api/payments/reconcile      ask Razorpay what really happened

     GET  /api/admin/pricing           the live price list
     PATCH /api/admin/pricing          change it, no deploy
     GET  /api/admin/money             bookings and revenue
     GET  /api/admin/payouts/mentors   what each mentor is owed, and their UPI id
     POST /api/admin/payouts/mentor/:id/pay  record one manual UPI transfer
     GET  /api/admin/payouts/history.csv    every paid payout, for the books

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
import { cancelAndRefund } from './refunds.js';
import * as holds from './holds.js';
import * as ledger from './ledger.js';
import * as settlement from './settlement.js';
import * as payoutAccounts from './payout-accounts.js';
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

    const { booking: withOrder, order } = await openOrderFor(booking);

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
    /* Only drafts that could still be paid for. A draft is a snapshot of a
       price, and the mentor it was for may since have stopped charging,
       changed their price, or been suspended — the Pay Now bar was offering
       a ₹2,000 checkout on the profile of a mentor who is now free. Those are
       left alone in the store (the ledger keeps what happened) and simply not
       offered again. */
    const payable = (b) => {
      if (typeof mentorById !== 'function') return true;
      const m = mentorById(b.mentorId);
      return Boolean(m) && m.status === 'active'
        && m.priceMode === 'paid' && Number(m.sessionPriceInr) > 0;
    };
    const rows = (await experts.listUnpaid(session.sub))
      .filter((b) => b.paymentStatus === 'payment_pending' && b.pendingSince ? true : payable(b));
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
      /* A draft for a mentor who no longer sells this session. Payments
         already in flight are left to finish — only a fresh order is refused. */
      if (booking.paymentStatus === 'draft' && typeof mentorById === 'function') {
        const m = mentorById(booking.mentorId);
        if (!m || m.status !== 'active' || m.priceMode !== 'paid' || !(Number(m.sessionPriceInr) > 0)) {
          json(res, 409, {
            error: 'no_longer_offered',
            detail: 'This mentor no longer offers that paid session. Nothing was charged — book again from their profile.',
          });
          return true;
        }
      }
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

      const { booking: withOrder, order } = await openOrderFor(booking);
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
        const next = await experts.markPaymentCancelled(bookingId, { by: 'founder', reason: body?.reason ?? 'the founder closed it' });
        /* They walked away, so the hours they were holding go back on the
           market now rather than in fifteen minutes. A mentor's Tuesday
           morning should not stay dark because somebody closed a tab. */
        await holds.release({ mentorId: booking.mentorId, founderId: session.sub })
          .catch(() => { /* it expires on its own */ });
        json(res, 200, { booking: next });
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
    /* ── the session is over; work out what it was worth ─────────────────
       Pressing this ASKS FOR A JUDGEMENT. It does not supply one.

       `settlement.settle` reads the meeting record — the attendance log the
       presence heartbeat writes, which neither participant can post into —
       and applies the completion rules from the price list. A mentor pressing
       Complete on a meeting they never joined gets `mentor_no_show` and their
       founder gets a refund, which is the whole point.

       An administrator may `force` an outcome, for the meeting that happened
       on somebody's phone or the dispute settled by hand. That is recorded
       with their name on it in the audit trail. Nobody else can. */
    if (action === 'complete' || action === 'settle') {
      const allowed = session?.role === 'admin' || (session?.role === 'mentor' && session.sub === booking.mentorId);
      if (!allowed) { json(res, session ? 403 : 401, { error: 'only the mentor on this booking, or an administrator, can complete it' }); return true; }
      const body = await readBody(req).catch(() => ({}));
      const force = session.role === 'admin' && Boolean(body?.force);
      try {
        const out = await settlement.settle(bookingId, {
          outcome: force ? String(body?.outcome ?? 'completed') : null,
          by: `${session.role}:${session.sub}`,
          force,
          reason: String(body?.reason ?? '').slice(0, 200),
        });
        if (!out.ok && out.pending) {
          json(res, 202, { pending: true, detail: out.reason, booking: await experts.getBooking(bookingId) });
          return true;
        }
        if (!out.ok) { json(res, 409, { error: 'not_settled', detail: out.reason }); return true; }
        json(res, 200, {
          booking: out.booking,
          outcome: out.outcome,
          detail: out.reason,
          payout: out.payout ?? null,
          refund: out.refund ?? null,
        });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }

    /* ── an administrator sending money back outside the rules ───────────
       A goodwill refund, a dispute settled by hand, something no outcome in
       the table anticipated. The amount is CLAMPED to what the founder
       actually paid minus what has already come back: an administrator may
       decide to refund and may not decide to refund more money than exists.

       If the mentor has already been paid, this refuses and raises a
       `reversal_required` exception rather than quietly refunding out of the
       platform's pocket. Reversing that payout is the next route down, and it
       is a separate, deliberate decision. */
    if (action === 'refund') {
      const g = adminOnly(session); if (g) return deny(g);
      const body = await readBody(req).catch(() => ({}));
      const out = await settlement.refundByHand(bookingId, {
        amountPaise: body?.amountPaise,
        reason: body?.reason,
        by: `admin:${session.sub}`,
      });
      json(res, out.ok ? 200 : 409, {
        ...(out.ok ? {} : { error: out.needsReversal ? 'reversal_required' : 'refund_refused' }),
        detail: out.reason ?? null,
        refund: out.refund ?? null,
        booking: await experts.getBooking(bookingId),
      });
      return true;
    }

    /* ── taking back money a mentor already has ──────────────────────────
       The explicit reversal, and the ONLY way a PAID payout becomes anything
       else. Nothing automatic reaches it: not the sweep, not a webhook, not a
       cancellation. An administrator asks for it, on one booking, and it is
       recorded with their name on it — because a settled payout is money in
       somebody's bank account and clawing it back on a rule is how a mentor
       discovers they have been overdrawn by a product they trusted. */
    if (action === 'reverse-payout') {
      const g = adminOnly(session); if (g) return deny(g);
      const body = await readBody(req).catch(() => ({}));
      const out = await settlement.reversePayout(bookingId, {
        by: `admin:${session.sub}`,
        reason: String(body?.reason ?? '').slice(0, 200),
      });
      json(res, out.ok ? 200 : 409, {
        ...(out.ok ? {} : { error: 'reversal_refused' }),
        detail: out.reason ?? null,
        payout: out.payout ?? null,
        booking: await experts.getBooking(bookingId),
      });
      return true;
    }

    /* An administrator chasing a payout or a refund that the provider has
       gone quiet about. A read at Razorpay and a write of whatever it says —
       it cannot invent a state and it cannot move money. */
    if (action === 'reconcile') {
      const g = adminOnly(session); if (g) return deny(g);
      json(res, 200, { ...(await settlement.reconcile(bookingId)), booking: await experts.getBooking(bookingId) });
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
        /* Deciding what is owed and actually sending it are one call now —
           see money/refunds.js for why they must not come apart. */
        const { booking: next, refunded, refundStatus, refundError } = await cancelAndRefund(bookingId, {
          by: session.role === 'admin' ? (body?.by ?? 'admin') : session.role,
          reason: body?.reason,
        });

        json(res, 200, {
          booking: next,
          refunded,
          refundStatus,
          ...(refundError ? { refundError } : {}),
        });
      } catch (err) {
        json(res, 409, { error: err.code ?? 'conflict', detail: err.message });
      }
      return true;
    }

    /* ── release the mentor's share ──────────────────────────────────────
       Administrators only, and even for them this is a request rather than an
       instruction: `releaseToMentor` re-checks the outcome, the hold window
       and whether a refund exists, claims the payout row, and refuses if any
       of those says no. A mentor cannot reach this route at all — "pay me" is
       not a claim the paid side gets to make about the paying side's money.

       `manual: true` falls back to the old behaviour of recording that a
       transfer was made by hand outside the product, for the deployment where
       Route is not live yet. */
    if (action === 'payout') {
      const g = adminOnly(session); if (g) return deny(g);
      const body = await readBody(req).catch(() => ({}));
      const manualMode = (await pricing()).payoutMode === 'manual';
      try {
        /* ── under manual payouts there is nothing to release ─────────────
           The money moves when a person sends it, so the only true thing
           this route can do is RECORD that they did. Falling through to
           `releaseToMentor` would tell an administrator the payout had been
           handled when all that happened was a row changing colour.

           The reference is required rather than encouraged. It is the UPI
           transaction id or the bank UTR, and it is the only evidence the
           platform will ever hold that a mentor was actually paid — a payout
           marked paid with nothing behind it is worse than one still showing
           as owed, because the queue stops asking about it. */
        if (manualMode && !body?.manual) {
          json(res, 400, {
            error: 'reference_required',
            detail: 'Payouts are made by hand on this deployment. Send the money, then record it here '
              + 'with { manual: true, reference: "<UPI txn id or bank UTR>" }.',
          });
          return true;
        }
        if (manualMode && !String(body?.reference ?? '').trim()) {
          json(res, 400, {
            error: 'reference_required',
            detail: 'A payment reference is required — the UPI transaction id or the bank UTR.',
          });
          return true;
        }
        if (body?.manual) {
          const next = await experts.markPayoutPaid(bookingId, { by: session.sub, reference: body?.reference ?? '', paidBy: body?.paidBy ?? session.name ?? '' });
          await ledger.setPayoutStatus(bookingId, { status: 'PAID', detail: `recorded by hand · ${String(body?.reference ?? '').slice(0, 60)}` }).catch(() => {});
          await ledger.audit('payout.completed', { bookingId, actor: `admin:${session.sub}`, amountPaise: next.mentorPayoutPaise, detail: 'recorded by hand' });
          json(res, 200, { booking: next, manual: true });
          return true;
        }
        const out = await settlement.releaseToMentor(bookingId, { by: `admin:${session.sub}` });
        json(res, out.ok ? 200 : 409, {
          ...(out.ok ? {} : { error: 'payout_refused' }),
          detail: out.reason ?? null,
          payout: out.payout ?? null,
          booking: await experts.getBooking(bookingId),
        });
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
          /* What the meeting turned out to be, and therefore why any money
             came back. A founder reading "refunded ₹1,000" deserves the
             sentence that goes with it. */
          outcome: b.outcome ?? null,
          outcomeAt: b.outcomeAt ?? null,
          refundStatus: b.refundStatus ?? 'none',
          refunds: (b.refunds ?? []).map((r) => ({ id: r.id, amountPaise: r.amountPaise, status: r.status, at: r.at })),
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
    const founderNameOf = (fid) => (ctx.founders?.accounts ?? []).find((a) => a.founderId === fid || a.id === fid)?.name ?? '';
    const graceMinutes = Number((await pricing()).completion?.graceMinutes) || 0;
    await experts.refreshPayouts();
    const rows = await experts.listBookings({ mentorId: session.sub });
    const p = await pricing();

    const earned = rows.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
    const sum = (list) => list.reduce((t, b) => t + b.mentorPayoutPaise, 0);
    const due = rows.filter((b) => b.payoutStatus === 'eligible');
    const held = rows.filter((b) => b.payoutStatus === 'pending' && b.sessionStatus === 'completed');
    const settledOut = rows.filter((b) => b.payoutStatus === 'paid');

    const [account, payoutRows] = await Promise.all([
      payoutAccounts.publicView(session.sub),
      ledger.payouts({ mentorId: session.sub }),
    ]);
    const byBooking = new Map(payoutRows.map((r) => [r.bookingId, r]));

    json(res, 200, {
      /* The Razorpay linked account — the thing that decides whether this
         mentor can be paid at all. `payout` below is the older, hand-entered
         record and is kept only so a mentor who filled it in can see that it
         has been superseded. */
      account,
      payout: await experts.payoutDetails(session.sub),
      platformFeePct: p.expertPlatformFeePct,
      feeModel: p.expertFeeModel,
      payoutHoldHours: p.payoutHoldHours,
      /* Which arrangement this deployment runs, and how long a payout sent by
         hand has to arrive. Every sentence on the mentor's Payment setup
         screen that says WHEN or HOW money reaches them branches on these
         two, and the screen reads them off THIS response — so omitting them
         meant it fell back to its defaults and said "an administrator sends
         it by UPI" on a deployment that had been switched to Route, where
         nothing of the kind happens. It was right by accident, in one
         direction only. */
      payoutMode: p.payoutMode,
      payoutDueHours: p.payoutDueHours,
      /* The attendance rule the payout is conditional on, stated by the
         server so the console cannot promise something different. */
      graceMinutes,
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
        /* Only bookings where money actually reached the platform.

           This used to exclude `draft` and `payment_cancelled` and let
           everything else through. `payment_pending` and `payment_failed`
           passed that test, so a booking a founder opened checkout on and
           abandoned — no payment attempt at all — was rendered by the mentor
           console as "founder paid <the full price>", and counted toward a
           payout that had no money behind it.

           An inclusion list, and the same one the founder's own receipts use
           above, so the two sides of a session cannot disagree about whether
           it was paid for, and a payment status added later stays hidden
           until somebody decides it is money. */
        .filter((b) => ['paid', 'partially_refunded', 'refunded'].includes(b.paymentStatus))
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => ({
          bookingId: b.id,
          at: b.paidAt ?? b.createdAt,
          sessionStatus: b.sessionStatus,
          payoutStatus: b.payoutStatus,
          payoutEligibleAt: b.payoutEligibleAt ?? null,
          outcome: b.outcome ?? null,
          ledgerStatus: byBooking.get(b.id)?.status ?? null,
          transferId: byBooking.get(b.id)?.razorpayTransferId ?? null,
          /* When the platform said it would have paid this by. Null until the
             session is judged, and only ever set under manual payouts. A
             mentor is entitled to see the deadline that was made to them,
             including after it has gone past. */
          dueAt: byBooking.get(b.id)?.dueAt ?? null,
          reference: b.payoutReference ?? null,
          /* The statement a mentor reads (Earnings, Sept 2026): which
             session, with whom, when it was booked for, and what the
             platform decided happened. */
          topic: b.topic ?? '',
          founderName: founderNameOf(b.founderId),
          scheduledAt: b.slot?.startsAt ?? null,
          outcomeAt: b.outcomeAt ?? null,
          outcomeReason: [...(b.events ?? [])].reverse().find((e) => String(e.what).startsWith('outcome_'))?.detail ?? null,
          payoutPaidAt: b.payoutPaidAt ?? null,
          refundedPaise: b.refundedPaise ?? 0,
          founderPaidPaise: b.founderTotalPaise,
          platformFeePaise: b.platformFeePaise,
          mentorPaise: b.mentorPayoutPaise,
          display: {
            founderPaid: formatInr(b.founderTotalPaise),
            platformFee: formatInr(b.platformFeePaise),
            yours: formatInr(b.mentorPayoutPaise),
          },
        })),
    });
    return true;
  }

  /* ══════════════════════════════════════════ the mentor's payout account ══
     Razorpay Route onboarding, in three steps the mentor sees as one form.

     Nothing here ever writes an account number to disk. `submitSettlement`
     posts it to Razorpay and keeps the last four digits, which is enough for
     the mentor to recognise the account and useless to anybody else. That is
     a deliberate reversal of what this product used to do — the old
     `mentor_payouts` store held full account numbers, because before Route
     somebody had to make the transfer by hand. */

  if (path === '/api/payout/account' && req.method === 'GET') {
    if (session?.role !== 'mentor') { json(res, session ? 403 : 401, { error: 'mentors only' }); return true; }
    json(res, 200, { account: await payoutAccounts.publicView(session.sub) });
    return true;
  }

  if (path === '/api/payout/account' && (req.method === 'POST' || req.method === 'PUT')) {
    if (session?.role !== 'mentor') { json(res, session ? 403 : 401, { error: 'mentors only' }); return true; }
    /* Route onboarding, on a deployment that does not pay through Route. The
       console does not draw this form under manual payouts, so reaching here
       means an old tab or a direct POST — and the worst outcome would be a
       mentor completing a days-long Razorpay KYC that nothing will ever use.
       Refused with the sentence that tells them what to do instead. */
    if ((await pricing()).payoutMode === 'manual') {
      json(res, 409, {
        error: 'manual_payouts',
        detail: 'Payouts on this platform are sent by hand over UPI. Add your UPI id under '
          + 'Payment setup — there is no bank account to register.',
      });
      return true;
    }
    const body = await readBody(req).catch(() => ({}));
    const mentor = mentorById(session.sub);
    if (!mentor) { json(res, 404, { error: 'unknown mentor' }); return true; }
    if (body?.tncAccepted !== true) {
      json(res, 400, { error: 'tnc_required', detail: 'Razorpay requires the payout terms to be accepted before an account can be created.' });
      return true;
    }
    try {
      await payoutAccounts.ensureLinkedAccount({
        id: mentor.id,
        name: mentor.name,
        email: mentor.email || body?.email,
        phone: mentor.phone || body?.phone,
        legalName: body?.legalName,
        businessType: body?.businessType,
      });
      await payoutAccounts.ensureRouteProduct(session.sub, { tncAccepted: true });
      const account = await payoutAccounts.submitSettlement(session.sub, {
        accountNumber: body?.accountNumber,
        ifsc: body?.ifsc,
        beneficiaryName: body?.beneficiaryName || mentor.name,
        bankName: body?.bankName,
      });
      await ledger.audit('payout_account.submitted', {
        actor: `mentor:${session.sub}`,
        detail: `${account.state} · ${account.linkedAccountId ?? 'no linked account'}`,
      });
      json(res, 200, { account: await payoutAccounts.publicView(session.sub) });
    } catch (err) {
      /* A refusal from Razorpay is a 400 the mentor can act on, not a 502.
         502 says "the provider is broken, try later", which is what this
         route used to tell somebody whose email was already on another linked
         account — a thing that will still be true tomorrow. Only an actual
         failure to reach Razorpay is upstream's fault. */
      const reachable = err.provider && Number.isInteger(err.status);
      const status = err.provider ? (reachable ? 400 : 502) : (err.code ? 400 : 500);

      await payoutAccounts.noteFailure(session.sub, err);
      await ledger.audit('payout_account.refused', {
        actor: `mentor:${session.sub}`,
        detail: `${err.providerCode ?? err.code ?? 'error'}${err.providerField ? ` · ${err.providerField}` : ''}`,
      }).catch(() => {});
      log.warn(`  [PAYOUT] ${session.sub} — payout account refused`
        + ` · ${err.providerCode ?? err.code ?? 'error'}`
        + `${err.providerField ? ` · field ${err.providerField}` : ''}`
        + ` · ${String(err.providerDescription ?? err.message ?? '').slice(0, 160)}`);

      json(res, status, {
        error: err.providerCode ?? err.code ?? 'payout_account_failed',
        /* The provider's own sentence, not a paraphrase of it. "Razorpay
           refused the payout account, check the details" is what this said
           before, and it is unactionable in every case where the details are
           correct — which is most of them. */
        detail: err.providerDescription || err.message || 'Razorpay refused the payout account.',
        field: err.providerField ?? null,
        provider: Boolean(err.provider),
      });
    }
    return true;
  }

  if (path === '/api/payout/account/refresh' && req.method === 'POST') {
    if (session?.role !== 'mentor' && session?.role !== 'admin') { json(res, session ? 403 : 401, { error: 'mentors only' }); return true; }
    const body = session.role === 'admin' ? await readBody(req).catch(() => ({})) : {};
    const who = session.role === 'admin' && body?.mentorId ? String(body.mentorId) : session.sub;
    await payoutAccounts.refresh(who);
    json(res, 200, { account: await payoutAccounts.publicView(who) });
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

  /* ══════════════════════════════════ what the platform owes, right now ══
     THE QUEUE A PERSON WORKS THROUGH.

     Under manual payouts there is no transfer engine — the mechanism is
     somebody opening a banking app — so the product's whole contribution is
     this list: who is owed, how much, where to send it, and when it was
     promised by. Everything a payout needs in one row, so nobody has to open
     three screens to send ₹800.

     Ordered by deadline rather than by date: the question this answers is
     "what is late", and the oldest promise is the most broken one. `overdue`
     is computed here rather than in the console, so the admin page and the
     mentor's earnings page cannot disagree about whether a payout is late.

     Read-only. Recording a payment is POST /api/expert/:id/payout, which
     takes the reference and moves the state machine — this route cannot
     change anything, which is what makes it safe to poll.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/payouts/due' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    await experts.refreshPayouts();
    const p = await pricing();
    const now = Date.now();

    const rows = (await experts.allBookings())
      .filter((b) => b.payoutStatus === 'eligible' && b.mentorPayoutPaise > 0);
    const ledgerRows = await ledger.payouts();
    const byBooking = new Map(ledgerRows.map((r) => [r.bookingId, r]));

    const out = [];
    for (const b of rows) {
      const mentor = mentorById(b.mentorId);
      const dueAt = byBooking.get(b.id)?.dueAt ?? null;
      out.push({
        bookingId: b.id,
        mentorId: b.mentorId,
        mentorName: mentor?.name ?? b.mentorId,
        mentorEmail: mentor?.email ?? '',
        sessionAt: b.paidAt ?? b.createdAt,
        outcome: b.outcome ?? null,
        grossPaise: b.founderTotalPaise,
        platformFeePaise: b.platformFeePaise,
        mentorPaise: b.mentorPayoutPaise,
        dueAt,
        /* A deadline that has gone past. Null dueAt is not overdue — it is a
           row from before deadlines were recorded, and calling it late would
           be inventing a promise nobody made. */
        overdue: Boolean(dueAt && dueAt < now),
        /* Where to send it. See experts.payoutDestination(): the UPI id
           whole, the bank fields as masked as they are stored. */
        destination: await experts.payoutDestination(b.mentorId),
        display: {
          gross: formatInr(b.founderTotalPaise),
          fee: formatInr(b.platformFeePaise),
          mentor: formatInr(b.mentorPayoutPaise),
        },
      });
    }

    out.sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity));
    json(res, 200, {
      payoutMode: p.payoutMode,
      payoutDueHours: p.payoutDueHours,
      platformFeePct: p.expertPlatformFeePct,
      count: out.length,
      overdue: out.filter((r) => r.overdue).length,
      totalPaise: out.reduce((t, r) => t + r.mentorPaise, 0),
      display: { total: formatInr(out.reduce((t, r) => t + r.mentorPaise, 0)) },
      payouts: out,
    });
    return true;
  }

  /* ═══════════════════════════════════════════════ mentor payouts ══
     The same money as /api/payouts/due, turned the way a person paying it
     actually works: one row per MENTOR, not per session. A team member opens
     their UPI app once per mentor, sends the whole amount owed, and records
     it once — so the page groups by mentor, adds up what is owed, and the
     pay-all route below settles every due session of that mentor under one
     UPI reference.

       GET  /api/admin/payouts/mentors          one row per mentor
       POST /api/admin/payouts/mentor/:id/pay   record one transfer for all due
       GET  /api/admin/payouts/history.csv      every paid payout, for the books

     Manual mode only for the write: under Route the provider moves the money
     and a person "recording" it would be recording nothing.
     ══════════════════════════════════════════════════════════════════ */
  if (path === '/api/admin/payouts/mentors' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    await experts.refreshPayouts();
    const p = await pricing();
    const now = Date.now();
    const [bookings, ledgerRows, dests] = await Promise.all([
      experts.allBookings(), ledger.payouts(), experts.allPayoutDestinations(),
    ]);
    const dueAtOf = new Map(ledgerRows.map((r) => [r.bookingId, r.dueAt ?? null]));

    const rows = new Map();
    const rowFor = (mid) => {
      if (!rows.has(mid)) {
        const m = mentorById(mid);
        const d = dests[mid] ?? null;
        rows.set(mid, {
          mentorId: mid,
          mentorName: m?.name ?? mid,
          mentorEmail: m?.email ?? '',
          upiId: d?.method === 'upi' ? (d.upiId || '') : '',
          holderName: d?.holderName ?? '',
          destinationUpdatedAt: d?.updatedAt ?? 0,
          owedPaise: 0, owedCount: 0, overdueCount: 0, oldestDueAt: null,
          pendingPaise: 0, pendingCount: 0,
          paidPaise: 0, paidCount: 0, lastPaidAt: null,
          due: [],
        });
      }
      return rows.get(mid);
    };

    for (const b of bookings) {
      if (!b.mentorId || !(b.mentorPayoutPaise > 0)) continue;
      if (b.payoutStatus === 'eligible') {
        const r = rowFor(b.mentorId);
        const dueAt = dueAtOf.get(b.id) ?? null;
        r.owedPaise += b.mentorPayoutPaise; r.owedCount += 1;
        if (dueAt && dueAt < now) r.overdueCount += 1;
        if (dueAt && (r.oldestDueAt == null || dueAt < r.oldestDueAt)) r.oldestDueAt = dueAt;
        r.due.push({
          bookingId: b.id, founderId: b.founderId ?? null,
          sessionAt: b.slot?.startsAt ?? b.paidAt ?? b.createdAt,
          mentorPaise: b.mentorPayoutPaise, dueAt, overdue: Boolean(dueAt && dueAt < now),
          display: { mentor: formatInr(b.mentorPayoutPaise) },
        });
      } else if (b.payoutStatus === 'pending' && b.paymentStatus === 'paid') {
        /* Paid for, not yet delivered or still inside the hold window —
           money that is coming, shown so nobody is surprised by it. */
        const r = rowFor(b.mentorId);
        r.pendingPaise += b.mentorPayoutPaise; r.pendingCount += 1;
      } else if (b.payoutStatus === 'paid') {
        const r = rowFor(b.mentorId);
        r.paidPaise += b.mentorPayoutPaise; r.paidCount += 1;
        if (b.payoutPaidAt && (!r.lastPaidAt || b.payoutPaidAt > r.lastPaidAt)) r.lastPaidAt = b.payoutPaidAt;
      }
    }
    /* Mentors who set a UPI id but have never been owed anything still get a
       row: the page is also where the team checks who is ready to be paid. */
    for (const [mid, d] of Object.entries(dests)) {
      if (d?.method === 'upi' && d.upiId && mentorById(mid)) rowFor(mid);
    }

    const list = [...rows.values()].map((r) => ({
      ...r,
      due: r.due.sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity)),
      display: { owed: formatInr(r.owedPaise), pending: formatInr(r.pendingPaise), paid: formatInr(r.paidPaise) },
    })).sort((a, b) =>
      (b.overdueCount - a.overdueCount) || (b.owedPaise - a.owedPaise) || a.mentorName.localeCompare(b.mentorName));

    const totalOwed = list.reduce((t, r) => t + r.owedPaise, 0);
    json(res, 200, {
      payoutMode: p.payoutMode,
      payoutDueHours: p.payoutDueHours,
      platformFeePct: p.expertPlatformFeePct,
      payee: 'ValWithProof',
      mentors: list,
      totals: {
        owedPaise: totalOwed,
        mentorsOwed: list.filter((r) => r.owedPaise > 0).length,
        overdue: list.reduce((t, r) => t + r.overdueCount, 0),
        missingUpi: list.filter((r) => r.owedPaise > 0 && !r.upiId).length,
        display: { owed: formatInr(totalOwed) },
      },
    });
    return true;
  }

  if (path.startsWith('/api/admin/payouts/mentor/') && path.endsWith('/pay') && req.method === 'POST') {
    const g = adminOnly(session); if (g) return deny(g);
    const mentorId = decodeURIComponent(path.slice('/api/admin/payouts/mentor/'.length, -'/pay'.length));
    const body = await readBody(req).catch(() => ({}));
    if ((await pricing()).payoutMode !== 'manual') {
      json(res, 409, { error: 'not_manual', detail: 'Payouts are released through Razorpay Route on this deployment; nothing is sent by hand.' });
      return true;
    }
    const reference = String(body?.reference ?? '').trim();
    if (!reference) {
      json(res, 400, { error: 'reference_required', detail: 'A payment reference is required — the UPI transaction id or the bank UTR.' });
      return true;
    }
    const paidBy = String(body?.paidBy ?? '').trim();
    if (!paidBy) {
      json(res, 400, { error: 'paid_by_required', detail: 'Say which team member sent the money.' });
      return true;
    }
    await experts.refreshPayouts();
    const due = (await experts.listBookings({ mentorId }))
      .filter((b) => b.payoutStatus === 'eligible' && b.mentorPayoutPaise > 0);
    /* The browser sends the ids and the total it showed. If a session became
       due between the page loading and the button being pressed, the amount
       the person just sent does not cover it — refuse rather than quietly
       mark money as paid that nobody sent. */
    const wanted = Array.isArray(body?.bookingIds) ? new Set(body.bookingIds.map(String)) : null;
    const pick = wanted ? due.filter((b) => wanted.has(b.id)) : due;
    if (!pick.length) { json(res, 409, { error: 'nothing_due', detail: 'This mentor has nothing due right now.' }); return true; }
    const total = pick.reduce((t, b) => t + b.mentorPayoutPaise, 0);
    if (body?.expectedPaise != null && Number(body.expectedPaise) !== total) {
      json(res, 409, { error: 'amount_changed', detail: `What is due changed to ${formatInr(total)} — reload and check before recording.`, totalPaise: total });
      return true;
    }
    const batchId = id('pb');
    const paid = []; const failed = [];
    for (const b of pick) {
      try {
        const next = await experts.markPayoutPaid(b.id, { by: session.sub, reference, paidBy, batchId });
        await ledger.setPayoutStatus(b.id, { status: 'PAID', detail: `recorded by hand · ${reference.slice(0, 60)}` }).catch(() => {});
        await ledger.audit('payout.completed', { bookingId: b.id, actor: `admin:${session.sub}`, amountPaise: next.mentorPayoutPaise, detail: `recorded by hand · batch ${batchId} · ${paidBy}` }).catch(() => {});
        paid.push(b.id);
      } catch (err) {
        failed.push({ bookingId: b.id, error: err.message });
      }
    }
    const paidPaise = pick.filter((b) => paid.includes(b.id)).reduce((t, b) => t + b.mentorPayoutPaise, 0);
    log.info?.(`payout: ${paid.length} session(s) recorded by hand for mentor ${mentorId}`);
    json(res, failed.length && !paid.length ? 409 : 200, {
      batchId, paid, failed, paidPaise, display: { paid: formatInr(paidPaise) },
    });
    return true;
  }

  if (path === '/api/admin/payouts/history.csv' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    const dests = await experts.allPayoutDestinations();
    const rows = (await experts.allBookings())
      .filter((b) => b.payoutStatus === 'paid')
      .sort((a, b) => (b.payoutPaidAt ?? 0) - (a.payoutPaidAt ?? 0));
    /* Quoted every field, and a leading =,+,-,@ neutralised, so a mentor name
       or reference cannot become a formula when the file is opened in Excel. */
    const cell = (v) => {
      let t = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
      return '"' + t.replace(/"/g, '""') + '"';
    };
    const iso = (ms) => (ms ? new Date(ms).toISOString() : '');
    const header = ['Paid at (UTC)', 'Mentor', 'Mentor email', 'UPI id (current)', 'Amount (INR)', 'Session fee (INR)', 'Platform fee (INR)',
      'UPI reference / UTR', 'Paid by', 'Recorded by (admin login)', 'Batch', 'Booking id', 'Session at (UTC)'];
    const lines = [header.map(cell).join(',')];
    for (const b of rows) {
      const m = mentorById(b.mentorId);
      lines.push([
        iso(b.payoutPaidAt), m?.name ?? b.mentorName ?? b.mentorId, m?.email ?? '',
        dests[b.mentorId]?.upiId ?? '',
        (b.mentorPayoutPaise / 100).toFixed(2), ((b.founderTotalPaise ?? 0) / 100).toFixed(2), ((b.platformFeePaise ?? 0) / 100).toFixed(2),
        b.payoutReference ?? '', b.payoutPaidBy ?? '', b.payoutRecordedBy ?? '', b.payoutBatchId ?? '', b.id,
        iso(b.slot?.startsAt ?? b.paidAt ?? b.createdAt),
      ].map(cell).join(','));
    }
    const stamp = new Date().toISOString().slice(0, 10);
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="valwithproof-payouts-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    });
    res.end('﻿' + lines.join('\r\n') + '\r\n');
    return true;
  }

  /* ══════════════════════════════════════════════════════ the ledger ══
     Payments, payouts, refunds and the things that need a human, in one
     answer. Read-only: every button in the admin console that changes any of
     this posts to a route of its own with its own guard.

     Joined against the bookings so a row can name the founder and the mentor
     rather than two opaque ids — the console is read by a person trying to
     answer "where is this person's money", and an id alone never answers it. */
  if (path === '/api/admin/ledger' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);

    const [pays, pyts, rfds, exceptions, totals, bookings, accounts] = await Promise.all([
      ledger.payments(), ledger.payouts(), ledger.refunds(),
      ledger.exceptions(), ledger.totals(), experts.listBookings(),
      payoutAccounts.allAccounts(),
    ]);
    const byId = new Map(bookings.map((b) => [b.id, b]));
    const name = (id) => byId.get(id) ?? {};

    json(res, 200, {
      payments: pays.map((r) => ({
        ...r,
        mentorName: name(r.bookingId).mentorName ?? '',
        display: { amount: formatInr(r.amountPaise), refunded: formatInr(r.refundedPaise ?? 0) },
      })).sort((a, b) => b.createdAt - a.createdAt),

      payouts: pyts.map((r) => ({
        ...r,
        mentorName: name(r.bookingId).mentorName ?? '',
        outcome: name(r.bookingId).outcome ?? null,
        display: {
          gross: formatInr(r.grossPaise),
          mentor: formatInr(r.mentorPaise),
          platformFee: formatInr(r.platformFeePaise),
        },
      })).sort((a, b) => b.createdAt - a.createdAt),

      refunds: rfds.map((r) => ({
        ...r,
        founderId: name(r.bookingId).founderId ?? null,
        mentorName: name(r.bookingId).mentorName ?? '',
        display: { amount: formatInr(r.amountPaise) },
      })).sort((a, b) => b.createdAt - a.createdAt),

      exceptions: exceptions.map((e) => ({ ...e, display: { amount: e.amountPaise == null ? '' : formatInr(e.amountPaise) } })),

      /* Which mentors can actually be paid. The single most common reason a
         payout is stuck, and previously invisible. */
      payoutAccounts: accounts.map((a) => ({
        mentorId: a.mentorId,
        state: a.state,
        linkedAccountId: a.linkedAccountId,
        requirements: a.requirements ?? [],
        /* Why the provider last said no. An administrator asked "why can this
           mentor not be paid" and the console could only say NOT_STARTED,
           which is the symptom. This is the answer. */
        lastError: a.lastError ?? null,
        updatedAt: a.updatedAt,
      })),

      totals: {
        ...totals,
        display: {
          captured: formatInr(totals.capturedPaise),
          mentorPaid: formatInr(totals.mentorPaidPaise),
          mentorOwed: formatInr(totals.mentorOwedPaise),
          platformFee: formatInr(totals.platformFeePaise),
          refunded: formatInr(totals.refundedPaise),
        },
      },
      provider: { ...rzp.providerInfo(), route: rzp.routeEnabled() },
    });
    return true;
  }

  /* The audit trail. Optionally for one booking, which is how a support
     conversation about one payment is actually conducted. */
  if (path === '/api/admin/ledger/audit' && req.method === 'GET') {
    const g = adminOnly(session); if (g) return deny(g);
    json(res, 200, {
      audit: await ledger.auditTrail({
        bookingId: url.searchParams.get('bookingId') || null,
        limit: Math.min(500, Number(url.searchParams.get('limit')) || 200),
      }),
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
      provider: { ...rzp.providerInfo(), route: rzp.routeEnabled() },
      events: await rzp.seenEvents(),
      exceptions: (await ledger.exceptions()).length,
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
/**
 * Mint the provider order for a booking, and open its ledger row.
 *
 * One function for both doors — the first booking and the resume from the
 * Pay Now bar — because a second order against one booking is a second thing
 * a founder can accidentally pay for. `openPayment` refuses a different order
 * id for a booking that already has one, so even a caller that skipped the
 * `providerOrderId` check upstream cannot create the double charge.
 *
 * The amount is the booking's own. It has never been anywhere near a request
 * body: `createBooking` computed it from the mentor's record and stamped it.
 */
async function openOrderFor(booking) {
  const order = await rzp.createOrder({
    amountPaise: booking.founderTotalPaise,          // the SERVER's number
    receipt: `expert:${booking.id}`,
    notes: {
      kind: 'expert_session',
      bookingId: booking.id,
      mentorId: booking.mentorId,
      founderId: booking.founderId,
    },
  });
  const withOrder = await experts.attachOrder(booking.id, { provider: 'razorpay', orderId: order.id });

  /* `attachOrder` is first-writer-wins, so the order this booking actually
     has may not be the one we just minted — a request that got here first
     already claimed it. Everything below, and everything handed back to the
     browser, uses the WINNER. The loser is an unpaid order at Razorpay that
     nobody will ever be shown; it costs nothing and expires on its own. */
  const orderId = withOrder.providerOrderId ?? order.id;

  await ledger.openPayment({
    bookingId: booking.id,
    founderId: booking.founderId,
    mentorId: booking.mentorId,
    orderId,
    amountPaise: booking.founderTotalPaise,
    currency: booking.currency ?? 'INR',
  }).catch((err) => log.warn(`  [LEDGER] could not open a payment row for ${booking.id} — ${err.message}`));

  await ledger.audit('payment.created', {
    bookingId: booking.id,
    actor: booking.founderId,
    amountPaise: booking.founderTotalPaise,
    detail: orderId,
  });

  return { booking: withOrder, order: { ...order, id: orderId } };
}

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
  const transfer = event?.payload?.transfer?.entity ?? null;
  const account  = event?.payload?.account?.entity ?? null;
  const product  = event?.payload?.product?.entity ?? null;

  /* ── Route: the mentor's share ────────────────────────────────────────
     `transfer.processed` is the only thing that makes a payout PAID on a
     live deployment. Release is a request; this is the provider saying it
     happened. Matched by transfer id, which is unique in the ledger, so a
     retry lands on the same row and does nothing the second time. */
  if (kind === 'transfer.processed' || kind === 'transfer.failed') {
    const row = await ledger.payoutByTransfer(transfer?.id);
    if (!row) return { ok: true, kind: 'noop', reason: 'no payout for that transfer' };
    const paid = kind === 'transfer.processed';
    try {
      await ledger.setPayoutStatus(row.bookingId, {
        status: paid ? 'PAID' : 'FAILED',
        transferId: transfer?.id,
        error: paid ? null : (transfer?.error?.description ?? 'the transfer failed'),
        detail: paid ? 'confirmed by the provider' : '',
      });
      await experts.markPayoutState(row.bookingId, {
        status: paid ? 'paid' : 'failed',
        transferId: transfer?.id,
        error: paid ? null : (transfer?.error?.description ?? 'the transfer failed'),
      }).catch(() => {});
      await ledger.audit(paid ? 'payout.completed' : 'payout.failed', {
        bookingId: row.bookingId, actor: 'provider', amountPaise: row.mentorPaise, detail: transfer?.id ?? '',
      });
    } catch (err) {
      /* An illegal transition here is not a failure of the webhook — a
         transfer that was already reversed cannot become paid, and the right
         answer is to say so and stop retrying. */
      return { ok: true, kind: 'transfer_ignored', bookingId: row.bookingId, reason: err.code ?? err.message };
    }
    return { ok: true, kind: paid ? 'payout_paid' : 'payout_failed', bookingId: row.bookingId };
  }

  /* Money reaching the mentor's bank. Nothing in the ledger changes — the
     transfer already said the money was theirs — but it is worth a line. */
  if (kind === 'settlement.processed') {
    return { ok: true, kind: 'settlement', detail: event?.payload?.settlement?.entity?.id ?? null };
  }

  /* ── Route onboarding ────────────────────────────────────────────────
     Whether a mentor may be paid at all. The state is taken from the event
     rather than polled, so a mentor who finishes their KYC sees ACTIVE
     without pressing anything. */
  if (kind.startsWith('product.route.') || kind.startsWith('account.')) {
    const accountId = product?.account_id ?? account?.id ?? null;
    const mentorId = await payoutAccounts.mentorForAccount(accountId);
    if (!mentorId) return { ok: true, kind: 'noop', reason: 'no mentor for that linked account' };

    const activationStatus = product?.activation_status
      ?? (kind === 'product.route.activated' ? 'activated'
        : kind === 'product.route.under_review' ? 'under_review'
          : kind === 'product.route.needs_clarification' ? 'needs_clarification' : null);

    const next = await payoutAccounts.applyProviderState(mentorId, {
      activationStatus,
      accountStatus: account?.status ?? null,
      requirements: product?.requirements ?? null,
      detail: kind,
    });
    await ledger.audit('payout_account.state', { actor: 'provider', detail: `${mentorId} · ${next.state} · ${kind}` });
    return { ok: true, kind: 'payout_account', mentorId, state: next.state };
  }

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

    /* And the ledger row, when this refund is one we started. A refund an
       administrator issued in the Razorpay dashboard has no row here, and
       that is fine — the booking above still records it. */
    const row = await ledger.refundByProviderId(refund?.id);
    if (row) {
      const to = status === 'processed' ? 'COMPLETED' : status === 'failed' ? 'FAILED' : 'PROCESSING';
      await ledger.setRefundStatus(row.key, { status: to, refundId: refund?.id, detail: kind }).catch(() => {});
      if (to === 'COMPLETED') {
        await ledger.audit('refund.completed', { bookingId: booking.id, actor: 'provider', amountPaise: row.amountPaise, detail: refund?.id });
      }
      if (to === 'FAILED') {
        await ledger.audit('refund.failed', { bookingId: booking.id, actor: 'provider', amountPaise: row.amountPaise, detail: refund?.id });
      }
    }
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

    /* The money has arrived. Open the ledger rows, and put the mentor's share
       on hold at Razorpay — held, not sent. Nothing below this line can fail
       in a way that un-takes the payment: the founder has paid and the
       booking is confirmed regardless of what the provider says about the
       transfer, which is why it is awaited and swallowed rather than thrown. */
    await settlement.onPaymentCaptured(next, { paymentId }).catch((err) => {
      log.warn(`  [PAYMENT] the ledger could not be updated for ${next.id} — ${err.message}`);
    });

    return { ok: true, kind: 'expert_session', bookingId: next.id, paymentStatus: next.paymentStatus };
  } catch (err) {
    /* An amount mismatch is the one failure here worth an error line: it
       means what was captured is not what was quoted, and somebody has to
       look at it. */
    if (err.code === 'AMOUNT_MISMATCH') {
      log.error(`  [PAYMENT] AMOUNT MISMATCH on booking ${booking.id} — ${err.message}`);
    }
    /* Two captures against one booking. The booking keeps the first, and this
       records the second so it shows up as an exception rather than as a line
       in a log nobody reads — there is money at Razorpay that this product is
       not holding anything against, and somebody has to send it back. */
    if (err.code === 'DUPLICATE_PAYMENT') {
      log.error(`  [PAYMENT] DUPLICATE PAYMENT on booking ${booking.id} — ${err.message}`);
      await ledger.flagDuplicatePayment(booking.id, paymentId, err.message).catch(() => {});
      await ledger.audit('payment.duplicate', {
        bookingId: booking.id, actor: 'provider', amountPaise: amountPaise ?? null, detail: paymentId ?? '',
      });
    }
    return { ok: false, kind: 'expert_session', bookingId: booking.id, reason: err.code ?? err.message };
  }
}
