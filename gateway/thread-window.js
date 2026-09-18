/* ─────────────────────────────────────────────────────────────────────────
   WHEN A BOOKED SESSION IS OVER — the one clock the whole product reads.

   Three things hang off the end of a session: the Google Meet link comes
   off the booking, the instant path closes for that pair, and the
   conversation between them goes read-only. Those three answers have to be
   the same answer, so the rule lives here rather than three times over in
   gateway/server.js.

   A slot is a UTC DATE and a UTC HOUR. Nothing in this file formats a time
   or knows what zone anybody is in: it works in instants, and whichever
   surface prints one converts it for whoever is reading.
   ───────────────────────────────────────────────────────────────────────── */

/**
 * How long past the booked end a session is still treated as happening.
 *
 * Deliberately not zero. A conversation that runs twenty minutes long should
 * not have the door shut on it because a clock says the hour is up, and the
 * cost of the other choice — a founder cut off mid-sentence — is far higher
 * than a link that stays live for another three quarters of an hour.
 */
export const SLOT_GRACE_MS = 45 * 60_000;

/** A booking's start as real time, or null when the slot is unreadable. */
export function slotStartMs(booking) {
  const date = booking?.date;
  const hour = Number(booking?.utcHour);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? '')) || !Number.isFinite(hour)) return null;
  const midnight = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(midnight) ? midnight + hour * 3600000 : null;
}

/** When this booking stops counting as happening, or null if it never starts. */
export function slotEndMs(booking, mins) {
  const start = slotStartMs(booking);
  if (start === null) return null;
  const length = Number(mins) > 0 ? Number(mins) : 45;
  return start + length * 60_000 + SLOT_GRACE_MS;
}

/**
 * Is this pair's arrangement finished, and when did it finish?
 *
 * A thread is one founder and one mentor, for good — it is not per booking,
 * and it used to outlive everything that justified it. So the conversation
 * lasts as long as the arrangement does: OPEN while there is a request
 * nobody has answered, a session still to come, or one happening now;
 * CLOSED once the last of those has passed.
 *
 * `rows` is every booking between the two of them, as the Experts engine
 * holds them. `minsFor` gives the mentor's session length.
 *
 * FAILS OPEN on anything it cannot read — a booking with no usable slot, an
 * unknown status — because silencing two people over an unparseable row is a
 * worse failure than a conversation that outstays its session.
 */
export function pairClosure(rows, { minsFor = () => 45, now = Date.now() } = {}) {
  let live = false;
  let lastEnd = null;

  for (const b of rows ?? []) {
    const status = b?.status;
    /* Neither of these is an arrangement, so neither keeps a conversation
       open nor closes one. */
    if (status === 'cancelled' || status === 'declined') continue;
    /* Nobody has answered it yet, so there is everything left to say. */
    if (status === 'pending' || status === 'rescheduled') { live = true; continue; }

    const end = slotEndMs(b, minsFor(b.mentorId));
    if (end === null) { live = true; continue; }
    if (end > now) { live = true; continue; }
    if (lastEnd === null || end > lastEnd) lastEnd = end;
  }

  if (live || lastEnd === null) return { closed: false, closedAt: null };
  return { closed: true, closedAt: lastEnd };
}
