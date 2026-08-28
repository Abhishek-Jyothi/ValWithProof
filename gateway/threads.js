/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the founder ↔ mentor inbox.

   One thread per pair of people, and nothing else. Not per booking, not per
   meeting: a founder who books the same mentor twice is continuing a
   conversation, and splitting it into two inboxes is how the useful half of
   the history ends up somewhere nobody looks.

   ── why this is in the gateway ────────────────────────────────────────────

   The Experts feature already had messages, in `features/experts/data/
   threads.json`, and they could not be made to work. Two reasons, and the
   second is the fatal one:

     • The rows are keyed on mentorId alone. That app was written when a
       founder was a role rather than an account and there was exactly one
       person on the other side of the screen, so "the thread with this
       mentor" was unambiguous. With real founder accounts it means every
       founder writes into, and reads, the same conversation.

     • The mentor console cannot reach it. The mentor portal is a document
       served by the gateway; the Experts store is private to a process on
       another port. So the half of the product that needed to reply had no
       way to see what had been said.

   Both are fixed by moving the thread to the only place that can see both
   people: here. The Experts UI still renders the founder's side — it just
   reads this API instead of its own store.

   ── the shape ─────────────────────────────────────────────────────────────

     { id, founderId, mentorId, founderName, mentorName,
       msgs: [ { id, from: 'founder'|'mentor'|'system', text, files: [], at } ],
       readAt: { founder, mentor },
       createdAt, updatedAt }

   `files` holds references, not bytes — `{ id, name, type, kind, size }` from
   gateway/files.js. Inlining a 20 MB deck here would mean re-parsing it on
   every poll by both people to add one line of chat; see the note at the head
   of that module.

   `from` is a side, not a person, because that is what the other side needs
   to render — and because a message must not carry a name that can go stale
   when somebody edits their profile. Names are denormalised onto the thread
   for listing it, and refreshed on write.

   ── what is enforced here ─────────────────────────────────────────────────

   Every read and every write is checked against the session's own id. There
   is no route in this module that takes an identity from a request body, and
   no way to name a thread you are not in: `mine()` filters before anything is
   returned, and `participant()` gates the rest. A thread id is not a
   capability — knowing one gets you nothing.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATA_DIR } from './config.js';
import { schedulePush } from './state-sync.js';
import { adoptFiles } from './files.js';

const FILE = join(DATA_DIR, 'threads.json');

/* Ceilings, so a bug or a bored person cannot fill the disk. A thread that
   hits MAX_MSGS drops its oldest non-system message rather than refusing the
   new one — being unable to reply is a worse failure than losing the top of a
   very long scroll. */
const MAX_THREADS = 20000;
const MAX_MSGS = 500;
const MAX_TEXT = 4000;

let threads = [];

function save() {
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, `${JSON.stringify(threads, null, 2)}\n`);
    schedulePush('threads.json');
  } catch (err) {
    console.log(`  Could not write data/threads.json: ${err.message}`);
  }
}

const now = () => Date.now();
const id = (p) => `${p}_${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
const str = (v, n) => String(v ?? '').slice(0, n);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

const SIDES = new Set(['founder', 'mentor', 'system']);

function shapeMsg(m) {
  const text = str(m?.text, MAX_TEXT).trim();
  /* An attachment on its own is a message. Requiring text alongside it would
     mean "here's the deck" had to be typed to send the deck, and people would
     type a full stop. What is refused is a message that is neither. */
  const files = adoptFiles(m?.files);
  if (!text && !files.length) return null;
  return {
    id: str(m?.id, 40) || id('m'),
    from: SIDES.has(m?.from) ? m.from : 'system',
    text,
    files,
    at: num(m?.at) || now(),
  };
}

/** Normalise one row off disk. Returns null for a row that names nobody —
 *  a thread with only one side is not a conversation and cannot be shown. */
function shape(t) {
  const founderId = str(t?.founderId, 60);
  const mentorId = str(t?.mentorId, 60);
  if (!founderId || !mentorId) return null;
  return {
    id: str(t?.id, 40) || id('th'),
    founderId,
    mentorId,
    founderName: str(t?.founderName, 80),
    mentorName: str(t?.mentorName, 80),
    msgs: (Array.isArray(t?.msgs) ? t.msgs : []).map(shapeMsg).filter(Boolean).slice(-MAX_MSGS),
    readAt: {
      founder: num(t?.readAt?.founder),
      mentor: num(t?.readAt?.mentor),
    },
    createdAt: num(t?.createdAt) || now(),
    updatedAt: num(t?.updatedAt) || now(),
  };
}

/* ── loading, and why this is down HERE ───────────────────────────────────
   This used to sit at the top of the file, right after `let threads = []`,
   which reads correctly and never once worked: `shape()` is a hoisted function
   declaration, but the `str`, `num` and `id` helpers it calls are `const`, and
   at that point in the module they are still in the temporal dead zone. Every
   boot threw `Cannot access 'str' before initialization`, the catch below
   turned it into "could not be read", and the product started with an empty
   inbox — on a file that was sitting on disk, complete, the whole time.

   A conversation that survives a restart is most of the point of moving these
   into the gateway. Reading the file has to happen after the code that can
   read it exists, so it happens here. */
try {
  if (existsSync(FILE)) {
    const parsed = JSON.parse(readFileSync(FILE, 'utf8'));
    threads = Array.isArray(parsed) ? parsed.map(shape).filter(Boolean) : [];
  }
} catch (err) {
  console.log(`  data/threads.json could not be read (${err.message}) — starting with none.`);
}

/* ─────────────────────────────────────────────────────────────── reading ── */

/** Which side of a thread this session is on, or null if neither. Admins get
 *  'admin' — they can read for support, and cannot post as anybody. */
export function sideOf(thread, session) {
  if (!thread || !session) return null;
  if (session.role === 'founder' && thread.founderId === session.sub) return 'founder';
  if (session.role === 'mentor' && thread.mentorId === session.sub) return 'mentor';
  if (session.role === 'admin') return 'admin';
  return null;
}

export function byId(threadId) {
  return threads.find((t) => t.id === threadId) ?? null;
}

/** Every thread this session is a party to, newest activity first. */
export function mine(session) {
  if (!session) return [];
  const list = session.role === 'admin'
    ? threads
    : threads.filter((t) => sideOf(t, session));
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Every file id this thread references, for the download gate. */
export function fileIdsIn(thread) {
  const out = new Set();
  for (const m of thread?.msgs ?? []) for (const f of m.files ?? []) out.add(f.id);
  return out;
}

/** Is this session allowed to download this file? True only if the file is
 *  referenced by a thread they are a party to. A file id is not a capability;
 *  the conversation it was sent in is. */
export function mayReadFile(session, fileId) {
  if (!session || !fileId) return false;
  if (session.role === 'admin') return threads.some((t) => fileIdsIn(t).has(fileId));
  return mine(session).some((t) => fileIdsIn(t).has(fileId));
}

/** How many messages the other side has sent since this side last looked. */
export function unreadFor(thread, side) {
  if (side !== 'founder' && side !== 'mentor') return 0;
  const since = thread.readAt[side] ?? 0;
  return thread.msgs.filter((m) => m.at > since && m.from !== side && m.from !== 'system').length;
}

/** The wire shape: the thread plus what THIS caller needs to render it. */
export function publicThread(thread, session) {
  const side = sideOf(thread, session);
  const last = [...thread.msgs].reverse().find((m) => m.from !== 'system') ?? null;
  return {
    id: thread.id,
    founderId: thread.founderId,
    mentorId: thread.mentorId,
    founderName: thread.founderName,
    mentorName: thread.mentorName,
    /* Who the caller is talking TO. Saves every UI from working it out, and
       stops two of them working it out differently. */
    side,
    withName: side === 'mentor' ? thread.founderName : thread.mentorName,
    msgs: thread.msgs,
    lastMessage: last,
    unread: unreadFor(thread, side),
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
  };
}

/* ─────────────────────────────────────────────────────────────── writing ── */

/**
 * The thread between these two, created if it does not exist yet.
 *
 * Upserts on the pair, so "open a conversation" is idempotent — the button
 * can be pressed twice, two tabs can both open it, and there is still one
 * thread. Names are refreshed on every call, so a mentor who changes their
 * display name is not stuck as their old one in the founder's inbox.
 */
/**
 * The conversation between these two, if there already is one.
 *
 * A read that opens nothing. The routes need it to tell "this founder is
 * asking to start a conversation" apart from "this founder is pressing
 * Message on one they are already in" — the first is what a paid mentor's
 * paywall is about, and the second must never meet it.
 */
export function between(founderId, mentorId) {
  if (!founderId || !mentorId) return null;
  return threads.find((t) => t.founderId === founderId && t.mentorId === mentorId) ?? null;
}

export function open({ founderId, mentorId, founderName, mentorName, greeting }) {
  if (!founderId || !mentorId) return null;
  const existing = threads.find((t) => t.founderId === founderId && t.mentorId === mentorId);
  if (existing) {
    let touched = false;
    if (founderName && existing.founderName !== founderName) { existing.founderName = str(founderName, 80); touched = true; }
    if (mentorName && existing.mentorName !== mentorName) { existing.mentorName = str(mentorName, 80); touched = true; }
    if (touched) save();
    return existing;
  }
  if (threads.length >= MAX_THREADS) return null;

  const t = shape({
    id: id('th'),
    founderId, mentorId,
    founderName, mentorName,
    msgs: greeting ? [{ from: 'system', text: greeting }] : [],
    createdAt: now(), updatedAt: now(),
  });
  threads.push(t);
  save();
  return t;
}

/**
 * Append a message. `from` is decided by the caller's session, never by the
 * request — see the routes. Returns the stored message, or null if the text
 * was empty after trimming.
 */
export function post(thread, from, text, files) {
  const msg = shapeMsg({ from, text, files, at: now() });
  if (!msg) return null;
  thread.msgs.push(msg);
  /* Trim from the front, keeping system lines — they are the record of what
     happened (booked, confirmed, room ready) and are the part of an old
     conversation that is still worth having. */
  if (thread.msgs.length > MAX_MSGS) {
    const keep = [];
    let over = thread.msgs.length - MAX_MSGS;
    for (const m of thread.msgs) {
      if (over > 0 && m.from !== 'system') { over -= 1; continue; }
      keep.push(m);
    }
    thread.msgs = keep;
  }
  thread.updatedAt = msg.at;
  /* Writing is reading: nobody has unread messages in a thread they are
     currently typing into. */
  if (from === 'founder' || from === 'mentor') thread.readAt[from] = msg.at;
  save();
  return msg;
}

/** Record that this side has seen everything up to now. */
export function markRead(thread, side) {
  if (side !== 'founder' && side !== 'mentor') return false;
  thread.readAt[side] = now();
  save();
  return true;
}

/**
 * A line from the product rather than from a person: "Meeting requested",
 * "Confirmed for Tuesday", "Room is ready".
 *
 * Deliberately part of the same stream rather than a separate activity log.
 * What happened and what was said about it are one conversation, and reading
 * them apart is how "did they ever confirm?" becomes a question at all.
 */
export function system(founderId, mentorId, text, names = {}) {
  const t = open({ founderId, mentorId, founderName: names.founderName, mentorName: names.mentorName });
  if (!t) return null;
  return post(t, 'system', text);
}

/** Total unread across every thread, for a badge. */
export function unreadTotal(session) {
  return mine(session).reduce((n, t) => n + unreadFor(t, sideOf(t, session)), 0);
}

export function count() { return threads.length; }
