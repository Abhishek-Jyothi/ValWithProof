/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the meter.

   This is the paywall, and it lives in the gateway because the gateway is
   already the only thing every request passes through. Reports, Prototypes,
   APIs and Experts are four separate processes on loopback ports; nothing
   reaches any of them except through the proxy in server.js. So the charge
   can be applied here, before the forward — and not one file inside
   features/ has to know that money exists.

   That is worth stating plainly, because it is the reason this design was
   chosen over the obvious one: NOTHING UNDER features/ IS MODIFIED BY THIS
   FILE. The gate is a proxy concern, and it stays one.

   ── what is charged ──────────────────────────────────────────────────────

   Exactly one thing: a session with a mentor who has named a price. Reports,
   Prototypes and APIs are free — not zero-priced, but unpriced. There is no
   expression anywhere in this file that could charge for a download, which
   is a stronger guarantee than a zero in a price list.

   This file used to also meter Product Credits on report and prototype
   downloads. That whole system is gone: no wallet, no ledger, no SKUs, no
   402 on a download. What is left is the one gate that guards real money
   owed to a real person.
   ───────────────────────────────────────────────────────────────────────── */

import * as experts from './experts.js';
import * as holds from './holds.js';

/* ── the metered surface ─────────────────────────────────────────────────
   Expert bookings are the paid surface of the product, and the whole of it.
   Kept as a named constant rather than inlined into the matcher so "what
   costs money here" is one line somebody can read. */
const EXPERT_BOOKING = { method: 'POST', path: '/f/experts/api/bookings' };

export function isExpertBooking(method, path) {
  return method === EXPERT_BOOKING.method && path === EXPERT_BOOKING.path;
}

/** Every route this file will ever charge for, for the admin/debug view. */
export function meteredRoutes() {
  return {
    money: [{ ...EXPERT_BOOKING, note: 'real INR, paid to a real person' }],
    free: [
      'downloading a report', 'downloading a prototype',
      'generating anything', '/f/apis-api/*', '/f/apis/*',
      'everything not listed under money',
    ],
  };
}

/* ─────────────────────────────────────────────────────────────── helpers ── */

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  });
  res.end(payload);
}

/** Buffer a request body so it can be inspected and then replayed upstream. */
async function buffer(req, limit = 2_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) { req.destroy(); throw new Error('body too large'); }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Expert bookings are real money, and the only thing in the product that is.
 *
 * A booking for a paid mentor is refused with 402 and a server-computed
 * quote. The founder pays; a paid `expert_bookings` row appears; the same
 * request, replayed, finds that row and is forwarded. The Experts feature
 * only ever sees bookings that are already paid for, which is why it needed
 * no changes to stop giving sessions away.
 */
export async function gateExpertBooking({ req, res, session, forward, mentorFor }) {
  let body;
  try { body = await buffer(req); } catch { return json(res, 413, { error: 'body too large' }); }

  let parsed = {};
  try { parsed = JSON.parse(body.toString('utf8') || '{}'); } catch { /* let the feature complain */ }
  const mentorId = String(parsed.mentorId ?? '');

  const mentor = mentorId ? mentorFor(mentorId) : null;
  /* An unknown mentor is the feature's error to report, not ours. */
  if (!mentor) return forward(body, {});

  const q = await experts.quote(mentor);
  if (!q.isPaid) return forward(body, {});   // this mentor does not charge

  if (!session || session.role !== 'founder') {
    return json(res, 401, {
      error: 'sign_in_required',
      detail: 'Sign in as a founder to book a paid expert session.',
    });
  }

  /* Already paid for and not yet used? Spend the ticket and let the booking
     through. `claimPaidBooking` does the find and the consume in one critical
     section, so one payment cannot admit two sessions.

     Spent BEFORE the forward, because the other order — forward, then charge —
     hands out a session to somebody who has not paid if the second step ever
     fails. The price of this order is `onRefused`: the feature downstream can
     still say no (the slot went while the page was open), and a founder who
     paid and got a 409 must not also have lost the ticket. It goes back, and
     the next attempt finds it. */
  const paid = await experts.claimPaidBooking(session.sub, mentorId);
  if (paid) {
    return forward(body, {
      headers: { 'x-vwp-expert-booking': paid.id },
      onRefused: (status) => experts.releasePaidBooking(paid.id, {
        reason: `the Experts feature refused the booking (${status})`,
      }),
    });
  }

  /* ── hold the hours while they pay ────────────────────────────────────
     This founder is about to be sent to a payment sheet for these specific
     slots. Between here and the money landing, the Experts feature has no
     booking to reserve them with — so for those few minutes the hours are
     open to everybody, and two founders can pay for the same one.

     Held here, by the founder, for fifteen minutes. The slot picker reads
     these back (see the mentor transform in server.js) so the next founder
     never sees the hour at all, and the hold releases itself when the real
     booking appears or the clock runs out.

     A slot somebody else already holds is refused with 409 rather than sold
     twice — and refused BEFORE the 402, because taking a founder's money for
     an hour that is already gone is exactly the failure this prevents. */
  const wanted = Array.isArray(parsed.options) ? parsed.options : [];
  if (wanted.length) {
    const got = await holds.hold({ mentorId, founderId: session.sub, slots: wanted });
    if (!got.ok) {
      return json(res, 409, {
        error: 'slot_taken',
        detail: wanted.length === 1
          ? 'Somebody is part-way through booking that time. Pick another — it frees up again if they do not finish.'
          : 'Somebody is part-way through booking every time you offered. Reload the mentor and pick again.',
        taken: got.taken,
      });
    }
  }

  return json(res, 402, paymentRequired(q, mentorId));
}

/**
 * The 402 an unpaid expert session answers with.
 *
 * Shared, because there are now three doors into the same room — booking a
 * slot in the Experts feature, starting an instant meeting from a mentor's
 * profile, and opening the conversation with them — and a founder who meets
 * the paywall at one of them should not be shown a different thing than at
 * another. The shell's payment sheet reads exactly these fields.
 *
 * `reason` is what the sheet puts at the top. It is the only thing that
 * differs between the three, because the price does not: one payment buys the
 * session, and the session is the meeting AND the conversation around it. A
 * founder who pays at the inbox has bought the same thing as one who pays at
 * the calendar, and both get both.
 */
export function paymentRequired(quote, mentorId, { instant = false, chat = false } = {}) {
  const what = chat ? 'chat' : instant ? 'instant' : 'session';
  const lead = {
    chat: 'Messaging this mentor is part of a session',
    instant: 'This instant session',
    session: 'This session',
  }[what];

  return {
    error: 'payment_required',
    /* The sentence comes from the quote, which knows which fee model is in
       force. Writing it here meant a 402 that said the fee was added on top
       while the price sheet two clicks later said it came out of the price. */
    detail: `${lead} — ${quote.display.total}. `
      + (quote.feeModel === 'additive'
        ? 'The mentor sets their own price; the platform fee is added on top of it.'
        : 'The mentor sets the price and you pay exactly that — you never pay the mentor directly, and they are only paid once the session has happened.')
      + (chat ? ' One payment opens the conversation and books your time with them.' : ''),
    currency: 'INR',
    quote,
    mentorId,
    instant,
    chat,
    unlocks: what,
    paymentKind: 'expert_session',
  };
}
