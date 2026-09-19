# Overview

ValWithProof takes one thing from a founder — a written startup idea — and runs
four independent engines over it: it scores the idea against real market
records, generates a working prototype from it, works out which third-party
APIs the build would need, and matches the founder with people who have done
the work before and will spend an hour on it.

The name is the product's constraint. **Nothing in the output comes from a
language model.** Every score, ranking, screen and recommendation is produced
by deterministic code over data that is in the repository or in a database the
operator controls, and every one of them carries the evidence that produced it.

Operated by Abhishek Jyothi as a sole proprietorship. Public contact:
`contact@valwithproof.com`. Published policies: `/terms` and `/privacy`.

---

## The four engines

| Engine | What it answers | How |
|---|---|---|
| **Reports** | Is this idea any good? | Hybrid lexical + LSA retrieval over a 278,288-record knowledge base built from 21 startup datasets, then a transparent weighted score, then a ReportLab PDF |
| **Prototypes** | What would it look like? | A deterministic generator: JSON templates, a 151-entry feature map, 60 rules, 24 layout archetypes and 1,000 industry themes produce a screen-by-screen spec plus a runnable React + Vite project |
| **APIs** | What would I have to integrate? | The idea is read for the capabilities it implies, then matched against a catalogue of 780 APIs across 12 categories and ranked on 8 weighted signals |
| **Experts** | Who can help me? | A Python pipeline reads the founder's brief and ranks verified mentors on six weighted dimensions; the founder books an hour and pays for it |

A fifth sidebar entry, **Investor Pitch**, lives at a hash route inside the
Experts app: a founder registers an idea with their validation report attached,
and their contact details stay hidden until they approve a meeting.

Reports, Prototypes and APIs are free. **The only priced thing in the product
is a session with a mentor who charges**, and the price is set by that mentor.

---

## The one thing that joins them

For a long time the engines were joined by a query string and by nothing else.
The shell handed each of them `?idea=`, and no part of the product knew whether
any of them had answered: a score did not survive a reload, and nothing could
tell a founder — or the mentor about to spend an hour with them — what had
already been established about the idea.

A **validation** is a record now. One idea, five steps, and what each one
found, kept where the product can read it.

| Step | How it is known |
|---|---|
| Score the idea | Run — the gateway calls the Reports engine itself and keeps a summary |
| Build the screens | Run — the Prototypes engine, the same way |
| Plan the build | Run — the APIs engine, the same way |
| Ask somebody who has done it | Derived from the bookings this founder owns |
| Put it in front of investors | Derived from the pitches this founder owns |

The three run steps are called **server-side** and their answers summarised
into the `journeys` collection, so they outlast the tab. The two derived steps
are read live from the records that already own them, because a second copy of
a fact is a second copy that can be wrong.

Two rules hold this together and are enforced in code. **A result belongs to
the words that produced it** — edit the idea and the steps go `stale` rather
than quietly staying current, and nothing is recomputed until the founder says
so. **An engine that is not in this deployment says so** before anything is
run, rather than offering a button that can only fail.

See `gateway/journey.js`, `shell/assets/journey.js`, and `/api/journey` in
`docs/API.md`.

---

## The four roles

| Role | Door | How an account is made |
|---|---|---|
| **Founder** | `/founder` → `/app` | Self-registration, or Supabase sign-in (email, phone, Google). Instant. |
| **Mentor** | `/mentor` | Applies; an administrator verifies them. Uploads a government ID for review. Sets their own price. |
| **Investor** | `/investor` | Created by an administrator directly. The door was removed from the public role picker; the portal still serves people who have an account. |
| **Administrator** | `/admin` | Seeded from the environment, or generated once at first boot and printed. |

An investor is shaped like a mentor rather than like a founder, and for the
same reason: their whole position is a claim, and a founder who takes the call
spends time and disclosure they cannot get back. So they apply, land `pending`,
and are invisible until an administrator says otherwise.

One browser can hold more than one role at once. Sessions are filed under their
role (`vwp_sess_founder`, `vwp_sess_mentor`, …), so signing in as a mentor does
not sign you out as a founder — which is what makes it possible to be both ends
of an instant-meeting handshake while testing.

---

## The six surfaces

| Path | What it is |
|---|---|
| `/` | The landing page — what the product is, for somebody who has not signed in |
| `/sign-in` | The role picker |
| `/app`, `/app/:module` | The founder app shell: one chrome, four framed engines |
| `/mentor` | The mentor console — bookings, availability, profile, earnings, payouts |
| `/investor` (`/intros`) | The investor portal, and the founder's side of the same introduction records |
| `/admin` | The administrator console — an overview, verification, accounts, pricing, ledger, support, and one record page per person |
| `/meeting` | The meeting room — one document, two roles, decided by the session |

---

## Rules the product holds itself to

These are enforced in code, not by convention. Each is stated where it is
enforced; this is the list.

1. **No language model, anywhere.** The APIs engine can use one for prose and
   is explicitly blanked (`LLM_API_KEY=''`, `LLM_ENABLED=false`) by the
   supervisor so an operator's exported key cannot be inherited by a child
   process. It never affected a score.
2. **Nothing under `features/` is edited.** The four engines are vendored as
   built. Everything the product adds — payment gating, ownership filtering,
   ended-meeting scrubbing — happens in the gateway's proxy on the way past.
   `npm run verify` hashes every vendored file against `docs/features.sha256`.
3. **The amount comes from the server.** The browser never sends a price. An
   order is created from a booking record the server computed.
4. **A callback is not a payment.** A booking becomes paid in exactly one
   function, from a fact the server established itself — a signed webhook, or
   a direct read of the provider's API.
5. **A founder's money is not a mentor's money.** A capture means the platform
   received it. The mentor earns it by turning up, and the settlement layer
   decides that from an attendance log the server wrote.
6. **Consent is per idea, not per account.** An idea is private until the
   founder opens that one idea.
7. **Zero dependencies in the gateway.** `gateway/` imports nothing outside
   `node:*`. The SMTP client, the Razorpay client, the ZIP writer and the
   HTTP router are all written against the standard library.

---

## The shape of the system, in one picture

```
                    browser
                       │
                       │  one origin, one certificate, one port
                       ▼
        ┌──────────────────────────────┐
        │        the gateway           │   node:http, zero dependencies
        │  gateway/server.js           │
        │                              │
        │  · serves the shell + portals│
        │  · owns auth, money, meetings│
        │  · supervises 6 processes    │
        │  · reverse-proxies /f/*      │
        └───┬───────┬───────┬──────┬───┘
            │       │       │      │
      /f/reports  /f/prototypes  /f/apis  /f/experts
            │       │       │      │
      ┌─────▼──┐ ┌──▼───┐ ┌─▼───┐ ┌▼──────┐
      │Reports │ │Proto-│ │APIs │ │Experts│
      │(Python)│ │types │ │(TS) │ │(node  │
      │FastAPI │ │(node)│ │Expr.│ │ +Py)  │
      └────────┘ └──────┘ └─────┘ └───────┘

   state:  DATA_DIR/*.json   ·   Supabase Postgres (vwp_store)
   money:  Razorpay (orders and refunds; payouts are sent by hand over UPI —
           Route is behind VWP_PAYOUT_MODE=route)
   video:  Google Meet (the mentor's own room, or a created space)
   mail:   SMTP (optional — absent means mail is off, nothing throws)
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for how each arrow works.
