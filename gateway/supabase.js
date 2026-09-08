/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — Supabase sign-in.

   Email and password, Google, and a phone number — three ways in, none of
   which this product has to implement, store a secret for, or be responsible
   for getting wrong.

   ── what this is NOT ─────────────────────────────────────────────────────

   It is not a replacement for `auth.js`. Every route in this gateway asks one
   question — "what session is this request carrying" — and the answer is an
   opaque token in an HttpOnly cookie that maps to a role and a subject. That
   stays exactly as it was.

   What this adds is a second way to GET one. A person proves who they are to
   Supabase, hands this gateway the access token Supabase gave them, and the
   gateway trades it for the same session cookie a password would have
   produced. Nothing downstream knows the difference, and nothing downstream
   had to change.

   That is a deliberate architecture rather than a convenience. The
   alternative — putting the Supabase JWT on every request and verifying it in
   each route — means every route in this file learns about a third-party
   identity provider, an outage at that provider becomes an outage here, and
   the product cannot be run without an internet connection. A local session
   minted once from a verified assertion has none of those properties.

   ── how a token is checked ───────────────────────────────────────────────

   By asking Supabase, at `GET /auth/v1/user`.

   The alternative is verifying the JWT signature locally with the project's
   secret, which is faster and is what most integrations do. Supabase's own
   guidance is against it for shared-secret (HS256) projects, and the reason
   is worth stating: a token that has been revoked, a user who has been
   deleted, and a session that has been signed out all still carry a valid
   signature until the token expires. Local verification cannot see any of
   those. The Auth server can.

   The cost is one network call — once, at sign-in, not per request, because
   what comes out the other end is a local session. That is a price worth
   paying for an answer that is actually current.

   A five-second timeout, and no retry. A sign-in that hangs is worse than one
   that fails: the person is looking at it.

   ── and what happens when it is not configured ───────────────────────────

   Nothing. `enabled()` is false, the routes say so plainly, and every
   password login in this product keeps working. Supabase is a second door,
   not the door — the local scrypt credentials are still there, still
   checked the same way, and a project with no Supabase keys is a working
   product rather than a broken one.
   ───────────────────────────────────────────────────────────────────────── */

const TIMEOUT_MS = 5000;

const trim = (v) => String(v ?? '').trim();

/* Read at call time rather than at import time, so a test can point this at a
   stub by setting the environment before it boots a gateway — and so that a
   `.env` loaded late still counts. */
const url = () => trim(process.env.SUPABASE_URL).replace(/\/+$/, '');
const anonKey = () => trim(process.env.SUPABASE_ANON_KEY);

/** Whether this install has Supabase configured at all. */
export function enabled() {
  return Boolean(url() && anonKey());
}

/**
 * What the browser needs to talk to Supabase, and nothing more.
 *
 * The anon key is designed to be public — it is in every Supabase client
 * bundle on the web — so handing it to the page is not a leak. The
 * service-role key is a different thing entirely and never appears in this
 * file, let alone in a response.
 *
 * Served from the gateway rather than hardcoded into the sign-in pages so
 * that a deployment changes one environment variable rather than four HTML
 * documents, and so a fork with no Supabase project renders a page that says
 * so instead of one with somebody else's project id baked into it.
 */
export function publicConfig() {
  return {
    enabled: enabled(),
    url: url(),
    anonKey: anonKey(),
    /* Which ways in are switched on. Supabase itself decides whether Google,
       LinkedIn and SMS are configured, and it does not expose that to an
       anonymous caller — so this is an operator's declaration rather than a
       discovered fact, and the sign-in page renders exactly the buttons that
       will work. A Google button that opens a provider-not-enabled error page
       is worse than no Google button, and the same is true of LinkedIn. */
    providers: {
      email: process.env.SUPABASE_AUTH_EMAIL !== 'off',
      google: process.env.SUPABASE_AUTH_GOOGLE === 'on',
      linkedin: process.env.SUPABASE_AUTH_LINKEDIN === 'on',
      phone: process.env.SUPABASE_AUTH_PHONE === 'on',
    },
  };
}

/**
 * Verify an access token and return the Supabase user behind it.
 *
 * Returns `{ ok: true, user }` or `{ ok: false, error, status }`. Never
 * throws — a sign-in route wants an answer it can turn into a message, and a
 * rejected promise at this boundary just becomes a 500 that says nothing.
 *
 * The distinction the caller cares about is in `status`:
 *   401  the token is bad, expired or revoked   → tell the person to sign in again
 *   0    we could not reach Supabase            → tell them it is not us, and
 *                                                 that a password still works
 */
export async function verifyAccessToken(token) {
  if (!enabled()) return { ok: false, error: 'supabase is not configured', status: 0 };
  const t = trim(token);
  /* A quick shape check before spending a network call. Three dot-separated
     segments is what a JWT is; anything else is a typo, a truncated paste or
     somebody poking at the endpoint. */
  if (!t || t.split('.').length !== 3) {
    return { ok: false, error: 'that does not look like an access token', status: 401 };
  }

  let res;
  try {
    res = await fetch(`${url()}/auth/v1/user`, {
      headers: {
        apikey: anonKey(),
        authorization: `Bearer ${t}`,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    /* Reached nothing. Deliberately NOT reported as a bad token: telling
       somebody their credentials are wrong when the truth is that a service
       is down sends them to reset a password that was never the problem. */
    return {
      ok: false,
      status: 0,
      error: `could not reach Supabase (${err.name === 'TimeoutError' ? 'timed out' : err.message})`,
    };
  }

  if (res.status === 401 || res.status === 403) {
    return { ok: false, status: 401, error: 'that sign-in has expired — sign in again' };
  }
  if (!res.ok) {
    return { ok: false, status: 0, error: `Supabase answered ${res.status}` };
  }

  let user;
  try { user = await res.json(); } catch { user = null; }
  if (!user?.id) return { ok: false, status: 0, error: 'Supabase returned no user' };

  return { ok: true, user: shapeUser(user) };
}

/**
 * The parts of a Supabase user this product will act on.
 *
 * Narrowed deliberately. Everything Supabase returns is attacker-influenced
 * to some degree — `user_metadata` in particular is writable by the user
 * themselves — so the only fields that reach the rest of the gateway are the
 * ones whose meaning is fixed by Supabase rather than by whoever signed up.
 *
 * The two confirmation timestamps are the important ones. See `identityOf`.
 */
/** The provider's photo, if it gave one over https. `avatar_url` is the field
 *  Google and most others use; `picture` is the OpenID Connect spelling, and
 *  the one LinkedIn sends — without this line a LinkedIn user's avatar would
 *  simply not be here.
 *
 *  Note what the caller then does with it: a profile photograph on this
 *  platform is a data URL on the record (photoOf in gateway/server.js), so a
 *  remote URL is normalised here and dropped there. That is deliberate — the
 *  portals do not hotlink a third party's CDN — and this function exists so
 *  the value is right at the point where the rule could change. */
function avatarOf(meta) {
  const src = trim(meta.avatar_url) || trim(meta.picture);
  return /^https:\/\//i.test(src) ? src.slice(0, 400) : '';
}

function shapeUser(u) {
  const meta = (u.user_metadata && typeof u.user_metadata === 'object') ? u.user_metadata : {};
  return {
    id: String(u.id),
    email: trim(u.email).toLowerCase(),
    phone: trim(u.phone),
    /* Confirmed, by Supabase, not claimed by the sign-up form. */
    emailConfirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
    phoneConfirmed: Boolean(u.phone_confirmed_at),
    /* A display name, if the provider gave one. Never trusted for anything
       but rendering — it is whatever the person typed, or whatever Google
       had on file. Capped here so a 4 KB "name" cannot reach a JSON store. */
    name: trim(meta.full_name || meta.name || meta.preferred_username).slice(0, 80),
    /* `avatar_url` is what most providers write. LinkedIn's OIDC claims are
       the standard ones, so the photo arrives as `picture` and nothing else
       in this file would have found it. */
    avatar: avatarOf(meta),
    provider: trim(u.app_metadata?.provider) || 'email',
  };
}

/**
 * What this person may be identified BY — and the rule that makes linking
 * safe.
 *
 * A Supabase sign-in has to end up pointing at a local account. There are
 * three ways to find one:
 *
 *   1. the Supabase user id, if this account has been linked before. Exact,
 *      unambiguous, and the only one that needs no further thought.
 *   2. an email address
 *   3. a phone number
 *
 * Two and three are where account takeover lives, and the rule is the same
 * for both: **an unconfirmed address is not an identity.**
 *
 * Consider what happens without it. Somebody signs up to Supabase as
 * founder@company.com, never clicks the confirmation link, and signs in. If
 * the gateway matched on that address, they would be handed the session of
 * whoever already owned founder@company.com here — an account with bookings,
 * private threads with mentors, and a payment history. The password on that
 * account would be irrelevant; it was never asked for.
 *
 * So an unconfirmed address matches nothing and creates nothing. Supabase
 * knows whether it has been confirmed and says so, and that flag is the whole
 * of the security boundary here.
 */
export function identityOf(user) {
  return {
    supabaseId: user.id,
    /* Only confirmed contacts are usable as a key. */
    email: user.emailConfirmed ? user.email : '',
    phone: user.phoneConfirmed ? user.phone : '',
    /* Kept for display and for writing onto a NEW account, where there is
       nothing to take over — creating an account with an unconfirmed address
       is fine, matching an existing one is not. */
    unverifiedEmail: user.email,
    unverifiedPhone: user.phone,
    name: user.name,
    provider: user.provider,
  };
}
