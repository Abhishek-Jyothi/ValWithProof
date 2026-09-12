# Money

Everything under `gateway/money/`. The only priced thing in this product is a
session with a mentor who charges — Reports, Prototypes and APIs are free, not
zero-priced but *unpriced*, and there is no expression anywhere in the meter
that could charge for a download.

**Amounts are integer paise, everywhere, always.** ₹1,000 is `100000`. This is
not fussiness: `0.2 * 1000` is `200.00000000000003` in IEEE 754, and a rounding
error in a mentor's payout is a support conversation you cannot win.

---

## The price list

`gateway/money/config.js` — every number this product charges, in one file.

Resolution order, lowest to highest:

1. the defaults in that file
2. the environment (a deploy-time change)
3. `pricing` in the store — the admin overlay, applied with no restart

`pricing()` resolves all three on every read, so an administrator changing a fee
percentage takes effect on the next request.

### Defaults

| Setting | Default | Environment |
|---|---:|---|
| Platform fee | 20 % | `VWP_EXPERT_PLATFORM_FEE_PCT` |
| Fee model | `inclusive` | `VWP_EXPERT_FEE_MODEL` |
| Default price where a paid mentor named none | ₹1,000 | `VWP_EXPERT_DEFAULT_PRICE_INR` |
| Session lengths offered | 15, 30, 45, 60 min | — |
| Default session length | 30 min | `VWP_EXPERT_SESSION_MINS` |
| Full-refund window | 24 h before | `VWP_REFUND_FULL_HOURS` |
| Late-cancellation refund | 50 % | `VWP_REFUND_LATE_PCT` |
| Mentor no-show refund | 100 % | `VWP_REFUND_NO_SHOW_PCT` |
| Platform fee returned on a full refund | yes | `VWP_REFUND_PLATFORM_FEE=false` to keep it |
| How mentors are paid | `manual` | `VWP_PAYOUT_MODE=route` for Razorpay Route |
| Deadline to pay a mentor out | 48 h | `VWP_PAYOUT_DUE_HOURS` |
| Payout hold after delivery | 0 h manual · 72 h route | `VWP_PAYOUT_HOLD_HOURS` |

Only the keys in `ADMIN_EDITABLE` may be written through the overlay, so an
admin endpoint cannot be talked into redefining something that is not a price.

---

## The fee model

Two honest arrangements, and the product has to pick one and say which.

**`inclusive`** *(the default, and what is sold today)* — the mentor's listed
price is what the **founder** pays; the platform's cut comes out of it.

```
founder pays  = mentor price          ₹1,000
platform fee  = price × 20%           ₹  200
mentor gets   = price − platform fee  ₹  800
```

**`additive`** — the mentor's listed price is what the **mentor** keeps; the cut
is added on top.

```
mentor gets   = mentor price          ₹1,000
platform fee  = price × 20%           ₹  200
founder pays  = price + platform fee  ₹1,200
```

`inclusive` is the marketplace shape: a founder is quoted a mentor's price and
pays exactly that, and the split behind it is the platform's business rather
than a surcharge on the buyer.

The model is **stamped onto every booking at creation**, so changing it tomorrow
cannot rewrite what a session sold today was sold under. The same is true of the
mentor's price and the fee percentage: two snapshots taken at booking time and
never recomputed, because a mentor raising their rate tomorrow must not change
what is owed for a session sold today.

`split()` in `config.js` is **the only place the 80/20 is computed**. Everything
else — the payout, the refund, the admin ledger, the mentor's earnings — reads
the stamp. Two places computing the same split is how a mentor is paid one
number and shown another. The mentor's share is a *subtraction* rather than a
second percentage, so the two halves are guaranteed to add up to the whole.

`GET /api/config` publishes `platformFeePct`, `feeModel` and `payoutHoldHours`.
It is not a secret — the founder sees the whole split at checkout — and without
it every page that describes the deal before there is a mentor to quote has to
guess. The mentor application wizard once guessed, and promised applicants "you
keep every rupee you charge" under a deployment where the fee comes out of their
price.

---

## The meter

`gateway/money/meter.js` is the paywall, and it lives in the gateway because the
gateway is already the only thing every request passes through. The charge is
applied **before the proxy forwards**, so not one file inside `features/` has to
know that money exists.

The metered surface is exactly one route:

```js
const EXPERT_BOOKING = { method: 'POST', path: '/f/experts/api/bookings' };
```

A free mentor passes straight through. A paid mentor gets `402` with the quote,
a Razorpay order and a **15-minute slot hold**.

---

## Slot holds

`gateway/money/holds.js`. The Experts engine already refuses to book an hour
that is spoken for — a pending, rescheduled or confirmed booking takes its slot
off the market. That covers the whole life of a booking except the minute that
matters most.

**The gap:** a paid booking does not exist until the payment lands. The founder
picks Tuesday 10:30, is answered `402`, and goes off to a card form. For as long
as they are in it, that hour is open — to the next founder, and to the same
founder in another tab. Two people pay, one gets the hour, and the other is
holding a session they cannot use.

A hold is a claim on one mentor's hours, by one founder, that expires on its
own. Placed when the gateway answers `402`; released when the real booking
exists, when the founder walks away, or after **15 minutes**. It is deliberately
not a booking: no visible id, no status, no money, and stored apart so nothing
reading the ledger can mistake one for the other.

Every read-and-write happens inside one `mutate`, so two founders racing for the
same hour cannot both be told yes — the store's critical section decides, not
whoever's callback ran first.

---

## The lifecycle

```js
PAYMENT_STATUS = ['draft', 'payment_pending', 'paid', 'payment_failed',
                  'payment_cancelled', 'refunded', 'partially_refunded']
SESSION_STATUS = ['not_scheduled', 'scheduled', 'completed', 'cancelled', 'no_show']
PAYOUT_STATUS  = ['pending', 'eligible', 'processing', 'paid', 'failed',
                  'reversed', 'withheld']
OUTCOMES       = ['completed', 'mentor_no_show', 'mentor_cancelled',
                  'founder_no_show', 'both_no_show', 'technical_failure',
                  'rescheduled']
```

Legal moves are written out as tables rather than scattered `if` statements, so
an illegal one throws instead of quietly passing.

---

## The provider

`gateway/money/razorpay.js`. `node:crypto` and `fetch` only, no SDK — the two
things actually needed are an HMAC and one POST.

Three rules the file exists to enforce:

1. **The amount comes from the server.** An order is created from a booking
   record the server computed. The browser never sends an amount.
2. **A callback is not a payment.** The browser's "payment succeeded" is a hint;
   the webhook, signed with a secret only Razorpay and this process hold, is the
   fact.
3. **A duplicate event does nothing.** Every event id is recorded, and a second
   delivery returns the first outcome.

With no keys configured the module runs in **simulated** mode: orders are minted
locally and the whole lifecycle is exercisable, labelled as simulated everywhere
it surfaces. Going live is two values in `.env`; no code changes.

`KEY_ID` is public by design — the browser needs it for Checkout, and
`providerInfo()` hands out that one field. `KEY_SECRET` and `WEBHOOK_SECRET`
have **no accessor at all**: nothing outside the file can read them, no route
can return them, and `log.js` redacts them anyway.

### Settling an order

**A booking becomes paid in exactly one function, `settleOrder`, and only from a
fact the server established itself.** Three things reach it, none trusted on its
own account:

| Path | Why it is trusted |
|---|---|
| `POST /api/payments/webhook` | It carries an HMAC of its own raw body, computed with a secret only Razorpay and this process hold |
| `POST /api/payments/confirm` | **Not** trusted. The browser's signature proves it spoke to Razorpay about this order; it does not prove capture, and for UPI and netbanking those are minutes apart. With live keys, `confirm` puts the order id to the Razorpay API and settles on *that* answer. The browser's message is a trigger, not evidence |
| `POST /api/payments/reconcile` | The same API read without a browser involved — this is what recovers a payment whose webhook was never delivered |

The amount is checked against the booking on every path (`markPaid` throws on a
mismatch), and the order must belong to the founder asking about it.

### Why capture-then-refund rather than authorise-and-hold

Razorpay does support manual capture. It is still the wrong choice here, and the
reasoning is recorded in `money/refunds.js` rather than left to be rediscovered:

1. **UPI**, which is how most of this product's founders will pay, has no
   meaningful authorise-and-hold. The mandate flows that come closest are a
   different product with their own onboarding.
2. An authorised payment not captured within five days is **refunded
   automatically** by Razorpay. A mentor who takes a week to answer would have
   the payment silently vanish underneath the request.
3. Manual capture is an **account-level setting**, not a per-order flag. A
   deployment whose account does not have it enabled would create orders that
   never capture — and the failure is invisible until somebody has paid for a
   session the product never confirmed.

---

## Paying mentors

**Founders never pay mentors directly.** The founder pays ValWithProof; what the
mentor gets is a payout, and `payoutMode` decides how it reaches them.

### `manual` — the default, and what the platform does today

The whole payment stays in the platform's balance. Nothing is allocated at the
provider, so there is no transfer to hold, release or reverse, and every payout
row is `holdMode: 'platform'`.

When a session is judged delivered, `releaseToMentor` does not send anything —
it moves the payout to `ELIGIBLE` and stamps `dueAt`, the moment by which the
platform undertook to have paid. A person then sends the money by UPI and
records it, with its transaction reference, through
`POST /api/expert/:id/payout` with `{ manual: true, reference }`. The reference
is **required**: it is the only evidence the platform will ever hold that a
mentor was paid, and a payout marked paid with nothing behind it is worse than
one still showing as owed, because the queue stops asking about it.

`GET /api/payouts/due` (admin) is that queue — who is owed, how much, the UPI id
to send it to, the deadline, and whether it has gone past. The admin console's
Money screen renders it, and the mentor sees the same deadline against the same
session on their own earnings page.

The dispute window is zero under manual payouts, deliberately: the promise made
to mentors is 48 hours, a 72-hour hold inside a 48-hour promise is two rules that
cannot both be kept, and the money is still the platform's until somebody sends
it — so the window a dispute needs is the one before a person presses Record
payment.

**Where the mentor's money goes:** a UPI id, entered on their Payment setup page
and stored whole, because a UPI id is an address rather than a credential. Bank
account numbers are **not** stored (see below) — a mentor who can only take a
bank transfer is a support conversation rather than a plaintext account number
in a JSON file.

**What this gives up, said plainly:** a hand transfer is a promise rather than a
mechanism. Nothing retries, and nothing stops the platform being late. The
product answers that the only way software can — it writes down what is owed, to
whom, and when it was due, and shows it to both sides — and the discipline is a
person's.

### `route` — Razorpay Route

Set `VWP_PAYOUT_MODE=route`. Every path below still exists and is exercised by
`scripts/test-payments.js`, which pins that mode.

At capture, the mentor's share is allocated to their Razorpay **linked account**
as a transfer with `on_hold: true`. Razorpay holds it: the platform cannot spend
it and the mentor cannot withdraw it. Releasing the hold sends it; reversing it
brings it back. Neither happens until the settlement layer says so.

At capture, the mentor's share is allocated to their Razorpay **linked account**
as a transfer with `on_hold: true`. Razorpay holds it: the platform cannot spend
it and the mentor cannot withdraw it. Releasing the hold sends it; reversing it
brings it back. Neither happens until the settlement layer says so.

If the mentor has no active linked account yet, nothing is allocated — the whole
payment stays in the platform balance, recorded as `holdMode: 'platform'` so the
difference is visible rather than assumed, and the transfer is created at release
time instead.

This is a marketplace split with a settlement hold on it. It is **not** an escrow
arrangement and is deliberately never described as one, here or on any screen:
escrow means something specific and regulated, and this is not it.

`RAZORPAY_ROUTE=off` keeps Route out of a deployment whose account does not have
it activated. Payments still work; the mentor's share stays in the platform
balance and is recorded as owed.

### Payout accounts — `route` mode only

Under `manual`, `POST /api/payout/account` refuses with `manual_payouts`: a
mentor should not complete a days-long Razorpay KYC that nothing will ever use.

`gateway/money/payout-accounts.js`. Five states, ours rather than Razorpay's,
with `mapState` the single place the provider's vocabulary is translated:

| State | Means |
|---|---|
| `NOT_STARTED` | No linked account exists |
| `PENDING` | Created, and Razorpay has been asked for Route |
| `VERIFIED` | Razorpay has everything and is reviewing it |
| `RESTRICTED` | Razorpay wants something else, or has suspended the account |
| `ACTIVE` | Cleared — **the only state in which money may be sent** |

**Stored:** the linked-account id, the Route product id, the onboarding state,
what is outstanding, the last four digits of the settlement account and the name
on it.

**Not stored:** the account number. `submitSettlement` takes it as an argument,
posts it to Razorpay, and lets it fall out of scope. There is no field on any
record that holds one. (The `mentor_payouts` store *did* hold account numbers,
because before Route the platform paid out by hand. It is the live store again
under `manual` — but the account number did not come back with it: it holds a
UPI id, the name on the account and the last four digits of a PAN, and nothing
else. Under `route` it is still marked `legacy` so a mentor's console knows to
ask them to redo it in the Route form.)

---

## Settlement

`gateway/money/settlement.js`. **The rule the file exists to enforce: a
founder's money is not a mentor's money.**

A successful payment means one thing — the platform received it. It does not
mean anybody has earned it. The mentor earns it by turning up and delivering the
hour, and until this file has established that from records the *server* wrote,
the money stays where it is.

### What "delivered" is allowed to mean

Not "the founder's browser said so". Not "the mentor pressed Complete". `verdict()`
reads the meeting record — the one the **presence heartbeat** writes and neither
participant can post into — and applies the rules in the price list. A mentor
pressing Complete asks for that judgement to be made; it does not supply the
answer.

| Rule | Default | Environment |
|---|---:|---|
| Minimum presence, **per side** | 120 s | `VWP_MEETING_MIN_PRESENCE_SEC` |
| Minimum call duration | 300 s | `VWP_MEETING_MIN_DURATION_SEC` |
| Grace after the agreed start before absence is a no-show | 15 min | `VWP_MEETING_GRACE_MINUTES` |
| How long after the scheduled end the sweep waits before deciding | 30 min | `VWP_MEETING_SETTLE_AFTER_MINUTES` |
| Sweep interval | — | `VWP_SETTLE_SWEEP_MS` |

The sweep runs **every minute**: judge the meetings whose hour has finished,
release the payouts whose hold has elapsed, and chase anything the provider has
gone quiet about. A mentor who did not turn up produces a founder's refund here
without anybody having to complain first.

### The outcome table

Seven outcomes, each naming **both** numbers — what comes back to the founder,
and whether the platform keeps its fee. Written out rather than inferred,
because "we refund the founder" and "we waive our fee" are two decisions and a
product that only writes down the first makes the second by accident.

| Outcome | Refund | Platform keeps fee | Mentor paid |
|---|---:|---|---|
| `completed` — the session was delivered | 0 % | yes | yes |
| `mentor_no_show` — the mentor did not attend | **100 %** | **no** | no |
| `mentor_cancelled` | 100 % | no | no |
| `founder_no_show` | 0 % *(configurable)* | yes | **yes** |
| `both_no_show` | 100 % *(configurable)* | no | no |
| `technical_failure` | 100 % *(configurable)* | no | no |
| `rescheduled` — moved to another time | 0 % | yes | no (yet) |

`refundPct` is a percentage of what the founder actually paid.
`keepPlatformFee` decides whether the fee is retained out of whatever is *not*
refunded; on a 100 % refund it is meaningless and ignored.

**A mentor who does not turn up costs the platform its fee as well as the mentor
their money.** That is deliberate and it is the rule the whole feature was asked
for: the platform charges for a meeting that happened, and nothing happened.

### The watermark

The first time the module runs against a store it writes down when that was, and
the sweep leaves anything older alone. A booking made before automatic
settlement existed has no meeting record the attendance rules can be applied to
— the room may never have been opened in this product at all — and judging those
on the evidence available would read every one as "nobody turned up" and refund a
pile of sessions that actually happened. An administrator can still settle one by
hand with `force`, which is the right shape: a human deciding about a session
from before the rules existed, with their name on the decision.

Written once and never moved, so a restart does not reopen the question.

---

## The ledger

`gateway/money/ledger.js`. Three record types, kept apart from the booking they
belong to:

```
payments   what the founder paid, and what the provider says about it
payouts    what the mentor is owed, and where it is in getting there
refunds    what went back, why, and whether it landed
```

The booking already carries a payment status, a payout status and a refunded
total. Those stay — they are the booking's view of its own money and they drive
the lifecycle guards. What they **cannot** be is the ledger: a field on a
booking has no identity of its own, so it cannot carry a provider id, an attempt
count, an error from a failed call, or the moment each state was reached. It
cannot be looked up by transfer id when a webhook arrives naming only that. And
it cannot hold a unique constraint, which is the thing that actually stops a
mentor being paid twice.

**The booking says where it is; these rows say what happened.** Both are written
in the same code path and never by different callers.

Refunds **append rather than edit**. A refunded booking is a booking that
happened and was then refunded — two facts, both true.

---

## Refunds

`gateway/money/refunds.js` — one function, `cancelAndRefund`, because three
doors have to do the same thing:

- a founder or mentor cancels a session (`money/routes.js`)
- a mentor declines a request (`server.js`)
- a founder rejects the time a mentor proposed (`server.js`)

Deciding and sending are **one call**, and there is no way to do the first
without the second. `cancelBooking` writes what is owed into the ledger; a
caller that forgot the second half would leave a booking whose own history says
"refunded ₹1,200" while Razorpay has returned nothing — the worst shape a money
bug takes, because both records are internally consistent and only the founder's
bank knows.

Instant-meeting requests that are declined, cancelled or unanswered refund
through the same machinery. A mentor who says no has cost the founder nothing
but a minute.

---

## Booking ownership

`gateway/money/ownership.js`. The Experts engine is single-tenant: its bookings
carry no founder id, and `data/account.json` holds exactly one founder, because
when it was written a founder was a role rather than an account.

Founders are accounts now — with payments and sessions they paid real money for
— and that assumption became a bug with a privacy edge: every founder saw every
other founder's bookings and messages.

The engine is not going to be rewritten for this, and it does not need to be.
The gateway already stands in front of every request it answers, so it holds the
one fact the engine never recorded:

```
booking id → the founder who created it
```

Written when the booking is created (the gateway is already there, gating
payment), read on the way back to filter what each founder may see.

Bookings made before this existed have no owner and are shown to **everyone**
rather than to no one — hiding real records somebody made yesterday to enforce a
rule invented today breaks a working product to satisfy a tidiness argument.
They are marked `legacy: true` so the distinction is visible, and they age out.

---

## Operator checklist

- [ ] Razorpay keys set (test keys in development — **never live keys locally**)
- [ ] `RAZORPAY_WEBHOOK_SECRET` set and the webhook pointed at
      `https://<domain>/api/payments/webhook`
- [ ] Under `manual` (the default): somebody actually watches the payout queue.
      Nothing on this deploy chases a late payout; `GET /api/payouts/due` and the
      admin Money screen mark one overdue, and that is the whole mechanism
- [ ] Under `VWP_PAYOUT_MODE=route`: Route activated on the account, or
      `RAZORPAY_ROUTE=off`
- [ ] The published refund policy at `/privacy` and `/terms` matches
      `money/config.js` — a policy that disagrees with the code is the one kind
      of wrong that costs somebody money and gets a payment account suspended
- [ ] `VWP_EXPERT_FEE_MODEL` matches what the mentor application wizard promises
- [ ] The boot banner reads `Payments razorpay · live` and `Payouts …` as
      intended — a simulated payment and a live one look identical in every
      other line of output

`docs/PAYMENTS.md` has the Razorpay dashboard configuration each of these needs.
