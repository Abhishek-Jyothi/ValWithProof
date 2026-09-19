/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — instant meeting requests.

   A founder used to walk straight into a mentor's room and hope. The mentor
   got an alert, but the founder had already committed: they were sitting in a
   video call with a stranger who might be mid-sentence in another one. Nobody
   had agreed to anything.

   This is the handshake that was missing, and it has three steps:

     1. REQUEST   the founder asks. They pay now, so nothing is left to wait
                  on once the mentor says yes. The request rings for two
                  minutes and refunds itself if nobody picks up.
     2. CONFIRM   the mentor sees who is asking and what for, and answers with
                  WHEN — they can be in the room in 2, 5 or 10 minutes — or
                  declines. Confirming signs the confidentiality agreement for
                  this founder's room.
     3. START     the mentor starts the meeting — their own Meet room opens —
                  and only then is the founder given the way in. A founder
                  never sits in an empty room waiting for somebody who has
                  said yes but is not there yet.

   The cost of paying first is a refund when the answer is no, and that is
   automatic: a declined, withdrawn or unanswered request — or a confirmed one
   the mentor never starts — releases the money without anybody asking.

   ── the two clocks ──────────────────────────────────────────────────────

   `expiresAt`  the answer deadline: createdAt + RING_MS. Fixed, and short,
                because this is a phone call: a founder who has paid and is
                watching a spinner has given up long before a longer window
                would have run out.
   `startBy`    set on confirm: confirmedAt + the MENTOR's chosen window. It is
                the promise they just made, and it is the number counting down
                on the founder's screen. A mentor who confirms and then does
                not start is treated exactly like one who did not answer —
                expired, refunded, both sides told.

   Which end of the call chooses is the whole design here. The founder used to
   pick how long the mentor had to confirm, which asked them to guess at
   somebody else's next ten minutes; the mentor picks how soon they can start,
   which is the one thing only they know.

   A mentor's own invitation (initiator 'mentor') is the older, one-step
   handshake: three minutes, and a yes is the start. Mentors can no longer
   send those, but rows written before that change still resolve correctly.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id as mkid } from './money/store.js';

const FILE = 'instant_requests';
const FALLBACK = { requests: [] };

/* How long a mentor's own (legacy) invitation rings for. */
export const TTL_MS = 3 * 60 * 1000;

/* How long a founder's request rings before it expires and refunds itself.
   Fixed rather than chosen — see the header. */
export const RING_MS = 2 * 60 * 1000;

/* The start windows a MENTOR may pick from when they confirm, in minutes:
   "I can be in the room in 2 / 5 / 10 minutes". Anything else is refused by
   the route; a caller that sends nothing gets the middle one. */
export const START_WINDOWS = Object.freeze([2, 5, 10]);
export const DEFAULT_START_MINS = 5;

/** A valid start window in minutes, or null. Accepts numbers and strings. */
export function startWindow(value) {
  const n = Number(value);
  return START_WINDOWS.includes(n) ? n : null;
}

/* What these were called while the founder was the one choosing. Rows written
   then carry `confirmMins`, and the three values did not change, so the old
   names still answer correctly for anything that asks. Nothing new uses
   them. */
export const CONFIRM_WINDOWS = START_WINDOWS;
export const DEFAULT_CONFIRM_MINS = DEFAULT_START_MINS;
export const confirmWindow = startWindow;

/**
 * The start window a row is running on, in minutes.
 *
 * One place, because three screens print this number — the mentor's console,
 * the founder's card and the notification that reaches whoever is not looking
 * at either — and they have to print the same one. Falls back to the founder's
 * old `confirmMins` on a row written before the choice changed hands.
 */
export const startMinsOf = (r) => startWindow(r?.startMins)
  ?? startWindow(r?.confirmMins) ?? DEFAULT_START_MINS;

export const STATUSES = ['pending', 'accepted', 'declined', 'expired', 'cancelled'];

/* ── who asked ──────────────────────────────────────────────────────────────
   This started as one direction: a founder asks, a mentor answers. It reads
   the other way round just as often — a mentor comes out of a call with ten
   minutes spare and one founder they said they would get back to — and until
   now the only thing they could do about it was send a message and hope
   somebody was looking at their inbox.

   So a request carries an `initiator`, and everything that used to say
   "mentor" where it meant "the person being asked" now asks this field.
   Two rules fall out of it and both matter:

     PAYMENT belongs to the asker's side of the table. A founder asking for
     somebody's time pays for it, up front, so that Accept has nothing to wait
     for. A mentor offering their own time unprompted charges nothing — there
     is no invoice for a favour, and billing a founder for a call they did not
     ask for is the kind of thing that ends a marketplace.

     THE ANSWER belongs to whoever did NOT ask. `recipientOf` is the single
     place that decides which id that is, and every guard reads it rather than
     naming a role, so a third direction would be one line here rather than a
     hunt through the file.

   Rows written before this field existed are founder-initiated by definition:
   that was the only kind there was. `initiatorOf` defaults accordingly rather
   than treating an old row as malformed. */
export const INITIATORS = ['founder', 'mentor'];

const initiatorOf = (r) => (r?.initiator === 'mentor' ? 'mentor' : 'founder');

/** The id of whoever has to answer this request. */
const recipientOf = (r) => (initiatorOf(r) === 'founder' ? r.mentorId : r.founderId);

/** The id of whoever asked, and is therefore the one who may take it back. */
const askerOf = (r) => (initiatorOf(r) === 'founder' ? r.founderId : r.mentorId);

/** Live means: still pending, and still inside its window. */
const isLive = (r, now = Date.now()) => r.status === 'pending' && r.expiresAt > now;

/** Confirmed by the mentor, not started yet, and still inside the start window. */
const isAwaitingStart = (r, now = Date.now()) => r.status === 'accepted'
  && !r.startedAt && Number(r.startBy) > now;

/** Anything either side still has to act on. */
const isOpen = (r, now = Date.now()) => isLive(r, now) || isAwaitingStart(r, now);

/**
 * Where a request is, in one word the consoles can switch on.
 *
 *   waiting    asked, not answered yet
 *   confirmed  the mentor said yes and has not started the meeting
 *   started    the meeting is open — the founder may join
 *   declined | expired | cancelled
 */
export function phaseOf(r) {
  if (!r) return null;
  if (r.status === 'pending') return 'waiting';
  /* A row with no start clock is an older accept, which opened the room at once. */
  if (r.status === 'accepted') return (r.startedAt || !r.startBy) ? 'started' : 'confirmed';
  return r.status;
}

/**
 * A founder asks for a session now.
 *
 * `expertBookingId` is the paid ticket, already claimed by the route before
 * this is called. It is what a refund refers back to when the answer is no.
 */
export async function create({ founderId, founderName, founderCompany, mentorId, mentorName, goal, sessionMins, expertBookingId = null, priceInr = 0, initiator = 'founder' }) {
  const now = Date.now();
  const who = INITIATORS.includes(initiator) ? initiator : 'founder';
  /* How long this rings for. A founder's request gets the fixed two minutes;
     a mentor's own invitation keeps the older three-minute ring. */
  const ringMs = who === 'founder' ? RING_MS : TTL_MS;
  return mutate(FILE, FALLBACK, (store) => {
    /* One live request per founder–mentor pair. A second click while the
       first is still unanswered is the same question, not a new one, and
       must not take a second payment.

       The pair is the key, NOT the pair plus the direction. Two people who
       both press the button in the same minute have not created two meetings
       to be in at once — they have agreed, awkwardly, and the second press
       should join the first request rather than open a rival one that either
       of them could accept while the other is still ringing. Whoever asked
       first owns the row; the second caller is `replayed` and their console
       shows the request that already exists. */
    /* "Open" rather than "pending": a request the mentor has confirmed and is
       about to start is still the one meeting these two are arranging, and a
       second press must not buy a second one. */
    const existing = store.requests.find((r) =>
      r.founderId === founderId && r.mentorId === mentorId && isOpen(r, now));
    if (existing) return { value: undefined, out: { request: existing, replayed: true } };

    const request = {
      id: mkid('ir'),
      initiator: who,
      founderId,
      founderName: String(founderName ?? 'A founder').slice(0, 80),
      founderCompany: String(founderCompany ?? '').slice(0, 120),
      mentorId,
      mentorName: String(mentorName ?? 'Mentor').slice(0, 80),
      goal: String(goal ?? '').slice(0, 600),
      sessionMins: Number(sessionMins) || 30,
      /* A mentor's own invitation is free, and that is enforced here rather
         than trusted from the caller: this is the row a refund would read
         back, so a non-zero price on an unpaid request is money that never
         existed being returned to somebody. */
      priceInr: who === 'mentor' ? 0 : Number(priceInr) || 0,
      expertBookingId: who === 'mentor' ? null : expertBookingId,
      /* Minted now so both sides are handed the same room the instant the
         answer is yes. Deriving it later would be one more thing that could
         disagree between the two consoles. */
      meetingId: `mt-now-${mentorId}-${mkid('r').split('_')[1]}`,
      /* THE Google Meet room for this session — and the find-or-insert above
         is what guarantees there is only ever one of them.

         Exactly one caller gets `replayed: false` for a given live founder–
         mentor pair, because that decision is made inside the store's critical
         section. That caller, and only that caller, goes on to ask Google for
         a space. Every other caller replays this row and is handed the URL the
         winner wrote. Two spaces for one pair is not unlikely here; it is
         unreachable, because two callers cannot both win this insert.

         The call to Google happens OUTSIDE the lock, deliberately: it is a
         round trip to somebody else's service, and holding a per-collection
         lock across it would let one slow Google response stall every other
         founder in the product. So the row is born `creating` and is filled in
         by attachMeet() a moment later. A founder who asks during that window
         is told `creating`, which is the truth, and their console waits.

         state: creating → ready | failed */
      meet: { state: 'creating', url: '', spaceId: '', provider: '', error: '', at: now },
      status: 'pending',
      createdAt: now,
      expiresAt: now + ringMs,
      answeredAt: null,
      /* Filled in on confirm and on start. See the header.

         `startMins` is the window the mentor picked, kept as the number they
         pressed rather than derived from `startBy - confirmedAt` — two
         consoles doing that arithmetic a second apart is how one of them ends
         up saying "5 min" while the other says "4". */
      confirmedAt: null,
      startMins: null,
      startBy: null,
      startedAt: null,
      endReason: '',
    };
    return {
      value: { ...store, requests: [...store.requests, request].slice(-500) },
      out: { request, replayed: false },
    };
  });
}

/**
 * Write the Google Meet room onto the request that reserved it.
 *
 * Called by the one request that won the insert, once Google has answered.
 * Idempotent and write-once: a row that is already `ready` keeps the URL it
 * has. That matters because it is the last line of defence — if a retry ever
 * did reach here with a second space, the first URL is the one both people
 * were already given, and replacing it under them is the exact failure this
 * whole design exists to prevent. A second room is wasted; a swapped room
 * splits the meeting.
 */
export async function attachMeet(requestId, { url, spaceId, provider }) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId);
    if (i < 0) return { value: undefined, out: null };
    const r = store.requests[i];
    if (r.meet?.state === 'ready' && r.meet.url) return { value: undefined, out: r };
    const next = {
      ...r,
      meet: { state: 'ready', url, spaceId, provider, error: '', at: Date.now() },
    };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: next };
  });
}

/**
 * Wait for the room the winning request is already fetching.
 *
 * For the caller who lost the insert — the second half of a double-click, a
 * second tab — and only for them. They are not going to create anything; they
 * are waiting on somebody else's in-flight call to Google, which normally
 * lands in well under a second.
 *
 * Polled rather than pushed because the winner may be in a different code path
 * entirely and this is a sub-second wait, not a subscription. Bounded, and
 * returns whatever the row says when the budget runs out — a caller who gets
 * `creating` back is told the truth and can show a spinner, which is much
 * better than being handed an empty URL that looks like a bug.
 */
export async function waitForMeet(requestId, budgetMs = 8000) {
  const deadline = Date.now() + budgetMs;
  let r = await get(requestId);
  while (r && r.meet?.state === 'creating' && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    r = await get(requestId);
  }
  return r;
}

/**
 * Google would not give us a room.
 *
 * The request is marked failed rather than left pending, so the founder's
 * console stops waiting for something that is not coming and the route can
 * refund. Kept as a distinct state from `declined`: nobody declined anything,
 * and telling a founder their mentor said no when Google was down would be a
 * lie about a person.
 */
export async function failMeet(requestId, error) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId);
    if (i < 0) return { value: undefined, out: null };
    const r = store.requests[i];
    if (r.meet?.state === 'ready') return { value: undefined, out: r };   // it arrived after all
    const next = {
      ...r,
      status: 'cancelled',
      answeredAt: Date.now(),
      meet: { ...(r.meet ?? {}), state: 'failed', error: String(error ?? '').slice(0, 300), at: Date.now() },
    };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: next };
  });
}

/**
 * The other side answers.
 *
 * Guarded on the RECIPIENT's id — the mentor on a founder's request, the
 * founder on a mentor's invitation — so a request is only answerable by the
 * person it was addressed to, and never by the person who sent it. Guarded on
 * the status too, so a race between Accept and the expiry sweep resolves once
 * rather than twice.
 *
 * `responderId` rather than `mentorId`: the parameter was named for the only
 * caller it used to have, and a name that describes one caller is how the
 * second one ends up passing the wrong thing.
 *
 * `startMins` is the mentor's answer to "when can you start" — 2, 5 or 10 —
 * and is what `startBy` is built from. It is meaningless on a decline and on
 * a mentor's own invitation, and is ignored in both cases.
 */
export async function respond(requestId, responderId, answer, { startMins = null } = {}) {
  if (!['accepted', 'declined'].includes(answer)) throw new Error('answer must be accepted or declined');
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId);
    if (i < 0) { const e = new Error('unknown request'); e.code = 'NOT_FOUND'; throw e; }
    const r = store.requests[i];
    if (recipientOf(r) !== responderId) { const e = new Error('not your request'); e.code = 'FORBIDDEN'; throw e; }
    if (r.status !== 'pending') return { value: undefined, out: { request: r, replayed: true } };
    const now = Date.now();
    if (r.expiresAt <= now) {
      const expired = { ...r, status: 'expired', answeredAt: now, endReason: 'unanswered' };
      const requests = [...store.requests]; requests[i] = expired;
      return { value: { ...store, requests }, out: { request: expired, replayed: false, tooLate: true } };
    }
    let next = { ...r, status: answer, answeredAt: now };
    if (answer === 'accepted') {
      if (initiatorOf(r) === 'founder') {
        /* A founder's request: yes is a CONFIRM, and it carries WHEN. The
           mentor's pick becomes the start clock.

           Falls back rather than refusing, because a console that confirms
           without saying when is an older one, not a broken one, and the
           founder on the other end should get a confirmed meeting on the
           middle window rather than an error. */
        const mins = startWindow(startMins) ?? startMinsOf(r);
        next = { ...next, confirmedAt: now, startMins: mins, startBy: now + mins * 60 * 1000 };
      } else {
        /* A mentor's own invitation: the founder saying yes is the start. */
        next = { ...next, confirmedAt: now, startedAt: now };
      }
    } else {
      next.endReason = 'declined';
    }
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: { request: next, replayed: false } };
  });
}

/**
 * The mentor starts a meeting they confirmed.
 *
 * Only the mentor on the row may do it, only once it is confirmed, and only
 * inside the start window. Starting twice is a replay, not an error — a
 * double-click lands in the same room.
 *
 * Throws NOT_FOUND, FORBIDDEN, or NOT_CONFIRMED (still waiting, or already
 * declined/cancelled). Past the window the row is expired on the spot and
 * returned with `tooLate`, so the caller can refund and say so.
 */
export async function start(requestId, mentorId) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId);
    if (i < 0) { const e = new Error('unknown request'); e.code = 'NOT_FOUND'; throw e; }
    const r = store.requests[i];
    if (r.mentorId !== mentorId) { const e = new Error('not your request'); e.code = 'FORBIDDEN'; throw e; }
    if (r.status === 'accepted' && r.startedAt) return { value: undefined, out: { request: r, replayed: true } };
    if (r.status !== 'accepted') {
      const e = new Error(r.status === 'pending'
        ? 'confirm the request before starting the meeting'
        : `this request was ${r.status}`);
      e.code = 'NOT_CONFIRMED';
      e.status = r.status;
      throw e;
    }
    const now = Date.now();
    if (Number(r.startBy) <= now) {
      const expired = { ...r, status: 'expired', endReason: 'not_started' };
      const requests = [...store.requests]; requests[i] = expired;
      return { value: { ...store, requests }, out: { request: expired, replayed: false, tooLate: true } };
    }
    const next = { ...r, startedAt: now };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: { request: next, replayed: false } };
  });
}

/**
 * The mentor backs out of a meeting they confirmed but have not started.
 * Returns the cancelled row, or null when there was nothing to withdraw.
 */
export async function withdraw(requestId, mentorId) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId && r.mentorId === mentorId);
    if (i < 0 || !isAwaitingStart(store.requests[i])) return { value: undefined, out: null };
    const next = { ...store.requests[i], status: 'cancelled', endReason: 'withdrawn' };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: next };
  });
}

/**
 * Close anything still open on a row, whoever's it is — for the platform
 * itself (a suspension), never for a person. Null when nothing was open.
 */
export async function close(requestId, reason = 'closed') {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId);
    if (i < 0 || !isOpen(store.requests[i])) return { value: undefined, out: null };
    const r = store.requests[i];
    const next = {
      ...r,
      status: r.status === 'pending' ? 'declined' : 'cancelled',
      answeredAt: r.answeredAt ?? Date.now(),
      endReason: String(reason).slice(0, 60),
    };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: next };
  });
}

/**
 * Whoever asked gives up before the meeting starts.
 *
 * Guarded on the ASKER, which is the mirror of respond(): the person who sent
 * a request may withdraw it and may not answer it; the person who received one
 * may answer it and may not withdraw it. Between them every row has exactly
 * one person who can do each thing.
 */
export async function cancel(requestId, askerId) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.requests.findIndex((r) => r.id === requestId && askerOf(r) === askerId);
    if (i < 0) return { value: undefined, out: null };
    /* Before an answer, or after a confirm that has not become a meeting yet —
       a founder left waiting on a mentor who has not started may give up. */
    if (!isOpen(store.requests[i])) return { value: undefined, out: store.requests[i] };
    const prev = store.requests[i];
    const next = { ...prev, status: 'cancelled', answeredAt: prev.answeredAt ?? Date.now(), endReason: 'cancelled' };
    const requests = [...store.requests]; requests[i] = next;
    return { value: { ...store, requests }, out: next };
  });
}

/**
 * Move anything past its window to `expired`, and hand back what changed so
 * the caller can refund it and tell the founder.
 *
 * Called on read rather than on a timer: a request nobody is looking at does
 * not need to expire on schedule, and the first person to look is exactly who
 * needs the truth.
 */
export async function sweep() {
  const now = Date.now();
  return mutate(FILE, FALLBACK, (store) => {
    const changed = [];
    const requests = store.requests.map((r) => {
      let expired = null;
      if (r.status === 'pending' && r.expiresAt <= now) {
        expired = { ...r, status: 'expired', answeredAt: now, endReason: 'unanswered' };
      } else if (r.status === 'accepted' && !r.startedAt && r.startBy && Number(r.startBy) <= now) {
        /* Confirmed, never started. The founder is owed the same as a no. */
        expired = { ...r, status: 'expired', endReason: 'not_started' };
      }
      if (!expired) return r;
      changed.push(expired);
      return expired;
    });
    return { value: changed.length ? { ...store, requests } : undefined, out: changed };
  });
}

export async function get(requestId) {
  const store = await readJson(FILE, FALLBACK);
  return store.requests.find((r) => r.id === requestId) ?? null;
}

/* ── what each side is looking at ───────────────────────────────────────────
   Two questions, and they were one function each back when the answer to
   "what must I answer?" was always "you are the mentor" and the answer to
   "what am I waiting on?" was always "you are the founder". Both are now
   asked by both roles, so both take a role.

   `mine` is the id of the person asking, and `role` says which column of the
   row that id sits in. Nothing else in this file needs to know. */

const idFor = (r, role) => (role === 'mentor' ? r.mentorId : r.founderId);

/**
 * Everything this person still has to act on: requests to answer, and — for
 * a mentor — meetings they confirmed and have not started yet.
 *
 * Open only. An expired request in an inbox is a button that the gateway
 * will refuse, and a console that offers one is lying about what is still
 * possible.
 */
export async function incomingFor(role, mine) {
  const store = await readJson(FILE, FALLBACK);
  const now = Date.now();
  return store.requests.filter((r) =>
    idFor(r, role) === mine && recipientOf(r) === mine && isOpen(r, now));
}

/**
 * What this person asked for and is waiting on — or has just been answered
 * about.
 *
 * Answered requests stay visible for a short while so the asker learns the
 * outcome even if they looked away: a decline that vanishes before it is read
 * is the same as no answer at all.
 */
export async function outgoingFor(role, mine, { recentMs = 60000 } = {}) {
  const store = await readJson(FILE, FALLBACK);
  const now = Date.now();
  /* The latest thing that happened to the row: a start counts, so a founder
     who reloads just after the mentor started still finds the Join. */
  const lastMove = (r) => Math.max(Number(r.answeredAt) || 0, Number(r.startedAt) || 0);
  return store.requests.filter((r) =>
    idFor(r, role) === mine && askerOf(r) === mine
    && (isOpen(r, now) || (lastMove(r) && now - lastMove(r) < recentMs)));
}

/* The two names the routes have always used. `inboxFor` was mentors-only and
   `mineFor` was founders-only, and both are still called that way from the
   consoles, so they stay as the thin role-bound wrappers they always were
   rather than becoming two more things to keep in step. */
export const inboxFor = (mentorId) => incomingFor('mentor', mentorId);
export const mineFor = (founderId, opts) => outgoingFor('founder', founderId, opts);

/** Whether a request is still answerable, for a caller outside this module. */
export const live = (r, now = Date.now()) => isLive(r, now);

/** Whether a confirmed request is still waiting for the mentor to start it. */
export const awaitingStart = (r, now = Date.now()) => isAwaitingStart(r, now);

/** Whether either side still has something to do on this request. */
export const open = (r, now = Date.now()) => isOpen(r, now);

/** The request these two still have open — waiting or confirmed — if any. */
export async function openBetween(founderId, mentorId) {
  const store = await readJson(FILE, FALLBACK);
  const now = Date.now();
  return store.requests.find((r) =>
    r.founderId === founderId && r.mentorId === mentorId && isOpen(r, now)) ?? null;
}

/** The request that reserved this meeting id, if any. */
export async function byMeetingId(meetingId) {
  if (!meetingId) return null;
  const store = await readJson(FILE, FALLBACK);
  return store.requests.find((r) => r.meetingId === meetingId) ?? null;
}

/** Who asked, and who has to answer — the routes need both to address events. */
export const parties = (r) => ({
  initiator: initiatorOf(r),
  askerId: askerOf(r),
  recipientId: recipientOf(r),
  recipientRole: initiatorOf(r) === 'founder' ? 'mentor' : 'founder',
});
