/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the Google account this product creates meetings under.

   ONE account, connected ONCE, by an administrator.

   The alternative was asking every mentor to connect Google before they could
   take a session, and that breaks the only feature this is for: "available
   now". A founder finds a mentor who is free this minute; if that mentor has
   not been through an OAuth consent screen at some point in the past, there is
   no meeting. Instant has to mean instant, so the platform owns the account
   and mentors own nothing but their time.

   The cost, stated plainly: every Meet space belongs to a ValWithProof Google
   account rather than to the mentor. That is why spaces are created with
   accessType OPEN (see meet.js) — nobody has to be present to admit anybody,
   because there is no host in the room in the usual sense.

   ── what is stored, and where ────────────────────────────────────────────

   A refresh token. It is a long-lived credential to a Google account and it
   lives in DATA_DIR alongside the mentor registry, at rest, unencrypted, on
   whatever disk you mounted. Treat that directory as secret material — it
   already holds password hashes and session tokens, so this changes the
   inventory rather than the category. It is never returned by any route, never
   logged, and never sent to a browser: `status()` is what the admin console
   reads and it deliberately cannot expose it.

   Access tokens are held in memory only. They last an hour, they are cheap to
   mint from the refresh token, and writing them to disk would be storing a
   secret for no reason.

   ── no SDK ───────────────────────────────────────────────────────────────

   googleapis is ~50 MB and this gateway has zero dependencies. The OAuth
   authorization-code flow is two HTTP calls, both below. Adding a dependency
   tree the size of the rest of the product to avoid writing them would be a
   bad trade.
   ───────────────────────────────────────────────────────────────────────── */

import { randomBytes } from 'node:crypto';
import { mutate, readJson } from '../money/store.js';
import { GOOGLE, PUBLIC_URL } from '../config.js';

const FILE = 'google_oauth';
const FALLBACK = {
  refreshToken: '',
  scope: '',
  account: '',
  connectedAt: 0,
  connectedBy: '',
  /* Which API actually worked for this account, learned once at connect time
     rather than guessed on every meeting. See meet.js. */
  provider: '',
};

/* Google's real endpoints, overridable by environment.

   The override exists so the test suite can stand a fake Google up on
   127.0.0.1 and COUNT how many spaces a run creates — which is the only way
   to prove "exactly one room per session" as a fact rather than as an
   argument about the code. Unset in every real deploy, and there is no path
   that reads them from a request. */
const TOKEN_URL = process.env.VWP_GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const AUTH_URL = process.env.VWP_GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
const USERINFO_URL = process.env.VWP_GOOGLE_USERINFO_URL || 'https://www.googleapis.com/oauth2/v2/userinfo';

/* Both scopes, requested together at connect time.

   `meetings.space.created` is the Meet REST API — the one this is really for.
   `calendar.events` is the fallback path for a consumer Google account, where
   the Meet API may refuse: a calendar event with conferenceData attached also
   produces a genuine meet.google.com room. Asking for both once means the
   fallback is available without a second trip through consent on the day the
   first one turns out not to work.

   Both are SENSITIVE scopes. An unverified Cloud project can use them with up
   to 100 test users added on the OAuth consent screen — which is enough to run
   ValWithProof, because only ONE account ever consents: yours. Google's
   verification review is for apps asking the public to consent, and that is
   not what this does. */
export const SCOPES = [
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
];

/** A typed failure, so routes can map it to a status code and a sentence a
 *  founder can read without ever seeing what actually went wrong. */
export class GoogleError extends Error {
  constructor(code, message, detail = '') {
    super(message);
    this.name = 'GoogleError';
    this.code = code;
    this.detail = detail;
  }
}

/* ── access tokens: memory only ──────────────────────────────────────────── */

let access = { token: '', expiresAt: 0 };
/* One refresh in flight at a time. Ten meeting requests arriving in the same
   second must not become ten refresh calls, nine of which are wasted and any
   of which could race the others into replacing a good token with an older
   one. */
let refreshing = null;

/* ── the consent handshake ───────────────────────────────────────────────── */

/* Outstanding `state` nonces, with the admin who started each. State is the
   CSRF defence for the callback: without it, anybody who can make an
   administrator's browser hit our redirect URI with a code of their choosing
   could connect THEIR Google account to this deploy, and every meeting after
   that would be created in a stranger's account. Short-lived and single-use. */
const pendingStates = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;

const sweepStates = () => {
  const now = Date.now();
  for (const [k, v] of pendingStates) if (now - v.at > STATE_TTL_MS) pendingStates.delete(k);
};

/** Where an administrator is sent to consent. */
export function authUrl(adminSub) {
  requireConfigured();
  sweepStates();
  const state = randomBytes(24).toString('base64url');
  pendingStates.set(state, { at: Date.now(), adminSub });

  const q = new URLSearchParams({
    client_id: GOOGLE.clientId,
    redirect_uri: GOOGLE.redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    /* offline + consent is what actually produces a refresh token. Without
       `prompt=consent`, Google returns one on the FIRST authorisation of a
       given client and silently omits it on every subsequent one — so
       reconnecting after a token was revoked would appear to succeed and then
       fail an hour later with nothing to refresh from. */
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return { url: `${AUTH_URL}?${q}`, state };
}

/** Google sends the administrator back here with a code. */
export async function exchange(code, state) {
  requireConfigured();
  sweepStates();
  const pending = pendingStates.get(state);
  if (!pending) {
    throw new GoogleError('BAD_STATE',
      'That sign-in link has expired or was not started here. Try connecting again.');
  }
  pendingStates.delete(state);   // single use

  const tokens = await postForm(TOKEN_URL, {
    code,
    client_id: GOOGLE.clientId,
    client_secret: GOOGLE.clientSecret,
    redirect_uri: GOOGLE.redirectUri,
    grant_type: 'authorization_code',
  });

  if (!tokens.refresh_token) {
    throw new GoogleError('NO_REFRESH_TOKEN',
      'Google did not return a refresh token. Remove ValWithProof from your Google account\'s '
      + 'third-party access list and connect again.');
  }

  access = { token: tokens.access_token ?? '', expiresAt: Date.now() + ((tokens.expires_in ?? 3600) - 60) * 1000 };

  /* Which account did we actually just connect? Worth knowing and worth
     showing: "connected" with no name next to it is the kind of status that
     is true and useless when meetings start appearing in the wrong calendar. */
  let account = '';
  try {
    const who = await getJson(USERINFO_URL, access.token);
    account = String(who.email ?? '');
  } catch { /* the connection still works; we just cannot name it */ }

  await mutate(FILE, FALLBACK, (store) => ({
    ...store,
    refreshToken: tokens.refresh_token,
    scope: tokens.scope ?? SCOPES.join(' '),
    account,
    connectedAt: Date.now(),
    connectedBy: pending.adminSub ?? '',
    provider: '',   // decided by the first successful space creation
  }));

  return { account };
}

/** Forget the account. The refresh token is dropped here; revoking Google's
 *  side of it is done by the human, in their Google account settings. */
export async function disconnect() {
  access = { token: '', expiresAt: 0 };
  await mutate(FILE, FALLBACK, () => structuredClone(FALLBACK));
}

/* ── using it ────────────────────────────────────────────────────────────── */

/** A valid bearer token, refreshed if the one in memory has aged out. */
export async function accessToken() {
  requireConfigured();
  if (access.token && Date.now() < access.expiresAt) return access.token;
  if (refreshing) return refreshing;

  refreshing = (async () => {
    const store = await readJson(FILE, FALLBACK);
    if (!store.refreshToken) {
      throw new GoogleError('NOT_CONNECTED',
        'No Google account is connected. An administrator connects one once, from the admin console.');
    }
    let tokens;
    try {
      tokens = await postForm(TOKEN_URL, {
        refresh_token: store.refreshToken,
        client_id: GOOGLE.clientId,
        client_secret: GOOGLE.clientSecret,
        grant_type: 'refresh_token',
      });
    } catch (err) {
      /* invalid_grant means the refresh token is dead — revoked by the account
         owner, or the OAuth consent screen is still in Testing mode and the
         seven-day expiry for unverified apps has elapsed. Both need a human,
         and saying which is the difference between a five-minute fix and an
         afternoon. */
      if (err.code === 'invalid_grant') {
        throw new GoogleError('RECONNECT_REQUIRED',
          'The connection to Google has expired or was revoked. Reconnect the Google account '
          + 'from the admin console.',
          'invalid_grant — if the OAuth consent screen is in Testing, tokens expire after 7 days; '
          + 'publish the app (still unverified, still fine for one internal account) to stop this recurring.');
      }
      throw err;
    }
    access = {
      token: tokens.access_token,
      expiresAt: Date.now() + ((tokens.expires_in ?? 3600) - 60) * 1000,
    };
    return access.token;
  })().finally(() => { refreshing = null; });

  return refreshing;
}

/** What the admin console is allowed to see. No token, ever. */
export async function status() {
  const store = await readJson(FILE, FALLBACK);
  return {
    configured: GOOGLE.configured,
    /* Which of the three variables is missing, so a misconfigured deploy says
       so instead of failing at the first founder who presses a button. */
    missing: GOOGLE.missing,
    connected: Boolean(store.refreshToken),
    account: store.account || '',
    connectedAt: store.connectedAt || 0,
    provider: store.provider || '',
    redirectUri: GOOGLE.redirectUri,
    /* A redirect URI that does not match the one registered in Google Cloud is
       the single most common way this fails, and the error Google shows is
       about "redirect_uri_mismatch" rather than about what to paste where. */
    expectedRedirectUri: PUBLIC_URL ? `${PUBLIC_URL}/api/google/callback` : '',
  };
}

export async function isConnected() {
  return Boolean((await readJson(FILE, FALLBACK)).refreshToken);
}

/** Remember which API worked, so meet.js stops probing after the first time. */
export async function rememberProvider(provider) {
  await mutate(FILE, FALLBACK, (store) =>
    (store.provider === provider ? undefined : { ...store, provider }));
}

export async function knownProvider() {
  return (await readJson(FILE, FALLBACK)).provider || '';
}

/* ── plumbing ────────────────────────────────────────────────────────────── */

function requireConfigured() {
  if (!GOOGLE.configured) {
    throw new GoogleError('NOT_CONFIGURED',
      'Google Meet is not configured on this deploy.',
      `missing environment variables: ${GOOGLE.missing.join(', ')}`);
  }
}

async function postForm(url, params) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw new GoogleError('NETWORK', 'Could not reach Google.', err.message);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new GoogleError('TOKEN_REJECTED',
      'Google refused the credentials for this deploy.',
      `${res.status} ${body.error ?? ''} ${body.error_description ?? ''}`.trim());
    err.code = body.error === 'invalid_grant' ? 'invalid_grant' : err.code;
    throw err;
  }
  return body;
}

async function getJson(url, token) {
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new GoogleError('API', `Google answered ${res.status}`, await res.text().catch(() => ''));
  return res.json();
}
