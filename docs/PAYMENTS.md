# Payments, payouts and refunds

How a founder's money reaches a mentor, and every place it deliberately does
not.

The rule the whole system is arranged around:

> **A founder's money is not a mentor's money.**
> A successful payment means *ValWithProof received it*. It does not mean
> anybody has earned it. The mentor earns it by turning up and delivering the
> hour — and the server establishes that from records neither participant can
> write.

```
                             ₹1,000
  Founder ──── Razorpay Checkout ────► ValWithProof (Razorpay account)
                UPI · credit card                │
                debit card · netbanking          │  mentor's ₹800 allocated
                                                 │  and HELD (on_hold: true)
                                                 ▼
                                     ┌───────────────────────┐
                                     │  the meeting happens  │
                                     └───────────┬───────────┘
                       delivered                 │                mentor absent
            ┌────────────────────────────────────┴──────────────────────────┐
            ▼                                                               ▼
   release the hold                                            refund, reverse_all
   mentor  ₹800                                                mentor    ₹0
   platform ₹200                                               platform  ₹0
                                                               founder   ₹1,000 back
```

Nothing here is escrow, and it is never described as one on any screen: it is a
marketplace split with a settlement hold on it. Escrow means something specific
and regulated, and this is not that.

---

## 1. Razorpay setup

You need one Razorpay account, in the platform's name. Mentors do **not** have
Razorpay accounts of their own — they get *linked accounts* underneath the
platform's, created by this product through the API.

In the Razorpay Dashboard:

1. **Settings → API Keys** — generate keys. Test keys are `rzp_test_…`,
   production keys are `rzp_live_…`.
2. **Settings → Configuration → Webhooks** — add the webhook (section 7).
3. **Products → Route** — request activation. Route is what lets one payment be
   split between the platform and a mentor. It requires the platform account's
   own KYC to be complete, and **Razorpay has to approve it**; until then, the
   product still takes payments and records what each mentor is owed, it just
   cannot transfer automatically.
4. **Settings → Payment Methods** — make sure UPI, cards and netbanking are all
   enabled on the account (section 4).

There is no SDK. `gateway/money/razorpay.js` uses `fetch` and `node:crypto`,
and it is the only file in the product where the secret key is put into a
header.

---

## 2. Test mode first

Nothing in this system needs live keys to be exercised.

| Configuration | What happens |
|---|---|
| No keys at all | **Simulated.** Orders are minted locally, the full lifecycle — capture, hold, payout, refund, reversal — runs and is recorded, and nothing reaches a bank. Every simulated id says so (`order_sim_…`, `acc_sim_…`). |
| `rzp_test_…` keys | Real Razorpay, test mode. Real orders, real Checkout, real webhooks, test cards and the test UPI flow. No real money. |
| `rzp_live_…` keys | Real money. Only after section 13. |

```bash
cp .env.example .env          # placeholders only; nothing real is committed
npm run setup
npm start                     # simulated: the boot banner says so, loudly
```

The boot banner names both directions, because they fail separately:

```
  Payments     razorpay · live · test keys
  Payouts      razorpay route · test mode — subject to Route being activated
```

A live deployment with no `RAZORPAY_WEBHOOK_SECRET` is the dangerous middle
state — Checkout works, money moves, and every webhook is rejected as unsigned.
The banner says that out loud too.

**Test suites**

```bash
npm run test:payments     # the settlement suite — 120 checks, simulated mode
npm run test:money        # payments, access, messaging, meeting lifecycle
npm run build             # portals compile, no compiler shipped
npm run preflight         # deploy-time configuration check
```

`scripts/test-payments.js` runs a real gateway over real HTTP with a scratch
data directory, a real webhook secret and real HMAC signatures. What it cannot
cover is Razorpay's own answers and Route activation; those are section 13.

---

## 3. Payment Gateway configuration

**Orders are created server-side, always.** `POST /api/expert/book` computes the
price from the mentor's record and creates the Razorpay order from that number.
The browser never sends an amount — there is no field in any request body that
can change what is charged, and `scripts/test-payments.js` asserts it by
posting four different ones.

```
POST /api/expert/book         { mentorId, sessionMins?, slot?, idempotencyKey }
  → creates the booking (server-priced)
  → creates the Razorpay order
  → opens the payment row in the ledger
  → answers { booking, payment: { orderId, amountPaise, breakdown }, provider: { keyId } }
```

`provider.keyId` is the **publishable** key id. `RAZORPAY_KEY_SECRET` and
`RAZORPAY_WEBHOOK_SECRET` have no accessor anywhere in the codebase — no route
can return them, and `gateway/log.js` redacts them from log lines.

**One booking has one order, forever.** A double-clicked Pay, a reopened sheet,
a second tab and a resume from the Pay Now bar all land on the same order.
`attachOrder` is first-writer-wins; an order that loses that race is abandoned
unpaid, and is still searchable by `findByOrderId` so a payment that somehow
lands on it can never become money with no booking attached.

---

## 4. UPI, cards and net banking

Configured in two places, and both have to agree:

**In the Razorpay Dashboard** — Settings → Payment Methods. UPI, Cards
(credit and debit) and Netbanking must be enabled on the account. Nothing in
the code can enable a method the account does not have.

**In the checkout sheet** — `shell/assets/pay.js` names the blocks explicitly
rather than leaving them to the default, so the first thing an Indian founder
sees is a UPI field and not a card form:

```js
config: { display: {
  blocks: {
    upi:        { name: 'Pay by UPI',            instruments: [{ method: 'upi' }] },
    cards:      { name: 'Credit or debit card',  instruments: [{ method: 'card' }] },
    netbanking: { name: 'Net banking',           instruments: [{ method: 'netbanking' }] },
    other:      { name: 'Wallets',               instruments: [{ method: 'wallet' }] },
  },
  sequence: ['block.upi', 'block.cards', 'block.netbanking', 'block.other'],
  preferences: { show_default_blocks: true },
} }
```

Razorpay's `card` method is credit **and** debit; there is no separate
instrument for the two, which is why one block is labelled for both rather than
one of them being quietly hidden.

**Nothing sensitive touches this product.** Card numbers, CVVs and UPI PINs are
entered in Razorpay's own window. The ledger holds order ids, payment ids,
amounts and statuses, and `test-payments.js` greps the stored files to prove it.

**Asynchronous methods are a first-class case.** A UPI collect is approved in a
banking app ninety seconds after the browser has moved on; a netbanking redirect
lands after the tab is gone. Both are `payment_pending` — a real answer, shown
as "waiting for your bank", not a failure and not a false success.

---

## 5. Route and linked accounts

Route is Razorpay's marketplace product. The platform takes one payment;
Razorpay splits it. The mentor's share goes to a **linked account** in the
mentor's own name; the platform's fee is simply never transferred, which is how
it stays with the platform without a second movement of money.

The exact API surface this product uses, all in `gateway/money/razorpay.js`:

| What | Call |
|---|---|
| Create a linked account | `POST /v2/accounts` |
| Fetch one | `GET /v2/accounts/:id` |
| Add the person behind it | `POST /v2/accounts/:id/stakeholders` |
| Ask for Route on it | `POST /v2/accounts/:id/products` `{ product_name: 'route', tnc_accepted: true }` |
| Send settlement bank details | `PATCH /v2/accounts/:id/products/:productId` `{ settlements: { account_number, ifsc_code, beneficiary_name } }` |
| Allocate a share of a payment, held | `POST /v1/payments/:id/transfers` `{ transfers: [{ account, amount, currency, on_hold: true }] }` |
| What is already allocated | `GET /v1/payments/:id/transfers` |
| Release the hold | `PATCH /v1/transfers/:id` `{ on_hold: false }` |
| Take it back | `POST /v1/transfers/:id/reversals` |
| Refund and reverse in one instruction | `POST /v1/payments/:id/refund` `{ amount, reverse_all: true }` |
| Pay out of the platform balance | `POST /v1/transfers` |

Account-onboarding endpoints are `/v2`; payment endpoints are `/v1`. The one
`api()` helper routes by the version in the path.

**`RAZORPAY_ROUTE=off`** keeps every one of these out of a deployment whose
account does not have Route activated. Payments still work; the mentor's share
stays in the platform balance, the payout row records `holdMode: 'platform'`,
and the admin Ledger says so at the top of the page.

---

## 6. Mentor payout onboarding

A mentor cannot be paid until Razorpay knows who they are and has cleared them.
That is Route's requirement, and it is the right one — the alternative is a
database full of strangers' bank accounts and somebody making transfers by hand
on a Friday afternoon.

**Mentor portal → Payment setup.** One form; three API calls behind it.

```
POST /api/payout/account   { beneficiaryName, accountNumber, ifsc, bankName, tncAccepted: true }
  1. POST /v2/accounts                             create the linked account
  2. POST /v2/accounts/:id/products                request Route
  3. PATCH /v2/accounts/:id/products/:productId    send the bank details
```

### The five states

| State | Means | Can be paid |
|---|---|---|
| `NOT_STARTED` | No linked account exists | no |
| `PENDING` | Created, Route requested | no |
| `VERIFIED` | Razorpay has everything and is reviewing | no |
| `RESTRICTED` | Razorpay wants something else, or has suspended it | no |
| `ACTIVE` | Cleared | **yes — and only here** |

They are ours, not Razorpay's. `mapState()` in
`gateway/money/payout-accounts.js` is the single place the provider's
`activation_status` is translated:

```
activated           → ACTIVE
under_review        → VERIFIED
needs_clarification → RESTRICTED
suspended           → RESTRICTED       (and an account-level suspension outranks everything)
requested           → PENDING
```

The state moves on its own when Razorpay says so: the `product.route.*`
webhooks write it without a round trip, and the mentor's **Check status** button
polls `GET /v2/accounts/:id/products/:productId` for anybody who cannot wait.

### What is stored, and what is not

**Stored:** the linked-account id, the Route product id, the state, whatever
Razorpay says is still outstanding, the last four digits of the settlement
account, the IFSC, and the name on it.

**Not stored:** the account number. `submitSettlement` takes it as an argument,
posts it to Razorpay, and lets it fall out of scope. There is no field on any
record that holds one, and the test suite asserts the number does not appear
anywhere in `data/payout_accounts.json`.

The older `mentor_payouts.json` store **did** hold full account numbers,
because before Route somebody had to make the transfer by hand. It is read for
display and migration and never added to; a mentor with one of those records is
shown a banner telling them to re-enter their details.

**UPI is not a payout destination.** Route settles to a bank account. A mentor
who previously gave a UPI id has to provide an account number and IFSC.

---

## 7. Webhooks

`POST /api/payments/webhook`, signed with `RAZORPAY_WEBHOOK_SECRET`.

In the Razorpay Dashboard → Settings → Webhooks, add
`https://<your-domain>/api/payments/webhook`, set the secret, and subscribe to:

**Payments and orders** — `payment.authorized`, `payment.captured`,
`payment.failed`, `order.paid`

**Refunds** — `refund.created`, `refund.processed`, `refund.failed`,
`refund.speed_changed`

**Route** — `transfer.processed`, `transfer.failed`, `settlement.processed`,
`product.route.activated`, `product.route.under_review`,
`product.route.needs_clarification`

**Disputes** (already handled) — `payment.dispute.created`, `.won`, `.lost`,
`.closed`

### The order of operations, which is the whole safety story

```
raw body → verify HMAC → parse → claim the event id → act → record the outcome
```

* A payload that fails the signature check is **never parsed**. It gets no
  further than a string.
* The event id is claimed in one critical section, so two copies of the same
  delivery arriving together cannot both see "new". The second is answered
  `200 { duplicate: true }` and does nothing.
* A claim taken and then not usable — Razorpay unreachable mid-verification —
  is released, so a retry of a payment that really did succeed is not swallowed
  as a duplicate forever.
* An event the product has no opinion about is answered `200 { ignored }`.
  Razorpay retries anything it is not acknowledged, so treating an
  uninteresting event as a failure buys an infinite retry loop and nothing else.

**A webhook is not the only way in.** `POST /api/payments/reconcile` asks
Razorpay what actually happened to an order and settles on that answer — it
takes no amount and no status from its caller, only an order id that must
already belong to one of the caller's own bookings. That is what recovers a
payment whose webhook was never delivered. The payment sheet polls it while a
UPI collect is outstanding.

`POST /api/expert/:id/reconcile` (administrators) does the same for a payout or
refund stuck at `PROCESSING`.

---

## 8. Environment variables

```bash
# ── the provider ────────────────────────────────────────────────────────
RAZORPAY_KEY_ID=              # rzp_test_… then rzp_live_…; empty = simulated
RAZORPAY_KEY_SECRET=          # never leaves the server
RAZORPAY_WEBHOOK_SECRET=      # the secret set on the webhook in the dashboard
RAZORPAY_ROUTE=               # "off" to disable Route on this deployment

# ── the split ───────────────────────────────────────────────────────────
VWP_EXPERT_FEE_MODEL=inclusive     # or "additive"
VWP_EXPERT_PLATFORM_FEE_PCT=20
VWP_EXPERT_DEFAULT_PRICE_INR=1000

# ── when the mentor's share is released ─────────────────────────────────
VWP_PAYOUT_HOLD_HOURS=72           # 0 releases as soon as the meeting passes

# ── what each outcome is worth to the founder, as a % of what they paid ──
VWP_FOUNDER_NO_SHOW_REFUND_PCT=0
VWP_BOTH_NO_SHOW_REFUND_PCT=100
VWP_TECH_FAILURE_REFUND_PCT=100
#   a mentor no-show is always 100% and is not configurable

# ── cancellations, unchanged ────────────────────────────────────────────
VWP_REFUND_FULL_HOURS=24
VWP_REFUND_LATE_PCT=50
VWP_REFUND_NO_SHOW_PCT=100
VWP_REFUND_PLATFORM_FEE=true

# ── when a meeting counts as delivered ──────────────────────────────────
VWP_MEETING_MIN_PRESENCE_SEC=120       # per side, from the attendance log
VWP_MEETING_MIN_DURATION_SEC=300
VWP_MEETING_GRACE_MINUTES=15
VWP_MEETING_SETTLE_AFTER_MINUTES=30    # after the scheduled end, before judging
VWP_SETTLE_SWEEP_MS=60000
```

Everything under "the split", "when the mentor's share is released", the
outcome table and the completion rules is also editable from the admin Pricing
console without a deploy — the environment is the middle layer, and
`data/pricing.json` overlays it.

**`.env.example` holds placeholders only.** It is committed; `.env` is not, and
`.gitignore` covers `.env.*` so a `.env.live-backup` cannot be committed either.

---

## 9. Database changes

The store is **one JSON document per collection** —
`gateway/money/store.js`, with a driver behind it: files in `DATA_DIR`
(`json`), nothing (`memory`), or one Postgres row per collection with
compare-and-swap on a version column (`supabase`, `supabase/migrations/0001`).

That shape is why the tables below are **collections with in-store constraints**
rather than SQL tables with `UNIQUE` indexes. There is no schema migration to
run: a collection appears the first time it is written. Every constraint is
enforced inside `mutate` — in the same critical section as the read that checks
it — which on the `supabase` driver is a real cross-process guarantee from
Postgres, and on `json`/`memory` holds within one Node process and not across
two. That caveat applies to the whole money layer and is not new.

### New collections

**`payments`** — one row per booking

| field | notes |
|---|---|
| `id`, `bookingId`, `founderId`, `mentorId` | |
| `razorpayOrderId`, `razorpayPaymentId` | both unique across the collection |
| `amountPaise`, `currency`, `method` | integer paise, `INR` |
| `status` | `CREATED · PENDING · CAPTURED · FAILED · REFUNDED · PARTIALLY_REFUNDED` |
| `refundedPaise`, `capturedAt`, `createdAt`, `updatedAt`, `events[]` | |

Constraints: one row per `bookingId`; `razorpayOrderId` unique; a second,
different `razorpayPaymentId` for a booking is refused as `DUPLICATE_PAYMENT`.

**`payouts`** — one row per booking

| field | notes |
|---|---|
| `id`, `bookingId`, `mentorId` | |
| `grossPaise`, `mentorPaise`, `platformFeePaise` | `mentor + fee === gross`, always |
| `status` | `PENDING · ELIGIBLE · PROCESSING · PAID · FAILED · REVERSED` |
| `holdMode` | `route` (held at Razorpay) or `platform` (still in the platform balance) |
| `razorpayTransferId`, `razorpayReversalId` | transfer id unique |
| `attempts`, `lastError`, `createdAt`, `paidAt`, `reversedAt`, `events[]` | |

**`refunds`** — one row per booking **and reason**

| field | notes |
|---|---|
| `id`, `key` (`bookingId:reason`), `bookingId` | `key` unique |
| `razorpayPaymentId`, `razorpayRefundId` | refund id unique |
| `amountPaise`, `reason`, `policy` | |
| `status` | `PENDING · PROCESSING · COMPLETED · FAILED` |
| `attempts`, `lastError`, `createdAt`, `completedAt`, `events[]` | |

Keyed on booking *and* reason so a mentor-no-show refund and a later goodwill
refund are two rows and two refunds, while two deliveries of one decision are
one row and one refund.

**`payout_accounts`** — one entry per mentor: `linkedAccountId`, `productId`,
`state`, `requirements[]`, `holderName`, `bankName`, `ifsc`, `accountLast4`.
No account number. Ever.

**`money_audit`** — append-only, capped at 5,000 lines:
`{ at, event, bookingId, actor, amountPaise, detail }`.

### Changed

* `expert_bookings` rows gain `feeModel`, `outcome`, `outcomeAt`, `outcomeBy`,
  `orderIds[]`, `payoutTransferId`, `payoutReversalId`, `payoutReversedAt`,
  `payoutError`. Existing rows are unaffected and read correctly — every
  consumer falls back when the field is absent.
* `meetings` rows gain `attendance: { mentor, founder }`, each
  `{ firstAt, lastAt, msPresent, joins }` — written by the server from the
  presence heartbeat, **never** read from a request body.

### Audit events

`payment.created` · `payment.captured` · `booking.confirmed` ·
`payout.held` · `payout.deferred` · `meeting.completed` · `meeting.<outcome>` ·
`payout.initiated` · `payout.completed` · `payout.failed` ·
`refund.initiated` · `refund.completed` · `refund.failed` · `refund.blocked` ·
`transfer.reversed` · `payout_account.submitted` · `payout_account.state`

`GET /api/admin/ledger/audit?bookingId=…` is how a support conversation about
one payment is actually conducted.

### Exceptions

`GET /api/admin/ledger` assembles these on every read rather than storing them,
so a row that stops being a problem stops appearing and nothing has to remember
to clear a flag:

| Kind | Means |
|---|---|
| `payout_failed` | Razorpay refused the transfer |
| `payout_stuck` | in flight for over 30 minutes |
| `payout_reversed` | money that had settled was clawed back |
| `reversal_required` | a refund is owed on a session the mentor has already been paid for |
| `refund_failed` / `refund_stuck` | the refund was refused, or has not completed |
| `payment_without_id` | captured with no provider payment id |
| `payment_stale` | pending for over a day |
| `duplicate_payment` | two captures against one booking — real money at Razorpay this product holds nothing against |

---

## 10. The state machine

```
  BOOKING_CREATED          booking.paymentStatus = draft
        │
        │  POST /api/expert/book  → Razorpay order
        ▼
  PAYMENT_PENDING          payment row CREATED → PENDING
        │
        │  webhook payment.captured  (or confirm/reconcile, verified upstream)
        ▼
  PAYMENT_CAPTURED         payment row CAPTURED
  BOOKING_CONFIRMED        payout row PENDING · mentor's 80% held at Razorpay
        │
        │  the mentor accepts → markScheduled
        ▼
  MEETING_SCHEDULED
        │
        │  somebody opens the room → startedAt, attendance begins
        ▼
  MEETING_STARTED
        │
        ├── both present, long enough ──► MEETING_COMPLETED
        │                                     │  payoutHoldHours elapses
        │                                     ▼
        │                                 PAYOUT_ELIGIBLE
        │                                     │  PATCH /transfers/:id {on_hold:false}
        │                                     ▼
        │                                 MENTOR_PAID          payout PAID
        │
        └── the mentor never joined ────► MENTOR_NO_SHOW
                                              │  refund + reverse_all
                                              ▼
                                          REFUND_PENDING → REFUNDED
                                          payout REVERSED · platform fee ₹0
```

Three tables enforce it, and an illegal move throws rather than quietly
passing:

* `PAYMENT_MOVES` / `SESSION_MOVES` in `gateway/money/experts.js` — the
  booking's own lifecycle
* `PAYMENT_MOVES` / `PAYOUT_MOVES` / `REFUND_MOVES` in
  `gateway/money/ledger.js` — the ledger rows

**`REFUNDED → MENTOR_PAID` is unreachable.** A refund reverses the payout, and
`REVERSED` has no moves out of it in `PAYOUT_MOVES`, so no code path can claim,
release or pay a reversed payout.

**`MENTOR_PAID → REFUNDED` is refused, not performed.** `sendRefund` checks the
payout row first; if the mentor already has the money it records
`refund.blocked`, raises a `reversal_required` exception in the admin Ledger,
and stops. Paying the founder back out of the platform's pocket while the mentor
keeps their share is a decision a person makes, not a sweep.

That decision has its own door:

```
POST /api/expert/:id/reverse-payout   { reason }     administrators only
```

The **only** way a `PAID` payout becomes anything else. Nothing automatic
reaches it — not the sweep, not a webhook, not a cancellation. It calls
`POST /v1/transfers/:id/reversals`, moves the payout to `REVERSED`, clears the
exception, and writes `transfer.reversed` into the audit trail with the
administrator's name on it. Once reversed, the payout can never be claimed,
released or paid again.

```
POST /api/expert/:id/refund   { amountPaise?, reason }   administrators only
```

A refund the outcome table did not decide — a goodwill refund, a dispute
settled by hand, the second capture of a double charge. The amount is **clamped
server-side** to what the founder actually paid minus what has already come
back: an administrator may decide to refund, and may not decide to refund more
money than exists. If the mentor has already been paid, this refuses with
`reversal_required` rather than refunding around them.

### Who may move what

| Transition | Who |
|---|---|
| Create a booking and an order | the founder, for themselves |
| Mark a booking paid | **only** `settleOrder`, from a verified provider fact |
| Judge a meeting | the server, from the attendance log |
| Ask for that judgement | the mentor on the booking, or an administrator |
| Force an outcome | an administrator only, recorded with their name |
| Release a payout | an administrator, and only through the settlement layer |
| Refund | the settlement layer; no caller names an amount |

A founder's browser cannot reach completion at all, and a mentor cannot trigger
their own payout. `test-payments.js` asserts both.

---

## 11. Refund rules

Every outcome names **both** numbers — what comes back to the founder, and
whether the platform keeps its fee — because "we refund the founder" and "we
waive our fee" are two decisions and a product that writes down only the first
makes the second by accident.

| Outcome | Founder gets back | Platform fee | Mentor |
|---|---|---|---|
| `completed` | — | kept | **80%** |
| `mentor_no_show` | **100%** | **₹0** | **₹0** |
| `mentor_cancelled` | 100% | ₹0 | ₹0 |
| `founder_no_show` | `VWP_FOUNDER_NO_SHOW_REFUND_PCT` (default **0%**) | kept | 80% |
| `both_no_show` | `VWP_BOTH_NO_SHOW_REFUND_PCT` (default **100%**) | ₹0 | ₹0 |
| `technical_failure` | `VWP_TECH_FAILURE_REFUND_PCT` (default **100%**) | ₹0 | ₹0 |
| `rescheduled` | — | — | not yet payable |

Cancellations before the meeting keep their own, older policy
(`refundPolicy` in the price list):

| Cancellation | Refund |
|---|---|
| Founder, ≥ `VWP_REFUND_FULL_HOURS` before | 100% |
| Founder, inside that window | `VWP_REFUND_LATE_PCT` (50%) |
| Mentor cancels | 100% |
| Mentor declines a request, or proposes a time the founder cannot make | 100%, fee included — the platform delivered nothing |

**A 100% refund is 100% of what the founder paid, platform fee included.**
`refundPlatformFee` decides whether the fee comes back on a *partial* refund;
on a full one it is meaningless and ignored.

Refunds are idempotent by construction: `openRefund` creates one row per
`bookingId:reason`, `claimRefund` moves it to `PROCESSING` in one critical
section, and exactly one caller is told `claimed: true`. Everything else — a
webhook retry, a second sweep, an administrator's second click — is told
"already in flight" or "already refunded" and does nothing.

---

## 12. Payout rules

```
mentor_amount = founder_total − platform_fee
platform_fee  = round(founder_total × feePct / 100)
```

Integer paise throughout. The mentor's share is a **subtraction**, never a
second percentage, so the two halves always add up to exactly the whole.

### When a meeting counts as delivered

Judged by `verdict()` in `gateway/money/settlement.js`, from the meeting record
and nothing else:

1. the booking is paid;
2. the room exists and was opened (`startedAt`);
3. **both** sides appear in the attendance log;
4. each was present at least `VWP_MEETING_MIN_PRESENCE_SEC`;
5. the call lasted at least `VWP_MEETING_MIN_DURATION_SEC`;
6. the meeting has finished, or its scheduled end plus
   `VWP_MEETING_SETTLE_AFTER_MINUTES` has passed.

Any of 3–5 failing produces the matching no-show or `technical_failure`, and
the money follows section 11.

**Attendance is server-written.** `accrueAttendance` in `gateway/server.js` folds
each presence heartbeat into `firstAt / lastAt / msPresent / joins`; a gap
longer than 60s is not counted, so a tab left open overnight does not read as an
eight-hour meeting. `shapeMeeting` takes `attendance` from the previous record
only — posting `{"attendance":{"mentor":{"msPresent":9999999}}}` changes
nothing.

### The sweep, and what it deliberately ignores

Every `VWP_SETTLE_SWEEP_MS` the settlement layer re-reads the world and decides
whatever has become decidable: judge the meetings whose hour has finished,
release the payouts whose hold has elapsed, chase anything the provider has
gone quiet about. A sweep rather than a timer per meeting, because a timer does
not survive a restart, does not know about a booking made after it was set, and
fires for meetings that were cancelled in between.

**It will not touch a booking older than itself.** The first time the module
runs against a store it writes the moment into `settlement_state`, and the
sweep leaves anything created before that alone. A booking from before
automatic settlement existed has no meeting record the attendance rules can be
applied to — the room may never have been opened in this product at all —
and judging those on the evidence available would read every one of them as
"nobody turned up" and refund a pile of sessions that actually happened.

The watermark is written once and never moved, so a restart or a redeploy does
not reopen the question. An administrator can still settle one of those by hand
(`POST /api/expert/:id/complete { force: true, outcome }`), which is the right
shape: a person deciding about a session from before the rules existed, with
their name on the decision in the audit trail.

`scripts/test-payments.js` asserts it, by starting a second gateway against a
store full of bookings and checking that it changes nothing.

### Releasing it

* At capture: the mentor's share is transferred to their linked account with
  `on_hold: true`. If they have no `ACTIVE` account yet, nothing is transferred
  and the payout row records `holdMode: 'platform'`.
* On a delivered outcome: the booking becomes payout-eligible after
  `VWP_PAYOUT_HOLD_HOURS` (default 72 — the dispute window; `0` releases
  immediately).
* The sweep, every `VWP_SETTLE_SWEEP_MS`, releases what is eligible:
  `PATCH /v1/transfers/:id { on_hold: false }`, or creates the transfer then if
  there was none.
* `transfer.processed` confirms it. `PROCESSING` rows are chased by
  `reconcile()`.

**Idempotency.** `claimPayout` moves the row `PENDING|ELIGIBLE|FAILED →
PROCESSING` in one critical section and returns `claimed: true` to exactly one
caller. Before creating a transfer, `holdMentorShare` asks Razorpay
`GET /v1/payments/:id/transfers` — idempotency against the **provider**, not
merely against our own store, because a process that crashed after the POST and
before the write would otherwise make a second transfer, and that one is real
money.

`releaseToMentor` additionally refuses when: the outcome does not owe the mentor
anything; any refund row for the booking is `PENDING`, `PROCESSING` or
`COMPLETED`; the hold window has not elapsed; the payout is already `PAID`,
`PROCESSING` or `REVERSED`; or the mentor's payout account is not `ACTIVE`.

---

## 13. Going live

Nothing below is optional, and several lines are **not in this repository's
control** — they need somebody to click something in a Razorpay dashboard and
wait for an approval.

### Razorpay dashboard

- [ ] Platform account KYC complete and activated
- [ ] **Route requested and approved** on the platform account
      (Products → Route). Until this is approved, no transfer API call will
      succeed — set `RAZORPAY_ROUTE=off` in the meantime and the product
      records what each mentor is owed instead of transferring it
- [ ] Payment methods enabled: UPI, Cards (credit + debit), Netbanking
- [ ] Webhook created at `https://<domain>/api/payments/webhook` with a secret,
      subscribed to every event in section 7
- [ ] Live API keys generated

### This deployment

- [ ] `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` set to `rzp_live_…`
- [ ] `RAZORPAY_WEBHOOK_SECRET` matches the dashboard **exactly** — a live
      deployment with a mismatched secret rejects every webhook and captures
      payments it never learns about
- [ ] `RAZORPAY_ROUTE` unset (or not `off`) once Route is approved
- [ ] `VWP_STORE=supabase` — the `json` driver's critical section holds within
      one Node process and is worthless across two, and a container with an
      ephemeral filesystem loses the ledger on restart
- [ ] `PUBLIC_URL` set to the real domain
- [ ] The boot banner reads `Payments  razorpay · live · production keys` and
      `Payouts  razorpay route · live`

### Verified end to end in **test mode** before any of the above

- [ ] a real test payment by UPI, by card and by netbanking
- [ ] a payment abandoned at Checkout leaves a resumable booking, not a charge
- [ ] a failed test payment shows as failed and can be retried
- [ ] the webhook arrives, is accepted, and settles the booking
- [ ] replaying that webhook changes nothing
- [ ] one mentor completes Route onboarding and reaches `ACTIVE`
- [ ] a completed meeting transfers 80% and the platform keeps 20%
- [ ] a mentor no-show refunds 100% and reverses the transfer
- [ ] `npm run test:payments`, `npm run test:money`, `npm run build`,
      `npm run preflight` all pass

### What cannot be finished from code

Route activation, the platform's own KYC, each mentor's linked-account
verification, and the live keys are all Razorpay-side approvals. Until they are
granted, this system is complete and correct in **test and simulated mode** and
is not production-ready — and it says so on its own boot banner, in the admin
Ledger, and on every mentor's payout page rather than pretending otherwise.

---

## Where the code is

| File | What it owns |
|---|---|
| `gateway/money/config.js` | the price list, the fee model, the outcome table, the completion rules, `split()` |
| `gateway/money/experts.js` | bookings — pricing snapshot, payment/session/payout lifecycle, outcomes |
| `gateway/money/ledger.js` | `payments` / `payouts` / `refunds` rows, their state machines, the claims, the audit trail |
| `gateway/money/razorpay.js` | every call to Razorpay, and the only place a secret is put into a header |
| `gateway/money/payout-accounts.js` | Route onboarding and the five states |
| `gateway/money/settlement.js` | judging a meeting, releasing a payout, sending a refund, the sweep |
| `gateway/money/refunds.js` | cancellations, delegating to the same refund claim |
| `gateway/money/routes.js` | every HTTP endpoint, the webhook, the admin ledger |
| `gateway/server.js` | attendance from the presence heartbeat; wiring the sweep |
| `shell/assets/pay.js` | the founder's payment sheet and receipts |
| `shell/portals/mentor-portal.html` | Payment setup, earnings |
| `shell/portals/admin-portal.html` | Money, Ledger |
| `scripts/test-payments.js` | the settlement suite |
