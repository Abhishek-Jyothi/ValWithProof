/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — a founder's ideas.

   There was one idea in this product and it was a variable:

     let idea = '';

   One string, in one process, for everybody. It is the input the whole
   product is built around — "write it once, run all four" — and it had three
   properties nobody wanted. It belonged to the SERVER rather than to a
   founder, so two founders signed in at the same time overwrote each other's
   work and each watched their paragraph turn into a stranger's. It did not
   survive a restart. And there was only ever one of it, so a founder who
   validated a second idea lost the first: no history, nothing to come back
   to, nothing to compare.

   An idea is a record now. It belongs to the founder who wrote it, it is
   kept, and it can be shown to a mentor — but only if the founder says so.

   ── who can see it ────────────────────────────────────────────────────────

   `open` is false on every idea, always, until the founder turns it on for
   that one idea. This is the whole privacy model and it is deliberately not
   a setting on the account: a founder may be glad to have three mentors read
   the marketplace idea they are stuck on and want nobody at all reading the
   one they wrote at 2am. Consent per idea, not per person, and the default is
   no.

   Nothing here makes an idea public. `open` means "a VERIFIED MENTOR may find
   this in Browse founder ideas" — the browse route is the only reader, it is
   mentors-only, and it is the only place these rows leave this module.

   ── views ────────────────────────────────────────────────────────────────

   Counted as DISTINCT MENTORS, not as page loads. A number that goes up
   because somebody refreshed is not a signal about an idea, and a founder
   reading "14 views" that is one mentor and thirteen refreshes has been told
   something false about how much interest there is in their company. So the
   viewer ids are kept and the count is their number.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id as mkid } from './money/store.js';

const FILE = 'ideas';
const FALLBACK = { ideas: [] };

/* Long enough for a paragraph that says what the thing is, who it is for and
   how it reaches them; short enough that nobody pastes a deck into it. The
   same 4,000 the old in-memory field allowed. */
export const MAX_LEN = 4000;
/* A founder with three hundred ideas has a scratchpad, not a history. */
const KEEP_PER_FOUNDER = 60;

const clean = (t) => String(t ?? '').trim().slice(0, MAX_LEN);

/* The first line, or the first sentence, whichever comes first — so a list of
   ideas reads as a list of things rather than as six identical grey blocks.
   Derived on read rather than stored: a title nobody typed is not data, and
   one that disagrees with the text it was derived from is worse than none. */
export function titleOf(text) {
  const t = clean(text);
  if (!t) return 'Untitled idea';
  const firstLine = t.split(/\n/)[0].trim();
  const source = firstLine.length >= 12 ? firstLine : t;
  const stop = source.search(/[.!?](\s|$)/);
  const cut = stop > 11 ? source.slice(0, stop) : source;
  return (cut.length > 78 ? cut.slice(0, 75).replace(/\s+\S*$/, '') + '…' : cut) || 'Untitled idea';
}

/* What the OWNER sees. Everything, including who may read it and how many
   have. */
export const mine = (r) => ({
  id: r.id,
  title: titleOf(r.text),
  text: r.text,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
  open: r.open === true,
  views: (r.viewers ? Object.keys(r.viewers).length : 0),
  lastViewedAt: r.lastViewedAt ?? null,
});

/* What a MENTOR sees. The same idea, minus the audience figures — how many
   other mentors have read it is the founder's business, and showing it here
   would turn a founder's private page into a popularity signal mentors sort
   by. The founder id rides along because the browse route needs it to attach
   the profile; nothing else about the person is decided here. */
export const forMentor = (r) => ({
  id: r.id,
  founderId: r.founderId,
  title: titleOf(r.text),
  text: r.text,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

/** Every idea this founder has written, newest first. */
export async function listFor(founderId) {
  const store = await readJson(FILE, FALLBACK);
  return store.ideas
    .filter((r) => r.founderId === founderId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The one a founder is working on — the most recently touched. */
export async function currentFor(founderId) {
  const rows = await listFor(founderId);
  return rows[0] ?? null;
}

export async function get(ideaId) {
  const store = await readJson(FILE, FALLBACK);
  return store.ideas.find((r) => r.id === ideaId) ?? null;
}

/**
 * Write what the founder typed.
 *
 * An EDIT rather than a new row when the text is a version of the one they
 * are already on: fixing a typo and pressing Validate again is not a second
 * idea, and a history that fills with near-duplicates is a history nobody
 * reads. "A version of" is judged on the first forty characters, which is
 * enough to tell a correction from a new subject and cheap enough to be
 * obvious. Rewriting it wholesale starts a new row, which is what a founder
 * means when they clear the box and type something else.
 *
 * Editing NEVER changes `open`. A founder who opened an idea to mentors and
 * then reworded it has not withdrawn it; a founder who opened one and then
 * replaced it entirely gets a new row, and new rows are closed.
 */
export async function save(founderId, text) {
  const body = clean(text);
  if (!body) return null;
  const now = Date.now();
  const key = body.slice(0, 40).toLowerCase();
  return mutate(FILE, FALLBACK, (store) => {
    const rows = store.ideas.filter((r) => r.founderId === founderId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const same = rows[0] && rows[0].text.slice(0, 40).toLowerCase() === key ? rows[0] : null;

    if (same) {
      if (same.text === body) return { value: undefined, out: same };
      const next = { ...same, text: body, updatedAt: now };
      const ideas = store.ideas.map((r) => (r.id === same.id ? next : r));
      return { value: { ...store, ideas }, out: next };
    }

    const row = {
      id: mkid('idea'),
      founderId,
      text: body,
      /* Closed. Always, on every new row, whatever the last one was set to. */
      open: false,
      viewers: {},
      lastViewedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    /* Trim this founder's oldest, and nobody else's. A global cap would let a
       busy founder evict a quiet one's only idea. */
    const theirs = [row, ...rows].slice(0, KEEP_PER_FOUNDER);
    const keep = new Set(theirs.map((r) => r.id));
    const ideas = [
      ...store.ideas.filter((r) => r.founderId !== founderId || keep.has(r.id)),
      row,
    ];
    return { value: { ...store, ideas }, out: row };
  });
}

/**
 * Make an older idea the one being worked on.
 *
 * "The idea you are on" is the most recently touched row — that is how
 * currentFor() answers, and it is what the framed features are handed. The
 * history's "Work on this" button used to only copy the text into the box,
 * which meant the validation panel above it went on showing a different
 * idea's results until something happened to be saved. Touching the row is
 * what makes the button mean what it says.
 *
 * `updatedAt` only. The text is unchanged, so any results already computed
 * against it are still about these words and must not be marked stale.
 */
export async function touch(ideaId, founderId) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.ideas.findIndex((r) => r.id === ideaId && r.founderId === founderId);
    if (i < 0) return { value: undefined, out: null };
    const next = { ...store.ideas[i], updatedAt: Date.now() };
    const ideas = store.ideas.slice();
    ideas[i] = next;
    return { value: { ...store, ideas }, out: next };
  });
}

/** The founder opens one idea to mentors, or closes it again. */
export async function setOpen(ideaId, founderId, open) {
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.ideas.findIndex((r) => r.id === ideaId && r.founderId === founderId);
    if (i < 0) return { value: undefined, out: null };
    const next = { ...store.ideas[i], open: open === true, updatedAt: Date.now() };
    const ideas = [...store.ideas]; ideas[i] = next;
    return { value: { ...store, ideas }, out: next };
  });
}

export async function remove(ideaId, founderId) {
  return mutate(FILE, FALLBACK, (store) => {
    const row = store.ideas.find((r) => r.id === ideaId && r.founderId === founderId);
    if (!row) return { value: undefined, out: null };
    return { value: { ...store, ideas: store.ideas.filter((r) => r.id !== row.id) }, out: row };
  });
}

/**
 * Every idea a mentor may read, newest first.
 *
 * `open` is the whole filter and it is applied HERE rather than by the route,
 * so there is one place in the product that decides what a mentor can see and
 * it is the same place that decides what `open` means.
 */
export async function browse({ limit = 60 } = {}) {
  const store = await readJson(FILE, FALLBACK);
  return store.ideas
    .filter((r) => r.open === true && clean(r.text))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, Math.max(1, Math.min(200, limit)));
}

/**
 * A mentor read an idea.
 *
 * Idempotent per mentor: the second time the same person opens it, the count
 * does not move. Only counts a mentor who is not the founder — not possible
 * today, and free to enforce.
 *
 * A view on a CLOSED idea is not recorded. An idea the founder has since
 * withdrawn should not keep accruing an audience because a tab was left open.
 */
export async function recordView(ideaId, mentorId) {
  if (!mentorId) return null;
  const now = Date.now();
  return mutate(FILE, FALLBACK, (store) => {
    const i = store.ideas.findIndex((r) => r.id === ideaId);
    if (i < 0) return { value: undefined, out: null };
    const r = store.ideas[i];
    if (r.open !== true) return { value: undefined, out: r };
    if (r.viewers && r.viewers[mentorId]) {
      /* Seen before. The timestamp moves so "last read" is true; the count
         does not, because it is a count of people. */
      const next = { ...r, viewers: { ...r.viewers, [mentorId]: now }, lastViewedAt: now };
      const ideas = [...store.ideas]; ideas[i] = next;
      return { value: { ...store, ideas }, out: next };
    }
    const next = { ...r, viewers: { ...(r.viewers ?? {}), [mentorId]: now }, lastViewedAt: now };
    const ideas = [...store.ideas]; ideas[i] = next;
    return { value: { ...store, ideas }, out: next };
  });
}

/* ══════════════════════════════════════════════════════════ offers ══════
   A mentor reads an idea and offers to talk about it.

   Deliberately NOT the instant-meeting handshake. That one has a three-minute
   clock because both people are at a screen right now; this one is a mentor
   reading something at midnight and a founder answering over breakfast. It
   does not expire, it does not ring, and nothing is charged: a mentor
   offering their own time on an idea they chose to read is not selling
   anything.

   Tied to the IDEA, not to the founder. "I would like to talk about this" is
   a different offer from "I would like to talk about that", the founder needs
   to know which, and a mentor may make one of each.
                                                                            */
const OFFERS = 'idea_offers';
const OFFERS_FALLBACK = { offers: [] };

export const OFFER_STATUSES = ['open', 'accepted', 'declined', 'withdrawn'];

/** One live offer per mentor per idea — a second press is the same offer. */
export async function offer({ ideaId, founderId, mentorId, mentorName, sessionMins = 30, note = '' }) {
  const now = Date.now();
  return mutate(OFFERS, OFFERS_FALLBACK, (store) => {
    const live = store.offers.find((o) => o.ideaId === ideaId && o.mentorId === mentorId && o.status === 'open');
    if (live) return { value: undefined, out: { offer: live, replayed: true } };
    const row = {
      id: mkid('off'),
      ideaId,
      founderId,
      mentorId,
      mentorName: String(mentorName ?? 'A mentor').slice(0, 80),
      note: String(note ?? '').slice(0, 600),
      sessionMins: Number(sessionMins) || 30,
      status: 'open',
      createdAt: now,
      answeredAt: null,
      meetingId: null,
    };
    return { value: { ...store, offers: [...store.offers, row].slice(-2000) }, out: { offer: row, replayed: false } };
  });
}

export async function offersForFounder(founderId) {
  const store = await readJson(OFFERS, OFFERS_FALLBACK);
  return store.offers.filter((o) => o.founderId === founderId).sort((a, b) => b.createdAt - a.createdAt);
}

export async function offersForMentor(mentorId) {
  const store = await readJson(OFFERS, OFFERS_FALLBACK);
  return store.offers.filter((o) => o.mentorId === mentorId).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getOffer(offerId) {
  const store = await readJson(OFFERS, OFFERS_FALLBACK);
  return store.offers.find((o) => o.id === offerId) ?? null;
}

/**
 * The founder answers.
 *
 * Guarded on the founder's id — the person the offer was made to is the only
 * person who can answer it — and on the status, so a race between two tabs
 * resolves once. `meetingId` is written by the route, which is what owns
 * meetings; this module records the answer and the id it produced.
 */
export async function answerOffer(offerId, founderId, answer, meetingId = null) {
  if (!['accepted', 'declined'].includes(answer)) throw new Error('answer must be accepted or declined');
  return mutate(OFFERS, OFFERS_FALLBACK, (store) => {
    const i = store.offers.findIndex((o) => o.id === offerId);
    if (i < 0) { const e = new Error('unknown offer'); e.code = 'NOT_FOUND'; throw e; }
    const o = store.offers[i];
    if (o.founderId !== founderId) { const e = new Error('not your offer'); e.code = 'FORBIDDEN'; throw e; }
    if (o.status !== 'open') return { value: undefined, out: { offer: o, replayed: true } };
    const next = { ...o, status: answer, answeredAt: Date.now(), meetingId: meetingId ?? null };
    const offers = [...store.offers]; offers[i] = next;
    return { value: { ...store, offers }, out: { offer: next, replayed: false } };
  });
}

/** The mentor takes it back. */
export async function withdrawOffer(offerId, mentorId) {
  return mutate(OFFERS, OFFERS_FALLBACK, (store) => {
    const i = store.offers.findIndex((o) => o.id === offerId && o.mentorId === mentorId);
    if (i < 0 || store.offers[i].status !== 'open') return { value: undefined, out: null };
    const next = { ...store.offers[i], status: 'withdrawn', answeredAt: Date.now() };
    const offers = [...store.offers]; offers[i] = next;
    return { value: { ...store, offers }, out: next };
  });
}

/* ══════════════════════════════════════════════════════════ comments ══════
   A conversation under an idea, between its founder and the mentors who have
   read it.

   Who can read and write is decided by the ROUTE (server.js), because it is
   the route that knows about sessions and signatures: the founder who owns the
   idea, and a mentor who has confirmed the NDA for it while it is open. This
   module only keeps the rows.

   Plain text, capped, newest last — it is read top to bottom like a thread. */
const COMMENTS = 'idea_comments';
const COMMENTS_FALLBACK = { comments: [] };
export const COMMENT_MAX = 1000;

export async function commentsFor(ideaId) {
  const store = await readJson(COMMENTS, COMMENTS_FALLBACK);
  return store.comments.filter((c) => c.ideaId === ideaId).sort((a, b) => a.createdAt - b.createdAt);
}

/** Comment counts for many ideas in one read: Map ideaId → number. */
export async function commentCounts(ideaIds) {
  const want = new Set(ideaIds);
  const store = await readJson(COMMENTS, COMMENTS_FALLBACK);
  const out = new Map();
  for (const c of store.comments) if (want.has(c.ideaId)) out.set(c.ideaId, (out.get(c.ideaId) ?? 0) + 1);
  return out;
}

export async function addComment({ ideaId, founderId, authorRole, authorId, authorName, text }) {
  const body = String(text ?? '').replace(/\r\n/g, '\n').trim().slice(0, COMMENT_MAX);
  if (!body) { const e = new Error('write something first'); e.code = 'EMPTY'; throw e; }
  const row = {
    id: mkid('cm'),
    ideaId,
    founderId,
    authorRole: authorRole === 'mentor' ? 'mentor' : 'founder',
    authorId,
    authorName: String(authorName ?? '').slice(0, 80) || (authorRole === 'mentor' ? 'A mentor' : 'The founder'),
    text: body,
    createdAt: Date.now(),
  };
  return mutate(COMMENTS, COMMENTS_FALLBACK, (store) => ({
    value: { ...store, comments: [...store.comments, row].slice(-20000) },
    out: row,
  }));
}

/** The author takes their own comment back. */
export async function removeComment(commentId, authorRole, authorId) {
  return mutate(COMMENTS, COMMENTS_FALLBACK, (store) => {
    const row = store.comments.find((c) => c.id === commentId && c.authorRole === authorRole && c.authorId === authorId);
    if (!row) return { value: undefined, out: null };
    return { value: { ...store, comments: store.comments.filter((c) => c.id !== row.id) }, out: row };
  });
}

/** Comments on every idea a founder owns go too when an idea is deleted. */
export async function removeCommentsForIdea(ideaId) {
  return mutate(COMMENTS, COMMENTS_FALLBACK, (store) => ({
    value: { ...store, comments: store.comments.filter((c) => c.ideaId !== ideaId) },
    out: true,
  }));
}
