/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — support tickets.

   There were three support widgets in this product and none of them supported
   anybody. The founder's escalated to `api.escalate()`, which minted an id in
   the browser and threw the transcript away. The mentor's pushed a ticket into
   React state that died with the tab. The admin console had no inbox at all.
   Three chat windows that answered FAQ keywords and, when they could not,
   promised "a person will pick it up" — to nobody.

   This is the missing half: one store the escalation actually lands in, and
   one console an administrator actually reads it from.

   ── the shape ────────────────────────────────────────────────────────────

     { id, ref, from: { role, sub, name, email },
       subject, status: 'open'|'pending'|'resolved',
       msgs: [ { id, by: 'user'|'admin'|'bot', text, files: [], at } ],
       readAt: { user, admin },
       createdAt, updatedAt, resolvedAt, assignee }

   `ref` is the short human-facing handle — VWP-4K2P — because "quote ticket
   f_m3x8s9d2a1b4" is not something anyone says out loud. `id` is what the
   routes use.

   ── why the bot transcript is kept ───────────────────────────────────────

   An escalation arrives with everything the person already tried to ask the
   FAQ, and that is the most useful thing in the ticket: it says what they
   wanted, in their words, before they gave up. It is stored as bot/user turns
   in the same message list rather than as a separate blob, so the admin reads
   one conversation from the top instead of a summary plus an attachment.

   ── who can see what ─────────────────────────────────────────────────────

   A founder or mentor sees their own tickets and nobody else's, by session id,
   never by anything in a request body. An administrator sees all of them, can
   reply, and can change status. There is no route that takes an identity from
   a body.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATA_DIR } from './config.js';
import { schedulePush } from './state-sync.js';
import { adoptFiles } from './files.js';

const FILE = join(DATA_DIR, 'support.json');

const MAX_TICKETS = 20000;
const MAX_MSGS = 300;
const MAX_TEXT = 4000;

export const STATUSES = ['open', 'pending', 'resolved'];
/* What a ticket can be about. Chosen by the person opening it, because the
   category is the one piece of routing information they have and we do not —
   and because "payment" and "cannot sign in" get read in a different order. */
export const TOPICS = [
  'Account & sign-in',
  'Payments & refunds',
  'Meetings & scheduling',
  'Mentor verification',
  'Reports & prototypes',
  'Something else',
];

let tickets = [];

function save() {
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${randomBytes(4).toString('hex')}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(tickets, null, 2)}\n`);
    renameSync(tmp, FILE);
    schedulePush('support.json');
  } catch (err) {
    console.log(`  Could not write data/support.json: ${err.message}`);
  }
}

const now = () => Date.now();
const uid = (p) => `${p}_${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, n);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/* Crockford-ish: no I, O, U or 1 — a reference number gets read down a phone
   line and over a video call, and those are the characters people get wrong. */
const REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTVWXYZ';
function newRef() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const bytes = randomBytes(4);
    let out = '';
    for (let i = 0; i < 4; i += 1) out += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
    const ref = `VWP-${out}`;
    if (!tickets.some((t) => t.ref === ref)) return ref;
  }
  /* 923,521 possible refs; forty collisions in a row means the space is full
     enough that a longer one is the honest answer rather than a retry. */
  return `VWP-${randomBytes(4).toString('hex').toUpperCase()}`;
}

const BY = new Set(['user', 'admin', 'bot', 'system']);

function shapeMsg(m) {
  const text = str(m?.text, MAX_TEXT).trim();
  const list = adoptFiles(m?.files);
  if (!text && !list.length) return null;
  return {
    id: str(m?.id, 40) || uid('sm'),
    by: BY.has(m?.by) ? m.by : 'user',
    text,
    files: list,
    at: num(m?.at) || now(),
  };
}

function shape(t) {
  const role = ['founder', 'mentor'].includes(t?.from?.role) ? t.from.role : 'founder';
  const sub = str(t?.from?.sub, 60);
  if (!sub) return null;
  return {
    id: str(t?.id, 40) || uid('tk'),
    ref: str(t?.ref, 20) || newRef(),
    from: {
      role,
      sub,
      name: str(t?.from?.name, 80),
      email: str(t?.from?.email, 160),
    },
    subject: str(t?.subject, 160) || 'Support request',
    topic: TOPICS.includes(t?.topic) ? t.topic : TOPICS[TOPICS.length - 1],
    status: STATUSES.includes(t?.status) ? t.status : 'open',
    /* Set when an administrator replies. Not a queue or an assignment system —
       just the name on the last answer, so a second administrator opening the
       ticket can see somebody is already in it. */
    assignee: str(t?.assignee, 80),
    msgs: (Array.isArray(t?.msgs) ? t.msgs : []).map(shapeMsg).filter(Boolean).slice(-MAX_MSGS),
    readAt: { user: num(t?.readAt?.user), admin: num(t?.readAt?.admin) },
    createdAt: num(t?.createdAt) || now(),
    updatedAt: num(t?.updatedAt) || now(),
    resolvedAt: num(t?.resolvedAt),
  };
}

/* Loaded here rather than beside the declaration above, for the reason spelled
   out in threads.js: `shape()` is hoisted but the `str`/`num`/`uid` helpers it
   calls are not, so reading the file any earlier throws on every boot and the
   catch quietly turns a full store into an empty one. */
try {
  if (existsSync(FILE)) {
    const parsed = JSON.parse(readFileSync(FILE, 'utf8'));
    tickets = Array.isArray(parsed) ? parsed.map(shape).filter(Boolean) : [];
  }
} catch (err) {
  console.log(`  data/support.json could not be read (${err.message}) — starting with none.`);
}

/* ─────────────────────────────────────────────────────────────── reading ── */

export const byId = (id) => tickets.find((t) => t.id === id) ?? null;
export const byRef = (ref) => tickets.find((t) => t.ref === String(ref ?? '').toUpperCase()) ?? null;

/** Which side of a ticket this session is on, or null. */
export function sideOf(ticket, session) {
  if (!ticket || !session) return null;
  if (session.role === 'admin') return 'admin';
  if (ticket.from.sub === session.sub && ticket.from.role === session.role) return 'user';
  return null;
}

export function mine(session) {
  if (!session) return [];
  const list = session.role === 'admin'
    ? tickets
    : tickets.filter((t) => sideOf(t, session) === 'user');
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function unreadFor(ticket, side) {
  if (side !== 'user' && side !== 'admin') return 0;
  const since = ticket.readAt[side] ?? 0;
  const theirs = side === 'user' ? 'admin' : 'user';
  return ticket.msgs.filter((m) => m.at > since && m.by === theirs).length;
}

export function publicTicket(ticket, session) {
  const side = sideOf(ticket, session);
  const last = [...ticket.msgs].reverse().find((m) => m.by !== 'bot') ?? null;
  return {
    id: ticket.id,
    ref: ticket.ref,
    subject: ticket.subject,
    topic: ticket.topic,
    status: ticket.status,
    assignee: ticket.assignee,
    /* An administrator needs to know who is asking; the person asking already
       knows. Sent to both because the admin console is the only consumer that
       renders it, and stripping it per-role here would mean two shapes. */
    from: ticket.from,
    side,
    msgs: ticket.msgs,
    lastMessage: last,
    unread: unreadFor(ticket, side),
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    resolvedAt: ticket.resolvedAt,
  };
}

/** Every open ticket's count, for the admin console's badge. */
export function queueCounts() {
  const open = tickets.filter((t) => t.status === 'open').length;
  const pending = tickets.filter((t) => t.status === 'pending').length;
  const waiting = tickets.filter((t) => unreadFor(t, 'admin') > 0).length;
  return { open, pending, waiting, total: tickets.length };
}

export function unreadTotal(session) {
  if (!session) return 0;
  const side = session.role === 'admin' ? 'admin' : 'user';
  return mine(session).reduce((n, t) => n + unreadFor(t, side), 0);
}

/* ─────────────────────────────────────────────────────────────── writing ── */

/**
 * Open a ticket.
 *
 * `transcript` is what the FAQ bot and the person said to each other before
 * the escalation — kept, because it is the clearest statement of what they
 * wanted. Turns arrive as `{ by, text }` and anything else is dropped.
 */
export function open({ session, subject, topic, text, files, transcript, name, email }) {
  if (!session || !['founder', 'mentor'].includes(session.role)) return null;
  if (tickets.length >= MAX_TICKETS) return null;

  const msgs = [];
  for (const turn of Array.isArray(transcript) ? transcript.slice(-40) : []) {
    const m = shapeMsg({ by: turn?.by === 'bot' ? 'bot' : 'user', text: turn?.text, at: num(turn?.at) || now() });
    if (m) msgs.push(m);
  }
  /* The opening message. Usually empty: the widgets send the whole exchange as
     `transcript` above, and repeating it here printed every question twice.
     What it is still for is attachments — a screenshot posted alongside the
     escalation has to land somewhere, and this is the turn it belongs to. */
  const opening = shapeMsg({ by: 'user', text, files, at: now() + 1 });
  if (opening) msgs.push(opening);
  /* A ticket with nothing in it is a mis-click, not a request. */
  if (!msgs.length) return null;

  const t = shape({
    id: uid('tk'),
    ref: newRef(),
    from: { role: session.role, sub: session.sub, name, email },
    /* The subject an administrator reads in the queue. The caller's, when it
       sent one; otherwise the last thing the person actually typed — never the
       bot's last answer, which would title every ticket with our own words. */
    subject: subject
      || [...msgs].reverse().find((m) => m.by === 'user' && m.text)?.text?.slice(0, 90)
      || 'Support request',
    topic,
    status: 'open',
    msgs,
    readAt: { user: now(), admin: 0 },
    createdAt: now(),
    updatedAt: now(),
  });
  tickets.push(t);
  save();
  return t;
}

export function reply(ticket, by, text, files, assignee) {
  const msg = shapeMsg({ by, text, files, at: now() });
  if (!msg) return null;
  ticket.msgs.push(msg);
  if (ticket.msgs.length > MAX_MSGS) ticket.msgs = ticket.msgs.slice(-MAX_MSGS);
  ticket.updatedAt = msg.at;
  ticket.readAt[by === 'admin' ? 'admin' : 'user'] = msg.at;

  if (by === 'admin') {
    if (assignee) ticket.assignee = str(assignee, 80);
    /* An answered ticket is waiting on the person who asked, not on us. A
       resolved one that gets a new admin note stays resolved — reopening is
       the user's to do by replying. */
    if (ticket.status === 'open') ticket.status = 'pending';
  } else if (ticket.status === 'resolved') {
    /* They came back. Whatever we said did not finish it. */
    ticket.status = 'open';
    ticket.resolvedAt = 0;
  } else {
    ticket.status = 'open';
  }
  save();
  return msg;
}

export function setStatus(ticket, status) {
  if (!STATUSES.includes(status)) return false;
  ticket.status = status;
  ticket.resolvedAt = status === 'resolved' ? now() : 0;
  ticket.updatedAt = now();
  save();
  return true;
}

export function markRead(ticket, side) {
  if (side !== 'user' && side !== 'admin') return false;
  ticket.readAt[side] = now();
  save();
  return true;
}

/** The download gate: a file is readable by whoever is in the ticket it is on. */
export function mayReadFile(session, fileId) {
  if (!session || !fileId) return false;
  const list = session.role === 'admin' ? tickets : mine(session);
  return list.some((t) => t.msgs.some((m) => (m.files ?? []).some((f) => f.id === fileId)));
}

export function count() { return tickets.length; }
