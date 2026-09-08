# Going live

Vercel in front, Render behind, Supabase for sign-in, Razorpay for the one
thing that costs money.

This is the whole path from the folder on your laptop to a URL you can send to
a mentor. It is written in the order you should do it in, because two of the
steps only make sense once an earlier one has produced a value you need.

```
   a browser
      │
      ▼
   Vercel ──────────────── shell/, built · the CDN half
      │                    portals, assets, the 2.8 MB vendored compiler
      │
      │  /api/*  /app  /f/*  /go/*     rewritten, not redirected
      ▼
   Render ──────────────── gateway + Experts · the stateful half
      │                    sessions, mentors, meetings, money, notifications
      ├──────────────────► Supabase   sign-in, and optionally the store
      └──────────────────► Razorpay   orders and signed webhooks
```

---

## Why the frontend and the backend share one origin

This is the decision everything else follows from, so it is first.

The session this product runs on is an opaque token in an **HttpOnly cookie**
that the page cannot read. That is what makes an XSS bug in a portal unable to
steal a session. A cookie belongs to an origin.

Put the shell on `vercel.app` and the API on `onrender.com` and you have two
origins. The session then has to be either a cross-site cookie — `SameSite=None`,
which Safari blocks by default and every tracking-prevention setting blocks
eventually — or a token in JavaScript, which is exactly what the HttpOnly cookie
was avoiding.

So `vercel.json` **rewrites** rather than redirects. A rewrite is a server-side
proxy: the browser only ever sees your Vercel domain, the cookie is first-party,
and nothing about the gateway changes.

---

## 1. Supabase

Two separate things live here and they are worth keeping straight: **sign-in**,
which is what most of this section is about, and **storage**, which is optional
and covered in step 5.

### The project

1. Create a project at [supabase.com](https://supabase.com). Pick the region
   closest to your users — for India, Mumbai (`ap-south-1`).
2. **Settings → API** gives you three values:

   | Value | Goes where | Secret? |
   |---|---|---|
   | Project URL | `SUPABASE_URL` | no |
   | `anon` `public` key | `SUPABASE_ANON_KEY` | **no** — it ships in every browser |
   | `service_role` key | `SUPABASE_SERVICE_ROLE_KEY` | **yes, completely** |

The anon key being public is not a compromise, it is the design: it identifies
the project and nothing more, and every Supabase client on the web contains
one. The service-role key bypasses row-level security entirely. It goes in
Render's environment and nowhere else — never in `vercel.json`, never in a
`NEXT_PUBLIC_`-style variable, never in this repository.

### Sign-in providers

**Email** is on by default and needs nothing.

**Google** — Authentication → Providers → Google. You need a Google Cloud OAuth
client; Supabase's page tells you the callback URL to paste into it. Then:

- Authentication → URL Configuration → **Redirect URLs**, add one entry per
  door, on your real domain:

  ```
  https://your-domain.com/founder
  https://your-domain.com/mentor
  https://your-domain.com/investor
  ```

  The gateway sends people back to the page they started on, so all three are
  needed. A missing entry produces a redirect that lands on a Supabase error
  page rather than in your product.

- Set `SUPABASE_AUTH_GOOGLE=on` on Render.

**LinkedIn** — Authentication → Providers → **LinkedIn (OIDC)**, with a
LinkedIn developer app that has the *Sign In with LinkedIn using OpenID
Connect* product added and Supabase's callback URL on its Auth tab. The
redirect URLs above are per-project, so LinkedIn needs no additions there. Set
`SUPABASE_AUTH_LINKEDIN=on` on Render. See `docs/SUPABASE-AUTH.md` §4.

**Phone** — Authentication → Providers → Phone, plus an SMS provider (Twilio,
MessageBird, and others). This costs money per message, which is why it ships
off. Set `SUPABASE_AUTH_PHONE=on` when you have one configured.

Those three variables are a **declaration**, not a discovery. Supabase does not
tell an anonymous caller which providers are enabled, so the gateway renders
exactly the buttons you say work — and a Google button that opens a
"provider is not enabled" page is worse than no Google button.

### What the gateway actually does with a Supabase sign-in

Worth knowing, because it explains why nothing else in the product had to
change:

1. The browser gets an access token from Supabase.
2. It posts that token to `POST /api/auth/supabase` with a role.
3. The gateway verifies it by asking Supabase — `GET /auth/v1/user`, which is
   Supabase's own recommendation over checking the signature locally, because a
   revoked token, a deleted user and a signed-out session all still carry a
   valid signature until the token expires.
4. The gateway finds or creates the local account and issues **its own** session
   cookie.

After step 4 Supabase is not in the loop. One network call at sign-in, none per
request, and the product still works with Supabase unreachable for everybody
who has a password.

Three rules it enforces, which matter more than the mechanics:

- **An unconfirmed email or phone is not an identity.** It cannot claim an
  existing account, and it cannot create one either — otherwise signing up as an
  address you do not own either takes somebody's account or squats it. The
  refusal reads the same whether or not that address is registered, so it is not
  a way to find out who is on the platform.
- **A mentor or investor arriving through Google lands `pending`.** Proving an
  email address proves nothing about being an operator or running a fund. The
  verification queue is untouched by this route.
- **A locked account stays locked.** Lock is checked after the token, on every
  door.

---

## 2. Render — the backend

The blueprint is `render.yaml` in the repository root. New → Blueprint → point
it at your repo → Apply. Then set the four secrets it marks `sync: false`.

### ⚠ The two that will bite

**`VWP_ADMIN_ACCOUNTS`.** Two administrator accounts ship in the source of this
product and they are public, because the source is. An administrator can verify
any mentor, change the platform fee and release any payout.

The gateway **refuses to start** on a non-loopback address while those passwords
are in use. That refusal is deliberate and is why this is safe to ship: a deploy
that skips this step does not quietly go live with a public admin console, it
fails with the fix printed in the log. Set:

```
VWP_ADMIN_ACCOUNTS=000001:<a long random password>,000002:<another one>
```

That variable is then the single source of truth — passwords are re-seeded from
it on every boot, so removing an account there removes it on the next restart.

**The disk.** `gateway/auth.js` holds credentials and sessions in `VWP_DATA_DIR`
and reads them synchronously at import time, which is before any `await` in the
process can have happened — so unlike everything else, they cannot go through an
async store.

Without the disk in `render.yaml`, **every account is lost on every deploy and
every restart.** Mentors re-apply, founders re-register, and the administrator
falls back to the shipped passwords. Render's free plan has no disks; if you are
on free, that is the behaviour, and the install is a demo.

A disk also pins the service to one instance, which is correct for this product
as it stands — see step 5.

### PUBLIC_URL

Set it to the address your users type, which is your **Vercel** domain, not the
`onrender.com` one. It is used for absolute links in password-reset emails and
calendar invitations. Get it wrong and every reset link a mentor receives points
at a host they were never given.

---

## 3. Vercel — the frontend

Before deploying, open `vercel.json` and replace every
`valwithproof-api.onrender.com` with your Render hostname. There are four of
them. Vercel resolves this file at build time and cannot read an environment
variable from it, so this is a real edit rather than a setting.

Then: New Project → import the repo → Deploy. The build command is
`npm run build`, which compiles the portals' JSX ahead of time into `dist/`.

That build step is not cosmetic. In development each portal loads a 2.8 MB
compiler and compiles itself in the browser, which is a fine way to author a
self-contained document and a bad way to serve one — the first thing a mentor on
a phone would see is a blank screen while it downloads and runs. `npm run build`
drops it.

**It also changes the JavaScript.** The built output is compiled with the React
preset only, so `const` stays `const` — where the in-browser default also runs
`env`, which rewrites `const` to `var` and hoists it. Code that accidentally
relies on that hoisting works in development and throws in production. The check
`npm run build` runs will not catch that; `npm run test:ui` against a built
`dist/` will, and is worth doing before a first deploy.

### Add your domain

Vercel → Settings → Domains. Then go back and set `PUBLIC_URL` on Render to
match, and add the three Supabase redirect URLs from step 1.

---

## 4. Razorpay

The only priced thing in this product is a session with a mentor who charges.
Left unconfigured it runs in **simulated** mode: the whole booking → pay →
complete → payout lifecycle works, every screen that shows a simulated payment
says so, and nothing is charged. Paste real keys and it takes real money, with
no code change.

1. Razorpay Dashboard → Settings → API Keys → Generate. Set `RAZORPAY_KEY_ID`
   and `RAZORPAY_KEY_SECRET` on Render.
2. Settings → Webhooks → Add:

   ```
   URL     https://your-domain.com/api/payments/webhook
   Events  payment.captured, payment.failed, refund.processed
   ```

3. Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.

Step 3 is the one that matters. The webhook body is verified with HMAC-SHA256
against that secret **before it is parsed**. Without it, an unsigned "payment
succeeded" is a stranger telling you they paid — so the gateway refuses webhooks
rather than trusting them, and a booking will sit unpaid while the money is
actually in your account.

Point the webhook at your **Vercel** domain, not Render's: the rewrite forwards
it, and one public hostname is one thing to change when you move.

---

## 5. Storage — and when to change it

The default, `VWP_STORE=json`, writes to the disk Render mounts at `/data`. Its
critical section is a per-process promise chain: real in one process, worthless
across two. That is exactly right for a single instance with a disk, which is
what `render.yaml` sets up.

`VWP_STORE=supabase` puts every collection — money, notifications, investors,
introductions, founder profiles, threads — in one Postgres table, with a
compare-and-swap on a version column. The guarantee then comes from Postgres
instead of from a promise, and holds across any number of processes.

To switch:

1. Run `supabase/migrations/0001_vwp_store.sql` (SQL editor, or `supabase db push`).
2. Set `SUPABASE_SERVICE_ROLE_KEY` on Render — the anon key will be refused, and
   should be: the migration turns row-level security on and writes no policies,
   so only the service role can read that table. Without that, the public anon
   key would be enough to read every booking and every private message.
3. Set `VWP_STORE=supabase`.

**What it does not do.** Credentials and sessions stay on the disk, for the
reason in step 2. So this makes the product multi-instance-safe for everything
except *who can sign in*, and the disk is still required. Moving auth off the
filesystem is a real piece of work — `auth.js` is synchronous from module load
outward — and it is the next thing to do if you need to scale horizontally.

`npm run test:store` exercises the driver, including the concurrency claim and a
gateway restart with the filesystem deleted underneath it.

---

## What is and is not deployed

The image is the gateway, the shell, and the **Experts** engine — sign-in, the
mentor portal, the admin console, the investor portal, the meeting room,
messages, notifications, payments, and the mentor marketplace.

Three of the four feature engines are not in it:

| Engine | Why not |
|---|---|
| Reports | Python, pip, and a 209 MB search index that is gitignored and cannot be rebuilt at deploy time |
| Prototypes | Runs fine; a large tree nothing in the deployed product links to yet |
| APIs | Two Vite dev servers, and dev servers are dev servers |

They are switched off with `VWP_SERVICES=experts`, and the shell reports them as
**off** rather than broken — a feature that is legitimately not deployed must not
look like one that has crashed. Nothing about them is changed or removed; a full
deployment is a different image, not a different codebase.

---

## Before you send anyone the link

```
npm run build          # compiles the portals, fails if any shipped uncompiled
npm test               # portals, join alerts, accounts, Supabase sign-in
npm run test:store     # the Postgres driver and its concurrency claim
npm run test:ui        # the three portals, in a real browser
npm run preflight -- --prod
```

Then, by hand, in the deployed thing:

- [ ] `/` offers four doors and each one opens
- [ ] the administrator password is **not** `15081947`
- [ ] a mentor can apply and lands `pending`
- [ ] an administrator can verify them, and lock and unlock an account
- [ ] a founder can book, and both sides get the join notification
- [ ] a paid booking reaches Razorpay and the webhook comes back signed
- [ ] a redeploy does not lose the mentor you just verified

That last one is the disk. It is the failure that looks like nothing is wrong
until the day it matters.
