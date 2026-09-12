# Operations

Running the thing once it is up.

---

## Logging

`gateway/log.js` replaces the global console with a level-gated, redacting
version of itself. That happens in `gateway/log-install.js`, imported **first**
in `server.js` and before every other module in the list — the ordering is
load-bearing, not stylistic. It means ~290 existing `console.log` call sites
were covered by one edit, and a `console.log` written next week is covered
without anybody remembering the file exists.

### Levels

| Level | What it carries |
|---|---|
| `silent` | nothing |
| `error` | something is broken |
| `warn` | something is probably wrong |
| `info` | **default** — the boot banner, and anything a human should see once |
| `debug` | per-request tracing: joins, notifications, proxy decisions |
| `trace` | everything, including bodies |

`console.log` maps to `info`. The noisy per-request lines are recognised by
their `[TAG]` prefixes and demoted to `debug`, which is what makes `info` a
usable production level rather than a wall.

An unknown `VWP_LOG_LEVEL` prints one warning and falls back to `info` — silently
using a level the operator did not ask for is how you end up debugging the wrong
thing. The level in force is printed in the boot banner unconditionally, because
a log that has been turned down without saying so is indistinguishable from a
process that has stopped working.

### Redaction

`VWP_LOG_REDACT` is on unless set to `off`. The rules are written against the
shapes this product actually emits, not a generic "looks secret" heuristic — one
that redacts booking ids makes the log useless, one that misses a reset link
makes it dangerous. Every rule has a call site in the repository:

- password-reset and verification links (for thirty minutes that token **is** the
  account, and it was once printed unconditionally, so anybody with read access
  to the deploy's log stream had every reset link issued)
- session ids and bearer tokens
- Razorpay keys
- meeting URLs

The one deliberate exception is a **local** reset request, which prints the link
so a developer can follow it. `VWP_RESET_ECHO=off` removes even that.

### Why logging can no longer crash the process

`process.stdout.write` throws `EPIPE` when whatever was reading the stream goes
away — which on a container platform happens routinely during a deploy. An
unhandled `EPIPE` from a log line took the process with it, and the log that
would have explained it was the thing that died. `log` swallows a dead stream;
the supervisor's ring buffer is unaffected either way, so `/api/health` can still
show a failing service's last lines.

---

## Health

| Endpoint | Use |
|---|---|
| `/healthz` | The platform probe. Reads nothing, cannot fail. `{ ok, uptimeMs }` |
| `/api/health` | The human answer: `status`, `gateway`, and per-module state with each service's status, port, hint, and log tail |
| `/api/status` | The supervisor's raw snapshot |
| `/api/logs/:id` | The last 60 lines from one process |

`/api/health` returns `partial` whenever any module is not up — which is the
normal state of a deployment where Reports is elsewhere. Do not point a platform
health check at it.

A service that is switched off through `VWP_SERVICES` reports itself **off**,
not broken. A service that failed reports its `hint` (what to install) and its
tail.

---

## The admin console — `/admin`

| Tab | What you can do |
|---|---|
| Mentors | Review applications, verify or reject, read the uploaded government ID |
| Founders | List, and remove |
| Investors | Review the queue, verify, create accounts |
| Accounts | Lock and unlock any mentor, founder or investor, with a reason |
| Meetings | Every meeting on the platform |
| Pricing | The live price list — change the fee, the model, the refund policy, the completion rules. **No deploy, next request** |
| Ledger | Payments, payouts, refunds and the audit trail |
| Money | Bookings and revenue |
| Support | The ticket queue, replies, statuses |
| Google | Connect the Meet account, run a preflight |

Locking drops every live session for that account immediately, and `getSession`
re-checks the lock on the way in — so a session restored from a backup taken
before the lock is still refused.

Only the keys in `ADMIN_EDITABLE` can be written through the pricing overlay, so
that endpoint cannot be talked into redefining something that is not a price.

---

## Routine tasks

### Verifying a mentor

Mentors land `pending` and are invisible to founders. Review their profile and
the government ID they uploaded, then set `status: active`. A mentor who uploads
a **new** ID document loses the verification tick automatically — an
administrator verified a specific document, and a tick that outlives its
evidence is worse than no tick.

### Changing the platform fee

Admin console → Pricing, or `PATCH /api/admin/pricing`. Takes effect on the next
request. **Bookings already created keep the fee and the model they were stamped
with** — changing the business model does not rewrite the history of what was
charged.

If you change a refund default, update `gateway/policies.js` in the same change.
The published refund clauses are not a summary of intent; each states what
`money/config.js` actually does, with the numbers quoted from its defaults. A
published policy that disagrees with the code is the one kind of wrong that
costs somebody money and gets a payment account suspended.

### Recovering a payment whose webhook never arrived

`POST /api/payments/reconcile`, or `POST /api/expert/:id/reconcile`. Both ask
Razorpay what really happened and settle on that answer.

### Settling an old booking by hand

Bookings made before automatic settlement existed are left alone by the sweep —
they have no meeting record the attendance rules could be applied to, and judging
them on the evidence available would read every one as "nobody turned up".
`POST /api/expert/:id/complete` with `force` is the deliberate exception: a human
deciding, with their name on the decision.

### Cleaning up test fixtures

```bash
node scripts/purge-fixtures.js
```

Removes *Priya Raman*, *Paid Mentor*, *Slot Mentor* and *Live Mentor* — and their
credentials, sessions, bookings and threads, not just the rows in `mentors.json`.

---

## Common failures

### "0 verified mentors" in the founder portal while an administrator sees one

The Experts engine is reading a different `mentors.json` from the one the gateway
writes. `VWP_MENTOR_REGISTRY` must point at `$VWP_DATA_DIR/mentors.json`;
`registry.js` otherwise resolves a path relative to its own location, which is
the product root on a laptop and `/app/data` in a container where nothing writes.

### Every account is gone after a deploy

No disk at `/data`, and `VWP_STATE_SYNC` is off. Either mount a volume or turn
state-sync on with Supabase reachable. See
[DATA.md](DATA.md#the-synchronous-files).

### The gateway refuses to start

Read the message — it prints the fix. Almost always the shipped administrator
passwords are still in use on a non-loopback address. Set `VWP_ADMIN_ACCOUNTS`.

### `Port 8080 is already in use`

Another copy is still shutting down. Set `GATEWAY_PORT` to a free port, or stop
the other one.

### The APIs engine will not start

```
PGRST205: Could not find the table 'public.apis_with_capabilities'
```

It inherited `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the gateway's
environment and reached for tables that were never created. The supervisor blanks
both for exactly this reason — check they are still blanked in
`gateway/config.js`.

### A mentor cannot be paid

Check the payout account state. **`ACTIVE` is the only state in which money may
be sent.** `POST /api/payout/account/refresh` re-reads Razorpay's view. If Route
is not activated on the account at all, `RAZORPAY_ROUTE=off` records the mentor's
share as owed and keeps it in the platform balance rather than failing.

### No mail is going out

- `SMTP_HOST` unset means mail is off by design; the banner says so.
- `SMTP_FROM` unset falls back to `SMTP_USER`, and if that is not an email
  address `mailEnabled()` returns false and **nothing** sends, silently. It is
  `SMTP_FROM`, not `MAIL_FROM`.
- Gmail needs an App Password.

### Instant meetings do not work

`GET /api/google/status` as an administrator. `missing` names which of the three
credentials is absent. Then `POST /api/google/preflight` or
`npm run google:doctor` — Google's documentation does not state which account
types may call `spaces.create`, so it can only be asked, of Google, with your
credentials.

Also check the mentor: instant cannot arm without a `meetLink`, and the mentor's
`instantOff` always wins.

### A blank portal page

A JSX syntax error. `npm run test:portals` parses each document without a
browser — that failure mode is otherwise invisible until somebody opens the page.

### A change to a portal is not showing

`dist/` wins over `shell/` when it exists. `npm run build:clean`.

---

## Backups

Two things to back up, and they are in different places:

1. **`DATA_DIR`** — credentials, sessions, the mentor registry, meetings,
   threads, support and uploads. On Render, the mounted disk.
2. **The `vwp_store` table** in Postgres — everything the money layer wrote,
   plus the mirrored copies of the files above when `VWP_STATE_SYNC` is on.

Uploaded file bytes are **not** mirrored to Postgres. On a disk-less host they do
not survive a restart.

---

## Scaling

As it stands, this product runs as **one process**.

- The `json` and `memory` store drivers get their critical section from a
  per-process promise chain. Real in one process, worthless across two — run two
  and one payment can admit two sessions.
- `state-sync` has no compare-and-swap: one container, one gateway, one writer.
  Run two and they will overwrite each other's accounts.
- A Render disk pins the service to one instance anyway.

To go further: `VWP_STORE=supabase` moves every collection except credentials
into Postgres with a real cross-process critical section. `auth.js` becoming
async and reading Postgres directly is the remaining piece; `state-sync.js` is
what buys the time to do that properly.
