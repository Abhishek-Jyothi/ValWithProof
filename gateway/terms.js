/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the terms, and the record of who agreed to them.

   Two documents, both kept here verbatim as the product owner wrote them.
   Not in an HTML file, not in a React component, not duplicated between the
   payment sheet and the mentor portal — ONE source, served over an endpoint,
   rendered wherever it is needed.

   That is not tidiness. A term that exists in two places is a term that
   eventually says two different things, and the day it matters is the day
   somebody is disputing a refund.

   ── versions ────────────────────────────────────────────────────────────

   Every document carries a `version`. What is stored against a person is the
   version they saw, not a boolean — because "the founder agreed to the
   terms" is not a fact you can act on a year later unless you can also say
   WHICH terms. Publishing a change is bumping the string below; everyone is
   asked again, and the old acceptances stay on file saying what they were.

   The convention is a date, so the version reads as what it is.

   ── what an acceptance is ───────────────────────────────────────────────

   For a MENTOR: one record on their account. They agree once, after signing
   in, before the console will let them do anything — because the terms are
   about conducting sessions, and the first thing the console offers is a
   session to accept.

   For a FOUNDER: an acceptance is recorded on their account AND stamped onto
   the booking at the moment they pay. Two records of the same act, kept
   deliberately: the account-level one answers "has this person agreed", and
   the booking-level one answers "what did they agree to when they paid for
   THIS session" — which is the question a refund dispute actually asks, and
   the account-level record cannot answer it after a version bump.

   Storage goes through the money layer's store, so it inherits the same
   driver (json / memory / supabase) and the same critical section as
   everything else that must not be lost.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './money/store.js';

const ACCEPTANCES = 'terms_acceptances';
const FALLBACK = { founders: {}, mentors: {} };

/* ═══════════════════════════════════════════════════════════════ founder ══ */

export const FOUNDER_TERMS = {
  id: 'founder',
  version: '2026-08-26',
  title: 'Founder Terms & Conditions',
  lede: 'By booking and paying for a mentoring session, the Founder agrees to the following terms:',
  clauses: [
    {
      heading: 'Cancellation & Refund',
      body: 'If the Founder cancels a booked session, only 50% of the paid session amount '
        + 'will be refunded. The remaining 50% will be retained towards platform and '
        + 'processing costs.',
    },
    {
      heading: 'Respect Mentor Privacy',
      body: 'Founders must not ask mentors to share personal information, contact details, '
        + 'social media accounts, or other private information during the meeting.',
    },
    {
      heading: 'Scope of the Session',
      body: 'The platform and the Mentor are responsible only for conducting the booked '
        + 'mentoring session. Neither the platform nor the Mentor is responsible for '
        + 'complete product development, implementation, execution, or guaranteeing the '
        + 'success of the Founder’s product or business.',
    },
    {
      heading: 'Use of Guidance',
      body: 'Advice provided during the session is intended as professional guidance and '
        + 'discussion. The Founder is responsible for evaluating and implementing any '
        + 'advice received.',
    },
  ],
};

/* ════════════════════════════════════════════════════════════════ mentor ══ */

export const MENTOR_TERMS = {
  id: 'mentor',
  version: '2026-08-26',
  title: 'Mentor Terms & Conditions',
  lede: 'By accepting and conducting a mentoring session, the Mentor agrees to the following terms:',
  clauses: [
    {
      heading: 'Meeting Acceptance',
      body: 'Once a Founder has completed payment and booked a time slot, the Mentor is '
        + 'expected to accept and conduct the scheduled meeting at the selected time.',
    },
    {
      heading: 'Platform Fee',
      body: 'The platform will charge a 20% platform fee from the Mentor’s meeting session '
        + 'amount. The remaining 80% will be payable to the Mentor, subject to applicable '
        + 'payment processing, taxes, and other deductions.',
    },
    {
      heading: 'Privacy & Personal Information',
      body: 'Mentors must not share personal contact details, phone numbers, private email '
        + 'addresses, social media accounts, or other sensitive personal information during '
        + 'the meeting.',
    },
    {
      heading: 'Scope of Responsibility',
      body: 'The Mentor’s responsibility is limited to providing guidance during the booked '
        + 'mentoring session. The Mentor is not responsible for developing, implementing, or '
        + 'completing the Founder’s product or business.',
    },
  ],
};

const DOCS = { founder: FOUNDER_TERMS, mentor: MENTOR_TERMS };

/** The document for a role, or null. */
export const documentFor = (role) => DOCS[role] ?? null;

/** Both, for a public terms page. */
export const allDocuments = () => [FOUNDER_TERMS, MENTOR_TERMS];

/* ═══════════════════════════════════════════════════════════ acceptance ══ */

const bucket = (role) => (role === 'mentor' ? 'mentors' : 'founders');

/**
 * Has this person accepted the CURRENT version?
 *
 * Deliberately compares versions rather than checking for any record at all.
 * Somebody who agreed to the January terms has not agreed to the August
 * ones, and treating those as the same thing is how a platform ends up
 * enforcing a clause nobody ever read.
 */
export async function hasAccepted(role, sub) {
  if (!role || !sub) return false;
  const doc = documentFor(role);
  if (!doc) return false;
  const store = await readJson(ACCEPTANCES, FALLBACK);
  return store[bucket(role)]?.[sub]?.version === doc.version;
}

/** The full record, for an admin view or a dispute. */
export async function acceptanceFor(role, sub) {
  if (!role || !sub) return null;
  const store = await readJson(ACCEPTANCES, FALLBACK);
  return store[bucket(role)]?.[sub] ?? null;
}

/**
 * Record that somebody agreed.
 *
 * The VERSION IS NOT TAKEN FROM THE CALLER. A browser posting
 * `{version: '1999-01-01'}` would otherwise be able to record an acceptance
 * of terms that never existed, or of an old set it prefers. What is stored
 * is the version this process is currently serving — the same string the
 * document endpoint just handed out.
 *
 * The caller's version IS compared, though, and a mismatch is refused: it
 * means the page was open across a deploy that changed the terms, and the
 * person is agreeing to something other than what is on their screen. They
 * are shown the new text rather than silently bound to it.
 */
export async function accept(role, sub, { version = null, ip = '', userAgent = '' } = {}) {
  const doc = documentFor(role);
  if (!doc) throw Object.assign(new Error('no terms for that role'), { code: 'NO_SUCH_TERMS' });
  if (!sub) throw Object.assign(new Error('nobody to record against'), { code: 'NO_SUBJECT' });

  if (version && version !== doc.version) {
    throw Object.assign(
      new Error('These terms were updated while this page was open. Please read them again.'),
      { code: 'VERSION_CHANGED', current: doc.version },
    );
  }

  const record = {
    version: doc.version,
    at: Date.now(),
    /* Kept short and kept for one reason: an acceptance nobody can place in
       time or context is weak evidence. Truncated because a full user-agent
       string is three lines of noise and the first sixty characters say
       which browser it was. */
    ip: String(ip).slice(0, 45),
    userAgent: String(userAgent).slice(0, 120),
  };

  await mutate(ACCEPTANCES, FALLBACK, (store) => ({
    ...store,
    [bucket(role)]: { ...store[bucket(role)], [sub]: record },
  }));

  return record;
}

/**
 * What to stamp onto a booking at the moment of payment.
 *
 * Small on purpose — the booking keeps a pointer to what was agreed, not a
 * copy of the whole document. The text lives in this file; a booking that
 * needs to prove what its founder saw resolves the version against it.
 */
export function stampFor(role = 'founder') {
  const doc = documentFor(role);
  return doc ? { terms: doc.id, termsVersion: doc.version, acceptedAt: Date.now() } : null;
}

/* ══════════════════════════════════════════════════════════════ routes ══ */

/**
 * Mounted in server.js. Three endpoints and no more:
 *
 *   GET  /api/terms?role=          the document, plus whether you have agreed
 *   POST /api/terms/accept         record that you have
 *   GET  /api/terms/status         a cheap yes/no for a boot-time gate
 *
 * The document is public — terms nobody can read before signing up are not
 * terms, they are a surprise. Acceptance is not: it is recorded against the
 * session, and there is no request shape that records one against anybody
 * else.
 */
export async function handleTerms(req, res, url, path, { json, readBody, session, clientIp }) {
  if (path === '/api/terms' && req.method === 'GET') {
    const role = url.searchParams.get('role') || session?.role || 'founder';
    const doc = documentFor(role);
    if (!doc) { json(res, 404, { error: 'no terms for that role' }); return true; }
    /* `accepted` is about the person asking AND the document they asked for,
       and it is null when those two do not line up.

       Reading `hasAccepted(session.role, …)` here — the session's role rather
       than the requested one — meant a founder fetching ?role=mentor was told
       `accepted: true` beside `forRole: 'mentor'`, which is their own founder
       acceptance wearing somebody else's label. Harmless on the payment sheet,
       which only ever asks about its own role, and exactly the kind of thing
       that becomes a bug the moment a page shows both documents. */
    const mine = session && session.role === doc.id;
    json(res, 200, {
      terms: doc,
      accepted: mine ? await hasAccepted(session.role, session.sub) : null,
      /* Only ever about the person asking. A founder cannot learn whether a
         mentor has signed, and vice versa. */
      forRole: role,
      yours: Boolean(mine),
      signedIn: Boolean(session),
    });
    return true;
  }

  if (path === '/api/terms/status' && req.method === 'GET') {
    if (!session) { json(res, 401, { error: 'sign in' }); return true; }
    const doc = documentFor(session.role);
    json(res, 200, {
      role: session.role,
      required: Boolean(doc),
      version: doc?.version ?? null,
      accepted: doc ? await hasAccepted(session.role, session.sub) : true,
      acceptance: await acceptanceFor(session.role, session.sub),
    });
    return true;
  }

  if (path === '/api/terms/accept' && req.method === 'POST') {
    if (!session) { json(res, 401, { error: 'sign in first' }); return true; }
    const body = await readBody(req).catch(() => ({}));
    try {
      const record = await accept(session.role, session.sub, {
        version: body?.version ?? null,
        ip: clientIp?.(req) ?? '',
        userAgent: req.headers['user-agent'] ?? '',
      });
      json(res, 200, { ok: true, accepted: true, acceptance: record });
    } catch (err) {
      json(res, err.code === 'VERSION_CHANGED' ? 409 : 400, {
        error: err.code ?? 'bad_request',
        detail: err.message,
        ...(err.current ? { current: err.current, terms: documentFor(session.role) } : {}),
      });
    }
    return true;
  }

  return false;
}
