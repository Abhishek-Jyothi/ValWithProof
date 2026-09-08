# Supabase sign-in: email, a phone number, Google, and LinkedIn

The code for all four is already in the repo and it is already tested —
`npm run test:supabase` drives the real routes against a stand-in Supabase and
proves 47 things about them, including the ones that matter most (an
unconfirmed address cannot claim an existing account, a locked account cannot
walk around the lock through a different door, and an outage is a 503 rather
than a rejected credential).

What is *not* in the repo, because it cannot be, is a Supabase project. This
is the other half: the console work, in the order that makes each step
verifiable before the next one depends on it.

Read `gateway/supabase.js` if you want the reasoning behind the design. The
short version is that Supabase never becomes load-bearing here — a person
proves who they are to Supabase, hands this gateway the access token, and the
gateway trades it for the same opaque session cookie a password would have
produced. Nothing downstream knows which door was used, and a project with no
Supabase keys is a working product rather than a broken one.

```
  browser ──── signs in ────► Supabase          the parts this product
          ◄─── access token ──                  does not want to own

  browser ──── POST /api/auth/supabase ────► gateway
          ◄─── vwp_sess cookie ─────────────         the only thing
                                                     downstream sees
```

---

## 0. What you need first

- A Supabase project. Free tier is enough for all of this.
- A Google Cloud project, **only if** you want the Google button.
- A LinkedIn developer app, **only if** you want the LinkedIn button. Free,
  but it has to be associated with a LinkedIn *Page* you administer, which is
  the step that takes the time.
- An SMS provider account, **only if** you want the phone button. It costs
  real money per message, which is why it ships off.

Email works with nothing but the project itself. Each of the four is
independent — turn on what you have and leave the rest off. A button that
renders and then fails is worse than one that was never there, which is why
`SUPABASE_AUTH_GOOGLE`, `SUPABASE_AUTH_LINKEDIN` and `SUPABASE_AUTH_PHONE` are
declarations you make rather than something the gateway tries to guess.

---

## 1. The two values

In the Supabase dashboard:

| What | Where |
| --- | --- |
| Project URL | **Settings → API** — looks like `https://abcdefgh.supabase.co` |
| Publishable key | **Settings → API Keys** — `sb_publishable_…`, or the legacy `anon` key on an older project |

Put them in `.env` at the repo root:

```
SUPABASE_URL=https://abcdefgh.supabase.co
SUPABASE_ANON_KEY=sb_publishable_...
```

Two notes on that key, both worth the seconds:

**The variable name is historical.** Supabase is replacing the `anon` and
`service_role` JWTs with `sb_publishable_…` and `sb_secret_…`, and deprecates
the old pair at the end of 2026. The gateway and the sign-in pages read both
shapes, so paste whichever your dashboard gives you into the same variable.

**Never paste the secret one.** `SUPABASE_ANON_KEY` is served to every browser
that opens a sign-in page — that is what it is for. The secret /
`service_role` key bypasses row-level security completely, so putting it here
publishes full database access to anyone who loads the site. `npm run
preflight` refuses a deploy that does this, by reading the role the key
actually carries rather than by guessing from its text, but the check exists
because the paste is one keystroke away from happening.

Restart the gateway and confirm it took:

```
  curl -s localhost:8080/api/auth/supabase/config
```

`{"enabled":true, …}` means the email form is live. `false` means one of the
two values is empty, and password sign-in carries on regardless.

---

## 2. Email

Nothing to switch on — `SUPABASE_AUTH_EMAIL` is on unless you set it to `off`.
There is one setting worth checking, under **Authentication → Sign In / Up**:
leave **Confirm email** ON.

With it on, a sign-up returns a user and *no* access token, and the page says
"check your email and open the confirmation link, then sign in." That is not a
failure and the client does not report it as one.

With it off, anyone can create an account under an address they do not own,
and here is why that costs more than it looks: the gateway refuses to match —
or create — an account on an unconfirmed address. So sign-ups with confirmation
off produce Supabase users this product will not let in, and the person is
stuck at a message telling them to confirm something they were never asked to
confirm.

That refusal is the security boundary of the whole feature. Without it,
somebody who signed up as `founder@company.com` and never clicked the link
would be handed the session of whoever already owns that address here —
bookings, private threads, payment history — and the password on that account
would never have been asked for.

---

## 3. Google

Three places, in this order.

**a. Get the callback URL.** Supabase dashboard → **Authentication →
Providers → Google**. Expand it and copy the callback URL it shows you
(`https://<project-ref>.supabase.co/auth/v1/callback`). Copy it rather than
typing it; a typo here produces a `redirect_uri_mismatch` an hour later.

**b. Make the OAuth client.** [Google Cloud Console → Clients](https://console.cloud.google.com/auth/clients)
→ Create client → **Web application**.

- **Authorized JavaScript origins:** `http://localhost:8080`, and your
  production origin when you have one.
- **Authorized redirect URIs:** the Supabase callback URL from step (a).
  This is Supabase's URL, not yours — that catches everyone once.

You will need the OAuth consent screen filled in before Google will hand out
the client. While it is in "testing", only accounts on its test-user list can
sign in, which is fine for now and is the second thing that catches everyone.

Copy the **Client ID** and **Client secret** back into the Supabase Google
provider page and enable it.

**c. Allow the pages to be returned to.** Supabase dashboard →
**Authentication → URL Configuration → Redirect URLs**.

The gateway sends people back to the page they started on, and there are four
of those:

```
  http://localhost:8080/founder
  http://localhost:8080/mentor
  http://localhost:8080/investor
  http://localhost:8080/intros
```

Add the same four on your real domain when you deploy. A URL that is not on
this list makes Supabase bounce the sign-in to the Site URL instead, and the
person lands on a page that quietly does nothing — no error, which is what
makes it annoying to diagnose. `http://localhost:8080/**` works as a single
wildcard entry for local development; prefer the explicit four in production.

Then, in `.env`:

```
SUPABASE_AUTH_GOOGLE=on
```

The button appears on the founder, mentor and investor doors. It is a full-page
redirect rather than a popup — popups are blocked by default in enough
browsers, and on enough phones, that the failure mode is a button that does
nothing at all.

---

## 4. LinkedIn

Same shape as Google, and shorter, because the redirect URL work in step 3(c)
is already done — that list is per-project, not per-provider, so LinkedIn
reuses it as it stands.

**The slug is `linkedin_oidc`, not `linkedin`.** Supabase's original LinkedIn
provider spoke to LinkedIn's v2 API; LinkedIn retired it in favour of Sign In
with LinkedIn using OpenID Connect, and Supabase shipped the replacement under
a new name rather than redefining the old one. `provider=linkedin` on a project
created today comes back `Unsupported provider`. The client sends the right one
(`shell/assets/supabase-auth.js`), but it is the thing to check first if you
see that error.

**a. Copy the callback URL.** Supabase dashboard → **Authentication →
Providers → LinkedIn (OIDC)**. Same
`https://<project-ref>.supabase.co/auth/v1/callback` as Google.

**b. Make the LinkedIn app.** [LinkedIn Developers](https://www.linkedin.com/developers/apps)
→ Create app.

- It must be attached to a **LinkedIn Page**. If you do not administer one,
  make a Page for ValWithProof first; there is no way around this.
- On the app's **Products** tab, add **Sign In with LinkedIn using OpenID
  Connect**. This is the step people skip, and without it the app has a client
  id and secret that authorise nothing. It is granted immediately — no review.
- On the **Auth** tab, add the Supabase callback URL from (a) under
  *Authorized redirect URLs for your app*.
- The scopes `openid`, `profile` and `email` appear on the Auth tab once the
  product is added. Supabase asks for exactly those; you do not configure them
  here beyond confirming they are listed.

Copy the **Client ID** and **Primary Client Secret** into the Supabase LinkedIn
(OIDC) provider page and enable it.

**c. Verify the app.** A new LinkedIn app starts unverified, and an unverified
app can only be used by the developer who made it. The Products tab has a
*Verify* button that produces a link for a Page admin to click. Do it before
you tell anyone the button works.

Then, in `.env`:

```
SUPABASE_AUTH_LINKEDIN=on
```

One thing worth being explicit about, because the button invites the opposite
assumption: signing in with LinkedIn proves control of a LinkedIn account and
nothing more. A mentor who arrives this way still lands **pending**, with
`linkedinVerified` off, exactly like one who filled in the form. The badge on a
mentor profile means a person checked, and this route does not check anything.

---

## 5. A phone number

**Authentication → Providers → Phone**, then pick an SMS provider. Supabase
supports Twilio, Twilio Verify, MessageBird, Vonage, and TextLocal
(community-supported). You need an account with one of them and its
credentials pasted into that page — Supabase does not send the messages
itself.

Three things to know before you switch it on:

**It costs money per message,** and every one of them is triggered by an
anonymous form on a public page. Set a CAPTCHA and check the rate limits under
**Authentication → Rate Limits** before this faces the internet. The default —
one code per number per 60 seconds, expiring after an hour — is a floor, not a
budget.

**Indian numbers need DLT registration.** TRAI's rules require the sender ID
and the message template to be registered before A2P SMS will be delivered to
a `+91` number, and this is a matter of days and paperwork with the provider,
not a checkbox. TextLocal is the provider on Supabase's list most set up for
India. If you are testing to your own phone on a Twilio trial, verify the
number in the Twilio console and it will work without any of this — that is a
trial affordance, not a path to production.

**Country codes are not optional.** The field asks for `+91 98765 43210` and
the client sends what it is given; Supabase will reject a bare ten-digit
number.

And one thing that is not available, so you do not go looking: Supabase's
fixed-code test numbers (`[auth.sms.test_otp]`) are a `config.toml` setting for
the local CLI. A hosted project has no dashboard equivalent, so there is no way
to exercise the live phone flow without a provider and a real message. What you
*can* prove for free is the browser half against the stand-in Supabase —
`node scripts/ui-supabase-test.js` — which is the part your code owns.

Then:

```
SUPABASE_AUTH_PHONE=on
```

---

## 6. Check it, in the order the failures appear

```
  npm run test:supabase        the gateway's half, against a stand-in Supabase
  npm run preflight            key in the wrong slot, provider on with no project
  curl -s localhost:8080/api/auth/supabase/config
```

That last one is the honest answer to "why is my button not there" — it prints
exactly what the pages read:

```json
{"enabled":true,"url":"…","anonKey":"…","providers":{"email":true,"google":true,"linkedin":true,"phone":false}}
```

For the browser half, including the check that no access token is left sitting
in the address bar after an OAuth redirect:

```
  npm i playwright && npx playwright install chromium
  node scripts/ui-supabase-test.js            # --headed to watch it
```

Then sign in for real, once per role, and confirm what you land in:

| Role | First Supabase sign-in creates |
| --- | --- |
| Founder | a working account, immediately |
| Mentor | a **pending** application, no verification flags set |
| Investor | a **pending** application, seeing no founders yet |

That asymmetry is deliberate and is not a bug to fix later. Signing in with
Google or LinkedIn proves an email address. It proves nothing whatsoever about
being an operator or running a fund, so the verification queue is untouched by
this route.

---

## 7. When you deploy

- Add the four production redirect URLs, and set **Site URL** to your domain.
- Add the production origin to the Google client's JavaScript origins.
- Nothing to change on the LinkedIn app: its only registered URL is Supabase's
  callback, which does not move when your domain does.
- Set `PUBLIC_URL` — reset links and the Google Meet callback are built from
  it, and without it they point at localhost.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` go in the host's environment, not in
  a committed file. `.env` is gitignored; keep it that way.
- Legacy `anon` / `service_role` keys stop working at the end of 2026. If you
  are on them, rotate to `sb_publishable_…` / `sb_secret_…` before then —
  nothing in this product needs changing to accept them.

---

## Troubleshooting

| What you see | What it is |
| --- | --- |
| No Google, LinkedIn or phone button at all | `enabled:false` from the config endpoint — one of `SUPABASE_URL` / `SUPABASE_ANON_KEY` is empty, or the switch is `off`. Restart after editing `.env`; it is read once at boot. |
| `Invalid JWT` from Supabase | A `sb_publishable_…` key on an old build that sent it as a Bearer token. Fixed in `shell/assets/supabase-auth.js` — it now sends the key only in `apikey` unless it is a JWT. |
| `redirect_uri_mismatch` from Google | See below — it has its own section. |
| Google or LinkedIn returns, page does nothing | The page's URL is not on Supabase's Redirect URLs list, so you were bounced to the Site URL. Add all four paths. |
| `Unsupported provider: provider is not enabled` on LinkedIn | Either the provider is off in the Supabase dashboard, or something is sending `provider=linkedin` instead of `linkedin_oidc`. |
| LinkedIn says the app is not authorised | The app is unverified, or **Sign In with LinkedIn using OpenID Connect** was never added on its Products tab. See step 4(b). |
| "confirm your email or phone number first" | Supabase has the account but has not confirmed the contact. Correct behaviour — open the link or the code. |
| 503 and "a password sign-in still works" | Supabase was unreachable. Deliberately not reported as a bad credential; nobody should be sent to reset a password that was never the problem. |
| 429 | The gateway's own brake, per IP, after repeated failures. A minute. |


---

## `Error 400: redirect_uri_mismatch`

The most common failure, and worth its own section because the instinct it
provokes is the wrong one.

Google is saying: *the `redirect_uri` this request carried is not on that
client's list.* In a Supabase flow, that value is **always Supabase's
callback** — never your app's URL, never the page the person started on. Your
pages are on Supabase's Redirect URLs list; Supabase's callback is on Google's.
Two different lists, in two different consoles, and they hold different things.

**Confirm it in five seconds.** On the Google error page, click **error
details**. It prints the exact `redirect_uri` that was sent. Paste that string
into the Google client's **Authorized redirect URIs**, verbatim.

It will look like:

```
  https://<your-project-ref>.supabase.co/auth/v1/callback
```

Four traps, in the order they catch people:

1. **It went in the wrong box.** *Authorized redirect URIs*, not *Authorized
   JavaScript origins*. Your app's origin goes in the second one; Supabase's
   callback goes in the first.
2. **You reused the Google Meet OAuth client.** This product already has one,
   with `…/api/google/callback` registered against it (see `docs/GOOGLE-MEET.md`).
   That client's list does not have Supabase's callback on it, so pasting its ID
   and secret into Supabase produces exactly this error. Add the second URI to
   it, or make a separate client — either works; one client can hold both.
3. **The client you edited is not the client Supabase is using.** Compare the
   Client ID on the Google page against the one in Supabase's Google provider
   page, character for character. Having two clients in the project is easy and
   invisible.
4. **You are looking at a cached answer.** Google takes a few minutes to
   propagate a change to a client, occasionally longer. If the URI is right and
   the error persists, wait and retry in a fresh tab before changing anything
   else — re-editing a correct configuration is how a five-minute problem
   becomes an afternoon.

A trailing slash, `http` instead of `https`, or a different project ref all
count as a different URI. It is an exact string match.
