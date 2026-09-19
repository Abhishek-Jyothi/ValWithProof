# Meetings

Two ways a founder and a mentor end up in a room together: a **booking**, which
is scheduled ahead, and an **instant meeting**, which is a handshake that
happens now. Both end in the same meeting room, and both are settled by the same
attendance rules.

---

## Booking a session

The Experts engine owns the booking record; the gateway owns who may move it and
what the money does.

```
founder writes a brief
        ↓
Python pipeline ranks verified mentors        (features/experts/pipeline)
        ↓
founder offers up to 3 time slots             (RULES.maxTimeOptions = 3)
        ↓
POST /f/experts/api/bookings  ──►  metered by the gateway
        │                          free mentor:  through
        │                          paid mentor:  402 + quote + order + slot hold
        ↓
founder pays                                   Razorpay Checkout
        ↓
booking exists, status = pending, owner recorded
        ↓
mentor answers
```

**The founder pays before the mentor accepts, and payment never auto-confirms a
meeting.** The mentor accepts the requested slot or assigns another. A booking
is never marked confirmed unless payment succeeded, and the selected slot is
reserved while the booking is pending so it cannot be double-booked.

### Statuses

```
pending  →  confirmed          the mentor took a slot
         →  rescheduled        the mentor proposed a different time
         →  declined           the mentor refused          → refund
         →  cancelled          either side pulled out      → refund per policy
confirmed → done               delivered
```

### Who may do what

| Move | Who | Route |
|---|---|---|
| Accept a requested slot | mentor | `POST /api/mentor/bookings/:id/confirm` |
| Propose another time | mentor | `…/reschedule` |
| Decline | mentor | `…/decline` — refunds in full |
| Cancel | mentor | `…/cancel` — a `pending` or `rescheduled` cancel is treated as a **decline** and refunds in full, because the session was never agreed |
| Mark delivered | mentor | `…/complete` — asks for judgement, does not supply it |
| Accept the proposed time | founder | `POST /api/founder/bookings/:id/accept-proposal` |
| Reject the proposed time | founder | `…/reject-proposal` — refunds |
| Withdraw a pending request | founder | `…/withdraw` — refunds |

The corresponding Experts-engine routes
(`POST /f/experts/api/bookings/:id/{confirm,complete,cancel,reschedule,decline}`)
are **refused for founders** at the proxy. These are the mentor's decisions, and
a founder reaching them directly would be confirming their own booking.

---

## Instant meetings

`gateway/instant.js`. A founder used to walk straight into a mentor's room and
hope: the mentor got an alert, but the founder had already committed — sitting
in a video call with a stranger who might be mid-sentence in another one. Nobody
had agreed to anything.

This is the handshake that was missing, in three steps:

```
REQUEST   founder asks — pays now. Rings for a fixed 2 min
   │
CONFIRM   mentor answers inside those 2 min, and the answer carries WHEN:
   │      "I can start in 2 / 5 / 10 min" (or declines)
   │      → confirming signs the NDA for this founder's room
   │      → founder sees "Confirmed — <mentor> said they can start in N min"
   │
START     mentor presses Start meeting → the room is built, their Meet opens
   │      → only now does the founder get a Join meeting button
JOIN      founder joins by their own click
```

Which end chooses is the whole design. The founder used to pick how long the
mentor had to confirm, which asked them to guess at somebody else's next ten
minutes. The mentor picks how soon they can start, which is the one thing only
they know — and it is the number the founder's screen then counts down.

| Phase (`phaseOf`) | Row state | Founder sees | Mentor sees |
|---|---|---|---|
| `waiting` | `status: pending` | "Waiting for an answer…", ring clock, Cancel | 2 / 5 / 10 picker, Confirm · start in N min / Decline, ring clock |
| `confirmed` | `status: accepted`, `startedAt: null` | "Confirmed — X said they can start in N min", start clock, Cancel | Start meeting / Can't make it, start clock |
| `started` | `status: accepted`, `startedAt` set | Join meeting | — (they are in the room) |
| `declined` / `expired` / `cancelled` | — | a sentence and a refund | the row goes |

### The two clocks

- **`expiresAt` — the answer deadline.** `createdAt + RING_MS`, a fixed **2
  minutes**, chosen by nobody. It is short because this is a phone call: a
  founder who has paid and is watching a spinner has given up long before a
  longer window would have run out. A `confirmMins` still arriving from an
  older founder app is ignored rather than refused.
- **`startBy` — the start deadline.** Set on confirm: `confirmedAt +` the
  window the **mentor** named — `startMins`, one of **2, 5 or 10**
  (`START_WINDOWS`). `POST /api/instant/:id/confirm` refuses anything else with
  `400 bad_start_window` and leaves the request pending; a confirm that sends
  nothing gets **5** (`DEFAULT_START_MINS`), so an older console keeps working.
  `startMinsOf(row)` is the one place that answers "which window is this row
  on", falling back to a pre-change row's `confirmMins`, because three screens
  print that number and they have to print the same one. A mentor who confirms
  and never starts is treated exactly like one who never answered — `expired`
  with `endReason: 'not_started'`, refunded, both sides told.

Both are enforced on read (`sweep()` via `expireInstant()`), on every
`start`, and by a 30-second background sweep so a refund does not wait for
somebody to look.

### The room link is withheld until the start

The request row carries the mentor's Meet link from the moment it is made (the
mentor's side needs it). The **founder** is not given it until `startedAt` is
set: `hideRoomUntilStarted()` strips it from every founder-facing response and
event, `publicRequest()` leaves `googleMeetUrl` empty, and
`POST /api/meetings` refuses (`409 not_started`) to create a room whose id an
instant request has reserved. The meeting record itself is built by
`openInstantRoom()` on **start**, not on confirm — which is also when the paid
booking is marked scheduled.

### Payment happens at request time

The cost of paying first is a refund when the answer is no, and that is
automatic: a declined, cancelled, withdrawn or unanswered request — or a
confirmed one that is never started — releases the money without anybody
asking (`refundInstant()`, `fullRefund: true`).

### The ways out

| Who | When | Route | Result |
|---|---|---|---|
| Mentor | waiting | `POST /api/instant/:id/decline` | `declined`, refunded |
| Founder | waiting **or confirmed** | `POST /api/instant/:id/cancel` | `cancelled`, refunded, mentor console told |
| Mentor | confirmed | `POST /api/instant/:id/withdraw` | `cancelled` (`endReason: withdrawn`), refunded, founder told |
| Nobody | window runs out | — | `expired` (`unanswered` or `not_started`), refunded |
| Admin | suspends the mentor | — | `instant.close()`: declined / cancelled (`suspended`), refunded |

### One direction only

Mentors no longer ring founders. The mentor console's **"Founders can ring you
now"** card is gone — with its on/off switch, its "open a room and send a link"
and its "Start an instant meeting with someone" — and
`POST /api/instant/invite` answers **410 `gone`**. Rows a mentor sent before
the change still resolve: for `initiator: 'mentor'` a founder's yes is the
start (the old three-minute, one-step handshake).

The founder's half of the ask — the confirm-window choice, the 402 paywall,
the 409/503 sentences, the already-in-a-meeting replay and the outgoing card
that follows the request through confirm and start — lives in
`features/experts/public/js/call.js` (`ringMentor()`, `followOutgoing()`) and
`ring.js`. Browse's "⚡ Start now" and Match's "View & start" open the mentor's
profile with Instant already selected, so the window is always chosen by the
founder.

### Duplicate prevention, both halves

The request store dedupes on an *open* request — one waiting or confirmed ask
per founder–mentor pair, which covers the double-click and the refresh. The
route checks for it (`instant.openBetween()`) **before** the ticket store, so a
second press never shows a payment sheet to somebody who has already paid.
That stops covering the moment the meeting starts: the request is no longer
open, so the next press would book a second room while the first is running.

`activeMeetingBetween()` is the second half. Asking again is not a new
intention — the founder pressed the button because they wanted to be in a
meeting with this mentor, and they already are, so the answer is the room they
are already in. **Checked before any payment is claimed**, because charging
twice for one conversation is the version of this bug that costs somebody money.

---

## Presence and availability

A mentor's instant availability is **presence-backed**, not a switch they forget
to turn off.

- The mentor console beats on `POST /api/mentor/presence` while its tab is open.
- Each beat arms `availableUntil` for **4 minutes**
  (`VWP_PRESENCE_WINDOW_MS`, floor 60 s).
- Leaving the page sends `{ leaving: true }`, which clears it.
- The write only happens when a founder could tell the difference — coming on,
  going off, or a window burned past half. Everything else is the same board.

What stops a beat from arming it:

- A missing `meetLink` — instant cannot arm without somewhere to meet.
- A mentor who is not `active`, or has not signed the Mentor Confidentiality
  Agreement.

`instantOff` is **no longer read**. Its console switch went with the "Founders
can ring you now" card, and a flag nobody can see must not keep a mentor off the
board; every request is theirs to confirm or decline anyway.

`instantBlocker(m)` is the single place that decides, and its answer is what the
console renders.

### The booked slot overrides presence

Presence is the right rule for a stranger deciding whether to interrupt somebody.
It is the wrong rule for two people who have already agreed to meet: during a
session they booked and paid for, "are they at their desk" is not the question
anybody is asking.

So `bookedSlotNow(founderId, mentorId)` in `gateway/server.js` opens the instant
path for that pair, and for nobody else, while a **confirmed** booking of theirs
is happening — from 10 minutes before the slot to its length plus the same
45-minute grace window the founder's meeting card already uses. A pending
booking is not an appointment and does not count.

`GET /api/instant/ready?mentorId=` is what the founder's profile page asks, so
the button and the route cannot disagree; `reason` comes back as `present`,
`booked_slot` or the blocker, and the page says a different sentence for each.

**Inside the slot the ring is free and carries no ticket.** That session was paid
for when it was booked and the ticket was spent then (`money/meter.js` consumes
it to let the booking through), so asking the ticket store again would show a
payment sheet for an hour the founder is already sitting in. `priceInr` is 0 on
those requests, which also means there is no second refund path pointed at the
same money — the booking's own outcome rules decide what an unattended session
is worth.

---

## Video

There is **no conference server in this product**. `meet.google.com` refuses to
be framed, so video is a tab of its own.

**Whose room it is: the person who was CALLED is the host.** A Meet room belongs
to whoever created it, and the only person who can admit the other one is its
owner — so the room is always the one belonging to whoever is being asked, not
to whoever holds a particular role:

| Direction | Room |
|---|---|
| A founder books or rings a mentor | the mentor's Meet link |
| A mentor rings a founder they already know | the **founder's** Meet link |

Each side sets their own under **Session setup** — the mentor in their console,
the founder in a section of the founder app (`features/experts/public/js/views/session.js`).
A mentor with no link cannot take sessions at all; a founder with no link cannot
be rung, and the mentor's contact picker greys them out with the reason rather
than letting the ring fail (`canRing` on `GET /api/mentor/contacts`).

Two sources of a room:

1. **A participant's own Meet link**, on their profile. This path always works
   and needs no Google configuration at all.
2. **A room created under one connected Google account**, for instant meetings.
   An administrator connects it once at `/api/google/connect`; the client secret
   never leaves the process and the refresh token never leaves `DATA_DIR`.

`gateway/google/meet.js` has two providers behind one interface:

| Provider | Call |
|---|---|
| `meet` | Meet REST `spaces.create` |
| `calendar` | `POST /calendar/v3/calendars/primary/events?conferenceDataVersion=1` — a calendar event with `conferenceData` attached, and Google creates the room |

The module tries and falls back; `VWP_MEET_PROVIDER` forces one for a deploy
that already knows. Spaces are created with `accessType: OPEN` — anyone holding
the link joins without knocking.

**`npm run google:doctor`** is the only honest way to answer "will this work on
my account". Google's documentation does not state which account types may call
`spaces.create`, so it cannot be looked up — only asked, of Google, with your
credentials. The script checks the chain in the order it fails in real life and
stops at the first broken link rather than reporting six symptoms of one cause.
`POST /api/google/preflight` does the same from the admin console.

Setting all three variables up is five minutes in Google Cloud;
`docs/GOOGLE-MEET.md` is the click-by-click.

---

## The meeting room

`shell/portals/meeting-room.html` — **one document with two roles**, decided by
the session rather than by the path. Both people are in the same meeting; giving
them two codebases to disagree in is how the two views drift apart.

It stays **dark on purpose** while the rest of the product is light: every video
tool is, because a bright frame around a face is what makes the face look wrong.

Alongside the video tab it carries the product's own workspace — chat, files,
notes and recommendations — served by the gateway.

### Statuses

```
scheduled  →  live  →  done
           ↘  cancelled
```

`POST /api/meetings/:id/join` records presence and flips `scheduled` → `live`.
`POST /api/meetings/:id/end` flips to `done`; a non-participant gets `403`.

### The link disappears when the meeting is over

`publicMeeting()` blanks `googleMeetUrl`, `meetLink` and `joinUrl` on a meeting
that has ended, and states `joinUrl: ''` explicitly so a client does not have to
infer the absence. Everything else — the chat, the files, the notes, the
recommendations — stays, because that is the point of keeping the record. What
the founder should not still have is a door into a room that may have two other
people in it by now.

The same rule is applied to bookings on the way through the proxy
(`scrubEndedBooking`), because the Experts engine attaches `meetUrl` to any
booking with a meet code and cannot know when a session ended — the meeting
record lives in the gateway, not there. `ended` is added rather than the row
being hidden.

A confirmed slot is treated as spent **45 minutes** (`SLOT_GRACE_MS`) after its
scheduled end, so an overrunning session is never cut off.

### Arrival announcements

When somebody walks into a room the other side is told, once. A departure is
debounced by `DEPART_GRACE_MS` (default 45 s, `VWP_DEPART_GRACE_MS`) so a
reconnect or a page refresh does not announce a departure and an arrival two
seconds apart.

### Attendance

The presence heartbeat writes an attendance log onto the meeting record:
`firstAt` and accumulated `msPresent`, per role. **Neither participant can post
into it.** It is the only evidence the settlement layer accepts that a session
happened — see [MONEY.md](MONEY.md#settlement).

Meetings written before attendance existed fall back to `presence[role].at`,
treated as "they were here" rather than as a duration, because inventing a
duration from a timestamp would be making up the number that decides a payout.

---

## Notifications

`gateway/notifications.js` — a **durable per-person feed**. Something happens,
`push` writes a row addressed to one person, and that row is three things at
once:

| | |
|---|---|
| the bell | a live event, so an open console rings and animates now |
| the panel | a list they can open later and read what they missed |
| the count | an unread number that survives a reload |

The third is why this is stored rather than a fan-out over the socket. A live
event reaches whoever happens to be connected; a person who was at lunch is told
nothing, and "you had to be watching" is not a notification system.

Before this, each thing that happened told its own audience its own way: an
instant request rang a tone in the mentor console and nowhere else, a confirmed
booking wrote a line into a message thread, a new message bumped a number on a
tab. A founder with the app in a background tab found out about all three by
going and looking.

Rows carry a `dedupeKey`, so the same fact announced twice is one notification.

Both roles have a bell that swings and plays one short two-note tone.

---

## Reminder mail

`gateway/reminders.js`. Three moments in the life of a booking are worth an
email:

| Moment | Sent to | Why |
|---|---|---|
| `requested` | the **mentor** | Until they answer, nothing is happening and only they can make it happen |
| `confirmed` | **both**, each on their own clock | With the video link, the workspace, and a calendar entry they can add in one press |
| `starting` | **both**, `REMINDER_LEAD_MINUTES` (default 15) out | Written for a phone lock screen |

A sweep asks the Experts service for every booking, works out which notice each
is now due, and sends it. What has already gone out is recorded in
`DATA_DIR/reminders_sent.json`, so a restart does not re-send.

**Mail is optional.** `SMTP_HOST` absent means mail is off: every send is a no-op
that says so, and nothing throws. A deploy with no mail configured is a supported
deploy — and the boot banner says which it is, rather than failing silently.

`gateway/mail.js` is an SMTP client written against `node:net` and `node:tls`,
because the gateway has zero dependencies and adding a mail library to send two
paragraphs would make that library the largest thing in the tree. It opens a
connection, sends one message, closes. A failure comes back as a failure and the
caller decides — which for reminders means "do not record it as sent, and try
again on the next sweep".

Gmail needs an **App Password** (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`);
Google refuses an account password whatever it is.

The `SMTP_FROM` name matters: a `MAIL_FROM` that nothing reads means the From
address falls back to `SMTP_USER`, and on a provider whose username is not an
email address (an API key, a Gmail client id) `mailEnabled()` returns false and
the whole deploy sends no mail at all, silently.
