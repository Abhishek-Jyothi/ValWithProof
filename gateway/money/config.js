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

/* ──────────────────────────────────────────────────────────── the defaults ── */

export const DEFAULTS = {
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
     before the money is gone. */
  payoutHoldHours: num('VWP_PAYOUT_HOLD_HOURS', 72),

};

/* ─────────────────────────────────────────────────────────── the overlay ── */

/* Only these may be changed from the admin panel. A key that is not on this
   list cannot be written into the overlay, so an admin endpoint cannot be
   talked into redefining something that is not a price. */
export const ADMIN_EDITABLE = new Set([
  'expertPlatformFeePct',
  'expertDefaultPriceInr',
  'expertDefaultSessionMins',
  'refundPolicy',
  'payoutHoldHours',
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
export const paiseToInr = (paise) => Math.round(paise) / 100;
export const inrToPaise = (inr) => Math.round(Number(inr) * 100);
export const formatInr = (paise) =>
  `₹${paiseToInr(paise).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
