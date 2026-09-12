/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the price list.

   Every number this product charges lives in this file and nowhere else.
   Not in a component, not in a route handler, not in a template string. One
   place, so changing a price is one edit and reading the price list is one
   file.

   One currency:

     INR — real money, in PAISE. Buys expert sessions, and nothing else.

   Reports, Prototypes and APIs are free. There is no usage unit, no wallet
   and no internal balance anywhere in the product; the only thing that has a
   price is a conversation with a real person, and that price is set by the
   person having it. Product Credits used to sit alongside this and were
   removed — the whole of that removal is that the concept is gone, not
   hidden behind a zero.

   Amounts of money are integers of paise, everywhere, always. ₹1,000 is
   100000. This is not fussiness: 0.2 * 1000 is 200.00000000000003 in IEEE
   754, and a rounding error in a mentor's payout is a support conversation
   you cannot win. Integers do not drift.

   Resolution order, lowest to highest:

     1. the defaults below      what ships
     2. the environment         .env, for a deploy-time change
     3. data/pricing.json       the admin overlay, for a change with no deploy

   `pricing()` resolves all three on every read, so an administrator changing
   a fee percentage takes effect on the next request without a restart.
   ───────────────────────────────────────────────────────────────────────── */

import { readJson } from './store.js';

const num = (key, fallback) => {
  const v = Number(process.env[key]);
  return Number.isFinite(v) ? v : fallback;
};

/* ── how the mentor's share actually reaches them ────────────────────────
   Read before DEFAULTS because the dispute window's default depends on it.

     'manual'  the platform holds the whole payment and pays the mentor by
               hand — a UPI transfer made by a person — within
               `payoutDueHours`. Nothing is allocated at the provider, and a
               payout becomes an item on somebody's list rather than an API
               call. This is what the product does today.

     'route'   Razorpay Route. The mentor's share is allocated to a linked
               account in their own name as a held transfer at capture, and
               released when the session is judged delivered. The code for it
               is intact and every path still branches on this flag, so
               turning it back on is one environment variable rather than a
               re-implementation.

   WHY MANUAL IS THE DEFAULT: Route requires each mentor to complete a
   Razorpay linked-account onboarding — bank details, KYC, an activation that
   takes days and can be refused — before the platform can pay them a rupee.
   For a platform paying a handful of mentors a month that is a large amount
   of machinery, owned by somebody else, standing between a person and money
   they have earned. A UPI transfer is thirty seconds.

   WHAT IS GIVEN UP, said plainly because it is real: a hand transfer is a
   promise rather than a mechanism. Nothing stops the platform being late.
   The product answers that the only way software can — it writes down what
   is owed, to whom, and when it was due, and shows it to both sides — but
   the discipline is a person's. */
const PAYOUT_MODE = process.env.VWP_PAYOUT_MODE === 'route' ? 'route' : 'manual';

/* ──────────────────────────────────────────────────────────── the defaults ── */

export const DEFAULTS = {
  payoutMode: PAYOUT_MODE,

  /* How long after a session becomes payable the platform has to have paid.

     This is a PROMISE, not a mechanism — see PAYOUT_MODE above. It is on the
     mentor's terms, on their earnings page and on the admin's queue, and a
     payout past it is drawn as overdue rather than quietly ageing. */
  payoutDueHours: num('VWP_PAYOUT_DUE_HOURS', 48),

  /* ── experts: real money ────────────────────────────────────────────────
     The platform's cut, as a percentage of the mentor's own price. The
     mentor sets their price (features already carry `sessionPriceInr` on
     every mentor record); this sets what the platform adds on top.

         founder pays = mentor price + mentor price × fee%
         mentor gets  = mentor price

     Configurable because 20% is a business decision, not a law, and the day
     it changes must not be the day somebody greps for "200" across the
     codebase. */
  expertPlatformFeePct: num('VWP_EXPERT_PLATFORM_FEE_PCT', 20),

  /* ── how the fee relates to the price ────────────────────────────────────
     Two honest arrangements, and the product has to pick one and say which:

       'inclusive'   the mentor's listed price is what the FOUNDER pays.
                     The platform's cut comes out of it.

                         founder pays  = mentor price          (100000)
                         platform fee  = price x fee%          ( 20000)
                         mentor gets   = price - platform fee  ( 80000)

       'additive'    the mentor's listed price is what the MENTOR keeps.
                     The platform's cut is added on top.

                         mentor gets   = mentor price          (100000)
                         platform fee  = price x fee%          ( 20000)
                         founder pays  = price + platform fee  (120000)

     'inclusive' is the marketplace shape the product sells today: a founder
     is quoted a mentor's price and pays exactly that, and the split behind
     it is the platform's business rather than a surcharge on the buyer.

     Configurable rather than hard-coded because it is a business decision,
     and STAMPED onto every booking at creation, so changing it tomorrow
     cannot rewrite what a session sold today was sold under. */
  expertFeeModel: (process.env.VWP_EXPERT_FEE_MODEL === 'additive' ? 'additive' : 'inclusive'),

  /* Used only for a mentor who is marked paid but has not named a price.
     A mentor whose priceMode is 'free' stays free — this does not overrule
     them, it only fills a blank. */
  expertDefaultPriceInr: num('VWP_EXPERT_DEFAULT_PRICE_INR', 1000),

  /* The session lengths the product offers. Matches the four the mentor
     console already offers, so the two cannot disagree. */
  expertSessionMinutes: [15, 30, 45, 60],
  expertDefaultSessionMins: num('VWP_EXPERT_SESSION_MINS', 30),

  /* ── refunds and payouts ──────────────────────────────────────────────── */
  refundPolicy: {
    /* Cancel this long before the session and the founder is made whole. */
    fullRefundHours: num('VWP_REFUND_FULL_HOURS', 24),
    /* Cancel inside that window and this much comes back. */
    lateRefundPct: num('VWP_REFUND_LATE_PCT', 50),
    /* A mentor who does not appear refunds everything, regardless of when. */
    mentorNoShowRefundPct: num('VWP_REFUND_NO_SHOW_PCT', 100),
    /* Whether the platform fee is returned on a full refund. Returning it is
       the friendlier answer and the default; a business that has already paid
       a payment-gateway fee may decide otherwise. */
    refundPlatformFee: process.env.VWP_REFUND_PLATFORM_FEE !== 'false',
  },

  /* How long after a completed session before the mentor's money is eligible
     to be paid out. The window exists so a dispute has somewhere to happen
     before the money is gone.

     Set it to 0 to release the mentor's share the moment the meeting passes
     the completion rules. */
  /* Zero under manual payouts, and that is a considered trade rather than an
     oversight. The hold exists so a dispute has somewhere to happen before
     the money is gone; the promise made to mentors is payment within 48
     hours of the session, and a 72-hour window inside a 48-hour promise is
     two rules that cannot both be kept. Under manual payouts the money is
     still in the platform's own balance until a person sends it, so the
     window a dispute needs is the one before somebody presses Record payment
     — which is the same window, owned by a human rather than a timer. Route
     mode keeps the 72 hours, because there the release is automatic and
     nobody is looking. */
  payoutHoldHours: num('VWP_PAYOUT_HOLD_HOURS', PAYOUT_MODE === 'manual' ? 0 : 72),

  /* ── what each way a meeting can end is worth ──────────────────────────
     One table, seven outcomes, and every one of them names BOTH numbers —
     what comes back to the founder and whether the platform keeps its fee.
     Written out rather than inferred, because "we refund the founder" and
     "we waive our fee" are two decisions and a product that only writes the
     first one down ends up making the second by accident.

     `refundPct` is a percentage of what the founder actually paid.
     `keepPlatformFee` decides whether the 20% is retained out of whatever is
     NOT refunded; on a 100% refund it is meaningless and ignored.
     `payMentor` is whether the mentor's share becomes payable at all.

     A mentor who does not turn up costs the platform its fee as well as the
     mentor their money. That is deliberate and it is the rule the whole
     feature was asked for: the platform charges for a meeting that happened,
     and nothing happened. */
  outcomes: {
    completed:          { refundPct: 0,   keepPlatformFee: true,  payMentor: true,  label: 'the session was delivered' },
    mentor_no_show:     { refundPct: 100, keepPlatformFee: false, payMentor: false, label: 'the mentor did not attend' },
    mentor_cancelled:   { refundPct: 100, keepPlatformFee: false, payMentor: false, label: 'the mentor cancelled' },
    founder_no_show:    { refundPct: num('VWP_FOUNDER_NO_SHOW_REFUND_PCT', 0),
                          keepPlatformFee: true,  payMentor: true,  label: 'the founder did not attend' },
    both_no_show:       { refundPct: num('VWP_BOTH_NO_SHOW_REFUND_PCT', 100),
                          keepPlatformFee: false, payMentor: false, label: 'neither side attended' },
    technical_failure:  { refundPct: num('VWP_TECH_FAILURE_REFUND_PCT', 100),
                          keepPlatformFee: false, payMentor: false, label: 'the meeting could not take place' },
    /* Rescheduling is not an outcome that moves money. It is here so that
       the table is exhaustive and nobody has to guess. */
    rescheduled:        { refundPct: 0,   keepPlatformFee: true,  payMentor: false, label: 'moved to another time' },
  },

  /* ── when a meeting counts as delivered ────────────────────────────────
     The rules the SERVER applies. Nothing a browser sends can substitute for
     any of them.

     `minPresenceSec` is per side and is measured from the meeting record's
     own attendance log, which is written by the presence heartbeat rather
     than by anything either participant can assert.

     `graceMinutes` is how long after the agreed start a mentor has before
     not being there becomes a no-show. `settleAfterMinutes` is how long
     after the scheduled END the sweep waits before deciding an outcome for
     a meeting nobody closed. */
  completion: {
    minPresenceSec: num('VWP_MEETING_MIN_PRESENCE_SEC', 120),
    minDurationSec: num('VWP_MEETING_MIN_DURATION_SEC', 300),
    graceMinutes: num('VWP_MEETING_GRACE_MINUTES', 15),
    settleAfterMinutes: num('VWP_MEETING_SETTLE_AFTER_MINUTES', 30),
  },

};

/* ─────────────────────────────────────────────────────────── the overlay ── */

/* Only these may be changed from the admin panel. A key that is not on this
   list cannot be written into the overlay, so an admin endpoint cannot be
   talked into redefining something that is not a price. */
export const ADMIN_EDITABLE = new Set([
  'expertPlatformFeePct',
  'expertFeeModel',
  'expertDefaultPriceInr',
  'expertDefaultSessionMins',
  'refundPolicy',
  'payoutHoldHours',
  'payoutDueHours',
  'outcomes',
  'completion',
]);

let overlay = null;

async function loadOverlay() {
  if (overlay === null) overlay = (await readJson('pricing', { values: {}, history: [] })).values ?? {};
  return overlay;
}

/** Drop the cached overlay so the next read hits disk. */
export function invalidatePricing() { overlay = null; }

/**
 * The live price list: defaults, then environment, then the admin overlay.
 * Shallow-merged one level deep so an admin can change ONE field of a nested
 * group without having to restate the rest of it.
 */
export async function pricing() {
  const o = await loadOverlay();
  const out = { ...DEFAULTS };
  for (const [k, v] of Object.entries(o)) {
    if (!ADMIN_EDITABLE.has(k)) continue;
    out[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? { ...DEFAULTS[k], ...v } : v;
  }
  return out;
}

/* ─────────────────────────────────────────────────────────────── display ── */

/* Money crosses the wire as paise and is formatted for people here. Both
   halves in one file so a "₹1,200" on a screen and a 120000 in the ledger can
   never come from two different ideas of what the amount is. */
/**
 * The split, in one expression, for one price.
 *
 * THE ONLY PLACE THE 80/20 IS COMPUTED. `quote()` calls it when a booking is
 * created and stamps the result; every other surface — the payout, the
 * refund, the admin ledger, the mentor's earnings — reads that stamp rather
 * than doing the arithmetic again. Two places computing the same split is how
 * a mentor is paid one number and shown another.
 *
 * Integer paise in, integer paise out, one rounding, and the two halves are
 * guaranteed to add up to the whole because the second is a subtraction
 * rather than a second percentage.
 */
export function split(listedPaise, { feePct, feeModel }) {
  const listed = Math.max(0, Math.round(Number(listedPaise) || 0));
  const pct = Math.min(100, Math.max(0, Number(feePct) || 0));

  if (feeModel === 'additive') {
    const platformFeePaise = Math.round((listed * pct) / 100);
    return {
      feeModel: 'additive',
      platformFeePct: pct,
      expertBasePaise: listed,
      platformFeePaise,
      founderTotalPaise: listed + platformFeePaise,
      mentorPayoutPaise: listed,
    };
  }

  const platformFeePaise = Math.round((listed * pct) / 100);
  return {
    feeModel: 'inclusive',
    platformFeePct: pct,
    expertBasePaise: listed,
    platformFeePaise,
    founderTotalPaise: listed,
    /* Subtracted, never a second percentage: 80% of 100001 and 100001 minus
       20% of 100001 are not the same integer, and only one of them leaves
       the platform holding exactly its fee. */
    mentorPayoutPaise: listed - platformFeePaise,
  };
}

export const paiseToInr = (paise) => Math.round(paise) / 100;
export const inrToPaise = (inr) => Math.round(Number(inr) * 100);
export const formatInr = (paise) =>
  `₹${paiseToInr(paise).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
