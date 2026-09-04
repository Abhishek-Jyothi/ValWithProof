# ValWithProof

One product over four engines that were each finished separately — and are still
running exactly as they were built.

```
  npm run setup     once, installs each feature's own dependencies
  npm start         then open http://localhost:8080
```

On Windows you can double-click `start.cmd` instead. On macOS or Linux, `./start.sh`.

---

## What this is

Four working projects existed: a validation report engine, a prototype generator, an
API recommendation engine, and an expert marketplace. They were built to four different
architectures — Python and Node, React and vanilla JS, Vite 5 and Vite 6, four
persistence models — and they collided on ports, on routes, and on style.

The usual answer is to rewrite all four into one codebase. That answer throws away
working software, and it is how a working thing becomes a broken thing.

This does the opposite. Each engine is vendored whole and started as its own process,
configured from the outside using the environment variables and CLI flags it already
reads. A gateway on one port serves the product — landing page, sidebar, navigation —
and frames each feature in place. Nothing was ported, restyled or rewritten to fit.

**A small number of files inside `features/` have been edited**, for product decisions
that could not be made from outside: one shared idea box instead of four, no credit
system, Investor Pitch removed, and the founder's message inbox moved onto the gateway so
the mentor can actually reply. Every one of those edits is listed in
[`docs/FEATURE-CHANGES.md`](docs/FEATURE-CHANGES.md), file by file, with the reason.

Everything else is byte-for-byte what it was, and you can check that rather than take
it on faith:

```
  npm run verify
```

It hashes every file under `features/` against `docs/features.sha256` and prints
anything that moved since the last baseline.

## One idea, four engines

The idea is typed once, in the hero on the home page. The gateway holds it and hands it
to every feature in the URL, so none of them ask again:

```
Write the idea once
   ├─→ Reports        scores it against 278,288 real records
   ├─→ Prototypes     builds 20-odd themed screens from it
   ├─→ APIs           reads it for the capabilities it implies
   └─→ Experts        matches operators on the same text
```

Change it on the home page and every feature re-runs with the new one. Each feature
shows which idea it is working from, with one link back to change it.

---

## Layout

```
ValWithProof-Product/
├─ start.cmd  start.sh          double-click, or run
├─ package.json                 zero dependencies
├─ .env.example                 every knob, documented
│
├─ shell/                       the product UI
│  ├─ index.html                landing page AND app shell — one document
│  ├─ portals/                  the front door and the portals behind it
│  │  ├─ sign-in.html           role picker — Founder, Mentor, Investor, ⋮ admin
│  │  ├─ founder-auth.html      the founder door — password, Google, phone
│  │  ├─ mentor-portal.html     mentor console — apply, then wait on verification
│  │  ├─ investor-portal.html   the investor console AND the founder's intro
│  │  │                         inbox — one document, two roles
│  │  ├─ meeting-room.html      the meeting room — one document, two roles
│  │  └─ admin-portal.html      the whole platform, behind username + password
│  └─ assets/shell.css  shell.js  supabase-auth.js  favicon.svg
│
├─ data/                        written by the gateway, not by you
│  ├─ mentors.json              every mentor application and its verification state
│  ├─ meetings.json             meetings: chat, files, notes, recommendations
│  └─ threads.json              founder ↔ mentor conversations, one per pair
│
├─ gateway/                     one port for everything, node:http only
│  ├─ config.js                 the service registry — ports live here
│  ├─ supervisor.js             starts, watches and reports on six processes
│  ├─ auth.js                   founders, mentors, investors, administrators,
│  │                            password resets, and locking an account
│  ├─ supabase.js               email / Google / phone sign-in, verified server-side
│  ├─ investors.js              the investor registry and introduction requests
│  ├─ notifications.js          the bell — one durable feed per person
│  ├─ threads.js                the founder ↔ mentor inbox
│  ├─ server.js                 serves the shell, exposes the control API
│  └─ money/                    expert payments — the only priced thing
│     ├─ config.js              EVERY price in the product, in one file
│     ├─ experts.js             ₹ pricing, payment states, refunds, payouts
│     ├─ meter.js               the one gate — paid mentor sessions
│     ├─ razorpay.js            orders, signed webhooks, de-duplication
│     ├─ store.js               the only module here that touches storage
│     ├─ drivers/json.js       files, serialized, atomic rename   (default)
│     ├─ drivers/memory.js     nothing on disk — tests and demos
│     └─ drivers/supabase.js   Postgres, compare-and-swap — survives a wiped
│                              disk, and holds across two processes
│     └─ routes.js              the expert / payment / admin-pricing API
│
├─ scripts/
│  ├─ setup.js                  installs each feature where it expects to be
│  └─ verify.js                 shows anything in features/ that moved
│
├─ docs/
│  ├─ RUNNING.md                every command, and what to do when one fails
│  ├─ FEATURE-CHANGES.md        every edit made inside features/, and why
│  ├─ MONETIZATION.md           expert money, and where prices live
│  ├─ PAYMENTS.md               Razorpay, Route, payouts, refunds, go-live
│  ├─ DEPLOY-PRODUCTION.md      Vercel + Render + Supabase + Razorpay, in order
│  ├─ DEPLOY-VERCEL.md          what can go serverless, and what cannot
│  └─ features.sha256           the integrity baseline
│
├─ render.yaml                  the backend, as a Render blueprint
├─ vercel.json                  the frontend, and the rewrites that keep one origin
└─ supabase/migrations/         the store table, if you use the Postgres driver
│
└─ features/                    ← untouched, all four
   ├─ reports/                  FastAPI + React 18 + Vite 5
   ├─ prototypes/               node:http, zero dependencies
   ├─ apis/                     Express + TS + React + Vite 6 + Tailwind
   └─ experts/                  node:http, zero dependencies, JSON store
```

---

## How the four are wired

Every feature already read a port from its environment. That is the whole trick: the
collisions are resolved by configuration, not by editing.

| Feature | What starts | Port | How it was told |
|---|---|---|---|
| Reports | `uvicorn api.main:app` | 8000 | `--port` on the command line |
| Reports UI | `vite` | 5191 | `--port 5191 --strictPort` |
| Prototypes | `node app/server.js` | 4010 | `PORT` — the file already reads it |
| APIs | `npm run dev:server` | 4020 | `PORT`, plus `CORS_ORIGINS=*` |
| APIs UI | `vite` | 5192 | `--port`, plus `VITE_API_BASE_URL` |
| Experts | `node server/index.js` | 3010 | `PORT`, `HOST`, `LOG=off` |
| **Gateway** | `node gateway/server.js` | **8080** | the only one you open |

### Who is signing in

Port 8080 opens on a role picker rather than on the landing page — Founder, Mentor and
Administrator are three different applications, and which one you are is the first thing
that gets decided.

```
  Founder   →  /founder    sign up or sign in, then the whole product
  Mentor    →  /mentor     the mentor console
  Investor  →  /investor   browse founders, request an introduction
  ⋮         →  /admin      the whole platform
```

All three are real accounts now. Passwords are scrypt-hashed with a per-password salt
and compared in constant time, sessions are opaque tokens in an HttpOnly cookie the page
cannot read, and every login endpoint hashes even on an unknown user so it cannot be used
to find out which emails are registered. `gateway/auth.js` is the whole of it.

Founders were the last to get accounts, and they got them because a founder owns things —
paid bookings, meeting rooms, private threads with mentors — and none of those may belong
to a browser tab that can be cleared. `/app` is gated server-side — no session redirects
to `/founder`.

**Two administrator accounts ship with the product: `000001` / `15081947` and
`000002` / `15081948`.** They work on a fresh clone with no setup.

Being in the source, they are public — and an administrator can verify any mentor, change
the platform fee and release any payout. The gateway prints a warning on every boot while they are
in use. Before this is reachable by anyone you have not met, set your own in `.env`:

```
  VWP_ADMIN_ACCOUNTS=000001:<a long random password>,000002:<another one>
```

That variable is then the single source of truth: passwords are re-seeded from it on
every boot, so removing an account there removes it on the next restart.
`VWP_ADMIN_BUILTIN=off` drops the shipped pair entirely and generates one random
password instead, printed once.

Worth being precise about what changed, because the passwords are the same two as
before: what was wrong previously was not that they were known, it was that they were
checked **in the browser** against a digest sitting in the page, so anyone who opened
devtools walked past the gate. Now they are checked on the server, behind a throttle.
A weak secret behind a real gate is one environment variable away from being a strong
one. A fake gate could not be fixed at all.

Reports keeps port 8000 on purpose: `features/reports/frontend/vite.config.js` proxies
`/api` to `127.0.0.1:8000`, and that file is not ours to change.

Change any port in `.env`. Nothing inside `features/` needs to know.

### Why the shell frames rather than merges

Each feature's own UI is served by its own origin, and the shell points an iframe at it.
The alternative — porting four frontends into one React app — throws away four working
UIs to gain a shared router. The trade is that four dev servers run instead of one. On a
laptop that costs about 400 MB of RAM and nothing else.

The shell never reaches into a frame. It only decides *when* to show one — which matters,
because a Vite server that is still bundling and a FastAPI process still loading a 500 MB
index are both alive and both unable to serve. The sidebar dots and the boot screen say
which is which.

---

## The control API

The gateway exposes what it knows, so nothing has to be guessed at:

```
GET  /api/health        one aggregate answer, plus the Reports engine's own view
GET  /api/status        all six processes: status, pid, uptime, failure detail
GET  /api/logs/:id      last 60 lines from one process
GET  /api/modules       what the shell frames, and where
GET  /go/:module        open a feature unframed, on its own origin

GET  /api/mentors       every mentor application and where its verification stands
POST /api/mentors       a mentor applies — always lands as pending, never verified
PATCH /api/mentors/:id  an administrator verifies, rejects, restores or suspends

GET  /api/threads       founder ↔ mentor conversations for whoever is asking
POST /api/threads       open one — idempotent on the pair
POST /api/threads/:id/messages    say something
POST /api/auth/forgot   ask for a password reset  (founder or mentor)
POST /api/auth/reset    set a new password with the token

GET  /api/meetings      meetings, optionally ?mentorId= for one mentor's history
POST /api/meetings      create or reopen one — upserts on id
GET/PATCH /api/meetings/:id       read a meeting, or change what is not append-only
POST /api/meetings/:id/chat       append a message
POST /api/meetings/:id/files      append a file, up to 3 MB
```

The mentor registry is the one piece of state the gateway writes to disk, in
`data/mentors.json`. It has to be: the mentor portal and the admin console are two
separate documents, usually two separate browsers, and an application waiting on
review has to survive a restart. **No mentors are seeded** — the list starts empty
and only ever holds people who actually applied. A mentor stays hidden from founders
until an administrator verifies them at `/admin`, and the mentor's own console picks
that decision up on its next poll, without a refresh.

## The meeting room

`shell/portals/meeting-room.html` is one document with two roles rather than one per
side — both people are in the same meeting, and giving them two codebases is how two
views drift apart.

```
  /meeting?id=<meeting>&role=founder     what the founder sees
  /meeting?id=<meeting>&role=mentor      what the mentor sees
```

The mentor opens it from **Join meeting** on a confirmed booking and sends the other
side **Copy founder link**. Inside: a countdown from the mentor's chosen session
length, a real video call, and mic / camera / screen share / chat / files / notes /
leave.

| The founder can | The mentor can |
|---|---|
| Message them before booking, and after | Reply from the **Inbox** tab in their console |
| Share startup details — name, stage, traction, what they want from the session | Read all of it *before* joining, on the confirmed booking |
| Attach a pitch deck, validation report, prototype or document | Open every file the founder shared |
| Share their screen | Share their screen |
| Chat, and write shared notes | Chat, and write shared notes |
| Request a follow-up session | Accept or decline it, and write recommendations |
| | Set session length (15/30/45/60) and price (free or paid) |
| | Edit their own profile — contact, role, company, resume, scope, price range |
| | See every past meeting, with its notes and recommendations, under **History** |

**The video is Google Meet, in the mentor's own room — always.** Each mentor pastes their
Meet link once, in the mentor portal under **Session setup**, and it travels with every
booking they take: onto the founder's card, into the calendar invitation, onto the Join
button in the room. The mentor owns the link, so the mentor is the host and can admit a
founder who arrives first — nobody knocks at a room with no owner.

The instant-meeting path used to differ: it created a Meet space under the *platform's*
Google account and fell back to the mentor's link only if that failed. That inverted who
runs the meeting. A Meet room belongs to whoever created it, so the platform was the host,
the mentor arrived as a guest in their own session, and a founder who got there first sat
in a lobby waiting to be admitted by an unattended service account. Nobody could let them
in. The gateway does not mint rooms any more — `createSpace` is not called from anywhere —
and a mentor with no link gets a clear refusal before any money moves rather than a charge
and a refund for a room that was never going to exist.

**When a meeting ends, the join link goes.** Either side pressing Leave marks the record,
and from that moment `joinUrlFor` returns nothing: the Join button disappears from the
founder's card, the mentor's console and the meeting room, *and* the URL is withheld from
every API response, so a link kept from an hour ago stops working too. Hiding a button is
a request nobody makes; withholding the string is a room nobody can walk into — and by
then that room may be the mentor's next session. The workspace stays open: the chat, the
files, the notes and the recommendations are the point of keeping the record.

The call opens in a **second tab**, not inside the product: `meet.google.com` refuses to
be put in a frame. What stays in the product's `/meeting` room is the workspace — chat,
files, notes, the founder's brief, the mentor's recommendations — shared through
`data/meetings.json`, so opening the two links in two windows behaves like two people. The
workspace never touches the camera, which is why one browser can hold both tabs.

A mentor who has not set a link has founders with nothing to click, and the product says
so in three places rather than rendering a dead Join button — the mentor's setup tab, the
founder's booking card, and the meeting room, where the mentor can paste it on the spot.

Files are capped at 3 MB each and 30 per meeting, held as data URLs in that file.

`/api/health` is the one to reach for when something looks wrong. It asks each feature
about itself rather than reporting the gateway's assumptions.

---

---

## Somebody just walked into the room

A meeting has a time on it, and until now that time was the only thing either
side had to go on. Both people sat in different tabs waiting for a clock.
Whoever opened the room first learned nothing about whether the other was
thirty seconds away or not coming at all — and the product *knew*, because the
presence field flips the instant a workspace opens. It told nobody who was not
already staring at the page it was written on.

Now the moment somebody's workspace opens, the other side is told:

```
  the room        a banner across the stage, and one short two-note tone
  the bell        a stored notification, so a person in another tab finds it
  the count       an unread number that survives a reload
```

It goes both ways. A mentor opening the room alerts the founder; a founder
opening it alerts the mentor. It is the second thing in this product that
rings, and the test is the same one the first has to pass: somebody is waiting
at the other end of it with no second chance to notice.

Three things it deliberately does not do:

**It does not ring when the other side is already in the room.** They can see
the presence dot. Telling somebody what is on their screen is the definition of
noise.

**A reload is not an arrival.** Presence is a heartbeat and a `pagehide`
beacon, so a refresh looks exactly like leaving and coming back. Arrivals are
announced at most once per person per meeting per five minutes.

**A departure waits.** This one was a real bug before it was a feature: both
notices share a dedupe key — one row per meeting, which is right — so an
immediately-sent departure *replaced* the arrival. A mentor pressing F5 turned
"Priya has joined" into "Priya left the meeting room" in the founder's panel,
at the exact moment the founder should have been walking in. Departures are now
scheduled and cancelled by a return; if they are still gone when the timer
fires, they really left.

```
  npm run test:join      31 assertions, both directions, both bugs
```

---

## Locking an account

There used to be one lever for a person who should not be signing in: delete
them. That is the right answer to a fraudulent sign-up and the wrong answer to
almost everything else — a mentor whose verification is being re-checked, a
founder in a payment dispute, an investor whose firm has asked for a pause.
Every one of those is temporary, and deletion is not.

A lock is a flag on the credential and nothing else. The account keeps its id,
its history, its bookings, its threads and its money. What it loses is the
ability to hold a session.

**It takes effect now, not at next sign-in.** That distinction is the whole
value: an administrator locking an account because of something happening this
minute cannot be told to wait thirty days for a cookie to expire. Enforced
twice, on purpose — every session for the account is dropped when the lock is
applied, *and* `getSession` re-checks the flag, so a session restored from a
backup taken before the lock still cannot be used.

The refusal is **HTTP 423**, not 401, and it says why if an administrator wrote
a reason down. A person told "wrong email or password" when the password was
right will try it again, try their other password, start a reset, and file a
ticket saying the product is broken — three wasted attempts and a ticket, to
avoid saying one true sentence.

```
POST /api/admin/accounts/:kind/:id/lock     { reason }
POST /api/admin/accounts/:kind/:id/unlock
POST /api/admin/accounts/:kind              add a profile
GET  /api/admin/accounts                    all three kinds, with lock state
```

`:kind` is `founder`, `mentor` or `investor`. Adding a founder creates a
working account and returns a generated password **once**; adding a mentor or
an investor creates a *pending* application, because an administrator entering
somebody they personally vouch for still does not get to skip the check a
founder is relying on.

---

## Investors

A founder validates an idea here, builds a prototype from it and takes it to a
mentor. What happened next was that they left.

An investor is now an account, on exactly the mentor's terms: they apply, they
land `pending`, and they are invisible to every founder until an administrator
verifies them. That is not symmetry for its own sake — an investor's whole
position is a claim, and a founder who takes the call and answers the diligence
questions is spending time and disclosure they cannot get back.

**A verified investor still cannot message a founder.** They can ask, once, per
founder, with a reason, and the founder decides. An inbox a stranger can write
to unprompted is not a marketplace, it is a mailing list — and the person who
pays for that is the founder this product exists for. A decline is a complete
answer: they cannot ask again for thirty days.

`/investor` and `/intros` are two front doors into one document, and which half
paints is decided by the session rather than by the path — the meeting room's
rule, for the meeting room's reason.

```
GET  /api/investors/founders          who an investor may ask   (verified only)
POST /api/intros                      ask one, with a reason
POST /api/intros/:id/accept           the founder decides
POST /api/intros/:id/decline
POST /api/intros/:id/messages         only after an accept
```

---

## Signing in with Google, or a phone number

Three more ways in, beside the passwords this product already checks itself.
None of them replaces anything: **leave the Supabase keys empty and every
password login works exactly as before**, and the extra buttons simply do not
render.

A person proves who they are to Supabase, the browser hands the gateway the
access token, and the gateway trades it for the same opaque HttpOnly session
cookie a password produces. Nothing downstream knows which door was used, and
nothing downstream had to change.

The token is checked by **asking Supabase**, at `GET /auth/v1/user`, rather
than by verifying its signature locally. Supabase's own guidance says so and
the reason is worth stating: a revoked token, a deleted user and a signed-out
session all still carry a valid signature until the token expires. Local
verification cannot see any of those. It costs one network call, once, at
sign-in — not per request, because what comes out is a local session.

Three rules it enforces:

**An unconfirmed email or phone is not an identity.** It cannot claim an
existing account — otherwise signing up to Supabase as somebody else's address
and never clicking the confirmation link would hand you their bookings, their
threads and their payment history without their password ever being asked for.
It cannot create one either, or the real owner arrives later to find their
address taken. The refusal reads identically whether or not that address is
registered, so it is not a way to find out who is here.

**A mentor or investor arriving through Google lands `pending`**, with every
verification flag off. Proving an email address proves nothing about being an
operator or running a fund.

**A locked account stays locked** on every door.

The browser side is `shell/assets/supabase-auth.js` — four `fetch` calls
against Supabase's own REST API, rather than the client library. A CDN would
mean a sign-in screen that stops working when somebody else's network does, in
a product that vendors React for exactly that reason; vendoring the library
means 150 KB of Postgres client and realtime socket on every page load so that
four calls can be spelled differently.

---

## Deploying it

`docs/DEPLOY-PRODUCTION.md` is the whole path, in order.

```
   a browser
      │
      ▼
   Vercel ──────── shell/, built · portals, assets, the vendored compiler
      │
      │  /api/*  /app  /f/*  /go/*      rewritten, not redirected
      ▼
   Render ──────── gateway + Experts · sessions, mentors, meetings, money
      ├──────────► Supabase   sign-in, and optionally the store
      └──────────► Razorpay   orders and signed webhooks
```

The rewrite is the part worth understanding. The session is an HttpOnly cookie,
and a cookie belongs to an origin — so putting the shell on one host and the
API on another means either a cross-site cookie that Safari blocks by default,
or moving the session into JavaScript where an XSS bug can steal it. A rewrite
is a server-side proxy: the browser only ever sees one domain, the cookie is
first-party, and nothing about the gateway changes.

Two things will bite, and both are called out in `render.yaml`:

**The administrator passwords.** Two ship in the source and are therefore
public. The gateway *refuses to start* on a non-loopback address while they are
in use, so a deploy that skips `VWP_ADMIN_ACCOUNTS` fails loudly rather than
going live with a public admin console.

**The disk.** `auth.js` reads credentials and sessions synchronously at import
time, which is before any `await` can have happened — so unlike everything else
they cannot go through an async store. Without a persistent disk, every account
is lost on every restart. `VWP_STORE=supabase` moves every other collection
into Postgres and is what makes a wiped filesystem survivable for those; it does
not lift this.

```
  npm run build          compile the portals, fail if any shipped uncompiled
  npm test               portals, join alerts, accounts, Supabase, the store
  npm run test:ui        the three portals, in a real browser
  npm run preflight -- --prod
```

---

## Two things to know

**1. The Reports search index is now in place** — `features/reports/data/cache` holds
278,288 records on `all-MiniLM-L6-v2`, 209 MB. It is gitignored on purpose: it cannot go
in version control and it is rebuilt with `python run_pipeline.py` inside
`features/reports`. If you ever move this folder, copy `data/cache` with it or Reports
will boot, answer, and report on `/api/health` that it has no index.

**2. `.env` was deliberately not copied.** Your original
`Report - valwithproof/valwithproof/.env` holds four live Supabase secrets, including the
service-role key and the JWT secret. Copying those into a second folder doubles the number
of places they can leak from. Copy `.env.example` to `.env` here and paste in only what you
need — and rotate those keys before this is ever deployed anywhere public.

Your Experts data *was* copied, because it is real: `features/experts/data/` came across
intact. It is a live store, not seed data — the two copies will drift apart the moment you
use both. `wallet.json` is still there, holding a balance and a ledger from the credit
system that no longer exists, and nothing reads it. Deleting real records to tidy up is
not a fix, so it stays.

---

## Money

One currency, and one priced thing.

```
Reports      free      generate, read, download the PDF
Prototypes   free      generate, browse, export the React project
APIs         free      no wallet, no payment, no SKU
Experts      real ₹    paid to a real person, at a price they set
```

**There is no credit system.** Product Credits used to buy Reports and
Prototypes, and the whole thing is gone — the wallet, the ledger, the packs,
the download paywall, the sidebar card and every environment variable that
configured it. Deleted rather than switched off: there is no zero in a price
list to find and no flag that turns it back on.

A mentor sets their own price and the founder pays exactly that. A ₹1,000
mentor means ₹1,000 charged, ₹200 platform fee, **₹800 to the mentor** — and
that ₹800 is not theirs when the payment lands. It is theirs when the meeting
has happened.

That distinction is the whole feature:

```
  a session that happened     mentor ₹800   platform ₹200
  the mentor did not attend   mentor   ₹0   platform   ₹0   founder refunded ₹1,000
```

The founder pays ValWithProof through Razorpay — UPI, credit card, debit card
or net banking — never a mentor directly, and no mentor's bank details are ever
shown to a founder or stored by this product. The mentor's share is allocated to
a Razorpay Route linked account in their own name and **held** until the server
has established, from an attendance log neither participant can write, that the
meeting took place.

Many mentors list sessions as free, and free is the default. Every amount is an
integer of paise, and the mentor's price, the fee percentage and the fee model
are all snapshotted onto the booking, so changing any of them tomorrow cannot
change what was owed today.

The charge is applied in the gateway, on the way past, so no file inside
`features/` enforces it. Every price lives in `gateway/money/config.js`, is
overridable from `.env`, and is changeable at runtime by an administrator with
no deploy. [`docs/MONETIZATION.md`](docs/MONETIZATION.md) covers the prices;
[`docs/PAYMENTS.md`](docs/PAYMENTS.md) covers Razorpay, Route, payouts, refunds,
the state machine and the go-live checklist.

---

## Signing in, and getting back in

Founders, mentors and administrators are three kinds of account. Passwords are
scrypt-hashed with a per-password salt and compared in constant time; sessions
are opaque tokens in an HttpOnly cookie the page cannot read.

**Founders and mentors can reset their own password.** The reset link is on the
sign-in form of each portal:

```
POST /api/auth/forgot        ask for one   (founder or mentor)
GET  /api/auth/reset?token=  is it still good?
POST /api/auth/reset         set the new password
```

The request route answers **identically** whether or not the address has an
account — same body, same status — so it cannot be used to find out who is
registered. A token is single-use, expires in thirty minutes, is stored only as
a SHA-256 hash, and asking for a second one invalidates the first. Setting a new
password drops every existing session for that account, and does **not** sign
you in: proving you can open the inbox and proving you know the password are two
different things.

There is no mail server in this product, so the link goes to the **server
console** — and, on a request that arrived over plain loopback, back to the page
as well, so a reset is self-service on a laptop. It is never returned over a
network; `VWP_RESET_ECHO=off` closes even the loopback echo. Wiring real email is
one function, `deliverReset` in `gateway/auth.js`.

Administrators are deliberately excluded: an admin password comes from
`VWP_ADMIN_ACCOUNTS` and is re-seeded from it on every boot, so a self-service
reset would be overwritten on the next restart.

---

## Messages

Founders and mentors talk to each other, one thread per pair of people —
not per booking, because a founder who books the same mentor twice is
continuing a conversation.

```
GET  /api/threads                    your conversations, newest first
POST /api/threads                    open one  (founder names a mentor,
                                     mentor names a founder) — idempotent
GET  /api/threads/:id                one conversation
POST /api/threads/:id/messages       say something
POST /api/threads/:id/read           mark it read
```

It lives in the gateway (`gateway/threads.js`, `data/threads.json`) because
that is the only place that can see both people. The Experts feature had its
own `threads` collection and it could not be made to work: the rows are keyed
on mentorId alone — written when a founder was a role rather than an account,
so every founder shared one conversation — and the mentor console is a document
served by the gateway, which cannot read the Experts app's private store. The
half of the product that needed to reply had no way to see what had been said.

Both sides now read one store. The mentor gets an **Inbox** tab in their
console; the founder gets **Messages** in Experts and a **Message** button on
every mentor profile. New messages arrive over the same SSE stream the
instant-meeting alert uses, with a slow poll behind it — a dropped stream must
not look like a quiet inbox.

Every read and every write is checked against the session's own id. A thread id
is not a capability: naming one you are not in returns 404, not 403.

---

## Setup, in more detail

`npm run setup` runs four things, in each feature's own folder, with each feature's own
lockfile. Nothing is hoisted into a shared `node_modules`; four dependency trees resolved
by one root is exactly the kind of change this product exists to avoid.

```
  Reports — Python engine        pip install -r requirements.txt
  Reports — UI                   npm install
  APIs — server + UI             npm install          (npm workspaces)
  APIs — shared wire types       npm run build:shared
  Prototypes                     nothing — zero dependencies
  Experts                        nothing — zero dependencies
```

That fourth step matters: both the API server and its UI import `@vwp/shared` from `dist/`,
and the project's `dev:server` script does not build it on its own. Without it you get a
module-not-found at boot. The gateway checks for it and tells you, rather than dying.

Skip the Python half with `node scripts/setup.js --skip-python` if you manage that yourself.

If a step fails, the gateway still starts. The app shell shows which feature is missing
what, with the exact command to fix it, and picks the feature up on the next poll — no
restart needed.

---

## Verified working

Booted end to end, every process up, real requests answered:

```
  reports-api    running   :8000     278,288 records loaded
  reports-web    running   :5191
  prototypes     running   :4010     20 screens, theme veterinary-4, no network
  apis-server    running   :4020     7 APIs ranked from the bundled catalogue
  apis-web       running   :5192     typecheck clean across shared, server and web
  experts        running   :3010     book → confirm → complete, no credits anywhere
```

Every module URL carries the shared idea, and no feature has an idea input left.

**No language model, anywhere.** Not "no key was set" — the gateway blanks
`LLM_API_KEY`, `OPENAI_API_KEY` and `LLM_ENABLED` for the API engine explicitly, because
"unset" is a property of your shell: anyone with `OPENAI_API_KEY` exported for something
else would otherwise have had it inherited by that child process and quietly spent. The
API engine was the only one of the four that could use a model, and only to write nicer
prose in its explanations — it never changed a single score, because the ranking is
deterministic and comes from the bundled catalogue.

Every feature runs on bundled data and degrades on purpose. Nothing this product tells
you came from a model that might have made it up, which is the point of the name.
