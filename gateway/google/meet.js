/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — creating a real Google Meet room.

   ONE function that matters: `createSpace()`. It returns a room that exists,
   at a URL Google minted, and it is the ONLY thing in this product allowed to
   produce a meeting URL. Nothing else generates one, derives one, or guesses
   one — a link that looks real and is not is worse than no link, and this
   product has shipped that bug once already.

   ── two providers, one interface ─────────────────────────────────────────

   meet      POST https://meet.googleapis.com/v2/spaces
             The Meet REST API. What this is for. Returns a Space with a
             `meetingUri` and a stable `name` (spaces/<id>) we can store.

   calendar  POST /calendar/v3/calendars/primary/events?conferenceDataVersion=1
             A calendar event with conferenceData attached. Google creates a
             genuine meet.google.com room for it and hands back `hangoutLink`.
             Older, and documented to work on ordinary consumer accounts.

   Both are official, documented endpoints producing genuine rooms. The second
   exists because the first is a Google Workspace API and this deploy may be
   running on a personal Gmail account — and "which account types can call
   spaces.create" is not something Google's documentation actually states. The
   honest engineering answer to an unanswered question is not to guess: try the
   good one, fall back to the one that is known to work, and REMEMBER which
   answered so the choice is made once rather than on every meeting.

   `VWP_MEET_PROVIDER` forces one, for the deploy that already knows.

   ── access ───────────────────────────────────────────────────────────────

   Spaces are created with accessType OPEN: anyone holding the link joins
   without knocking.

   That is deliberate and it is the whole reason this design works. The room
   belongs to a ValWithProof service account that will never be sitting in it —
   so if joining required admitting, every session would begin with two people
   waiting to be let in by somebody who is not coming. OPEN moves the security
   boundary to where it actually belongs: the URL is a capability, this product
   decides who is given it, and /api/meetings/:id/join checks that the person
   asking is the founder or the mentor on that record before handing it over.
   ───────────────────────────────────────────────────────────────────────── */

import { randomUUID } from 'node:crypto';
import { accessToken, knownProvider, rememberProvider, GoogleError } from './oauth.js';

/* Overridable for the same reason as the token endpoint in oauth.js: the test
   suite points these at a fake Google that counts space creations. Unset
   everywhere real. */
const SPACES_URL = process.env.VWP_GOOGLE_MEET_URL || 'https://meet.googleapis.com/v2/spaces';
const CALENDAR_URL = process.env.VWP_GOOGLE_CALENDAR_URL
  || 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
     + '?conferenceDataVersion=1&sendUpdates=none';

export const PROVIDERS = ['meet', 'calendar'];

const FORCED = (process.env.VWP_MEET_PROVIDER || '').trim().toLowerCase();

/**
 * A real Google Meet room.
 *
 * @returns {{spaceId: string, meetUrl: string, provider: string, meetingCode: string}}
 * @throws  {GoogleError} and never returns a made-up URL. A caller that gets an
 *          exception has no meeting, which is the truth, and can refund.
 */
export async function createSpace({ topic = 'ValWithProof session', minutes = 30 } = {}) {
  const order = FORCED && PROVIDERS.includes(FORCED)
    ? [FORCED]
    : dedupe([await knownProvider(), 'meet', 'calendar'].filter(Boolean));

  let lastErr = null;
  for (const provider of order) {
    try {
      const made = provider === 'calendar'
        ? await viaCalendar({ topic, minutes })
        : await viaMeetApi();
      await rememberProvider(provider);
      return { ...made, provider };
    } catch (err) {
      lastErr = err;
      /* Only a "this account/project cannot do that" answer is worth falling
         back from. A network blip, a revoked token or a rate limit means try
         again later, not try a different API — falling back on those would
         hide a real outage behind a slower path that is about to fail too. */
      if (!isProviderRejection(err) || order.length === 1) throw err;
    }
  }
  throw lastErr ?? new GoogleError('NO_PROVIDER', 'No way to create a Google Meet room is available.');
}

/* ── the Meet REST API ───────────────────────────────────────────────────── */

async function viaMeetApi() {
  const body = await call(SPACES_URL, {
    config: { accessType: 'OPEN', entryPointAccess: 'ALL' },
  });
  const meetUrl = String(body.meetingUri ?? '');
  const spaceId = String(body.name ?? '');          // "spaces/<id>" — stable, ours to store
  if (!meetUrl || !spaceId) {
    throw new GoogleError('API', 'Google created a space with no join URL.', JSON.stringify(body).slice(0, 300));
  }
  return { spaceId, meetUrl, meetingCode: String(body.meetingCode ?? '') };
}

/* ── the Calendar fallback ───────────────────────────────────────────────── */

async function viaCalendar({ topic, minutes }) {
  const start = new Date();
  const end = new Date(start.getTime() + Math.max(15, minutes) * 60_000);

  const body = await call(CALENDAR_URL, {
    summary: topic,
    description: 'Created by ValWithProof for a founder–mentor session.',
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    /* requestId makes this idempotent on Google's side: the same id replays
       the same conference rather than minting a second one. A retry after a
       timeout is exactly the case where a second room would otherwise appear
       and only one of the two people would be in it. */
    conferenceData: {
      createRequest: {
        requestId: randomUUID(),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
  });

  const meetUrl = String(body.hangoutLink ?? '');
  if (!meetUrl) {
    throw new GoogleError('API',
      'Google created the event but attached no Meet room.',
      JSON.stringify(body.conferenceData ?? {}).slice(0, 300));
  }
  /* The event id is what this row can be traced back to later — the Calendar
     path has no `spaces/<id>`, so it is namespaced to say what it is rather
     than pretending to be a space id. */
  return {
    spaceId: `calendar:${body.id ?? ''}`,
    meetUrl,
    meetingCode: meetUrl.split('/').pop() ?? '',
  };
}

/* ── shared plumbing ─────────────────────────────────────────────────────── */

async function call(url, payload) {
  const token = await accessToken();
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      /* A founder is watching a spinner while this runs. Twenty seconds is
         already a long time to wait; longer is a hang, not a slow success. */
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    throw new GoogleError('NETWORK', 'Could not reach Google.', err.message);
  }

  const text = await res.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { /* keep the raw text as detail */ }

  if (!res.ok) {
    const reason = body?.error?.message ?? text.slice(0, 300);
    const err = new GoogleError(
      res.status === 401 || res.status === 403 ? 'FORBIDDEN'
        : res.status === 429 ? 'RATE_LIMITED'
          : 'API',
      'Google would not create the meeting room.',
      `${res.status} ${reason}`);
    err.httpStatus = res.status;
    /* Google names the API in the message when the project has not enabled it,
       which is a configuration problem rather than an outage and deserves to
       be said as one. */
    err.needsApiEnabled = /has not been used in project|is disabled|SERVICE_DISABLED/i.test(reason);
    throw err;
  }
  return body;
}

/* Is this "your account or project cannot do this", as opposed to "something
   went wrong just now"? Only the first is worth trying the other provider for. */
function isProviderRejection(err) {
  if (!(err instanceof GoogleError)) return false;
  if (err.needsApiEnabled) return true;
  return err.code === 'FORBIDDEN' || err.httpStatus === 400 || err.httpStatus === 404;
}

const dedupe = (xs) => [...new Set(xs)];

/**
 * Prove the whole chain works, without a founder involved.
 *
 * Creates one throwaway room and reports which provider answered. This is what
 * `npm run google:doctor` runs, and it is the only honest way to answer "does
 * spaces.create work on my personal Gmail" — by asking Google rather than by
 * reading documentation that does not say.
 */
export async function preflight() {
  const out = { ok: false, provider: '', meetUrl: '', spaceId: '', tried: [] };
  const order = FORCED && PROVIDERS.includes(FORCED) ? [FORCED] : PROVIDERS;
  for (const provider of order) {
    try {
      const made = provider === 'calendar'
        ? await viaCalendar({ topic: 'ValWithProof preflight — safe to delete', minutes: 15 })
        : await viaMeetApi();
      out.tried.push({ provider, ok: true });
      await rememberProvider(provider);
      return { ...out, ok: true, provider, meetUrl: made.meetUrl, spaceId: made.spaceId };
    } catch (err) {
      out.tried.push({
        provider,
        ok: false,
        code: err.code ?? 'ERROR',
        detail: err.detail ?? err.message,
      });
    }
  }
  return out;
}
