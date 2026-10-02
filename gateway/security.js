/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the security layer that protects a founder's idea.

   A founder brings an unreleased idea to a stranger. Everything in this file
   exists to make four promises to that founder true, and checkable:

     1. ONLY A VERIFIED MENTOR READS IT.      An administrator has approved the
                                              mentor, and nobody has suspended
                                              them since.
     2. ONLY UNDER A SIGNED NDA.              The mentor signed the platform
                                              agreement (once per version) AND
                                              confirmed it for this founder's
                                              room, booking or idea.
     3. EVERY READ LEAVES A RECORD.           Signatures, openings, reports and
                                              suspensions go into an append-only,
                                              hash-chained log the founder can
                                              read for their own things.
     4. MISUSE HAS AN EXIT.                   Anybody can report; an
                                              administrator can suspend a mentor
                                              and every upcoming session with
                                              them is cancelled and refunded.

   ── what lives here, and what does not ─────────────────────────────────────

   Here: the NDA signatures, the audit log, the misuse reports, the pitch
   ownership map, the role policy for the Experts engine proxy, and the HTTP
   routes that read and write those. All of it persists through the money
   layer's store, so it inherits the json / memory / supabase driver and the
   same critical section as everything else that must not be lost.

   Not here: mentors, meetings, bookings and sessions. Those belong to
   server.js and auth.js. Anything that has to CHANGE one of them — a
   suspension cancels bookings and locks a credential — is handed in as a
   function by the caller, the same shape `handleMoney` and `handleTerms`
   already use. This module decides; server.js acts.

   ── why hash-chained ───────────────────────────────────────────────────────

   An access log that an operator can quietly edit is a log a founder has no
   reason to believe. Each entry carries the hash of the one before it, so
   deleting or rewriting a line breaks every hash after it, and
   `verifyAudit()` says where. It is tamper-EVIDENT, not tamper-proof — the
   same person who can edit the file can recompute the chain — and the admin
   console says that plainly rather than overselling it. The retained window
   is capped; the hash of the last dropped entry is kept as the anchor so the
   chain still verifies after old lines roll off.
   ───────────────────────────────────────────────────────────────────────── */

import { createHash } from 'node:crypto';
import { mutate, readJson, id as mkid } from './money/store.js';
import { MENTOR_NDA } from './policies.js';
import { INTERNAL_TOKEN } from './config.js';

export { MENTOR_NDA };
export const NDA_VERSION = MENTOR_NDA.version;

const NDA = 'security_nda';
const AUDIT = 'security_audit';
const REPORTS = 'security_reports';
const OWNERS = 'security_owners';

const GENESIS = '0'.repeat(64);
const NDA_FALLBACK = { signatures: [] };
const AUDIT_FALLBACK = { seq: 0, head: GENESIS, anchor: GENESIS, dropped: 0, entries: [] };
const REPORTS_FALLBACK = { reports: [] };
const OWNERS_FALLBACK = { pitches: {} };

/* Retention. The log is one document in the store, rewritten on every append,
   so it is bounded: 1,500 lines is weeks of activity at today's volume and a
   few hundred kilobytes on disk. Signatures are the evidence a dispute rests
   on and are kept far longer. */
const MAX_AUDIT = 1500;
const MAX_SIGNATURES = 20000;
const MAX_REPORTS = 2000;

/* A reporter may not flood the queue, and may not file the same complaint
   about the same person twice while the first is still open. */
const REPORTS_PER_DAY = 5;

export const REPORT_CATEGORIES = [
  ['idea_theft', 'Idea theft or copying'],
  ['nda_breach', 'Shared my information / NDA breach'],
  ['off_platform', 'Asked to pay or meet off the platform'],
  ['harassment', 'Harassment or abusive behaviour'],
  ['fake_profile', 'Fake or misleading profile'],
  ['no_show', 'Did not turn up'],
  ['spam', 'Spam or solicitation'],
  ['other', 'Something else'],
];
const CATEGORY_IDS = REPORT_CATEGORIES.map(([k]) => k);
export const REPORT_STATUSES = ['open', 'investigating', 'actioned', 'dismissed'];

/* ════════════════════════════════════════════════════════════ helpers ══ */

const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');

/* Control characters out, length capped. Every free-text field in this file
   goes through it: a report body is read by an administrator in a browser,
   and a name is printed in a founder's activity feed. */
const clip = (v, n = 200) => String(v ?? '')
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
  .trim()
  .slice(0, n);

/* The address a request came from, as a short salted hash rather than the
   address itself. Enough to tell "the same connection signed twice" from
   "two different places", which is what an access record needs, and not
   enough to be a list of founders' and mentors' home IP addresses.

   The salt is VWP_AUDIT_SALT when set, otherwise the process's internal
   token. The fallback changes on restart, which only means hashes from two
   different boots cannot be compared — acceptable for a log whose job is
   correlation inside one incident. */
const SALT = process.env.VWP_AUDIT_SALT || INTERNAL_TOKEN;
export const ipTag = (ip) => (ip ? sha256(`${SALT}|${ip}`).slice(0, 16) : '');

/* JSON with sorted keys, so a hash does not depend on the order a line's
   properties happened to be written in. */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

const hashEntry = (prev, entry) => {
  const { hash: _h, ...body } = entry;
  return sha256(`${prev}\n${canonical(body)}`);
};

/* ════════════════════════════════════════════════════════ NDA scopes ══
   A scope names WHAT a signature covers:

     platform          the agreement itself, once per version
     room:<meetingId>  one meeting room, and the booking that leads to it
     idea:<ideaId>     one idea a founder opened to mentors

   Room ids are the same ids the meeting records use (`mt-x-<meet code>` for a
   booking, `mt-now-…` for an instant call, `mt-offer-…` for an accepted
   offer), so signing on the booking and signing in the room are one fact. */

const SCOPE_RE = /^(platform|(room|idea):[A-Za-z0-9_.:-]{1,90})$/;
export const roomScope = (meetingId) => `room:${meetingId}`;
export const ideaScope = (ideaId) => `idea:${ideaId}`;
export const validScope = (scope) => SCOPE_RE.test(String(scope ?? ''));

const current = (sig) => sig && sig.version === NDA_VERSION;

/* A synchronous answer to "has this mentor signed the current agreement",
   for the places that cannot await: the instant-meeting blocker is computed
   inside the presence heartbeat and on every directory read. Primed from the
   store at boot and kept in step by signNda, which is the only writer. One
   process, one set — the same caveat the json driver's lock carries. */
const platformSigned = new Set();
export const platformSignedSync = (mentorId) => platformSigned.has(mentorId);
export async function primeNdaCache() {
  const { signatures } = await readJson(NDA, NDA_FALLBACK);
  platformSigned.clear();
  for (const s of signatures) if (s.scope === 'platform' && current(s)) platformSigned.add(s.mentorId);
  return platformSigned.size;
}

/** The mentor's current platform signature, or null. */
export async function platformSignature(mentorId) {
  if (!mentorId) return null;
  const { signatures } = await readJson(NDA, NDA_FALLBACK);
  for (let i = signatures.length - 1; i >= 0; i -= 1) {
    const s = signatures[i];
    if (s.mentorId === mentorId && s.scope === 'platform' && current(s)) return s;
  }
  return null;
}

export const hasPlatformNda = async (mentorId) => Boolean(await platformSignature(mentorId));

/**
 * Every scope this mentor holds a CURRENT signature for, as a Map of scope →
 * signature. One read for a whole list, which is how the booking list and the
 * idea browser ask — a read per row would be a read per row.
 *
 * A scope signature only counts while the platform signature is current too.
 * A new version of the agreement re-asks everything, which is the point of
 * versioning it.
 */
export async function signedScopes(mentorId) {
  const out = new Map();
  if (!mentorId) return out;
  const { signatures } = await readJson(NDA, NDA_FALLBACK);
  let platform = false;
  for (const s of signatures) {
    if (s.mentorId !== mentorId || !current(s)) continue;
    if (s.scope === 'platform') platform = true;
    else out.set(s.scope, s);
  }
  return platform ? out : new Map();
}

export async function hasScopeNda(mentorId, scope) {
  if (scope === 'platform') return hasPlatformNda(mentorId);
  return (await signedScopes(mentorId)).has(scope);
}

/** Signatures that cover one scope — "who signed for my room". */
export async function signaturesFor(scope) {
  const { signatures } = await readJson(NDA, NDA_FALLBACK);
  return signatures.filter((s) => s.scope === scope && current(s));
}

export async function recentSignatures(limit = 50) {
  const { signatures } = await readJson(NDA, NDA_FALLBACK);
  return signatures.slice(-limit).reverse();
}

/**
 * Record a signature.
 *
 * The VERSION IS NOT TAKEN FROM THE CALLER — the same rule terms.js applies.
 * A caller's version is compared, and a mismatch means the page was open
 * across a deploy that changed the text; that is refused with the new text
 * rather than binding somebody to words they did not see.
 *
 * Idempotent on (mentor, scope, version): a second click returns the first
 * signature, so a double-submitted sheet does not write two lines of evidence
 * that disagree about the time.
 *
 * A scope signature requires a current platform signature. Confirming the NDA
 * for one founder is meaningless for somebody who never agreed to it.
 */
export async function signNda(mentorId, {
  scope = 'platform', version = null, ip = '', userAgent = '', method = 'console',
  mentorName = '', founderId = '',
} = {}) {
  if (!mentorId) throw Object.assign(new Error('nobody to record against'), { code: 'NO_SUBJECT' });
  if (!validScope(scope)) throw Object.assign(new Error('that is not something an NDA can cover'), { code: 'BAD_SCOPE' });
  if (version && version !== NDA_VERSION) {
    throw Object.assign(
      new Error('The confidentiality agreement was updated while this page was open. Please read it again.'),
      { code: 'VERSION_CHANGED', current: NDA_VERSION },
    );
  }

  return mutate(NDA, NDA_FALLBACK, (store) => {
    const sigs = store.signatures ?? [];
    const existing = sigs.find((s) => s.mentorId === mentorId && s.scope === scope && current(s));
    if (existing) return { value: undefined, out: { signature: existing, replayed: true } };

    if (scope !== 'platform' && !sigs.some((s) => s.mentorId === mentorId && s.scope === 'platform' && current(s))) {
      throw Object.assign(
        new Error('Sign the Mentor Confidentiality Agreement in your console first.'),
        { code: 'NDA_REQUIRED' },
      );
    }

    const signature = {
      id: mkid('nda'),
      mentorId,
      mentorName: clip(mentorName, 80),
      founderId: clip(founderId, 60),
      scope,
      version: NDA_VERSION,
      at: Date.now(),
      method: clip(method, 30),
      ip: ipTag(ip),
      userAgent: clip(userAgent, 120),
    };

    let next = [...sigs, signature];
    if (next.length > MAX_SIGNATURES) {
      /* Drop the oldest ROOM and IDEA confirmations first. A platform
         signature is the one a mentor's whole access rests on; it is never
         the thing that makes room. */
      const excess = next.length - MAX_SIGNATURES;
      let dropped = 0;
      next = next.filter((s) => {
        if (dropped < excess && s.scope !== 'platform') { dropped += 1; return false; }
        return true;
      });
    }
    return { value: { ...store, signatures: next }, out: { signature, replayed: false } };
  }).then((out) => {
    if (scope === 'platform') platformSigned.add(mentorId);
    return out;
  });
}

/* ═════════════════════════════════════════════════════════ audit log ══ */

/* Remembered in memory: which (actor, action, target) was written recently.
   The meeting room polls its record every 2.5 seconds; "the mentor opened the
   room" is one fact per visit, not four hundred. */
const recent = new Map();
function seenRecently(key, ttlMs) {
  const now = Date.now();
  const last = recent.get(key) ?? 0;
  if (now - last < ttlMs) return true;
  recent.set(key, now);
  if (recent.size > 5000) {
    for (const [k, at] of recent) if (now - at > 60 * 60_000) recent.delete(k);
  }
  return false;
}

/**
 * Append one line.
 *
 * Never throws. An access record that could not be written is logged loudly,
 * but it does not turn a founder's booking or a mentor's accept into an error
 * — the action itself is already guarded by the checks above it, and the log
 * is the evidence of those checks rather than the checks themselves.
 *
 * `once` (ms) collapses repeats of the same actor/action/target inside that
 * window, for events that arrive on a poll.
 */
export async function record({
  actor = null, action, target = null, founderId = '', mentorId = '', meta = {}, ip = '', once = 0,
} = {}) {
  if (!action) return null;
  const a = actor ? { role: clip(actor.role, 12), sub: clip(actor.sub, 60), name: clip(actor.name, 80) } : null;
  const t = target ? { kind: clip(target.kind, 20), id: clip(target.id, 90), label: clip(target.label, 120) } : null;
  if (once && seenRecently(`${a?.sub ?? '-'}|${action}|${t?.kind ?? ''}:${t?.id ?? ''}`, once)) return null;

  const cleanMeta = {};
  for (const [k, v] of Object.entries(meta ?? {}).slice(0, 12)) {
    if (v === undefined || v === null) continue;
    cleanMeta[clip(k, 30)] = typeof v === 'number' || typeof v === 'boolean' ? v : clip(v, 240);
  }

  try {
    return await mutate(AUDIT, AUDIT_FALLBACK, (store) => {
      const seq = (store.seq ?? 0) + 1;
      const prev = store.head ?? GENESIS;
      const entry = {
        seq,
        at: Date.now(),
        action: clip(action, 60),
        actor: a,
        target: t,
        founderId: clip(founderId, 60),
        mentorId: clip(mentorId, 60),
        meta: cleanMeta,
        ip: ipTag(ip),
        prev,
      };
      entry.hash = hashEntry(prev, entry);

      let entries = [...(store.entries ?? []), entry];
      let anchor = store.anchor ?? GENESIS;
      let dropped = store.dropped ?? 0;
      if (entries.length > MAX_AUDIT) {
        const cut = entries.length - MAX_AUDIT;
        anchor = entries[cut - 1].hash;
        dropped += cut;
        entries = entries.slice(cut);
      }
      return { value: { seq, head: entry.hash, anchor, dropped, entries }, out: entry };
    });
  } catch (err) {
    console.log(`  [SECURITY] could not write an audit line for ${action}: ${err.message}`);
    return null;
  }
}

/**
 * Walk the retained chain.
 *
 * `ok: false` with `brokenAt` names the first line whose hash or back-pointer
 * does not match — that line, or the one before it, was edited or removed.
 */
export async function verifyAudit() {
  const store = await readJson(AUDIT, AUDIT_FALLBACK);
  let prev = store.anchor ?? GENESIS;
  let checked = 0;
  for (const e of store.entries ?? []) {
    if (e.prev !== prev || hashEntry(prev, e) !== e.hash) {
      return { ok: false, checked, brokenAt: e.seq, total: store.seq ?? 0, dropped: store.dropped ?? 0 };
    }
    prev = e.hash;
    checked += 1;
  }
  const headOk = prev === (store.head ?? GENESIS);
  return {
    ok: headOk,
    checked,
    brokenAt: headOk ? null : (store.seq ?? 0),
    total: store.seq ?? 0,
    dropped: store.dropped ?? 0,
    head: store.head ?? GENESIS,
  };
}

/** Lines matching every filter given, newest first. */
export async function auditQuery({
  founderId = '', mentorId = '', actorSub = '', action = '', targetId = '', limit = 200,
} = {}) {
  const store = await readJson(AUDIT, AUDIT_FALLBACK);
  const out = [];
  const rows = store.entries ?? [];
  for (let i = rows.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const e = rows[i];
    if (founderId && e.founderId !== founderId) continue;
    if (mentorId && e.mentorId !== mentorId && e.actor?.sub !== mentorId) continue;
    if (actorSub && e.actor?.sub !== actorSub) continue;
    if (action && !e.action.startsWith(action)) continue;
    if (targetId && e.target?.id !== targetId) continue;
    out.push(e);
  }
  return out;
}

/* What a FOUNDER is shown about their own things. The same lines, minus the
   parts that are about somebody else's connection: the IP tag and the
   user-agent are evidence for an administrator, not information for the
   other party. */
const forFounder = (e) => ({
  seq: e.seq, at: e.at, action: e.action,
  actor: e.actor ? { role: e.actor.role, name: e.actor.name } : null,
  target: e.target, meta: e.meta,
});

/* ════════════════════════════════════════════════════════════ reports ══ */

/**
 * File a report.
 *
 * The reporter comes from the session and never from the body — a queue in
 * which the complainant is self-declared can be used to smear somebody under
 * another person's name. The subject is resolved by the caller (`resolve`),
 * which also refuses a report against somebody who does not exist.
 */
export async function fileReport({ reporter, against, category, details, context = {} }) {
  if (!reporter?.sub) throw Object.assign(new Error('sign in to report'), { code: 'NO_SUBJECT' });
  if (!CATEGORY_IDS.includes(category)) {
    throw Object.assign(new Error('choose what happened'), { code: 'BAD_CATEGORY' });
  }
  const text = clip(details, 2000);
  if (text.length < 10) {
    throw Object.assign(new Error('describe what happened in a sentence or two'), { code: 'TOO_SHORT' });
  }
  if (against.id === reporter.sub) {
    throw Object.assign(new Error('you cannot report yourself'), { code: 'SELF' });
  }

  return mutate(REPORTS, REPORTS_FALLBACK, (store) => {
    const rows = store.reports ?? [];
    const dayAgo = Date.now() - 24 * 3600_000;
    const mineToday = rows.filter((r) => r.reporter.sub === reporter.sub && r.at > dayAgo).length;
    if (mineToday >= REPORTS_PER_DAY) {
      throw Object.assign(new Error('You have filed several reports today. Our team will reach you on the ones already open.'),
        { code: 'RATE_LIMITED' });
    }
    const dup = rows.find((r) => r.reporter.sub === reporter.sub
      && r.against.id === against.id && ['open', 'investigating'].includes(r.status));
    if (dup) return { value: undefined, out: { report: dup, replayed: true } };

    const report = {
      id: mkid('rep'),
      at: Date.now(),
      status: 'open',
      reporter: { role: clip(reporter.role, 12), sub: clip(reporter.sub, 60), name: clip(reporter.name, 80) },
      against: { role: clip(against.role, 12), id: clip(against.id, 60), name: clip(against.name, 80) },
      category,
      details: text,
      context: {
        meetingId: clip(context.meetingId, 90),
        bookingId: clip(context.bookingId, 90),
        ideaId: clip(context.ideaId, 90),
      },
      notes: [],
      resolution: '',
      updatedAt: Date.now(),
    };
    let next = [...rows, report];
    if (next.length > MAX_REPORTS) {
      /* Only closed reports make room. An open complaint is never the thing
         that gets dropped to fit a new one. */
      const closed = next.findIndex((r) => r.status === 'actioned' || r.status === 'dismissed');
      if (closed >= 0) next.splice(closed, 1);
    }
    return { value: { ...store, reports: next }, out: { report, replayed: false } };
  });
}

export async function reportsBy(sub) {
  const { reports } = await readJson(REPORTS, REPORTS_FALLBACK);
  return reports.filter((r) => r.reporter.sub === sub).reverse();
}

export async function allReports() {
  const { reports } = await readJson(REPORTS, REPORTS_FALLBACK);
  return [...reports].reverse();
}

export async function getReport(id) {
  const { reports } = await readJson(REPORTS, REPORTS_FALLBACK);
  return reports.find((r) => r.id === id) ?? null;
}

/** Open and investigating reports against one person, by distinct reporter. */
export async function openReportsAgainst(id) {
  const { reports } = await readJson(REPORTS, REPORTS_FALLBACK);
  const live = reports.filter((r) => r.against.id === id && ['open', 'investigating'].includes(r.status));
  return { count: live.length, reporters: new Set(live.map((r) => r.reporter.sub)).size };
}

export async function updateReport(id, { status, note, resolution, by }) {
  return mutate(REPORTS, REPORTS_FALLBACK, (store) => {
    const rows = store.reports ?? [];
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) throw Object.assign(new Error('unknown report'), { code: 'NOT_FOUND' });
    const r = { ...rows[i], notes: [...(rows[i].notes ?? [])] };
    if (status !== undefined) {
      if (!REPORT_STATUSES.includes(status)) {
        throw Object.assign(new Error(`status must be one of ${REPORT_STATUSES.join(', ')}`), { code: 'BAD_STATUS' });
      }
      r.status = status;
      if (status === 'actioned' || status === 'dismissed') { r.resolvedAt = Date.now(); r.resolvedBy = clip(by, 60); }
    }
    if (note) r.notes.push({ at: Date.now(), by: clip(by, 60), text: clip(note, 1000) });
    if (resolution !== undefined) r.resolution = clip(resolution, 600);
    r.updatedAt = Date.now();
    const next = [...rows];
    next[i] = r;
    return { value: { ...store, reports: next }, out: r };
  });
}

/* ═════════════════════════════════════════════════ pitch ownership ══
   The Experts engine keeps investor pitches in one shared list with no owner
   on them — written when a founder was a role, not an account — and handed
   the whole list to every founder. The gateway sees each pitch being created,
   so it writes down who created it, and filters on the way back. A pitch
   nobody is recorded as owning is shown to nobody but an administrator:
   the private default, since the alternative is showing it to everyone. */

export async function claimPitch(pitchId, founderId) {
  if (!pitchId || !founderId) return;
  await mutate(OWNERS, OWNERS_FALLBACK, (store) => ({
    ...store, pitches: { ...(store.pitches ?? {}), [pitchId]: founderId },
  }));
}

/** pitch id → founder id, for the administrator's Registered ideas desk. */
export async function pitchOwners() {
  const { pitches } = await readJson(OWNERS, OWNERS_FALLBACK);
  return pitches ?? {};
}

export async function filterPitches(rows, founderId) {
  if (!Array.isArray(rows)) return rows;
  const { pitches } = await readJson(OWNERS, OWNERS_FALLBACK);
  return rows.filter((p) => p && pitches?.[p.id] === founderId);
}

/* ════════════════════════════════════════════ the Experts engine proxy ══
   The engine is a loopback service with no authentication of its own. It
   trusts the gateway — and the gateway forwarded every request under
   /f/experts/ to it, signed in or not. So a stranger could read every
   founder's booking brief from /f/experts/api/bookings, and delete mentors
   from the engine's own list.

   This table is the fix: what each role may do to each engine route. First
   match wins; anything unmatched under /api/ is for founders and
   administrators, because the engine IS the founder app. The UI files (html,
   js, css) are not API and stay public, the same as any other front end.

   Decisions that belong to the mentor (confirm, decline, …) are let through
   here on purpose: server.js already refuses them with a specific message,
   and a second, vaguer refusal in front of it would only change the text. */

const ANY = ['founder', 'mentor', 'admin', 'investor'];
const FOUNDER = ['founder', 'admin'];
const ADMIN = ['admin'];
const EXPERTS_RULES = [
  { m: 'GET', re: /^\/api\/(health|config)$/, roles: null },
  { m: 'GET', re: /^\/api\/mentors(\/[^/]+)?$/, roles: ANY },
  { m: 'POST', re: /^\/api\/mentors$/, roles: ADMIN },
  { m: 'DELETE', re: /^\/api\/mentors\/[^/]+$/, roles: ADMIN },
  { m: 'GET', re: /^\/api\/(state|bookings)$/, roles: ['founder', 'admin', 'mentor'] },
  { m: 'POST', re: /^\/api\/bookings\/[^/]+\/(confirm|complete|cancel|reschedule|decline)$/, roles: null },
  /* The engine's own inbox and ticket store predate founder accounts: one
     shared list each, holding every founder's words. The app uses the
     gateway's inbox and support queue instead, so nobody but an
     administrator has a reason to read these. */
  { m: '*', re: /^\/api\/(threads|tickets)(\/|$)/, roles: ADMIN },
  { m: '*', re: /^\/api\//, roles: FOUNDER },
];

/**
 * May this request reach the engine? Null for yes; otherwise the refusal.
 * `path` is the full gateway path, `/f/experts/...`.
 */
export function expertsProxyDecision(method, path, session) {
  if (!path.startsWith('/f/experts/api/')) return null;
  const sub = path.slice('/f/experts'.length);
  const rule = EXPERTS_RULES.find((r) => (r.m === '*' || r.m === method) && r.re.test(sub));
  if (!rule || rule.roles === null) return null;
  const role = session?.role ?? null;
  if (role && rule.roles.includes(role)) return null;
  return {
    status: role ? 403 : 401,
    body: role
      ? { error: 'forbidden', detail: 'Your account cannot do that here.' }
      : { error: 'sign_in_required', detail: 'Sign in to continue.' },
  };
}

/* ═══════════════════════════════════════════════════ mentor trust card ══
   What a founder is told about a mentor, derived from the registry record
   and the signatures — never from anything the mentor typed about
   themselves. */

export function verificationOf(m) {
  const checks = [
    ['id', 'Government ID', Boolean(m?.idVerified)],
    ['linkedin', 'LinkedIn', Boolean(m?.linkedinVerified)],
    ['company', 'Company & role', Boolean(m?.companyVerified)],
    ['revenue', 'Company revenue', Boolean(m?.revenueVerified)],
  ];
  const done = checks.filter(([, , ok]) => ok);
  /* The hero badge says exactly what was checked. It used to be a constant —
     "ID · LinkedIn · Company verified" — printed above a card that listed two
     of those three as Pending. */
  const short = { id: 'ID', linkedin: 'LinkedIn', company: 'Company', revenue: 'Revenue' };
  const label = !done.length
    ? 'Verification in progress'
    : `${done.filter(([k]) => k !== 'revenue').map(([k]) => short[k]).join(' · ') || 'Revenue'} verified`;
  return {
    approved: m?.status === 'active',
    checks: checks.map(([key, name, ok]) => ({ key, name, ok })),
    count: done.length,
    level: done.length >= 3 ? 'strong' : done.length >= 1 ? 'partial' : 'none',
    label,
  };
}

/* ═══════════════════════════════════════════════════════════════ routes ══
   Mounted in server.js before the money dispatcher.

     GET   /api/security/nda                   the agreement + my signature
     POST  /api/security/nda/sign              sign it (platform or a scope)
     GET   /api/security/trust/:mentorId       what a founder is told
     GET   /api/security/activity              my access record
     GET   /api/security/reports               reports I filed
     POST  /api/security/reports               file one
     GET   /api/admin/security                 the Trust & Safety console
     GET   /api/admin/security/audit           the log, filtered, + chain check
     PATCH /api/admin/security/reports/:id     work a report
     POST  /api/admin/security/mentors/:id/suspend
     POST  /api/admin/security/mentors/:id/reinstate

   `ctx` carries what only server.js can do: find a mentor, check a scope
   against the real meeting / booking / idea, suspend and reinstate. */

export async function handleSecurity(req, res, url, path, ctx) {
  const { json, readBody, session, clientIp } = ctx;
  const ip = clientIp?.(req) ?? '';
  const ua = req.headers['user-agent'] ?? '';
  const body = async () => { try { return (await readBody(req)) ?? {}; } catch { return {}; } };
  const actor = session ? { role: session.role, sub: session.sub, name: ctx.nameOf?.(session) ?? '' } : null;

  /* ── the agreement ─────────────────────────────────────────────────── */
  if (path === '/api/security/nda' && req.method === 'GET') {
    const mine = session?.role === 'mentor' ? await platformSignature(session.sub) : null;
    json(res, 200, {
      document: MENTOR_NDA,
      version: NDA_VERSION,
      signed: session?.role === 'mentor' ? Boolean(mine) : null,
      signature: mine ? { version: mine.version, at: mine.at } : null,
    });
    return true;
  }

  if (path === '/api/security/nda/sign' && req.method === 'POST') {
    if (session?.role !== 'mentor') {
      json(res, session ? 403 : 401, { error: 'mentors only', detail: 'Only a mentor signs the confidentiality agreement.' });
      return true;
    }
    const b = await body();
    const scope = String(b.scope || 'platform');
    if (!validScope(scope)) { json(res, 400, { error: 'bad_scope' }); return true; }

    /* The caller names a room or an idea; server.js says whether this mentor
       is actually the mentor on it, and which founder it belongs to. A mentor
       signing for somebody else's room would otherwise be a way to make that
       room's content readable to them. */
    let resolved = { ok: true, founderId: '', label: '' };
    if (scope !== 'platform') {
      /* Signing the agreement itself is open to a mentor still waiting on
         verification — it is how they get past the console gate. Confirming
         it for a founder is not: an unverified or suspended mentor has no
         founder's content to be let into. */
      const blocked = ctx.mentorBlocked?.(session.sub);
      if (blocked) { json(res, blocked.status, blocked.body); return true; }
      resolved = await ctx.resolveScope(scope, session);
      if (!resolved?.ok) {
        json(res, resolved?.status ?? 404, { error: resolved?.error ?? 'not_found', detail: resolved?.detail });
        return true;
      }
    }

    try {
      const { signature, replayed } = await signNda(session.sub, {
        scope,
        version: b.version ?? null,
        ip,
        userAgent: ua,
        method: clip(b.method || (scope === 'platform' ? 'console' : scope.split(':')[0]), 30),
        mentorName: actor?.name,
        founderId: resolved.founderId,
      });
      if (!replayed) {
        await record({
          actor,
          action: scope === 'platform' ? 'nda.signed' : 'nda.confirmed',
          target: scope === 'platform'
            ? { kind: 'nda', id: NDA_VERSION, label: MENTOR_NDA.title }
            : { kind: scope.split(':')[0], id: scope.slice(scope.indexOf(':') + 1), label: resolved.label },
          founderId: resolved.founderId,
          mentorId: session.sub,
          meta: { version: NDA_VERSION },
          ip,
        });
      }
      const extra = scope === 'platform' ? {} : (await ctx.afterScopeSigned?.(scope, session, resolved)) ?? {};
      json(res, replayed ? 200 : 201, {
        ok: true, replayed,
        signature: { scope: signature.scope, version: signature.version, at: signature.at },
        ...extra,
      });
    } catch (err) {
      const status = err.code === 'VERSION_CHANGED' ? 409 : err.code === 'NDA_REQUIRED' ? 428 : 400;
      json(res, status, {
        error: err.code === 'NDA_REQUIRED' ? 'nda_required' : (err.code ?? 'bad_request'),
        detail: err.message,
        ...(err.code === 'VERSION_CHANGED' ? { version: NDA_VERSION, document: MENTOR_NDA } : {}),
      });
    }
    return true;
  }

  /* ── what a founder is told about a mentor ─────────────────────────── */
  if (path.startsWith('/api/security/trust/') && req.method === 'GET') {
    if (!session) { json(res, 401, { error: 'sign in first' }); return true; }
    const mentorId = decodeURIComponent(path.slice('/api/security/trust/'.length));
    const m = ctx.mentorById(mentorId);
    /* A suspended or unapproved mentor is not listed, and this route does not
       become a way to learn that they exist. */
    if (!m || (m.status !== 'active' && session.role !== 'admin')) {
      json(res, 404, { error: 'unknown mentor' });
      return true;
    }
    const sig = await platformSignature(mentorId);
    json(res, 200, {
      mentorId,
      verification: verificationOf(m),
      nda: {
        version: NDA_VERSION,
        title: MENTOR_NDA.title,
        signed: Boolean(sig),
        signedAt: sig?.at ?? null,
      },
      protections: [
        'They cannot read your brief, idea, files or meeting room until they confirm the NDA for you.',
        'Your email address is shown to them only after a meeting is confirmed.',
        'Every confirmation and every opening is recorded — see Privacy & activity.',
        'Report anything that feels wrong; an administrator can suspend a mentor and refund your sessions.',
      ],
      reportCategories: REPORT_CATEGORIES.map(([id, label]) => ({ id, label })),
    });
    return true;
  }

  /* ── my own access record ──────────────────────────────────────────── */
  if (path === '/api/security/activity' && req.method === 'GET') {
    if (!session) { json(res, 401, { error: 'sign in first' }); return true; }
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 60));
    if (session.role === 'founder') {
      /* Report lines are left out unless the founder filed the report: a
         founder a mentor reported must not learn it — or who — from their
         own access record. Their own reports have their own route. */
      const rows = (await auditQuery({ founderId: session.sub, limit: limit * 2 }))
        .filter((e) => !e.action.startsWith('report.')
          || (e.action === 'report.filed' && e.actor?.sub === session.sub))
        .slice(0, limit);
      json(res, 200, { activity: rows.map(forFounder) });
      return true;
    }
    if (session.role === 'mentor') {
      const rows = await auditQuery({ actorSub: session.sub, limit });
      const sig = await platformSignature(session.sub);
      json(res, 200, {
        activity: rows.map(forFounder),
        nda: { version: NDA_VERSION, signed: Boolean(sig), signedAt: sig?.at ?? null },
      });
      return true;
    }
    json(res, 403, { error: 'founders and mentors only' });
    return true;
  }

  /* ── reports ───────────────────────────────────────────────────────── */
  if (path === '/api/security/reports' && req.method === 'GET') {
    if (!session) { json(res, 401, { error: 'sign in first' }); return true; }
    const rows = await reportsBy(session.sub);
    json(res, 200, {
      reports: rows.map((r) => ({
        id: r.id, at: r.at, status: r.status, category: r.category,
        against: { role: r.against.role, name: r.against.name },
        resolution: r.resolution, updatedAt: r.updatedAt,
      })),
      categories: REPORT_CATEGORIES.map(([id, label]) => ({ id, label })),
    });
    return true;
  }

  if (path === '/api/security/reports' && req.method === 'POST') {
    if (session?.role !== 'founder' && session?.role !== 'mentor') {
      json(res, session ? 403 : 401, { error: 'founders and mentors only' });
      return true;
    }
    const b = await body();
    const against = ctx.resolveSubject(b.against, session);
    if (!against) { json(res, 404, { error: 'unknown_subject', detail: 'We could not find who this report is about.' }); return true; }
    try {
      const { report, replayed } = await fileReport({
        reporter: actor,
        against,
        category: String(b.category ?? ''),
        details: b.details,
        context: b.context ?? {},
      });
      if (!replayed) {
        await record({
          actor,
          action: 'report.filed',
          target: { kind: 'report', id: report.id, label: report.category },
          founderId: session.role === 'founder' ? session.sub : (against.role === 'founder' ? against.id : ''),
          mentorId: against.role === 'mentor' ? against.id : (session.role === 'mentor' ? session.sub : ''),
          meta: { category: report.category, against: against.name },
          ip,
        });
        await ctx.onReport?.(report);
      }
      json(res, replayed ? 200 : 201, {
        ok: true, replayed,
        report: { id: report.id, status: report.status, at: report.at },
        detail: replayed
          ? 'You already have an open report about this person. We have added nothing new.'
          : 'Thank you. An administrator will review this, and you will be told what happens.',
      });
    } catch (err) {
      json(res, err.code === 'RATE_LIMITED' ? 429 : 400, { error: err.code ?? 'bad_request', detail: err.message });
    }
    return true;
  }

  /* ── the administrator ─────────────────────────────────────────────── */
  if (path === '/api/admin/security' || path.startsWith('/api/admin/security/')) {
    if (session?.role !== 'admin') {
      json(res, session ? 403 : 401, { error: 'administrator sign-in required' });
      return true;
    }

    if (path === '/api/admin/security' && req.method === 'GET') {
      const reports = await allReports();
      const mentors = ctx.mentors();
      const sigsByMentor = new Map();
      const { signatures } = await readJson(NDA, NDA_FALLBACK);
      for (const s of signatures) {
        if (s.scope === 'platform' && current(s)) sigsByMentor.set(s.mentorId, s.at);
      }
      const openBy = new Map();
      for (const r of reports) {
        if (!['open', 'investigating'].includes(r.status)) continue;
        const k = r.against.id;
        const row = openBy.get(k) ?? { count: 0, reporters: new Set() };
        row.count += 1; row.reporters.add(r.reporter.sub);
        openBy.set(k, row);
      }
      json(res, 200, {
        version: NDA_VERSION,
        reports,
        counts: {
          open: reports.filter((r) => r.status === 'open').length,
          investigating: reports.filter((r) => r.status === 'investigating').length,
          suspended: mentors.filter((m) => m.status === 'suspended').length,
          unsignedActive: mentors.filter((m) => m.status === 'active' && !sigsByMentor.has(m.id)).length,
        },
        mentors: mentors.map((m) => {
          const open = openBy.get(m.id);
          return {
            id: m.id, name: m.name, email: m.email, company: m.company, status: m.status,
            verification: verificationOf(m),
            ndaSignedAt: sigsByMentor.get(m.id) ?? null,
            openReports: open?.count ?? 0,
            /* Three different people with an open complaint is the line where
               a person should look today, not when they get to it. */
            underReview: (open?.reporters.size ?? 0) >= 3,
            suspension: m.suspension ?? null,
            locked: Boolean(ctx.lockStateOf?.('mentor', m.id)?.locked),
          };
        }),
        signatures: (await recentSignatures(40)).map((s) => ({
          mentorId: s.mentorId, mentorName: s.mentorName, scope: s.scope, version: s.version,
          at: s.at, method: s.method, founderId: s.founderId,
        })),
        chain: await verifyAudit(),
      });
      return true;
    }

    if (path === '/api/admin/security/audit' && req.method === 'GET') {
      const q = url.searchParams;
      const rows = await auditQuery({
        founderId: q.get('founderId') || '',
        mentorId: q.get('mentorId') || '',
        actorSub: q.get('actor') || '',
        action: q.get('action') || '',
        targetId: q.get('target') || '',
        limit: Math.min(1000, Math.max(1, Number(q.get('limit')) || 200)),
      });
      json(res, 200, { entries: rows, chain: await verifyAudit() });
      return true;
    }

    const repMatch = path.match(/^\/api\/admin\/security\/reports\/([^/]+)$/);
    if (repMatch && (req.method === 'PATCH' || req.method === 'POST')) {
      const b = await body();
      try {
        const before = await getReport(decodeURIComponent(repMatch[1]));
        const r = await updateReport(decodeURIComponent(repMatch[1]), {
          status: b.status, note: b.note, resolution: b.resolution, by: session.sub,
        });
        await record({
          actor,
          action: 'report.updated',
          target: { kind: 'report', id: r.id, label: r.category },
          founderId: r.reporter.role === 'founder' ? r.reporter.sub : (r.against.role === 'founder' ? r.against.id : ''),
          mentorId: r.against.role === 'mentor' ? r.against.id : '',
          meta: { status: r.status, from: before?.status ?? '' },
          ip,
        });
        if (before && before.status !== r.status) await ctx.onReportStatus?.(r);
        json(res, 200, { report: r });
      } catch (err) {
        json(res, err.code === 'NOT_FOUND' ? 404 : 400, { error: err.code ?? 'bad_request', detail: err.message });
      }
      return true;
    }

    const susMatch = path.match(/^\/api\/admin\/security\/mentors\/([^/]+)\/(suspend|reinstate)$/);
    if (susMatch && req.method === 'POST') {
      const mentorId = decodeURIComponent(susMatch[1]);
      const verb = susMatch[2];
      const b = await body();
      const reason = clip(b.reason, 240);
      if (verb === 'suspend' && reason.length < 4) {
        json(res, 400, { error: 'reason_required', detail: 'Say why — the mentor and the next administrator both read it.' });
        return true;
      }
      const out = verb === 'suspend'
        ? await ctx.suspendMentor(mentorId, {
          by: session.sub, reason, reportId: clip(b.reportId, 60), cancelUpcoming: b.cancelUpcoming !== false,
        })
        : await ctx.reinstateMentor(mentorId, { by: session.sub, note: clip(b.note, 240) });
      if (!out?.ok) {
        json(res, out?.status ?? 404, { error: out?.error ?? 'unknown mentor', detail: out?.detail });
        return true;
      }
      await record({
        actor,
        action: verb === 'suspend' ? 'mentor.suspended' : 'mentor.reinstated',
        target: { kind: 'mentor', id: mentorId, label: out.name },
        mentorId,
        meta: verb === 'suspend'
          ? { reason, cancelled: out.cancelled?.length ?? 0, refunded: out.refunded ?? 0, report: clip(b.reportId, 60) }
          : { note: clip(b.note, 240) },
        ip,
      });
      if (verb === 'suspend' && b.reportId) {
        await updateReport(String(b.reportId), {
          status: 'actioned', note: `Mentor suspended: ${reason}`, resolution: 'The mentor was suspended.', by: session.sub,
        }).then((r) => ctx.onReportStatus?.(r)).catch(() => { /* the report may have been closed already */ });
      }
      json(res, 200, out);
      return true;
    }

    json(res, 404, { error: 'no such security route' });
    return true;
  }

  return false;
}
