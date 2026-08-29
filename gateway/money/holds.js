/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — holding a slot while somebody pays for it.

   The Experts feature already refuses to book an hour that is spoken for: a
   booking that is pending, rescheduled or confirmed takes its slot — and
   every slot it still has on offer — off the market. That covers the whole
   life of a booking except the minute that matters most.

   THE GAP: a paid mentor's booking does not exist until the payment lands.
   The founder picks Tuesday 10:30, is answered 402, and goes off to a card
   form. For as long as they are in it, that hour is open — to the next
   founder, and to the same founder in another tab. Two people pay, one gets
   the hour, and the other is holding a session they cannot use and has to be
   refunded for something they did nothing wrong in.

   Losing the race at the checkout is a bad experience. Losing it after
   paying is a worse one, and it is the one this file removes.

   ── what a hold is ───────────────────────────────────────────────────────

   A claim on one mentor's hours, by one founder, that expires on its own.
   Placed the moment the gateway answers 402 for specific slots; released the
   moment the real booking exists (which reserves them properly), or when the
   founder walks away, or when the clock runs out.

   TTL is fifteen minutes: long enough to find a card, add a UPI app, or
   restart a failed attempt, and short enough that a mentor's Tuesday morning
   is not held hostage by somebody who closed the tab.

   Deliberately NOT a booking. Nothing here has an id a founder can see, a
   status, or money attached. It is a reservation that either becomes a
   booking or evaporates, and it is stored apart from bookings so that
   nothing reading the ledger can mistake one for the other.

   ── the guarantee, and its limit ─────────────────────────────────────────

   Every read-and-write below happens inside one `mutate`, so two founders
   racing for the same hour cannot both be told yes — the store's critical
   section decides, not whoever's callback ran first.

   That guarantee is exactly as strong as the driver behind it. On `json` and
   `memory` it holds within one Node process and is worthless across two; on
   `supabase` it holds across processes, because it comes from Postgres. This
   is the same caveat the rest of the money layer carries and it is stated
   again here because this is the file where losing it means double-booking a
   real person's morning.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './store.js';

const HOLDS = 'slot_holds';
const FALLBACK = { holds: [] };

/** Fifteen minutes to finish paying. */
export const TTL_MS = 15 * 60 * 1000;

/* One slot's identity: the mentor's published date and UTC hour, exactly as
   the Experts feature keys them. The same string on both sides, so a hold and
   a booking can never disagree about which hour they mean. */
export const slotKey = (slot) => `${slot?.date}|${Number(slot?.utcHour)}`;

const live = (h, now) => h.expiresAt > now;

/**
 * Hold these slots for this founder, or say which ones are already gone.
 *
 * Returns `{ ok: true, held }` or `{ ok: false, taken }` where `taken` lists
 * the slot keys somebody else is holding. Nothing partial: either every slot
 * asked for is held, or none is, because a founder sent to a payment sheet
 * for three times and given two of them is being sold something different
 * from what they asked for.
 *
 * A founder's own live hold on the same slots is REPLACED rather than
 * refused. Pressing Request twice, or reloading the payment sheet, is the
 * same intention arriving again — not a second founder.
 */
export async function hold({ mentorId, founderId, slots, ttlMs = TTL_MS }) {
  const wanted = (slots ?? []).map(slotKey).filter((k) => !k.includes('undefined') && !k.includes('NaN'));
  if (!mentorId || !founderId || !wanted.length) return { ok: true, held: [] };

  return mutate(HOLDS, FALLBACK, (store) => {
    const now = Date.now();
    /* Expired holds are dropped on the way past. No sweeper process: the
       next person to look is exactly who needs them gone. */
    const kept = (store.holds ?? []).filter((h) => live(h, now));

    const taken = kept
      .filter((h) => h.mentorId === mentorId && h.founderId !== founderId && wanted.includes(h.key))
      .map((h) => h.key);
    if (taken.length) return { value: kept.length === (store.holds ?? []).length ? undefined : { ...store, holds: kept }, out: { ok: false, taken } };

    /* This founder's own earlier holds on this mentor go — they picked
       again, and the old picks are not what they are paying for. */
    const others = kept.filter((h) => !(h.mentorId === mentorId && h.founderId === founderId));
    const mine = wanted.map((key) => ({ key, mentorId, founderId, at: now, expiresAt: now + ttlMs }));

    return { value: { ...store, holds: [...others, ...mine] }, out: { ok: true, held: wanted, expiresAt: now + ttlMs } };
  });
}

/**
 * Give up whatever this founder is holding with this mentor.
 *
 * Called when the booking is really created (it reserves the hours itself
 * now), when the founder abandons the payment, and when the payment fails
 * for good. Silent about what it released: the caller knows what it asked
 * for, and a release that found nothing is the normal case on a retry.
 */
export async function release({ mentorId, founderId }) {
  if (!mentorId || !founderId) return;
  return mutate(HOLDS, FALLBACK, (store) => {
    const now = Date.now();
    const kept = (store.holds ?? [])
      .filter((h) => live(h, now))
      .filter((h) => !(h.mentorId === mentorId && h.founderId === founderId));
    return { value: { ...store, holds: kept }, out: true };
  });
}

/**
 * The hours somebody else is part-way through paying for.
 *
 * Read on the way past `GET /api/mentors/:id`, and added to the `taken` list
 * the feature computes from real bookings — so the slot picker greys out an
 * hour that is in somebody's checkout, and the founder never chooses it in
 * the first place. Their own holds are excluded: a founder must not be shown
 * their own pending choice as unavailable.
 */
export async function takenBy(mentorId, exceptFounderId = null) {
  if (!mentorId) return [];
  const store = await readJson(HOLDS, FALLBACK);
  const now = Date.now();
  return (store.holds ?? [])
    .filter((h) => live(h, now) && h.mentorId === mentorId && h.founderId !== exceptFounderId)
    .map((h) => h.key);
}

/** Counts for the admin console. */
export async function stats() {
  const store = await readJson(HOLDS, FALLBACK);
  const now = Date.now();
  const held = (store.holds ?? []).filter((h) => live(h, now));
  return { held: held.length, founders: new Set(held.map((h) => h.founderId)).size };
}
