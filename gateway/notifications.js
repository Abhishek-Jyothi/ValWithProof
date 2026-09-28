/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the bell.

   Everything worth interrupting somebody for, in one place, for both roles.

   Before this, each thing that happened told its own audience its own way. An
   instant request rang a tone in the mentor console and nowhere else. A
   confirmed booking wrote a line into a message thread. A new message bumped a
   number on a tab. A founder who had the app open in a background tab found
   out about all three by going and looking, which is the definition of a
   notification that did not work.

   ── what this is ─────────────────────────────────────────────────────────

   A durable per-person feed. Something happens, `push` writes a row addressed
   to one person, and that row is three things at once:

     the bell      a live event, so an open console rings and animates now
     the panel     a list they can open later and read what they missed
     the count     an unread number that survives a reload

   The third one is the reason this is stored rather than being a fan-out over
   the existing SSE bus. A live event reaches whoever happens to be connected;
   a person who was at lunch is told nothing, and "you had to be watching" is
   not a notification system.

   ── what rings ───────────────────────────────────────────────────────────

   Not everything. A tone is an interruption, and a product that makes a noise
   for every event teaches people to turn the noise off — at which point the
   one thing that genuinely needed a sound is silent too. So `ring` is a
   property of the KIND, decided here, once:

     an instant meeting request     rings. Somebody is at a screen waiting,
                                    the window is three minutes, and there is
                                    no second chance to notice it.
     everything else                lands quietly. The bell fills, the count
                                    moves, nobody is interrupted.

   ── the storage ──────────────────────────────────────────────────────────

   The money layer's store, because it is the only persistence this gateway
   has and its critical section is exactly the guarantee a feed needs: two
   events arriving together cannot lose one of each other.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id as mkid } from './money/store.js';

const FILE = 'notifications';
const FALLBACK = { items: [] };

/* How many rows one person keeps. Past this the oldest READ one is dropped
   first — an unread row is something nobody has seen yet, and dropping it for
   age would silently delete the notification most likely to still matter. */
const PER_PERSON = 60;

/* An unread row that nobody has looked at in a fortnight is not going to be
   acted on. Pruned on write so there is no sweeper to run. */
const MAX_AGE_MS = 14 * 24 * 3600 * 1000;

/**
 * The kinds, and what each one is allowed to do.
 *
 * `ring` is the loud one — see the header for why almost nothing has it.
 * `icon` names a drawing the consoles both have; it is a NAME, not a glyph,
 * so the two of them can render the same event in their own icon set rather
 * than agreeing on an emoji through this file.
 */
export const KINDS = {
  'instant-invite': { ring: true, icon: 'bolt', title: 'Instant meeting' },
  'instant-answer': { ring: false, icon: 'bolt', title: 'Instant meeting' },
  /* The mentor opened the room a founder asked for. Rings: the founder is
     sitting at a screen waiting for exactly this, and the Join is the point. */
  'instant-started': { ring: true, icon: 'bolt', title: 'Meeting started' },
  'booking-requested': { ring: false, icon: 'calendar', title: 'Meeting request' },
  'booking-confirmed': { ring: false, icon: 'check', title: 'Meeting confirmed' },
  'booking-cancelled': { ring: false, icon: 'x', title: 'Meeting cancelled' },
  'booking-rescheduled': { ring: false, icon: 'calendar', title: 'New time proposed' },
  'meeting-soon': { ring: true, icon: 'clock', title: 'Starting soon' },
  /* Somebody walked into the room and the other side is not in it yet.

     This rings, and it is the second kind in this file that does. The test in
     the header is whether a person is waiting on the other end of it with no
     second chance to notice — and that is exactly this. A mentor who opens the
     room at the agreed time and finds it empty has no way of knowing whether
     the founder is thirty seconds away or not coming, and the founder, sitting
     in another tab, has no way of knowing the session has started. The whole
     cost of missing it is the meeting.

     It is also the one notification with a real deadline: it stops being worth
     anything the moment the other person arrives. `dedupeKey` is the meeting,
     so a reconnect replaces the row rather than stacking a third and fourth
     copy of the same sentence. */
  'meeting-joined': { ring: true, icon: 'video', title: 'They have joined' },
  'meeting-left': { ring: false, icon: 'video', title: 'Left the meeting' },
  message: { ring: false, icon: 'message', title: 'New message' },
  /* A comment under an idea — from a mentor who read it, or the founder's reply. */
  'idea-comment': { ring: false, icon: 'message', title: 'New comment' },
  /* A verified mentor with no open hours ahead: founders cannot book them. */
  'availability-missing': { ring: false, icon: 'calendar', title: 'Set your availability' },
  /* A verified mentor with nowhere to send their share of paid sessions. */
  'payout-missing': { ring: false, icon: 'lock', title: 'Finish your payment setup' },
  /* An administrator acted on this account. Quiet, because the person is
     either already locked out — in which case the bell is not how they find
     out — or has just been let back in and will see it when they return. */
  'account-locked': { ring: false, icon: 'lock', title: 'Account locked' },
  'account-unlocked': { ring: false, icon: 'check', title: 'Account restored' },
  'investor-intro': { ring: false, icon: 'spark', title: 'Investor interest' },
  /* A founder moved a stage on the Success Tracker — sent to the mentor whose
     meeting that stage was. Quiet: nobody is waiting on the other end. */
  'tracker-update': { ring: false, icon: 'check', title: 'Founder update' },
  /* An administrator worked a misuse report this person filed. Quiet, and
     drawn with the lock both consoles already have — it is a safety matter,
     and a new icon name would draw as a dot in any console that predates it. */
  'report-update': { ring: false, icon: 'lock', title: 'Trust & Safety' },
};

const kindOf = (k) => KINDS[k] ?? { ring: false, icon: 'dot', title: 'Update' };

const clamp = (s, n) => String(s ?? '').slice(0, n);

/**
 * A monotonic tiebreaker, because `at` is not one.
 *
 * Notifications arrive in bursts — a booking confirmed writes to both sides,
 * a sweep pushes several at once — and `Date.now()` has millisecond
 * resolution, so a burst shares a timestamp. Measured on a real run: forty
 * rows across three distinct values of `at`.
 *
 * That makes "newest first" and, worse, "the oldest one" arbitrary within a
 * millisecond, and the trim below decides what to DELETE by walking from the
 * oldest end. Sorting on `at` alone let it pick any row from the burst.
 *
 * A counter fixes the order inside a millisecond exactly, and costs one
 * integer per row. It resets when the process does, which is harmless: `at`
 * is the primary key and only ever ties within one burst, and two rows from
 * different runs cannot be in the same millisecond of the same day.
 */
let seq = 0;

/** Newest first, deterministically. */
const newestFirst = (a, b) => (b.at - a.at) || ((b.seq ?? 0) - (a.seq ?? 0));

/**
 * Address one notification to one person.
 *
 * `dedupeKey` collapses repeats. Three messages in a thread nobody has opened
 * is one unread conversation, not three rows — and without this the panel
 * fills with the same sentence while the genuinely different event scrolls off
 * the bottom. A repeat REPLACES the earlier row and keeps its unread state,
 * so the newest wording wins and nothing is marked read by being superseded.
 *
 * Returns the stored row, which the caller publishes on the live bus. Storage
 * first, event second, deliberately: a console that receives the event and
 * immediately refetches the list must not be able to get there before the row
 * it was told about exists.
 */
export async function push({
  role, sub, kind, title, body = '', href = '', meta = null, dedupeKey = '',
}) {
  if (!role || !sub) throw new Error('a notification needs a role and a sub');
  const spec = kindOf(kind);
  const now = Date.now();

  const row = {
    id: mkid('nt'),
    role,
    sub,
    kind: kind in KINDS ? kind : 'update',
    icon: spec.icon,
    ring: spec.ring,
    title: clamp(title || spec.title, 120),
    body: clamp(body, 300),
    /* Where this notification goes when it is clicked. A notification with
       nowhere to go is a status line pretending to be an action. */
    href: clamp(href, 400),
    meta,
    at: now,
    seq: (seq += 1),
    read: false,
    dedupeKey: clamp(dedupeKey, 160),
  };

  return mutate(FILE, FALLBACK, (store) => {
    let items = store.items;

    if (row.dedupeKey) {
      const prior = items.find((n) =>
        n.role === role && n.sub === sub && n.dedupeKey === row.dedupeKey);
      if (prior) {
        /* Carry the older row's read state forward. A person who read the
           first message of a thread and then got a second one has an unread
           conversation; a person who read them all still has a read one, and
           re-flagging it because a duplicate arrived would be the bell crying
           wolf about something already seen.

           Except: a row that is READ and gets a genuinely new event under the
           same key becomes unread again. That is what a dedupe key means —
           one row per conversation, and the conversation has moved. */
        items = items.filter((n) => n !== prior);
        row.read = false;
        row.id = prior.id;
      }
    }

    /* Sorted explicitly rather than trusting insert order. The trim below
       deletes from the oldest end, so "which end is oldest" has to be a fact
       about the rows and not a property of how they happened to be appended. */
    const mine = [row, ...items.filter((n) => n.role === role && n.sub === sub)]
      .filter((n) => now - n.at < MAX_AGE_MS)
      .sort(newestFirst);

    /* Trim to the cap, sacrificing read rows before unread ones. Sorted newest
       first already, so this walks from the back. */
    let over = mine.length - PER_PERSON;
    const kept = [];
    for (let i = mine.length - 1; i >= 0; i--) {
      if (over > 0 && mine[i].read) { over -= 1; continue; }
      kept.unshift(mine[i]);
    }
    const trimmed = kept.slice(0, PER_PERSON);

    const others = items.filter((n) => !(n.role === role && n.sub === sub));
    return { value: { ...store, items: [...trimmed, ...others] }, out: row };
  });
}

/** Push the same notice to several people. Returns the rows, in order. */
export async function pushAll(list) {
  const out = [];
  for (const one of list) {
    if (!one) continue;
    try { out.push(await push(one)); } catch { /* one bad row never stops the rest */ }
  }
  return out;
}

/**
 * This person's feed, newest first.
 *
 * `since` returns only what has arrived after a timestamp — what a console
 * that has been open all along actually wants, so a reconnect is a short
 * answer rather than the whole list again.
 */
export async function listFor(role, sub, { limit = 40, since = 0 } = {}) {
  const store = await readJson(FILE, FALLBACK);
  return store.items
    .filter((n) => n.role === role && n.sub === sub && n.at > since)
    .sort(newestFirst)
    .slice(0, Math.min(200, Math.max(1, limit)));
}

export async function unreadCount(role, sub) {
  const store = await readJson(FILE, FALLBACK);
  return store.items.filter((n) => n.role === role && n.sub === sub && !n.read).length;
}

/**
 * Mark rows read.
 *
 * `ids` may be an array, or the string 'all'. Scoped to the person doing the
 * asking in the same expression that finds the rows, so an id belonging to
 * somebody else matches nothing rather than being an authorisation check
 * somebody can forget to write.
 */
export async function markRead(role, sub, ids) {
  const all = ids === 'all';
  const set = new Set(Array.isArray(ids) ? ids : ids ? [ids] : []);
  return mutate(FILE, FALLBACK, (store) => {
    let changed = 0;
    const items = store.items.map((n) => {
      if (n.role !== role || n.sub !== sub || n.read) return n;
      if (!all && !set.has(n.id)) return n;
      changed += 1;
      return { ...n, read: true, readAt: Date.now() };
    });
    return {
      value: changed ? { ...store, items } : undefined,
      out: { marked: changed, unread: items.filter((n) => n.role === role && n.sub === sub && !n.read).length },
    };
  });
}

/** Everything this person has, and the count, in one round trip. */
export async function feedFor(role, sub, opts) {
  const [items, unread] = await Promise.all([listFor(role, sub, opts), unreadCount(role, sub)]);
  return { items, unread };
}

/** Test/CLI helper: forget one person's rows. */
export async function clearFor(role, sub) {
  return mutate(FILE, FALLBACK, (store) => ({
    value: { ...store, items: store.items.filter((n) => !(n.role === role && n.sub === sub)) },
    out: true,
  }));
}
