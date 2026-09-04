# Money

One currency, and one priced thing.

```
FOUNDER
├─ Reports             FREE       generate, read, download the PDF
├─ Prototypes          FREE       generate, browse, export the project
├─ APIs                FREE       no wallet, no payment, no SKU
│
└─ Expert marketplace  ₹ INR      real money, paid to a real person
   ├─ mentor receives  their own price, in full
   └─ platform adds    20% ON TOP of it
```

## Product Credits were removed

There used to be a second currency: Product Credits, an internal usage unit
that bought Reports and Prototypes. It is gone — the wallet, the append-only
ledger, the packs, the SKUs, the download paywall, the sidebar card, the
welcome grant and every environment variable that configured it.

Deleted, not switched off. There is no zero in a price list to find, no
`enabled: false` to flip, and no route that answers with an empty balance:
`/api/credits/*` returns 404 because the handlers do not exist. `test-money.js`
asserts that on every run, because "we removed it" is exactly the kind of claim
that quietly stops being true.

What that means in practice: a founder registers and everything except a
mentor's time is immediately available to them, with no balance to watch and
nothing to top up.

---

## The fee comes out of the price

> **Changed.** This section used to describe the opposite arrangement — the fee
> added on top of the mentor's rate. Bookings sold under that model keep it:
> `feeModel` is stamped onto every booking at checkout and every refund and
> payout reads the stamp, so nothing already sold was rewritten.

The single most important property of the remaining system, and the one most
often got wrong:

```
mentor lists       ₹1,000
founder pays       ₹1,000      exactly the listed price
platform fee       ₹  200      20% OF it
mentor receives    ₹  800      once the session has actually happened
```

A founder is quoted a price and pays that price. The split behind it is the
platform's business, not a surcharge on the buyer. Both the mentor's price and
the fee percentage are snapshotted onto the booking at checkout, so raising a
rate tomorrow cannot change what was owed today.

`VWP_EXPERT_FEE_MODEL=additive` restores the older arrangement (mentor keeps
their listed price, the fee is added on top), per deployment, without a code
change. `split()` in `gateway/money/config.js` is the only place either model
is computed.

**And the money is not the mentor's when it arrives.** Payment success means
ValWithProof received it. The mentor's 80% is released only after the meeting
passes the completion rules in `docs/PAYMENTS.md`; a mentor who does not attend
is paid ₹0, the platform keeps ₹0, and the founder is refunded ₹1,000.

Free is a real answer and the default. A mentor who has named no price is not
gated at all — there is no 402 in their path.

---

## Nothing under `features/` was modified

The one gate lives in the gateway, because the gateway already proxies every
request to all four engines. A booking for a mentor who charges is recognised
on the way past, refused or forwarded — and the feature never learns that any
of that happened.

```
browser ─► GATEWAY ──────────────────────────► feature process
              │
              ├─ POST /f/experts/api/bookings ?   (money/meter.js)
              ├─ does this mentor charge?         quote, server-side
              ├─ no  ────────── forward ───►      free session, no gate
              ├─ founder session?                 HttpOnly cookie
              ├─ already paid, unspent ticket?    → forward
              └─ otherwise                        402 with the full quote
```

Everything else is forwarded untouched. Report and prototype downloads used to
be metered here too; those branches are gone, so there is no expression left in
`meter.js` that could charge for one.

Not one line of feature source was edited to add payments, or to remove
credits.

---

## The files

| File | What it holds |
|---|---|
| `gateway/money/config.js` | **Every price in the product.** Platform fee, default price, session lengths, refund policy, payout hold. |
| `gateway/money/store.js` | The only module in the money layer that touches storage. Picks a driver from `VWP_STORE`. |
| `gateway/money/drivers/` | `json` (default) and `memory`. The contract a Postgres driver must meet is in `drivers/README.md`. |
| `gateway/money/experts.js` | Expert pricing, the payment/session/payout state machine, refunds. Integer paise. |
| `gateway/money/razorpay.js` | Orders, HMAC webhook verification, event de-duplication. |
| `gateway/money/meter.js` | The one gate: is this a booking for a mentor who charges, and has it been paid for? |
| `gateway/money/routes.js` | Every expert, payment and admin-pricing endpoint. |
| `gateway/money/ownership.js` | Which founder owns which Experts booking — the fact the single-tenant feature never recorded. |
| `shell/portals/founder-auth.html` | The founder door, and password resets. |
| `scripts/test-money.js` | 204 checks over real HTTP. `npm run test:money`. |

Data lives in `data/`: `expert_bookings.json`, `payment_events.json`,
`booking_owners.json`, `pricing.json`.

`gateway/money/wallet.js`, `shell/assets/credits.js` and
`shell/assets/credit-coin.svg` were the credit system. They are deleted.
`data/wallets.json`, `data/credit_ledger.json` and `data/credit_orders.json`
are no longer written or read; an existing install can delete them.

---

## Changing a price

Three ways, highest wins:

1. **Code** — `DEFAULTS` in `gateway/money/config.js`.
2. **Environment** — `.env`, every knob documented there.
3. **Admin, at runtime** — `PATCH /api/admin/pricing`, no deploy, no restart.

```bash
curl -X PATCH localhost:8080/api/admin/pricing \
  -H 'content-type: application/json' \
  --cookie 'vwp_sess=…' \
  -d '{"expertPlatformFeePct": 25}'
```

Only keys in `ADMIN_EDITABLE` can be written, and every change records who
made it and when.

---

## The report PDF, and a bug that was already there

`POST /api/validate` answers with `pdf_url: "/api/report/<id>.pdf"` — a root
path, no base — and `features/reports/frontend/src/components/ScorePanel.jsx`
renders it straight into an `<a href>`.

On the standalone Vite server that resolved through the dev proxy and the
download worked. Framed inside the shell it resolves against the **gateway's**
origin, where nothing served that path. **Every PDF download inside the product
returned 404.** It only ever worked when Reports was opened on its own.

The fix is one rule in `gateway/config.js` rather than an edit to
`ScorePanel.jsx`: the gateway now serves `/api/report/…` by proxying it to the
Reports engine, which is the path the feature was already asking for.

Nothing is charged for that download any more, but the rule stands on its own:
serving the path the feature already asks for costs one rule outside
`features/` instead of one edit inside it.

---

## Founder accounts

Founders used to be a role in `sessionStorage`. They are accounts now, because
a founder owns things — paid bookings, meeting rooms, private message threads
with mentors — and none of those may belong to a browser tab that can be
cleared.

They get exactly the treatment mentors already had — scrypt with a per-password
salt, a constant-time compare, an opaque token in an HttpOnly cookie, login
throttling, and timing-equalised failures so the endpoint is not an
account-enumeration oracle. Nothing new was invented; `gateway/auth.js` simply
learned a third kind of subject.

`/app` is gated server-side now. No session redirects to `/founder`.

**Founders and mentors can reset their own password.** `POST /api/auth/forgot`
answers identically whether or not the address has an account, so it cannot be
used to enumerate who is registered. The token is single-use, expires in thirty
minutes, is stored only as a SHA-256 hash, and a second request invalidates the
first. Completing a reset drops every existing session for that account and
does not sign you in. There is no mail server, so the link goes to the server
console — and, over plain loopback only, back to the page. See the README.

---

## Expert money

```
listed_price  = the mentor's own sessionPriceInr    (already in the schema)
founder_total = listed_price                        (inclusive, the default)
platform_fee  = listed_price × 20%                  (configurable)
mentor_payout = founder_total − platform_fee        subtracted, not a 2nd %
```

| Expert | Listed | Founder pays | Fee 20% | Mentor payout |
|---|---|---|---|---|
| A | ₹1,000 | ₹1,000 | ₹200 | ₹800 |
| B | ₹1,500 | ₹1,500 | ₹300 | ₹1,200 |
| C | ₹2,000 | ₹2,000 | ₹400 | ₹1,600 |

The mentor's share is a **subtraction**, never a second percentage: 80% of
100001 paise and 100001 minus 20% of 100001 are different integers, and only
the second leaves the platform holding exactly its fee.

Two decisions worth knowing:

**Everything is integer paise.** ₹1,000 is `100000`. `0.2 * 1000` is
`200.00000000000003` in IEEE 754, and a rounding error in a payout is a
support conversation you cannot win.

**Prices are snapshotted at booking time.** The mentor's price and the platform
fee percentage are both copied onto the booking and never recomputed. A mentor
raising their rate tomorrow must not change what is owed for a session sold
today, and changing the business model must not rewrite history.

A mentor whose `priceMode` is `free` stays free. The platform does not force a
price onto somebody who chose not to charge one.

### Lifecycle

```
payment:  draft → payment_pending → paid ─────────────┐
                    ├→ payment_failed                 │
                    └→ payment_cancelled              ▼
session:                          scheduled → completed → (hold) → eligible
                                      ├→ cancelled → refund per policy
                                      └→ no_show   → full refund
payout:   pending → eligible → paid
```

Illegal transitions throw. **A payout never becomes eligible because a frontend
said the meeting ended** — it needs a server-verified payment, a completion
recorded by the mentor or an administrator, *and* the hold window to have
elapsed.

---

## Two doors into a paid room

An expert session can be reached two ways, and both have to want the same
ticket:

```
booking a slot     POST /f/experts/api/bookings   → gated in money/meter.js
starting instantly POST /api/meetings             → gated in gateway/server.js
```

The second one was open. That was correct while every meeting in the product
was free, and became a hole the moment expert sessions cost money: the Experts
feature's **⚡ Start now** button posts to `/api/meetings` directly and never
touches the booking route, so a founder could walk into a ₹1,000 mentor's room
for nothing.

Both doors now call `experts.claimPaidBooking(founderId, mentorId)`, which
finds a paid, unspent booking and marks it spent **in one critical section**.
One payment admits exactly one session, however many times the button is
clicked and whichever door is used.

Deliberately still open, because none of it is the thing being sold:

- **updating an existing meeting** — the room upserts on every heartbeat, and
  gating that would break every meeting in the product;
- **a mentor opening a room for their own booking, or their own instant
  meeting** — they are the seller, not the buyer;
- **an administrator**;
- **a free mentor, or a room naming no mentor at all** — holding an
  unguessable room id is still what makes somebody a participant, which is the
  capability this product has always run on.

The room records which booking paid for it (`expertBookingId`), and that field
is stripped from any request body before it is looked at — it is set only from
the ticket actually spent, or a founder could name somebody else's payment and
let themselves in.

---

## One founder is not another

The Experts feature is **single-tenant**. Its bookings carry no founder id and
`data/account.json` names exactly one person, because when it was written a
founder was a role rather than an account and there was only ever one of them.

That assumption became a bug with a privacy edge the moment founders got real
accounts: every founder saw every other founder's bookings and messages, and a
meeting room was labelled with whoever `account.json` said, whatever actually
happened.

The feature is not rewritten to fix it. The gateway stands in front of every
request it answers, so it holds the one fact the feature never recorded:

```
booking id  →  the founder who created it        gateway/money/ownership.js
```

Written when the booking is created — the gateway is already there, gating the
payment — and read on the way back to filter `/f/experts/api/bookings` and
`/f/experts/api/state` per founder. The feature keeps its shared file and its
single account; what changes is that nobody is handed somebody else's rows.

Meeting rooms carry `founderId`, set from the **session**, never from the
request body. A room built from an Experts booking uses the signed-in
founder's name rather than the shared account's, which is the whole of
"which founder is connected to this mentor".

Three deliberate decisions:

**Legacy bookings stay visible to everyone.** Rows that predate ownership have
no owner. Hiding real records somebody made yesterday to enforce a rule
invented today breaks a working product to satisfy a tidiness argument. They
are marked `legacy: true` so the distinction is visible rather than silent.

**A guest holding a link still gets in.** Only a *signed-in founder who is not
the owner* is refused a room. No session, a mentor, or an administrator all
pass — holding an unguessable link is what makes somebody a participant, and
closing that would break every mentor's "copy founder link".

**Only small JSON routes are buffered.** Response filtering needs the body,
and buffering a prototype export or a report PDF to inspect it would be
absurd. Two paths are in the set; everything else still streams.

---

## Payments

Razorpay, with `node:crypto` and `fetch` — no SDK.

- The amount always comes from a server-computed booking. The browser never
  sends one.
- The webhook body is verified with HMAC-SHA256 **before it is parsed**.
- Every event id is claimed in one atomic critical section, so a duplicate
  delivery returns the first outcome and does nothing else.
- The browser's post-checkout callback is a *hint* that lets the UI move on. It
  cannot invent a payment.

With no keys set, the module runs in simulated mode — the full lifecycle works
and every screen that shows a simulated payment says so.

---

## Security

| Threat | Control |
|---|---|
| Client-supplied price | Never read. Comes from the mentor's own record. |
| Client-supplied fee / total / payout | Never read. Computed by `quote()`. |
| One payment admitting two sessions | `claimPaidBooking()` finds and consumes in one critical section. |
| Replayed webhook | Event id claimed atomically; duplicates are no-ops. |
| Forged webhook | HMAC-SHA256 + `timingSafeEqual`, before parsing. |
| Unauthorised payout | Admin session required, and only after the hold window. |
| Account enumeration via login | `burnTime()` equalises unknown-email and wrong-password timing. |
| Account enumeration via reset | `/api/auth/forgot` returns an identical body either way. |
| A stolen reset link | Single-use, 30 minutes, stored only as a SHA-256 hash. |
| A reset that hands the account back | Completing one drops every existing session for it. |
| Session theft via XSS | Opaque token, HttpOnly, SameSite=Lax, Secure behind TLS. |
| Reading somebody else's conversation | Every thread route resolves the side from the session; a thread id is not a capability. |
| Walking into an ended meeting | The join URL is withheld server-side, not just hidden in the page. |
| A mentor verifying themselves | Verification flags are stripped from every non-admin PATCH, and editing a verified claim revokes its tick. |

---

## The API

```
GET   /api/expert/quote?mentorId=    the split, computed server-side
GET   /api/expert/bookings           scoped to who is asking
POST  /api/expert/book               booking + payment order
POST  /api/expert/:id/complete       mentor or admin only
POST  /api/expert/:id/cancel         refunded per policy
POST  /api/expert/:id/payout         admin only, after the hold window

POST  /api/payments/webhook          signed, de-duplicated, idempotent
POST  /api/payments/confirm          the browser's optimistic hint

GET   /api/admin/pricing             the live price list
PATCH /api/admin/pricing             change it, no deploy
GET   /api/admin/money               bookings and revenue

POST  /api/auth/founder/register     account, and nothing to seed
POST  /api/auth/founder/login
POST  /api/auth/forgot               ask for a reset  (founder or mentor)
GET   /api/auth/reset?token=         is the link still good?
POST  /api/auth/reset                set the new password
```

Every `/api/credits/*` route is gone and answers 404.

---

## Tests

```
npm run test:money
```


Boots a real gateway on a scratch data directory, stands up fake feature
processes (one that succeeds, one that fails on purpose), and runs **204
checks** over real HTTP. Nothing imports a module and calls a function — a test
that calls an export proves the function works, not that the route does.

```
TEST 1   registration returns no wallet, no grant, nothing about credits
TEST 2   generating AND downloading are both free, repeatedly
TEST 3   the credit system is gone, not disabled — every route 404s,
         the price list has no credit fields, credits.js is not served
TEST 4   a failing feature is passed through; there is nothing to refund
TEST 5   APIs answer without a gate of any kind
TEST 6   ₹1,000 expert → ₹1,000 charged, ₹200 fee, ₹800 payout,
         and the two halves add up to exactly the whole
TEST 7   an unpaid paid session is refused; a free mentor is not gated
TEST 8   ₹1,500 expert → ₹1,500 charged, ₹300 fee, ₹1,200 payout
TEST 9   duplicate callbacks settle exactly one booking
TEST 10  founders and strangers cannot touch pricing or payouts;
         completion does not release a payout, the hold window does
RESET    identical answers for known and unknown addresses; single-use,
         expiring tokens; old password dies, old sessions die with it
INBOX    two accounts, one thread; unread counts; a stranger holding the
         thread id gets 404; an admin can read and cannot write
HOST     no mentor link means no session (before any money moves); the
         room is the mentor's own; ending it withholds the URL everywhere
         while the chat, files and notes survive
ADMIN    configured credentials shadow the built-in accounts, so a
         default that ships cannot become a backdoor on a real deploy
```

```
npm run test:meet
```

70 checks with a **fake Google that counts every call**. The number that
settles it: across instant sessions, double clicks, a ten-way race, repeated
joins, a second founder, Google down and Google refusing the account, this
product created **zero** rooms and never asked for a token. The room is the
mentor's own, always.
