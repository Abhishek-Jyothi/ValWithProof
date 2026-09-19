/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — what the operator can see.

   The administrator's console had nine queues and no way to look at a
   PERSON. A founder was four numbers on a row — spent, paid sessions,
   completed, conversations — and a mentor was a verification decision. The
   product knew a great deal more about both of them and showed none of it
   in one place: to answer "who is this and what have they done here" you
   opened Founders, then Money, then Meetings, then Support, and joined it up
   in your head.

   It also had no front page and no way to tell whether the engines were
   answering. An operator found out that Reports was down when a founder said
   so.

   Four read-only routes, and they are read-only on purpose — everything that
   CHANGES something already has a route of its own, written next to the rule
   it enforces. Nothing here decides anything; it only assembles.

     GET /api/admin/overview              the front page
     GET /api/admin/system                engines, storage, and what is failing
     GET /api/admin/founders/:id/record   one founder, joined up
     GET /api/admin/mentors/:id/record    one mentor, joined up

   ── the one judgement in this file ───────────────────────────────────────

   A FOUNDER'S IDEA IS NOT AN OPERATOR'S TO READ.

   The consent rule in ideas.js is per idea and its default is no: an idea is
   private until the founder opens that one to mentors. That rule is about
   mentors, and it would have been easy to decide that an administrator is
   different — administrators see the audit log, the support queue and every
   payment, so why not the text.

   Because none of those are the thing. The idea is what the founder came
   here with, and "the operator can read all of them" is a different product
   from the one the privacy policy describes.

   So: an idea the founder has OPENED is shown as a mentor would see it —
   the founder has already chosen to disclose it. An idea they have NOT
   opened is shown as a row with no title and no text: when it was written,
   whether it has been validated, and the SCORE — a number and a band, which
   say how the market reads it rather than what it is. The risk sentences and
   the recommendation are withheld with the text, because they are prose
   about that specific idea.

   An operator who genuinely needs a private idea — an abuse report, a
   support ticket about it — has the founder in front of them and can ask.
   ───────────────────────────────────────────────────────────────────────── */

import * as ideas from './ideas.js';
import * as journey from './journey.js';
import * as security from './security.js';
import * as experts from './money/experts.js';
import { storeName } from './money/store.js';
import { snapshot } from './supervisor.js';
import { recent as recentLogLines } from './log.js';

const adminOnly = (session) =>
  session?.role === 'admin' ? null : { status: session ? 403 : 401, body: { error: 'administrators only' } };

const DAY = 86_400_000;
const inr = (paise) => `₹${Math.round((Number(paise) || 0) / 100).toLocaleString('en-IN')}`;

/* ════════════════════════════════════════════════════════ a founder's ideas ══ */

/**
 * One idea as an administrator may see it.
 *
 * `open` is the founder's own switch and it is the whole test. See the note
 * at the head of this file for why an administrator is not an exception to
 * it.
 */
function ideaForAdmin(row, jr) {
  const open = row.open === true;
  const steps = jr?.steps ?? {};
  const score = steps.score?.status === 'done' ? steps.score.summary : null;
  const proto = steps.prototype?.status === 'done' ? steps.prototype.summary : null;
  const apis = steps.apis?.status === 'done' ? steps.apis.summary : null;

  return {
    id: row.id,
    open,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    /* Derived from the first line of the text, so it is the text. Only for an
       idea the founder has already opened. */
    title: open ? ideas.titleOf(row.text) : null,
    text: open ? row.text : null,
    /* True of every row, and about nobody's idea: how long it is, and how
       many verified mentors have opened it. */
    chars: String(row.text ?? '').length,
    views: row.viewers ? Object.keys(row.viewers).length : 0,
    lastViewedAt: row.lastViewedAt ?? null,
    ran: journey.STEP_IDS.filter((id) => steps[id]?.status === 'done').length,
    stale: journey.STEP_IDS.some((id) => steps[id]?.status === 'stale'),
    validation: (score || proto || apis) ? {
      /* The number and the band on any idea — they describe how the market
         reads it, not what it says. The recommendation and the risks are
         prose ABOUT this idea and go with the text. */
      score: score && {
        total: score.total, band: score.band, confidence: score.confidence,
        comparables: score.comparables, records: score.records,
        recommendation: open ? score.recommendation : null,
        risks: open ? (score.risks ?? []).slice(0, 3) : [],
      },
      prototype: proto && { screens: proto.screens, flows: proto.flows, template: open ? proto.template : null },
      apis: apis && { total: apis.total, monthly: apis.monthly, currency: apis.currency },
    } : null,
  };
}

/* ══════════════════════════════════════════════════════════════════ routes ══ */

/**
 * The dispatcher. Returns true when it answered, false when the path is not
 * ours and the caller should keep looking — the same contract handleMoney
 * uses, and it runs BEFORE that one, so the exact paths here win over the
 * `/api/admin/` prefix the money layer also claims.
 */
export async function handleAdminConsole(req, res, url, path, ctx) {
  if (!path.startsWith('/api/admin/') || req.method !== 'GET') return false;

  const { json, session } = ctx;

  /* ── the front page ───────────────────────────────────────────────────
     Nine sections and nothing to open first. What this answers, in order:
     what is waiting on a person, what happened recently, and how big the
     thing is. Every number is counted here rather than in the browser, so
     the console and this file cannot disagree about what "this week" means. */
  if (path === '/api/admin/overview') {
    const g = adminOnly(session); if (g) { json(res, g.status, g.body); return true; }

    const now = Date.now();
    const {
      founderAccounts = [], mentors = [], meetings = [],
      supportCounts = () => ({}), investorsPending = async () => 0,
    } = ctx;

    const [bookings, jstats, audit, reports] = await Promise.all([
      experts.listBookings().catch(() => []),
      journey.stats().catch(() => null),
      security.auditQuery({ limit: 25 }).catch(() => []),
      security.allReports().catch(() => []),
    ]);

    /* Counted over a window rather than "since midnight in whose timezone" —
       a rolling day, week and month, which is the same everywhere and is
       what somebody checking in actually means. */
    const window = (ms) => {
      const from = now - ms;
      const b = bookings.filter((x) => (x.createdAt ?? 0) >= from);
      const paid = b.filter((x) => x.paymentStatus === 'paid' || x.paymentStatus === 'partially_refunded');
      return {
        founders: founderAccounts.filter((a) => (a.since ?? 0) >= from).length,
        mentors: mentors.filter((m) => (m.appliedAt ?? m.createdAt ?? 0) >= from).length,
        bookings: b.length,
        paid: paid.length,
        revenuePaise: paid.reduce((t, x) => t + (x.founderTotalPaise ?? 0), 0),
        completed: bookings.filter((x) => x.sessionStatus === 'completed'
          && (x.completedAt ?? x.createdAt ?? 0) >= from).length,
      };
    };

    const day = window(DAY);
    const week = window(7 * DAY);
    const month = window(30 * DAY);
    for (const w of [day, week, month]) w.revenue = inr(w.revenuePaise);

    const paidAll = bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
    const lifetimePaise = paidAll.reduce((t, b) => t + (b.founderTotalPaise ?? 0), 0);

    const sc = supportCounts() ?? {};
    json(res, 200, {
      at: now,
      /* What is waiting on a person. Everything here is somebody who has been
         told nothing and is waiting to hear. */
      waiting: {
        mentorsPending: mentors.filter((m) => m.status === 'pending').length,
        investorsPending: await investorsPending().catch(() => 0),
        supportWaiting: Number(sc.waiting) || 0,
        reportsOpen: reports.filter((r) => r.status === 'open' || r.status === 'investigating').length,
        payoutsDue: bookings.filter((b) => b.payoutStatus === 'eligible' && (b.mentorPayoutPaise ?? 0) > 0).length,
        liveNow: meetings.filter((m) => m.status === 'live').length,
      },
      day,
      week,
      month,
      totals: {
        founders: founderAccounts.length,
        mentorsActive: mentors.filter((m) => m.status === 'active').length,
        mentorsAll: mentors.length,
        bookings: bookings.length,
        sessionsCompleted: bookings.filter((b) => b.sessionStatus === 'completed').length,
        ideas: jstats?.ideas ?? 0,
        validationsComplete: jstats?.complete ?? 0,
        lifetimePaise,
        display: { lifetime: inr(lifetimePaise) },
      },
      /* The audit log's own words, newest first — the product's record of
         what happened, not a second narration of it. */
      recent: audit.slice(0, 20),
    });
    return true;
  }

  /* ── engines, storage, and what is failing ────────────────────────────
     An operator found out an engine was down when a founder told them. The
     supervisor has known all along; it was simply never asked in the one
     console whose job is to know. */
  if (path === '/api/admin/system') {
    const g = adminOnly(session); if (g) { json(res, g.status, g.body); return true; }
    const { stateSync = false, publicUrl = '', dataDir = '' } = ctx;
    const jstats = await journey.stats().catch(() => null);
    const mem = process.memoryUsage();

    json(res, 200, {
      at: Date.now(),
      gateway: {
        uptimeMs: Math.round(process.uptime() * 1000),
        node: process.version,
        pid: process.pid,
        rssMb: Math.round(mem.rss / 1048576),
        heapMb: Math.round(mem.heapUsed / 1048576),
        publicUrl,
      },
      storage: {
        driver: storeName,
        dataDir,
        stateSync: Boolean(stateSync),
        /* Said plainly, because this is the combination that loses accounts:
           a store on the filesystem, on a host whose filesystem does not
           survive a restart, is a demo. The mirror is what makes it not one. */
        durable: storeName !== 'json' || Boolean(stateSync),
      },
      engines: snapshot().map((s) => ({
        id: s.id, label: s.label, status: s.status, ready: s.ready,
        port: s.port, origin: s.origin, detail: s.detail, hint: s.hint,
        uptimeMs: s.uptimeMs, startingMs: s.startingMs,
        tail: (s.tail ?? []).slice(-4),
      })),
      validation: jstats,
      /* The last things that went wrong, from gateway/log.js — redacted the
         same way the stream is. */
      errors: recentLogLines(40),
    });
    return true;
  }

  /* ── one founder, joined up ───────────────────────────────────────────── */
  const fRec = /^\/api\/admin\/founders\/([^/]+)\/record$/.exec(path);
  if (fRec) {
    const g = adminOnly(session); if (g) { json(res, g.status, g.body); return true; }
    const id = decodeURIComponent(fRec[1]);
    const {
      founderAccounts = [], profileFor = async () => null,
      threadsFor = () => [], supportFor = () => [], meetings = [], mentors = [],
    } = ctx;

    const account = founderAccounts.find((a) => a.founderId === id) ?? null;
    if (!account) { json(res, 404, { error: 'no such founder' }); return true; }

    const rows = await ideas.listFor(id).catch(() => []);
    const jmap = await journey.manyFor(
      rows.map((r) => ({ ideaId: r.id, founderId: id, text: r.text })),
    ).catch(() => new Map());

    const [profile, bookings, audit] = await Promise.all([
      profileFor(id).catch(() => null),
      experts.listBookings({ founderId: id }).catch(() => []),
      security.auditQuery({ founderId: id, limit: 60 }).catch(() => []),
    ]);

    const nameOf = (mid) => mentors.find((m) => m.id === mid)?.name ?? null;
    const paid = bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
    const spentPaise = paid.reduce((t, b) => t + (b.founderTotalPaise ?? 0), 0);
    const refundedPaise = bookings.reduce((t, b) => t + (b.refundedPaise ?? 0), 0);

    json(res, 200, {
      account: {
        id,
        name: account.name || 'Founder',
        email: account.email,
        since: account.since ?? null,
        locked: Boolean(account.locked),
        lockedAt: account.lockedAt ?? 0,
        lockedBy: account.lockedBy ?? '',
        lockReason: account.lockReason ?? '',
      },
      profile,
      ideas: rows.map((r) => ideaForAdmin(r, jmap.get(r.id))),
      bookings: bookings.map((b) => ({
        id: b.id, mentorId: b.mentorId, mentor: nameOf(b.mentorId),
        createdAt: b.createdAt, topic: b.topic ?? null,
        paymentStatus: b.paymentStatus, sessionStatus: b.sessionStatus,
        payoutStatus: b.payoutStatus,
        totalPaise: b.founderTotalPaise ?? 0, refundedPaise: b.refundedPaise ?? 0,
        display: { total: inr(b.founderTotalPaise ?? 0) },
      })),
      meetings: meetings.filter((m) => m.founderId === id).map((m) => ({
        id: m.id, status: m.status, mentorId: m.mentorId, mentor: nameOf(m.mentorId),
        startedAt: m.startedAt ?? null, endedAt: m.endedAt ?? null, topic: m.topic ?? null,
      })),
      threads: threadsFor(id),
      support: supportFor(id),
      money: {
        spentPaise, refundedPaise,
        paid: paid.length, requested: bookings.length,
        completed: bookings.filter((b) => b.sessionStatus === 'completed').length,
        mentorsMet: new Set(paid.map((b) => b.mentorId)).size,
        display: { spent: inr(spentPaise), refunded: inr(refundedPaise) },
      },
      activity: audit,
    });
    return true;
  }

  /* ── one mentor, joined up ────────────────────────────────────────────── */
  const mRec = /^\/api\/admin\/mentors\/([^/]+)\/record$/.exec(path);
  if (mRec) {
    const g = adminOnly(session); if (g) { json(res, g.status, g.body); return true; }
    const id = decodeURIComponent(mRec[1]);
    const { mentors = [], meetings = [], founderAccounts = [], supportFor = () => [] } = ctx;

    const mentor = mentors.find((m) => m.id === id) ?? null;
    if (!mentor) { json(res, 404, { error: 'no such mentor' }); return true; }

    const [bookings, scopes, platform, reports, audit] = await Promise.all([
      experts.listBookings({ mentorId: id }).catch(() => []),
      security.signedScopes(id).catch(() => new Map()),
      security.platformSignature(id).catch(() => null),
      security.allReports().catch(() => []),
      security.auditQuery({ mentorId: id, limit: 60 }).catch(() => []),
    ]);

    const nameOf = (fid) => founderAccounts.find((a) => a.founderId === fid)?.name ?? null;
    const paid = bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'partially_refunded');
    const paidOutPaise = bookings.filter((b) => b.payoutStatus === 'paid')
      .reduce((t, b) => t + (b.mentorPayoutPaise ?? 0), 0);
    const duePaise = bookings.filter((b) => b.payoutStatus === 'eligible')
      .reduce((t, b) => t + (b.mentorPayoutPaise ?? 0), 0);

    json(res, 200, {
      mentor,
      verification: security.verificationOf(mentor),
      sessions: bookings.map((b) => ({
        id: b.id, founderId: b.founderId, founder: nameOf(b.founderId),
        createdAt: b.createdAt, topic: b.topic ?? null,
        paymentStatus: b.paymentStatus, sessionStatus: b.sessionStatus, payoutStatus: b.payoutStatus,
        earnedPaise: b.mentorPayoutPaise ?? 0,
        display: { earned: inr(b.mentorPayoutPaise ?? 0) },
      })),
      earnings: {
        paidOutPaise, duePaise,
        sessions: paid.length,
        completed: bookings.filter((b) => b.sessionStatus === 'completed').length,
        display: { paidOut: inr(paidOutPaise), due: inr(duePaise) },
      },
      meetings: meetings.filter((m) => m.mentorId === id).map((m) => ({
        id: m.id, status: m.status, founderId: m.founderId, founder: nameOf(m.founderId),
        startedAt: m.startedAt ?? null, endedAt: m.endedAt ?? null, topic: m.topic ?? null,
      })),
      /* What they have signed, and for what. A suspension or a complaint is
         read against this: a mentor who confirmed the agreement for eleven
         ideas has read eleven founders' ideas. */
      nda: {
        version: security.NDA_VERSION,
        platform: platform ? { at: platform.at, version: platform.version } : null,
        scopes: [...scopes.entries()].map(([scope, sig]) => ({
          scope, at: sig?.at ?? null, method: sig?.method ?? null,
        })).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, 60),
      },
      reports: reports.filter((r) => r.against?.sub === id || r.against?.id === id),
      support: supportFor(id),
      activity: audit,
    });
    return true;
  }

  return false;
}
