# ValWithProof — documentation

The complete technical documentation for the product served at
**[valwithproof.com](https://www.valwithproof.com/)**.

Every page below was written against the source in this repository, not against
an earlier version of these documents. Where a number appears — a port, a
percentage, a timeout — it is quoted from the file that defines it, and that
file is named so you can check.

---

## Start here

| If you want to | Read |
|---|---|
| Understand what the product is and who uses it | [OVERVIEW.md](OVERVIEW.md) |
| Understand how the pieces fit together | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Run it on your machine | [DEVELOPMENT.md](DEVELOPMENT.md) |
| Call the HTTP API | [API.md](API.md) |
| Deploy it | [DEPLOYMENT.md](DEPLOYMENT.md) |

---

## The full set

### Product and architecture

- **[OVERVIEW.md](OVERVIEW.md)** — what ValWithProof is, the four engines, the
  five surfaces, the four roles, and the rules the product holds itself to.
- **[ARCHITECTURE.md](ARCHITECTURE.md)** — the gateway, the process supervisor,
  the reverse proxy, the ports, the build step, and the request lifecycle.
- **[ENGINES.md](ENGINES.md)** — Reports, Prototypes, APIs and Experts in
  detail: what each does, how it is started, and how the gateway talks to it.

### Interfaces

- **[API.md](API.md)** — the complete HTTP surface: every gateway route, every
  engine route, with method, auth requirement and shape.
- **[FRONTEND.md](FRONTEND.md)** — the shell, the six portals, the design
  tokens, the live event stream and the client build.

### Subsystems

- **[AUTH.md](AUTH.md)** — accounts, roles, password hashing, sessions,
  per-role cookies, Supabase sign-in, account locks and terms acceptance.
- **[DATA.md](DATA.md)** — every collection, the three storage drivers, the
  Supabase schema, state-sync, and what is kept where.
- **[MEETINGS.md](MEETINGS.md)** — booking, instant meetings, presence, the
  meeting room, Google Meet, attendance, notifications and reminders.
- **[MONEY.md](MONEY.md)** — the fee model, the ledger, Razorpay Route,
  settlement, refunds, payouts and the audit trail.
- **[SECURITY.md](SECURITY.md)** — protecting a founder's idea: mentor
  verification, the Mentor NDA, role-based access, the hash-chained access
  record, misuse reports and suspension.

### Running it

- **[CONFIGURATION.md](CONFIGURATION.md)** — every environment variable the
  product reads, with its default and what it changes.
- **[DEVELOPMENT.md](DEVELOPMENT.md)** — prerequisites, setup, the run modes,
  seeding, and the repository layout.
- **[TESTING.md](TESTING.md)** — every test and check script, what it covers,
  and how to run the suite.
- **[DEPLOYMENT.md](DEPLOYMENT.md)** — the Docker image, Render, Vercel,
  Supabase, the reports engine, and the pre-deploy checks.
- **[OPERATIONS.md](OPERATIONS.md)** — logging, health, the admin console,
  common failures and their fixes.

---

## Earlier documents

These predate this set and remain as deep dives on single subjects. Where one
disagrees with a page above, the page above was written later and against the
current source.

| File | Subject |
|---|---|
| `PAYMENTS.md` | Razorpay dashboard setup, webhook configuration, Route onboarding |
| `MONETIZATION.md` | the commercial reasoning behind the fee model |
| `SUPABASE-AUTH.md` | click-by-click Supabase Auth provider setup |
| `GOOGLE-MEET.md` | click-by-click Google Cloud setup for Meet |
| `DEPLOY-PRODUCTION.md` | the long-form production deployment narrative |
| `DEPLOY.md`, `DEPLOY-CHECKLIST.md`, `DEPLOY-VERCEL.md` | earlier deployment notes |
| `RUNNING.md` | earlier local-development notes |
| `DESIGN-TOKENS.md` | the design-token migration write-up (superseded palette — see FRONTEND.md) |
| `FEATURE-CHANGES.md` | the running change log for the four vendored engines |
| `features.sha256` | the integrity manifest checked by `npm run verify` |

---

## Conventions used throughout

- **Money is integer paise.** ₹1,000 is `100000`. Nothing in the product holds
  an amount as a float.
- **Times are epoch milliseconds** on gateway records and **ISO-8601 strings**
  on Experts-engine records. Both appear in the API; each field says which.
- **Paths beginning `/f/`** are proxied to a feature engine. Paths beginning
  `/api/` are the gateway's own. Paths beginning `/go/` are redirects.
- **"The gateway"** means the single Node process in `gateway/`. **"An engine"**
  means one of the four vendored features under `features/`.
