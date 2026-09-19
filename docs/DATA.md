# Data and storage

There are three places state lives, and the difference between them is the
single most important thing to understand before deploying this product.

| | What | Driver | Survives a restart? |
|---|---|---|---|
| **The store** | Everything the money layer and its neighbours write | `json` \| `memory` \| `supabase` (`VWP_STORE`) | Depends on the driver |
| **The synchronous files** | Credentials, sessions, the mentor registry, meetings, threads, support | Filesystem, always | Only with a disk — or `VWP_STATE_SYNC` |
| **The engines' own data** | Each engine's private store | Whatever that engine does | Experts is mirrored; the rest are rebuildable |

---

## The store

`gateway/money/store.js` is **the only module in the money layer that touches
storage**. `experts.js`, `razorpay.js`, `ledger.js` and `routes.js` all come
through it and know nothing about where the bytes end up — no file paths, no
SQL, no `node:fs` import anywhere above that line. That is what makes moving off
the filesystem a one-file change rather than a rewrite.

### The contract

```js
readJson(collection, fallback)          // read
mutate(collection, fallback, fn)        // read-modify-write, under a critical section
id()                                    // a new record id
```

`mutate(collection, fallback, fn)` is the whole safety story: `fn(current)` runs
with nothing else mutating that collection between its read and its write, and
**anything it throws leaves the collection exactly as it was** — which is how a
refused booking leaves no trace rather than half of one.

### The three drivers

| `VWP_STORE` | Storage | Critical section | Use for |
|---|---|---|---|
| `json` *(default)* | One file per collection in `DATA_DIR`, atomic rename | A per-process promise chain | A laptop, or one container with a volume |
| `memory` | Nothing on disk | Same | Tests and throwaway demos |
| `supabase` | One Postgres row per collection | **Compare-and-swap on a version column** | Ephemeral filesystems, or more than one process |

**The caveat, stated plainly:** the `json` and `memory` drivers get their
guarantee from a promise chain. It is real in one Node process and worthless
across two. Run this product behind more than one process on either of them and
one payment can admit two sessions. `supabase` is the driver that holds up,
because its guarantee comes from Postgres.

### Why compare-and-swap rather than `SELECT … FOR UPDATE`

A transaction would have to span a round trip while arbitrary JavaScript runs,
and PostgREST — what Supabase exposes over HTTP — cannot hold one open across
two requests. So:

1. read the row and its `version`
2. run `fn` on the value
3. write **only if** the version is still what was read
4. if not, somebody got there first — start again from 1

Step 3 is one `PATCH` with `version=eq.<what we read>` in the filter. Postgres
evaluates that predicate under the row lock it takes for the `UPDATE`, so of two
writers racing exactly one matches a row and the other updates zero. That is a
real critical section across any number of processes.

### The collections

| Collection | Written by | Holds |
|---|---|---|
| `expert_bookings` | `money/experts.js` | Every booking, with its stamped price, fee model and lifecycle status |
| `payments` | `money/ledger.js` | What the founder paid, and what the provider says about it |
| `payouts` | `money/ledger.js` | What the mentor is owed, and where it is in getting there |
| `refunds` | `money/ledger.js` | What went back, why, and whether it landed |
| `payment_events` | `money/razorpay.js` | Every provider event id seen, for idempotency |
| `payout_accounts` | `money/payout-accounts.js` | Razorpay linked accounts and their onboarding state |
| `mentor_payouts` | `gateway/money/experts.js` | Where to send a mentor's money. The live store again under `VWP_PAYOUT_MODE=manual` (a UPI id, the name on the account, the last four of a PAN — **never an account number**); marked `legacy` under `route`, where Razorpay holds the destination |
| `slot_holds` | `money/holds.js` | 15-minute claims on a mentor's hours during checkout |
| `booking_owners` | `money/ownership.js` | `bookingId → founderId`, the fact the Experts engine never recorded |
| `settlement_state` | `money/settlement.js` | The sweep's cursor and per-booking judgement state |
| `money_audit` | `money/ledger.js` | The audit trail |
| `pricing` | admin overlay | Price-list overrides applied without a deploy |
| `terms_acceptances` | `gateway/terms.js` | Who accepted which version of which document |
| `founder_profiles` | `gateway/founders.js` | The founder profile — claims, never verified. Also carries `meetLink`, the founder's own Meet room, which is deliberately **not** in `publicProfile`: it is a door, not a fact about the company |
| `ideas` | `gateway/ideas.js` | A founder's ideas and their per-idea `open` flag |
| `idea_offers` | `gateway/ideas.js` | "I would like to talk about this" |
| `journeys` | `gateway/journey.js` | One row per idea: which of the three runnable steps have been run over it, and a **summary** of each answer — never the engine's full response |
| `instant_requests` | `gateway/instant.js` | Live instant-meeting handshakes |
| `notifications` | `gateway/notifications.js` | The durable per-person bell feed |
| `investors` | `gateway/investors.js` | Investor accounts |
| `investor_intros` | `gateway/investors.js` | Introduction requests and their messages |
| `wallets`, `credit_ledger`, `credit_orders` | — | **Dead.** The credit wallet was removed; the files remain and nothing reads them |

### Constraints

There is no SQL table to hang a `UNIQUE` index off — the store is a JSON
document per collection — so every constraint is enforced **inside `mutate`**,
in the same critical section as the read that checks it:

```
payments   one row per bookingId · orderId unique · paymentId unique
payouts    one row per bookingId · transferId unique · dueAt is the
           deadline a manual payout was promised by, written once
refunds    one row per idempotency key (bookingId + reason) · refundId unique
```

`claimPayout` and `claimRefund` each move a row into a working state and report
whether **it** was the one that moved it, in a single critical section.
Everything that could pay a mentor or refund a founder goes through one of them,
so a webhook retry, a second tab, a sweep running while an administrator clicks,
and a process restarting mid-call all converge on exactly one attempt.

---

### Not stored anywhere

`gateway/log.js` keeps the last 60 warnings and errors in memory for the
administrator's System screen. It is bounded, redacted through the same
`redact()` as the log stream, and dropped on restart. It is a glance, not a
log store — retention belongs to the host.

---

## The synchronous files

`gateway/auth.js` reads `credentials.json` **synchronously, at import time** —
before any `await` in the process can have happened. That is deliberate (the
gate must exist before the first request) and it is exactly why those files
cannot go through the async store.

| File | Written by | Loss means |
|---|---|---|
| `credentials.json` | `auth.js` | Every account is gone |
| `sessions.json` | `auth.js` | Everyone is signed out |
| `mentors.json` | `server.js` | Every verification an administrator performed is undone |
| `meetings.json` | `server.js` | Every meeting room, chat, file and note |
| `threads.json` | `threads.js` | The founder ↔ mentor inbox |
| `support.json` | `support.js` | The ticket queue |
| `reminders_sent.json` | `reminders.js` | Reminders would be re-sent |

They live in `DATA_DIR` (default `./data`, `/data` in the container).

### `VWP_STATE_SYNC` — the alternative to a disk

`gateway/state-sync.js` mirrors those files into the same `vwp_store` table the
money driver uses, one collection each:

```
credentials.json      → datadir:credentials
sessions.json         → datadir:sessions
mentors.json          → datadir:mentors
meetings.json         → datadir:meetings
threads.json          → datadir:threads
support.json          → datadir:support
experts/briefs.json   → experts:briefs      ┐
experts/bookings.json → experts:bookings    │ polled, not pushed —
experts/threads.json  → experts:threads     │ a separate process writes them
experts/pitches.json  → experts:pitches     ┘
```

Writes are pushed with a **400 ms debounce** (a sign-up touches credentials and
then sessions — one round trip rather than three) and an 8-second timeout.

The read half runs *before* the gateway: `scripts/hydrate-state.js` pulls the
documents down into `DATA_DIR` and exits, then the gateway boots and reads a
populated directory exactly as it would on a laptop. That is why the Docker
`CMD` is `&&` and not `;`:

```
node scripts/hydrate-state.js && exec node gateway/server.js
```

The hydrate script exits non-zero if Supabase is configured and unreachable. A
gateway that boots on an empty `DATA_DIR` looks exactly like one that has lost
every account — and would then push that emptiness back over the top.

**What this is not:** there is no compare-and-swap here, because there is no
concurrency to protect against — one container, one gateway, one writer. Run two
and they will overwrite each other's accounts.

---

## The Supabase schema

One migration: `supabase/migrations/0001_vwp_store.sql`.

```sql
create table public.vwp_store (
  collection  text primary key,
  value       jsonb       not null default '{}'::jsonb,
  version     bigint      not null default 1,
  updated_at  timestamptz not null default now()
);

alter table public.vwp_store enable row level security;
-- deliberately NO policies
```

One row per collection, each holding one JSON document. That shape is not
laziness: everything above `store.js` reads and writes "a named JSON document
under a critical section", and modelling each collection properly in SQL would
mean rewriting every module that touches one.

**RLS on with no policies is the important part**, and it reads like a mistake
if you have not seen it before. With row-level security enabled and no policy
granting anything, every `anon` and `authenticated` request is refused. The
service-role key bypasses RLS entirely, and that key lives only in the gateway
process. This matters because the anon key is public by design — it ships in
every browser that loads the sign-in page. Without this, that key would be
enough to read every booking, every payment and every private message on the
platform.

**If a query is failing, the fix is to use the service-role key from the server,
not to add a policy.**

Apply it with `supabase db push`, or paste the file into the SQL editor.

---

## Uploaded files

```
data/uploads/<id>           the bytes, exactly as uploaded
data/uploads/_index.json    id → { name, type, size, at, by, sha }
```

The record keeps `{ id, name, type, size }` and nothing more. `meetings.json`
still holds small files as data URLs (capped at 3 MB, 30 per meeting) because a
meeting is short-lived; a thread is not — one can run for a year, and a 4 MB
deck inlined into `threads.json` would be re-read, re-parsed and re-serialised
on every poll by every participant, to add one line of chat. A store that gets
slower the more it is used is a store that stops being used.

Uploads are **not mirrored** by state-sync. Bytes belong in object storage; on a
disk-less host they do not survive a restart.

---

## The engines' data

| Engine | Where | Notes |
|---|---|---|
| Experts | `features/experts/data/` — `account`, `bookings`, `briefs`, `mentors`, `pitches`, `threads`, `tickets`, `wallet` | `DATA_DIR_OVERRIDE` moves it to `$VWP_DATA_DIR/experts` in a container. Four files are mirrored by state-sync. `wallet.json` is dead |
| Reports | `features/reports/data/` — the 58 MB knowledge base, the 21 MB serving copy, the index cache | Gitignored and rebuildable; fetched from object storage at build time |
| Prototypes | `features/prototypes/data/`, `intelligence/db/graph.db` | Compiled artefacts, in the repository |
| APIs | Bundled catalogue in source, or Postgres | The bundled one is always used here |

The **verified mentor registry** is the gateway's `DATA_DIR/mentors.json`, not
the Experts engine's own file. `VWP_MENTOR_REGISTRY` points the engine at it,
because `registry.js` otherwise resolves a path relative to its own location —
the product root on a laptop, `/app/data` in a container where nothing writes.
That mismatch is what produced a founder portal showing 0 verified mentors while
an administrator was looking at a verified one.

---

## Choosing a configuration

| Situation | `VWP_STORE` | `VWP_STATE_SYNC` | Disk |
|---|---|---|---|
| Laptop | `json` | `off` | — |
| Tests | `memory` | `off` | — |
| One container, volume attached | `json` | `off` | **required** |
| One container, no volume | `json` | `on` | Supabase carries the accounts |
| More than one instance | `supabase` | `on` | Only `supabase` is safe across processes |

Note that a disk on Render pins the service to **one instance** — Render will
not scale a service with a disk attached. That is correct for this product as it
stands.
