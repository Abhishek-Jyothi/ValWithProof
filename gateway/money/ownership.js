/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — who owns what.

   The Experts feature is single-tenant. Its bookings carry no founder id and
   `data/account.json` holds exactly one founder, because when it was written
   a founder was a role rather than an account and there was only ever one
   person on the other side of the screen.

   Founders are accounts now — with payments and expert sessions they have
   paid real money for — and that assumption became a bug with a privacy
   edge: every founder saw every other founder's bookings and messages, and a
   meeting room named whoever `account.json` said, whatever actually happened.

   The feature is not going to be rewritten to fix this. It does not need to
   be. The gateway already stands in front of every request the Experts app
   answers, so it can hold the one fact the feature never recorded:

       booking id  →  the founder who created it

   Written when the booking is created (the gateway is already there, gating
   payment), and read on the way back to filter what each founder is allowed
   to see. The feature keeps its one shared file and its single account; what
   changes is that nobody is handed somebody else's rows out of it.

   ── legacy ───────────────────────────────────────────────────────────────

   Bookings made before this existed have no owner. They are shown to
   everyone rather than to no one: hiding real records somebody made
   yesterday, to enforce a rule invented today, breaks a working product to
   satisfy a tidiness argument. They are marked `legacy: true` so the
   distinction is visible rather than silent, and they age out naturally as
   they complete.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './store.js';

const OWNERS = 'booking_owners';
const FALLBACK = { owners: {}, since: null };

/**
 * Record that this founder created this Experts booking, and which payment
 * bought it.
 *
 * `expertBookingId` is the `expert_bookings` row the meter spent to let this
 * request through — the money side of the same event. It is recorded here for
 * one reason: when the mentor declines, something has to know what to refund.
 *
 * Before this field existed the two halves had no link at all. The gateway
 * spent a ticket, the Experts feature wrote a booking, and nothing anywhere
 * connected them — so the mentor console's Decline button told the founder
 * "your payment is refunded in full" and refunded nothing, because there was
 * no way to find out what "it" was. The sentence was in the product for as
 * long as the button was.
 *
 * Null for a free mentor's booking, which has no payment to point at.
 */
export async function claim(bookingId, founderId, expertBookingId = null) {
  if (!bookingId || !founderId) return null;
  return mutate(OWNERS, FALLBACK, (store) => {
    if (store.owners[bookingId]) return { value: undefined, out: store.owners[bookingId] };
    const row = { founderId, expertBookingId: expertBookingId || null, at: Date.now() };
    return {
      value: {
        ...store,
        owners: { ...store.owners, [bookingId]: row },
        /* When ownership started being recorded. Anything the Experts store
           holds from before this moment is legacy by definition, and this is
           how that is decided rather than guessed. */
        since: store.since ?? Date.now(),
      },
      out: row,
    };
  });
}

/** The founder who owns a booking, or null if nobody claimed it. */
export async function ownerOf(bookingId) {
  const store = await readJson(OWNERS, FALLBACK);
  return store.owners[bookingId]?.founderId ?? null;
}

/**
 * The payment behind an Experts booking, or null if it was free — or made
 * before this was recorded.
 *
 * Null is answered honestly and the caller must treat it as "there is nothing
 * to refund here", never as "refund failed". A free session and a legacy row
 * look the same from here, and neither has money to send back.
 */
export async function paymentOf(bookingId) {
  const store = await readJson(OWNERS, FALLBACK);
  return store.owners[bookingId]?.expertBookingId ?? null;
}

/**
 * May this founder see this booking?
 *
 * True for their own, and for anything from before ownership was recorded.
 * False for another founder's — which is the whole point.
 */
export async function visibleTo(bookingId, founderId) {
  const store = await readJson(OWNERS, FALLBACK);
  const row = store.owners[bookingId];
  if (!row) return true;                    // legacy, or never claimed
  return row.founderId === founderId;
}

/**
 * Filter a list of Experts bookings down to what this founder may see.
 *
 * One read of the owner map for the whole list rather than one per row —
 * this runs on every page load of the Experts app.
 */
export async function filterBookings(bookings, founderId) {
  if (!Array.isArray(bookings)) return bookings;
  const store = await readJson(OWNERS, FALLBACK);
  return bookings
    .filter((b) => {
      const row = store.owners[b?.id];
      if (!row) return true;                // legacy
      return row.founderId === founderId;
    })
    .map((b) => (store.owners[b?.id] ? b : { ...b, legacy: true }));
}

/**
 * Every claimed booking, as bookingId → founderId.
 *
 * One read for a whole sweep. `ownerOf` answers the same question for one
 * booking and re-reads the file to do it, which is right for a single route
 * and wrong for the inbox, where the caller is asking about every
 * conversation a person is in at once.
 */
export async function ownerMap() {
  const store = await readJson(OWNERS, FALLBACK);
  const out = Object.create(null);
  for (const [bookingId, row] of Object.entries(store.owners)) out[bookingId] = row.founderId;
  return out;
}

/** Everything one founder owns, for the meeting-room gate. */
export async function bookingsOwnedBy(founderId) {
  const store = await readJson(OWNERS, FALLBACK);
  return Object.entries(store.owners)
    .filter(([, row]) => row.founderId === founderId)
    .map(([bookingId]) => bookingId);
}

/** Counts for the admin console. */
export async function stats() {
  const store = await readJson(OWNERS, FALLBACK);
  const owners = Object.values(store.owners);
  return {
    claimed: owners.length,
    founders: new Set(owners.map((o) => o.founderId)).size,
    since: store.since,
  };
}
