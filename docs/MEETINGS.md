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

This is the handshake that was missing. A founder asks, the mentor sees who is
asking and what for, and answers. On accept, both sides are in the room
immediately.

### Payment happens at request time

```
pay on request  →  accept is instantaneous for both, nothing to wait for
pay on accept   →  the mentor accepts, then waits while a card is typed
```

The cost of paying first is a refund when the answer is no, and that is
automatic: a declined, cancelled or expired request releases the money without
anybody asking.

### Expiry

**Three minutes.** Roughly how long somebody will actually wait at a screen for
a stranger to pick up; past that the honest answer is "they are not there", and
the founder should get their money and their attention back.

### Both directions

| Direction | Route | Price | Room |
|---|---|---|---|
| Founder → mentor, from a mentor's profile | `POST /api/instant/request` | The mentor's rate, or free inside a booked slot | the mentor's |
| Mentor → founder they already know (a booking, or an open thread) | `POST /api/instant/invite` | **Free** | the **founder's** |

`GET /api/mentor/contacts` is the list a mentor may invite from; each entry
carries `canRing`, which is false for a founder who has not set up a room of
their own — an invitation opens the founder's room, so there would be nothing to
open.

The founder's half of the ask — the 402 paywall, the 409/503 sentences, the
already-in-a-meeting replay and the outgoing ring card — lives in
`features/experts/public/js/call.js` and nowhere else. Both places a founder
can start one (the mentor's profile, and the at-their-desk row on Browse) call
`ringMentor()`. Browse used to POST `/api/meetings` itself and open the room in
a new tab: no request, no clock, no Cancel, nothing to refund, and a mentor who
had agreed to nothing.

### Duplicate prevention, both halves

The request store dedupes on a live *request* — one unanswered ask per
founder–mentor pair, which covers the double-click and the refresh. That stops
covering the moment the mentor accepts: the request is no longer pending, so the
next press books a second room while the first is still running.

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

Two things override presence:

- `instantOff` — the mentor's standing intent. It always wins.
- A missing `meetLink` — instant cannot arm without somewhere to meet.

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
