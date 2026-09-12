# Authentication and accounts

`gateway/auth.js` is the gate. Three things live in it and none of them touches
the browser: password hashing, sessions, and the administrator seed.

---

## The account model

Two things are deliberately kept apart:

- A **credential** — an email or phone, a password digest, and the subject id it
  signs in as. Lives in `DATA_DIR/credentials.json`, keyed by kind.
- A **profile** — a mentor record, a founder profile, an investor record. Lives
  elsewhere, holds nothing that could sign anybody in. Deleting every profile
  logs nobody out.

```
ACCOUNT_KINDS  = ['mentor', 'founder', 'investor']       // things with credentials
SESSION_ROLES  = ['founder', 'mentor', 'investor', 'admin']
```

Administrators are a session role without an account kind: they are seeded from
the environment rather than registered.

### How each account comes into being

| Role | Route in |
|---|---|
| Founder | Self-registration, or a Supabase sign-in that creates the credential on first use. Immediately active. |
| Mentor | Applies at `/mentor`. Status `pending` until an administrator verifies. Uploads a government ID; an administrator reviews it. |
| Investor | Created by an administrator directly. The public role picker no longer offers this door; `/investor` still serves people who have an account. |
| Administrator | `VWP_ADMIN_ACCOUNTS` / `VWP_ADMIN_USER` + `VWP_ADMIN_PASSWORD`, or generated once at first boot and printed to the log. |

---

## Passwords

**scrypt**, a fresh 16-byte salt per password, 64-byte key, constant-time
compare. Stored as `saltHex:hashHex` — everything needed to verify, nothing that
reveals the password. The plaintext never leaves the login request and the
digest never leaves the server.

Three defences beyond the hash:

- **Throttling** per client IP, with a failure counter (`noteFail`,
  `clearFail`, `throttled`).
- **Constant time on failure** — `burnTime()` runs a scrypt of equivalent cost
  when there is no account, so a missing account and a wrong password take the
  same wall-clock time.
- **Locks** — an administrator can lock any account kind with a reason. Locking
  drops every live session, and `getSession()` re-checks the lock on the way in,
  so a token restored from a backup taken before the lock is still refused.

### Password resets

`POST /api/auth/forgot` mints a single-use token with a TTL and delivers it —
by email if SMTP is configured, otherwise to the server log. `VWP_RESET_ECHO=off`
suppresses the log path, which matters because for its lifetime that token *is*
the account: it was previously printed unconditionally, so anyone with read
access to a deploy's log stream had every reset link issued. `gateway/log.js`
now redacts them regardless.

`GET /api/auth/reset?token=` checks a token is live; `POST` consumes it.

---

## Sessions

A session is an **opaque 32-byte random token** in an `HttpOnly` cookie. It maps
— server-side, in `DATA_DIR/sessions.json` — to `{ token, role, sub, name,
since, exp }`. JavaScript in the page cannot read it, so an XSS bug cannot steal
it.

- **TTL: 30 days.** The cookie's `Max-Age` matches, so the browser forgets it on
  the same schedule the server does.
- **`Secure`** is decided per request by `secureFor(req)` — from `PUBLIC_URL`
  and the forwarded protocol, so a laptop on `http://localhost` still works and
  a deployment behind TLS gets the flag.
- Expired tokens are pruned on read, making an expired token indistinguishable
  from an unknown one.

### One browser, more than one role

There was a single cookie, and a single cookie means a single person. That held
for exactly as long as nobody was two things at once — but a founder who has
shipped something is the mentor everybody wants half an hour with, and the
fastest way to test the instant-meeting handshake is to be both ends of it.

So a session is filed under its role:

```
vwp_sess_founder      vwp_sess_mentor      vwp_sess_investor      vwp_sess_admin
```

Neither can evict the other; signing in as one leaves the other exactly where it
was. The shared name `vwp_sess` remains, holding whichever session was signed in
last — it is the answer for a request that arrives with nothing to say which
role it is speaking as, and it is where every session minted before this change
still lives, so nobody was signed out by shipping it.

`roleHintFromReq()` reads the hint; `sessionFromReq(req, wanted)` resolves the
session, optionally for a specific role.

---

## Supabase sign-in

`gateway/supabase.js`. Three ways in — email and password, Google, and a phone
number — none of which this product has to implement or store a secret for.

### What it is not

**Not a replacement for `auth.js`.** Every route asks one question: what session
is this request carrying, and the answer is still the opaque cookie. What this
adds is a second way to *get* one: a person proves who they are to Supabase,
hands the gateway the access token, and the gateway trades it for the same
session cookie a password would have produced. Nothing downstream knows the
difference and nothing downstream had to change.

The alternative — verifying a Supabase JWT on every request — would mean every
route learning about a third-party identity provider, an outage there becoming
an outage here, and the product being unrunnable offline. A local session minted
once from a verified assertion has none of those properties.

### How a token is checked

By asking Supabase, at `GET /auth/v1/user`.

Local signature verification is faster and is what most integrations do.
Supabase's own guidance is against it for shared-secret projects, and the reason
is worth stating: a revoked token, a deleted user and a signed-out session all
still carry a valid signature until expiry. Local verification cannot see any of
those; the Auth server can. The cost is one network call at sign-in — not per
request — with a **five-second timeout and no retry**. A sign-in that hangs is
worse than one that fails: the person is looking at it.

### Which buttons render

Supabase does not tell an anonymous caller which providers are enabled, so the
operator declares it:

```
SUPABASE_AUTH_EMAIL=on
SUPABASE_AUTH_GOOGLE=on
SUPABASE_AUTH_LINKEDIN=off
SUPABASE_AUTH_PHONE=off
```

`GET /api/auth/supabase/config` hands the browser the project URL, the **anon**
key and those four flags. A Google button that opens a provider-not-enabled
page is worse than no Google button, and the same is true of LinkedIn.

LinkedIn's Supabase slug is `linkedin_oidc`, not `linkedin` — the bare name is
the retired v2 provider and answers `Unsupported provider`. The mapping from
flag name to slug lives in `shell/assets/supabase-auth.js`.

### Linking

`credBySupabase`, `credByEmail`, `credByPhone` and `linkSupabase` mean a person
who registered with a password and later signs in with Google lands on the same
account rather than a second one.

The **service-role key never reaches a browser.** It bypasses row-level security
entirely and lives only in the gateway process; the sign-in pages are served the
anon key.

Click-by-click provider setup is in `docs/SUPABASE-AUTH.md`.

---

## The administrator seed

No password of any kind is compiled into the shipped HTML — the admin console
used to check a SHA-256 digest sitting in the browser.

`ensureAdminSeed()` runs before anything can be dialed:

- `VWP_ADMIN_ACCOUNTS` — `id:password` pairs, comma-separated. The production
  form.
- `VWP_ADMIN_USER` + `VWP_ADMIN_PASSWORD` — the single-account form.
- Neither set — one account is generated and **printed once** at boot. Save it
  then; it is not shown again.

**The gateway refuses to start** on a non-loopback address while the
administrator passwords that ship in the source are in use. A deploy that skips
this does not quietly go live with a public admin console — it fails, loudly,
with the fix printed. `VWP_ALLOW_DEFAULT_ADMIN` overrides that refusal and
should not exist in a production environment.

`VWP_ADMIN_BUILTIN=off` removes the built-in accounts entirely.

---

## Terms acceptance

`gateway/terms.js`, with the text in `gateway/policies.js` (which imports
nothing, so a build script can print the terms without loading a storage
driver).

- Every document carries a **version**, conventionally a date. What is stored
  against a person is the version they saw, not a boolean — "the founder agreed
  to the terms" is not a fact you can act on a year later unless you can also
  say *which* terms.
- A **mentor** accepts once, after signing in, before the console will let them
  do anything.
- A **founder** accepts on their account *and* the acceptance is stamped onto
  the booking at the moment they pay. Two records of one act, kept deliberately:
  the account-level one answers "has this person agreed"; the booking-level one
  answers "what did they agree to when they paid for **this** session", which is
  the question a refund dispute actually asks.
- `POST /api/expert/book` answers **`428 Precondition Required`** when the
  current founder terms have not been accepted. Not `403` — nothing is
  forbidden — and not `402`, which in this codebase means "there is a price to
  pay".

Acceptances go through the money layer's store, so they inherit the same driver
and the same critical section as everything else that must not be lost.

---

## What is public, and what is never public

| Never leaves the server | Where it lives |
|---|---|
| Password digests | `credentials.json` |
| Session tokens (server side) | `sessions.json` |
| `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | module scope in `money/razorpay.js`, with **no accessor at all** |
| `SUPABASE_SERVICE_ROLE_KEY` | the gateway process |
| `GOOGLE_CLIENT_SECRET`, the Google refresh token | the process and `DATA_DIR` |
| Mentor settlement account numbers | **nowhere** — posted to Razorpay and allowed to fall out of scope |

| Public by design | Why |
|---|---|
| `RAZORPAY_KEY_ID` | the browser needs it to open Checkout |
| `SUPABASE_ANON_KEY` | ships in every browser that loads the sign-in page |
| The fee model and platform percentage | a founder is shown the whole split at checkout |

`gateway/log.js` redacts session ids, bearer tokens, reset links, Razorpay keys
and meeting URLs from every log line regardless of which call site produced it.
