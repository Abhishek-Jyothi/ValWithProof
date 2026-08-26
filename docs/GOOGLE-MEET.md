# Google Meet — setup, in the order it fails in

Instant meetings create a **real Google Meet room per session**, through the
official API, under **one Google account** that you connect once.

Mentors connect nothing. That is the whole design: "available now" only works
if a founder can start a session with a mentor who has never been through a
consent screen, so the platform owns the account and mentors own their time.

Scheduled bookings are unaffected and still run on the mentor's own pasted Meet
link (mentor portal → **Session setup**). If you never do any of the below, the
product keeps working exactly that way — instant sessions just fall back to the
mentor's own link, and refuse for a mentor who has not set one.

---

## The five minutes in Google Cloud

1. **A project** — [console.cloud.google.com](https://console.cloud.google.com/projectcreate).
   Any name.

2. **Enable both APIs.** Both, not one. The second is the fallback that makes
   this work on a personal Gmail account:

   - [Google Meet API](https://console.cloud.google.com/apis/library/meet.googleapis.com)
   - [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)

3. **OAuth consent screen** — *APIs & Services → OAuth consent screen*.

   - User type: **External** (unless you have Workspace, in which case Internal
     is simpler and skips the test-user step).
   - App name, your email, done.
   - **Scopes:** add `.../auth/meetings.space.created` and
     `.../auth/calendar.events`. Both are *sensitive*. You will see a warning
     about verification — it does not apply here, see [below](#about-that-verification-warning).
   - **Test users:** add the Google account you are going to connect. Skipping
     this is the most common reason the connect flow fails.

4. **Credentials** — *APIs & Services → Credentials → Create credentials →
   OAuth client ID → Web application*.

   Under **Authorised redirect URIs**, add this exact string:

   ```
   https://your-domain/api/google/callback
   ```

   Exact. Not a trailing slash more or less, `https` not `http`, the domain
   you actually serve from. A mismatch here produces `redirect_uri_mismatch`,
   which reads like a Google problem and is this one.

   For local development add `http://localhost:8080/api/google/callback` too.

5. Copy the **client ID** and **client secret**.

## The three variables

```
GOOGLE_CLIENT_ID=1234-abcd.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
GOOGLE_REDIRECT_URI=https://your-domain/api/google/callback
```

`GOOGLE_REDIRECT_URI` can be omitted if `PUBLIC_URL` is set — it defaults to
`${PUBLIC_URL}/api/google/callback`. All three are read server-side only.
Nothing in `shell/` or `features/` imports the config module, and no route can
return the secret.

Restart the gateway.

## Connect the account

Sign in at `/admin`. A **Instant meetings · Google Meet** card is at the top of
the console. Press **Connect a Google account**, consent, and you land back on
a page that names the account you just connected.

Then press **Run preflight check**. It creates one real, empty room and tells
you which API answered. That is the step that actually proves this works —
everything before it proves only that you typed things correctly.

From a terminal, the same check:

```
npm run google:doctor
```

---

## About that verification warning

Google will warn that sensitive scopes need app verification before you can
release to the public. That review is for apps asking **the public** to consent.

This app asks exactly one person to consent: you, once, to your own account.
An unverified project supports up to 100 test users, and you need one. Add
yourself under *Test users* and you are done.

**One thing to change anyway:** while the consent screen is in **Testing**,
Google expires refresh tokens after **seven days**. You will connect, it will
work, and a week later instant meetings will start failing with
`RECONNECT_REQUIRED`. Press **Publish app** on the consent screen — it stays
unverified, nothing goes to review, and tokens stop expiring.

## Personal Gmail vs Workspace

The Meet REST API is documented as a Google Workspace API, and Google's docs do
not state whether a consumer account may call `spaces.create`. Rather than
guess, the product tries it and falls back to creating the room via a Calendar
event with `conferenceData` attached — which produces a genuine
`meet.google.com` room and is known to work on ordinary accounts.

Whichever answers first is remembered, so the choice is made once rather than
on every meeting. The preflight check tells you which one you are on. Force it
with `VWP_MEET_PROVIDER=meet` or `VWP_MEET_PROVIDER=calendar`.

## Access

Rooms are created with `accessType: OPEN` — anyone holding the link joins
without knocking.

That is deliberate. The room belongs to a platform account that will never be
sitting in it, so requiring admission would begin every session with two people
waiting to be let in by somebody who is not coming. The security boundary is
the URL, and the URL is only handed out by `POST /api/meetings/:id/join`, which
checks that the caller is the founder or the mentor on that record.

## Where the secrets live

| Secret | Where | Reachable from a browser |
|---|---|---|
| `GOOGLE_CLIENT_SECRET` | environment, server process | no |
| refresh token | `VWP_DATA_DIR/google_oauth.json` | no |
| access token | server memory, ~1 hour | no |

Treat `VWP_DATA_DIR` as secret material — it already holds password hashes and
session tokens, so this adds to that inventory rather than changing it. Mount
it as a volume with restrictive permissions and keep it out of backups that
travel.

`/api/google/status` is the only route that reports on any of this, and it
returns the connected account's email, the provider and the connection date —
never a token. A mentor or founder asking it gets `{ready: true|false}` and
nothing else.

## When it breaks

| What you see | What it is |
|---|---|
| `redirect_uri_mismatch` | The URI in Google Cloud is not byte-identical to `GOOGLE_REDIRECT_URI`. |
| `RECONNECT_REQUIRED` after ~7 days | Consent screen still in Testing. Publish it. |
| `access_denied` at consent | Your account is not on the Test users list. |
| preflight: `FORBIDDEN` on both providers | One or both APIs not enabled on the project. |
| Founders see "not switched on for this deploy" | No account connected. Admin console → Connect. |
| Everyone lands in the same room | Google failed and the product fell back to the mentor's own link. Check the log for `falling back to`. |

## Commands

```
npm start                 # run the gateway
npm run google:doctor     # prove Google works, with your credentials
npm run test:meet         # prove one founder + one mentor = one room
npm run test:money        # payments, credits, refunds
```
