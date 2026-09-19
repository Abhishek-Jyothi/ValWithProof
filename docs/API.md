# API reference

Every HTTP route in the product. Gateway routes first, then each engine.

**Authentication** is a session cookie. Sign in through one of the auth routes
below; the response sets an `HttpOnly` cookie and every subsequent request
carries it. There is no bearer token, no API key and no per-request JWT. See
[AUTH.md](AUTH.md).

**Auth column** — `—` public · `session` any signed-in role · `founder`,
`mentor`, `investor`, `admin` that role only · `owner` the record's owner ·
`internal` the `VWP_INTERNAL_TOKEN` shared secret.

**Status codes used with intent:**

| Code | Means, here |
|---|---|
| `401` | No session |
| `402` | There is a price to pay — the body carries the quote and the order |
| `403` | Signed in as the wrong role, or not this record's owner |
| `404` | Unknown — also returned instead of `403` where existence itself is private |
| `409` | The lifecycle does not allow this move |
| `428` | Terms have not been accepted yet |
| `507` | A store limit was hit |

---

## Control

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/healthz` | GET | — | Liveness. Reads nothing, cannot fail. `{ ok, uptimeMs }` |
| `/api/health` | GET | — | Aggregate: `{ status: 'ok'\|'partial', gateway, modules[] }` with each module's services, ports, tails and hints |
| `/api/status` | GET | — | `{ services }` — the supervisor's snapshot |
| `/api/logs/:id` | GET | — | Last 60 lines from one supervised process |
| `/api/modules` | GET | — | The sidebar manifest: id, name, tagline, blurb, origin, path |
| `/api/config` | GET | — | `{ publicUrl, taxonomy, expert: { platformFeePct, feeModel, payoutHoldHours } }` |
| `/go/:module` | GET | — | 302 to the module's URL, unframed, carrying the idea |

`/healthz` is the platform probe: `/api/health` reads a lot to run every few
seconds and goes `partial` whenever an engine is legitimately not deployed.

---

## Authentication and accounts

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/auth/me` | GET | — | The current session's role, or `null` |
| `/api/auth/logout` | POST | session | End the session, clear the cookie |
| `/api/auth/founder/register` | POST | — | Create a founder account and sign in |
| `/api/auth/founder/login` | POST | — | Sign in |
| `/api/auth/mentor/register` | POST | — | Apply, create a credential, sign in (status `pending`) |
| `/api/auth/mentor/login` | POST | — | Sign in |
| `/api/auth/investor/register` | POST | — | Apply (status `pending`) |
| `/api/auth/investor/login` | POST | — | Sign in |
| `/api/auth/admin/login` | POST | — | Username + password |
| `/api/auth/forgot` | POST | — | Issue a reset token and deliver it |
| `/api/auth/reset` | GET | — | Check a reset token is live |
| `/api/auth/reset` | POST | — | Consume it and set a new password |
| `/api/auth/supabase/config` | GET | — | Project URL, anon key, and which providers to render |
| `/api/auth/supabase` | POST | — | Trade a Supabase access token for a session cookie |

Login routes are throttled per client IP, and a failed attempt burns constant
time so a missing account and a wrong password take the same wall-clock time.

### Founder profile

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/founder/profile` | GET | founder | Own profile |
| `/api/founder/profile` | PATCH / PUT / POST | founder | Update. `meetLink` is the founder's own Meet room — validated and stored as `''` if it is not a Google Meet address, and never in `publicProfile` |
| `/api/founders/:id` | GET | session | A founder's profile, as claims |

Nothing in a founder profile is verified, and none of it is allowed to matter to
money or to permissions. `verified` does not appear in `gateway/founders.js` at
all.

---

## Ideas and offers

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/idea` | GET | — | The founder's current idea (or the shared fallback when signed out) |
| `/api/idea` | POST | founder | Write it |
| `/api/ideas` | GET | founder | Every idea this founder has written |
| `/api/ideas/browse` | GET | mentor | Ideas whose founders have opened them |
| `/api/ideas/:id` | PATCH | owner | Edit, or flip `open` — the whole privacy model |
| `/api/ideas/:id` | DELETE | owner | Remove |
| `/api/ideas/:id/view` | POST | mentor | Record a read — counted once per mentor, not per page load |
| `/api/ideas/:id/work` | POST | owner | Make an older idea the one being worked on — touches `updatedAt`, which is what `currentFor()` reads |
| `/api/ideas/:id/offer` | POST | mentor | "I would like to talk about this" |
| `/api/offers` | GET | session | Offers made to me / by me |
| `/api/offers/:id/accept` | POST | founder | Accept — opens a thread |
| `/api/offers/:id/decline` | POST | founder | Decline |
| `/api/offers/:id/withdraw` | POST | mentor | Withdraw |

`open` is `false` on every idea until the founder turns it on **for that idea**.
Consent is per idea, not per account.

Each row in `/api/ideas` also carries `ran` — how many of the three runnable
steps have been run over that idea, so the history can be compared at a glance.

### What a mentor sees of the validation

`/api/ideas/browse` and `/api/ideas/:id/view` carry two more fields, and they
follow the idea **text** exactly — which is the rule the whole disclosure model
rests on.

| Field | Before the per-idea signature | After it |
|---|---|---|
| `text` | `''`, `locked: true` | the idea |
| `ran` | the number of steps run (0–3) | the same |
| `proof` | `null` | the score, prototype and API summaries |

`ran` is a count and carries nothing about the idea, which is what makes it
safe to show on a locked card: it is how a mentor decides which of sixty cards
is worth opening.

`proof` is redacted by `proofForMentor()` in `gateway/server.js`. Two things
never cross, even after the signature: a **stale** result — it is an answer
about words the mentor is not reading — and the report's `pdfUrl` /
`reportId`, which are handles on the Reports engine's cache and are not scoped
to a mentor.

---

## The validation journey

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/journey` | GET | founder | The five steps over one idea, what each found, and the next thing worth doing |
| `/api/journey/run` | POST | founder | Run some or all of the three runnable steps, in the background |

Both take an optional `?idea=<id>`; without it the founder's current idea is
used. An idea that is not the caller's answers **404**, not 403 — an idea id is
short and a journey carries the idea's results.

`POST` takes `{ "steps": ["score"] }` or an empty body for all three. It
returns **immediately** with the steps marked `running` and the gateway calls
the engines behind it; the shell polls `GET` until nothing is running. Steps
whose engine this image does not ship are dropped from the run rather than
started and failed.

### The five steps

| Step | Run or derived | Engine | Where the answer comes from |
|---|---|---|---|
| `score` | run | `reports-api` | `POST /api/validate` — total, band, confidence, comparables, risks, next steps, PDF path |
| `prototype` | run | `prototypes` | `POST /api/prototype` — screens, flows, template, theme |
| `apis` | run | `apis-server` | `POST /api/recommend` — capabilities, picks, monthly estimate |
| `mentor` | derived | — | Bookings owned by this founder (`money/ownership.js`) |
| `pitch` | derived | — | `security.filterPitches()` over the Experts engine's pitches |

A run step's answer is **summarised** and kept in the `journeys` collection.
A derived step is read live from the record that owns it and nothing about it
is stored here — a second copy of a fact that lives elsewhere is a second copy
that can disagree with it.

### Statuses

`todo` · `running` · `done` · `stale` · `off` · `unavailable` · `failed`

`stale` means the idea has been edited since the step ran. Nothing is
recomputed silently: the old answer stays readable and the founder is asked.
`off` means the engine is not in this deployment — the card offers no button,
because an action that can only fail is worse than an honest absence.

---

## Mentors

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/mentors` | GET | admin | Every application, with lock state |
| `/api/mentors` | POST | admin | Add one by hand |
| `/api/mentors/:id` | PATCH / POST | admin, or owner | Admin: anything (including `status`). Owner: their own profile fields only |
| `/api/mentor/contacts` | GET | mentor | Founders this mentor has a booking or an open thread with |
| `/api/mentor/presence` | POST | mentor | Console heartbeat. `{ leaving?: boolean }`. Arms `availableUntil` for 4 min (`VWP_PRESENCE_WINDOW_MS`) |
| `/api/mentor/id-document` | POST | mentor | Attach a government ID for review, by file id |
| `/api/mentor/id-document` | DELETE | mentor | Remove it |

A mentor's status is `pending` \| `active` \| `rejected`. Instant availability
is presence-backed: the console beats while its tab is open and clears on
leave. A `meetLink` (and the signed NDA) is required before instant can arm.
`instantOff` is kept on the record but no longer read — its console switch was
removed.

Uploading a **new** ID document revokes the previous verification tick — an
administrator verified a specific document, and a tick that outlives its
evidence is worse than no tick. The document is readable only by the mentor who
uploaded it and by an administrator.

---

## Meetings

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/meetings` | GET | session | Meetings. A mentor sees their own |
| `/api/meetings` | POST | — | Create or upsert. Capped; `507` past the cap |
| `/api/meetings/:id` | GET | — | One meeting (the id is the key) |
| `/api/meetings/:id` | PATCH / POST | — | Update |
| `/api/meetings/:id/join` | POST | session | Join — records presence, flips `scheduled` → `live` |
| `/api/meetings/:id/end` | POST | participant | End — flips to `done`, `403` for a non-participant |
| `/api/meetings/:id/chat` | POST | — | Append a message |
| `/api/meetings/:id/files` | POST | — | Attach a file |
| `/api/meetings/instant` | POST | founder | Start an instant meeting (same handler as `/api/instant/request`) |
| `/api/meetings/my-active` | GET | session | The room I am already in, if any |
| `/api/admin/meetings` | GET | admin | Every meeting |

Statuses: `scheduled` \| `live` \| `done` \| `cancelled`.

**Once a meeting is over the video link comes off the record.** `publicMeeting`
blanks `googleMeetUrl`, `meetLink` and `joinUrl` rather than leaving a door into
a room that may have two other people in it. Everything else — chat, files,
notes, recommendations — stays, because that is the point of keeping the record.
A confirmed slot is treated as spent 45 minutes (`SLOT_GRACE_MS`) after its
scheduled end, so an overrunning session is never cut off.

---

## Instant meetings

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/instant/request` | POST | founder | Ask a mentor for a meeting now. Body: `mentorId`, `goal`, `sessionMins`. Rings for a fixed **2 minutes** — there is no window to choose here, and a `confirmMins` from an older app is ignored, not refused. **Payment happens here** — except inside a booked slot of theirs, which is already paid for. An open request between the pair is replayed before any payment |
| `/api/instant/ready` | GET | founder | May I ask this mentor right now, and why: `present`, `booked_slot`, or the blocker |
| `/api/instant/invite` | POST | — | **410 `gone`** — mentors no longer ring founders |
| `/api/instant/inbox` | GET | session | Requests I must act on — for a mentor, waiting **and** confirmed-not-started |
| `/api/instant/mine` | GET | session | Requests I made (founders never see the room link before the start) |
| `/api/instant/state` | GET | session | Both, plus expiry state |
| `/api/instant/:id/confirm` | POST | mentor | Confirm inside the 2-minute ring, saying **when**: body `startMins` — **2, 5 or 10** (default 5; anything else → `400 bad_start_window`, and the request stays pending). Signs the NDA for the room. Returns `phase: 'confirmed'`, `request.startMins`, `startBy`, `meetingId: null`. (`/accept` is the same action) |
| `/api/instant/:id/decline` | POST | mentor | Decline — refunds automatically |
| `/api/instant/:id/start` | POST | mentor | Start a confirmed meeting: builds the room, marks the booking scheduled, tells the founder (Join). `409 not_confirmed` before a confirm; `409 too_late` past `startBy` (refunds). Idempotent |
| `/api/instant/:id/withdraw` | POST | mentor | Back out of a confirmed meeting that has not started — refunds |
| `/api/instant/:id/cancel` | POST | founder | Withdraw while waiting **or** confirmed — refunds automatically |

A request moves `waiting → confirmed → started` on two clocks: a fixed
two-minute ring to answer, then the window the **mentor** named on the confirm
(`startMins`) to actually start. Running out of either expires the request and
refunds it. `startMins` rides on every founder-facing response and
`instant-update` event, because it is the number the founder's card counts
down. The founder is not given the room link — in responses, events or
`/api/meetings` — until the mentor has started the meeting.

---

## Bookings

The Experts engine owns the booking record; the gateway owns who may move it
and what the money does. Founders and mentors have separate routes because the
decisions are not symmetrical.

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/mentor/bookings` | GET | mentor | This mentor's bookings |
| `/api/mentor/bookings/:id/confirm` | POST | mentor | Accept a requested slot |
| `/api/mentor/bookings/:id/reschedule` | POST | mentor | Propose another time |
| `/api/mentor/bookings/:id/decline` | POST | mentor | Refuse — refunds |
| `/api/mentor/bookings/:id/cancel` | POST | mentor | Cancel — refunds per policy |
| `/api/mentor/bookings/:id/complete` | POST | mentor | Mark delivered — starts the payout clock |
| `/api/founder/bookings/:id/accept-proposal` | POST | owner | Accept the time the mentor proposed |
| `/api/founder/bookings/:id/reject-proposal` | POST | owner | Reject it — refunds |
| `/api/founder/bookings/:id/withdraw` | POST | owner | Withdraw a pending request — refunds |

A mentor cancelling a `pending` or `rescheduled` booking is treated as a
**decline**, which refunds in full — the session was never agreed.

---

## Threads and support

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/threads` | GET | session | My threads |
| `/api/threads` | POST | founder, mentor | Open one (one thread per pair of people) |
| `/api/threads/:id` | GET | participant | Read |
| `/api/threads/:id/messages` | POST | participant | Send |
| `/api/threads/:id/read` | POST | participant | Mark read |
| `/api/support` | GET | session | My tickets (admin: the queue plus counts) |
| `/api/support` | POST | session, not admin | Open a ticket |
| `/api/support/:id` | GET | owner, admin | Read |
| `/api/support/:id/reply` | POST | owner, admin | Reply |
| `/api/support/:id/status` | POST | admin | `open` \| `pending` \| `resolved` |
| `/api/support/:id/read` | POST | owner, admin | Mark read |

A ticket carries a short human handle (`VWP-4K2P`) alongside its id, because
"quote ticket `f_m3x8s9d2a1b4`" is not something anyone says out loud.

---

## Files

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/files` | POST | session | Upload. Allowlisted types, magic-byte checked, 25 MB ceiling |
| `/api/files/:id` | GET | permitted | Download |

Bytes live at `data/uploads/<id>` with an index at `data/uploads/_index.json`;
the record keeps only `{ id, name, type, size }`. Reading a thread costs the
same whether or not somebody sent a 20 MB deck. Permission is checked per file
against the meeting, thread or ticket it belongs to — holding the id is not
enough.

---

## Notifications and the live stream

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/notifications` | GET | session | The durable per-person feed. `?since=`, `?limit=` |
| `/api/notifications/read` | POST | session | Mark one or all read |
| `/api/live` | GET | session | Server-Sent Events |

`/api/live` sets `x-accel-buffering: no` (nginx and friends otherwise turn a
live stream into a batch) and `retry: 3000`. First frame is
`event: ready, data: { role }`.

**Events published:** `notification`, `booking-update`, `availability`,
`presence`, `walk-in`, `meeting-ended`, `instant-request`, `instant-update`,
`instant-invite` (legacy), `instant-cancelled`, `thread-open`, `thread-message`,
`support-ticket`, `support-message`, `support-status`, `idea-offer`,
`idea-offer-answer`, `intro-request`, `intro-answer`, `intro-message`.

Every event is addressed: the publisher takes a predicate over connected
clients, so a mentor's stream never carries another mentor's rows.

The feed is **stored**, not a fan-out over the socket. A live event reaches
whoever happens to be connected; a person who was at lunch is told nothing, and
"you had to be watching" is not a notification system.

---

## Investors and introductions

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/investors/me` | GET / PATCH | investor | Own record |
| `/api/investors` | GET | admin, founder, investor | Admin: all. Others: the active ones |
| `/api/investors/:id` | PATCH / DELETE | admin | Verify, edit, remove |
| `/api/investors/founders` | GET | investor (active) | Founders who have registered a pitch |
| `/api/intros` | GET | admin, investor, founder | Introduction records for me |
| `/api/intros` | POST | investor (active) | Request an introduction |
| `/api/intros/:id/accept` | POST | founder | Accept — contact details are released |
| `/api/intros/:id/decline` | POST | founder | Decline |
| `/api/intros/:id/withdraw` | POST | investor | Withdraw |
| `/api/intros/:id/read` | POST | either | Mark read |
| `/api/intros/:id/messages` | POST | either | Message |

A founder's contact details stay hidden until they accept.

---

## Terms

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/terms?role=founder\|mentor` | GET | — | The current document and its version |
| `/api/terms/status` | GET | session | Whether this account has accepted the current version |
| `/api/terms/accept` | POST | session | Record acceptance of a named version |
| `/terms` | GET | — | The published page — self-contained HTML, no JavaScript |
| `/privacy` | GET | — | Same |

What is stored is **the version the person saw**, not a boolean. Publishing a
change bumps the version string; everyone is asked again and the old
acceptances stay on file saying what they were. A founder's acceptance is
recorded twice — once on the account, once stamped onto the booking at payment —
because a refund dispute asks what they agreed to *when they paid for this
session*, and the account-level record cannot answer that after a version bump.

---

## Money

Handled by `gateway/money/routes.js`, mounted before the static handler.

### Expert sessions

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/expert/quote?mentorId=` | GET | founder | The split, computed server-side |
| `/api/expert/access` | GET | founder | Whether this founder already has a paid session with a mentor |
| `/api/expert/bookings` | GET | founder | This founder's bookings |
| `/api/expert/book` | POST | founder | Create a booking and a payment order |
| `/api/expert/:id/pay` | POST | owner | Resume — hands back the *existing* order, never a second one |
| `/api/expert/:id/abandon` | POST | owner | Give up on an unpaid booking |
| `/api/expert/:id/complete` | POST | mentor, admin | Delivered — starts the payout clock |
| `/api/expert/:id/settle` | POST | mentor, admin | Alias of `complete` |
| `/api/expert/:id/cancel` | POST | founder, mentor, admin | Cancel, refunded per policy |
| `/api/expert/:id/refund` | POST | admin | Refund out of policy |
| `/api/expert/:id/payout` | POST | admin | Release the mentor's share |
| `/api/expert/:id/reverse-payout` | POST | admin | Take back a settled payout |
| `/api/expert/:id/reconcile` | POST | admin | Ask Razorpay what really happened |

One booking has **one order**, however many times the founder comes back to it.
Razorpay treats an order as the thing being paid for, so a second order against
the same booking is a second thing a founder can accidentally pay for.

`POST /api/expert/book` returns `428 terms_not_accepted` if the founder has not
accepted the current Founder Terms. That is enforced on the server, not by the
checkbox — a checkbox is a courtesy to whoever reads it, not a control.

### Payments

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/payments/pending` | GET | founder | What this founder started and did not finish |
| `/api/payments/setup` | GET | admin | Whether the provider is configured, and how |
| `/api/payments/webhook` | POST | signature | Signed, de-duplicated, idempotent |
| `/api/payments/confirm` | POST | founder | The browser's hint — verified upstream before anything is settled |
| `/api/payments/reconcile` | POST | founder, admin | Recover a payment whose webhook never arrived |

### Payouts

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/payout/setup` | GET | mentor | Earnings, the payout mode, the deadline per session, and where the money is going |
| `/api/payout/setup` | PUT / POST | mentor | Save payout details. Under `manual` a **UPI id is required** and a bank method is refused |
| `/api/payouts/due` | GET | admin | The queue: who is owed, how much, the UPI id, the deadline, and whether it is overdue |
| `/api/expert/:id/payout` | POST | admin | Record a hand transfer — `{ manual: true, reference }`, and the reference is **required** under `manual` |
| `/api/payout/account` | GET | mentor | The Razorpay linked account, as far as it is safe to show |
| `/api/payout/account` | POST / PUT | mentor | Create or update it. Refuses with `manual_payouts` unless `VWP_PAYOUT_MODE=route` |
| `/api/payout/account/refresh` | POST | mentor | Re-read the provider's view |

Bank account numbers are **not stored**. Under `manual` the destination is a UPI
id, which is an address rather than a credential; under `route` the settlement
account number is posted to Razorpay and falls out of scope, and what is kept is
the linked-account id, the Route product id, the onboarding state, whatever
Razorpay says is outstanding, the last four digits and the name.

### Administration

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/admin/pricing` | GET | admin | The live price list |
| `/api/admin/pricing` | PATCH / POST | admin | Change it — no deploy, next request |
| `/api/admin/founders` | GET | admin | Founders with their money |
| `/api/admin/ledger` | GET | admin | Payments, payouts and refunds |
| `/api/admin/ledger/audit` | GET | admin | The audit trail |
| `/api/admin/money` | GET | admin | Bookings and revenue |

Only the keys in `ADMIN_EDITABLE` can be written through the overlay, so an
admin endpoint cannot be talked into redefining something that is not a price.

---

## The administrator's console

Four read-only routes, in `gateway/admin.js`. Read-only on purpose:
everything that CHANGES something already has a route of its own, written
next to the rule it enforces.

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/admin/overview` | GET | admin | The front page — what is waiting, rolling 24h/7d/30d windows, all-time totals, and the last 20 audit entries |
| `/api/admin/system` | GET | admin | Engines from the supervisor, which store is live and whether it survives a restart, validation counts, and recent warnings and errors |
| `/api/admin/founders/:id/record` | GET | admin | One founder: account, profile, ideas, bookings, rooms, thread and ticket counts, money, activity |
| `/api/admin/mentors/:id/record` | GET | admin | One mentor: registry row, verification, sessions, earnings, every NDA scope they have signed, reports against them, activity |

An id that does not exist answers **404**, not 403.

### What an operator may read of an idea

The consent rule in `ideas.js` is per idea and its default is no. **An
administrator is not an exception to it.**

| | Idea the founder opened | Idea they have not |
|---|---|---|
| `title` | the first line | `null` |
| `text` | the idea | `null` |
| `chars`, `createdAt`, `views`, `ran` | yes | yes |
| score `total`, `band`, `confidence`, `comparables` | yes | yes |
| score `recommendation`, `risks`; prototype `template` | yes | `null` / `[]` |

A number and a band say how the market reads an idea. A recommendation, a
risk sentence and a template name are prose *about that specific idea* and go
with the text. An operator who genuinely needs a private idea has the founder
in front of them and can ask.

`/api/admin/system` carries no idea text at any level — it is counts only.

---

## Accounts administration

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/admin/accounts` | GET | admin | Mentors, founders and investors with lock state |
| `/api/admin/accounts/:kind` | POST | admin | Add a profile (`mentor` \| `founder` \| `investor`) |
| `/api/admin/accounts/:kind/:id/lock` | POST | admin | Lock. Body `{ reason }` |
| `/api/admin/accounts/:kind/:id/unlock` | POST | admin | Unlock |
| `/api/admin/founders/:id` | DELETE | admin | Remove a founder |

Locking drops every live session for that account, and `getSession` re-checks
the lock on the way in — so a session restored from a backup taken before the
lock is still refused.

---

## Google Meet

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/google/status` | GET | session | Admin: full status. Others: `{ ready }` only |
| `/api/google/connect` | GET | admin | 302 to Google's consent screen, with a state nonce |
| `/api/google/callback` | GET | — | Google returns here; answers with an HTML page |
| `/api/google/disconnect` | POST | admin | Forget the account |
| `/api/google/preflight` | POST | admin | Create one throwaway room and report which API answered |

The client secret never leaves the process and the refresh token never leaves
`DATA_DIR`. `status()` is deliberately incapable of returning either, so there
is no accident available.

---

## Engine routes

Reached through the proxy. See [ENGINES.md](ENGINES.md) for what each does.

| Engine | Prefix | Documented at |
|---|---|---|
| Reports | `/f/reports-api`, `/api/report` | [ENGINES.md#reports](ENGINES.md#reports--validate-your-startup-idea) |
| Prototypes | `/f/prototypes` | [ENGINES.md#prototypes](ENGINES.md#prototypes--turn-your-idea-into-screens) |
| APIs | `/f/apis-api` | [ENGINES.md#apis](ENGINES.md#apis--find-the-apis-you-need) |
| Experts | `/f/experts` | [ENGINES.md#experts](ENGINES.md#experts--ask-people-who-have-done-it) |

Three Experts paths behave differently through the proxy than they do
standalone:

- `POST /f/experts/api/bookings` — metered. A paid mentor answers `402` with a
  quote, an order and a 15-minute slot hold.
- `POST /f/experts/api/bookings/:id/{confirm,complete,cancel,reschedule,decline}`
  — refused for founders; use the `/api/founder/bookings/…` routes.
- `GET /f/experts/api/mentors/:id` and the scoped read set — filtered to the
  caller.
