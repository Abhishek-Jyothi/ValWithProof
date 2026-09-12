# Local development

## Prerequisites

| | Version | Needed for |
|---|---|---|
| **Node** | ≥ 20 | The gateway, Prototypes, Experts, APIs |
| **Python** | 3.10+ (3.12 tested) | The Experts pipeline (stdlib only) and the Reports engine |
| **npm** | with Node | Reports UI, APIs workspaces |

The gateway itself has **zero dependencies** — `npm install` at the root is a
no-op that exists only to fail if `package.json` ever grows one unnoticed.

On Windows, the repository is developed against
`AppData\Local\Programs\Python\Python312`. If your interpreter is not on `PATH`
as `python`, set `PYTHON=` in `.env`.

---

## First run

```bash
git clone <this repository>
cd ValWithProof-Product

cp .env.example .env          # fill in at least VWP_ADMIN_PASSWORD
npm run setup                 # installs each engine's dependencies
npm start                     # http://localhost:8080
```

`scripts/setup.js` installs each engine's dependencies **where that engine
expects them** — inside its own folder, with its own lockfile. Nothing is
hoisted, there is no shared `node_modules` and no root workspace pulling four
dependency trees into one resolution. The whole point of this product is that
each engine keeps running exactly as its authors built it, and that includes how
it resolves its imports.

```bash
node scripts/setup.js --skip-python      # if you will install Python deps yourself
```

The boot banner tells you what you have:

```
  ValWithProof
  ─────────────────────────────────────────────
  Listening    127.0.0.1:8080   (loopback — local only)
  Sign in      http://localhost:8080
  App shell    http://localhost:8080/app       (founder)
  Mentor       http://localhost:8080/mentor
  Admin        http://localhost:8080/admin     (username + password)
  Logging      info   (VWP_LOG_LEVEL=debug for per-request tracing)
  Payments     razorpay · simulated
  Payouts      simulated
  ─────────────────────────────────────────────
```

If no administrator password was configured, one is generated and printed
**once**, right there. Save it.

---

## Run modes

```bash
npm start          # node gateway/server.js
npm run dev        # node --watch gateway/server.js
npm run start:prod # build, verify, then run with NODE_ENV=production
```

### Running less than everything

The Reports engine needs Python packages and a ~500 MB index. You usually do not
want it while working on the meeting system.

```bash
VWP_SERVICES=experts                       # just the marketplace
VWP_SERVICES=experts,prototypes            # add the generator
VWP_SERVICES=none                          # the gateway and the shell alone
```

Anything not named reports itself as **off** in the shell, with an explanation —
not as broken.

### Pointing at a remote Reports engine

```bash
VWP_REPORTS_ORIGIN=https://reports.example.com
```

The supervisor probes that URL instead of spawning uvicorn, and the proxy dials
it instead of loopback.

---

## Seeding

`data/mentors.json` ships empty — the platform has no seeded profiles.

```bash
node scripts/seed-demo.js       # a handful of verified mentors to look at
node scripts/purge-fixtures.js  # remove the test harness's leftovers
```

`purge-fixtures.js` exists because the harnesses are supposed to run against a
throwaway `VWP_DATA_DIR` and at some point ran against the real one. Fixtures
named *Priya Raman*, *Paid Mentor*, *Slot Mentor* and *Live Mentor* then sit in
the registry looking like applications. Deleting the rows in `mentors.json` is
the obvious move and the wrong one on its own — each fixture also has a
credential, live sessions, bookings and threads, and the script removes all of
it.

---

## The build

```bash
npm run build          # compile the portals' JSX into dist/, then verify
npm run build:clean    # remove dist/
```

`dist/` wins over `shell/` when it exists, so **remember to clean it** if you
are editing a portal and wondering why your change is not showing.

---

## Repository layout

```
ValWithProof-Product/
├── gateway/                  the product — one node:http server, zero deps
│   ├── server.js               the request loop and most routes
│   ├── config.js               service registry, ports, proxy rules, .env
│   ├── auth.js                 credentials, sessions, cookies, locks
│   ├── log.js  log-install.js  level-gated, redacting console
│   ├── money/                  the entire payment layer
│   │   ├── config.js             the price list — every number, one file
│   │   ├── store.js              the only module that touches storage
│   │   ├── drivers/              json · memory · supabase
│   │   ├── experts.js            bookings and their lifecycle
│   │   ├── ledger.js             payments · payouts · refunds
│   │   ├── razorpay.js           the provider, node:crypto + fetch only
│   │   ├── settlement.js         what a meeting was worth
│   │   ├── payout-accounts.js    Route linked accounts
│   │   ├── holds.js              slot holds during checkout
│   │   ├── refunds.js            decide and send, in one call
│   │   ├── ownership.js          booking id → founder id
│   │   ├── meter.js              the paywall, in the proxy
│   │   └── routes.js             the money API
│   ├── google/                 oauth.js · meet.js
│   └── …                       threads · support · ideas · founders ·
│                               investors · instant · notifications ·
│                               reminders · files · terms · policies ·
│                               supabase · state-sync · supervisor · mail
│
├── shell/                    everything the browser loads
│   ├── index.html              the app shell
│   ├── portals/                home · sign-in · founder-auth · mentor ·
│   │                           investor · admin · meeting-room
│   ├── assets/                 shell · pay · profile · attach · supabase-auth
│   └── vendor/                 react · react-dom · babel  (pinned)
│
├── features/                 the four engines, vendored unmodified
│   ├── reports/                Python · FastAPI · ReportLab · React UI
│   ├── prototypes/             Node ESM · zero deps · no build
│   ├── apis/                   TypeScript · 3 workspaces · Express + React
│   └── experts/                Node http · vanilla ES modules · Python pipeline
│
├── scripts/                  setup · build · verify · preflight ·
│                             hydrate-state · seed-demo · purge-fixtures ·
│                             google-doctor · 20+ test scripts
│
├── data/                     the JSON store and the synchronous files
├── dist/                     the compiled shell (gitignored, built)
├── docs/                     this documentation
├── supabase/migrations/      0001_vwp_store.sql
│
├── Dockerfile                three stages: apis build, reports UI build, product
├── render.yaml               the backend blueprint
├── vercel.json               the static host, rewriting API paths to Render
└── Caddyfile                 a reverse-proxy example
```

---

## Working on one engine standalone

Each engine still runs on its own, exactly as its authors built it:

```bash
cd features/experts   && npm start          # :3000
cd features/prototypes && npm start         # :4000
cd features/apis      && npm run dev        # API :4000, web :5173
cd features/reports   && uvicorn api.main:app --reload --port 8000
cd features/reports/frontend && npm run dev # :5173
```

The product moves most of these off their defaults (see
[CONFIGURATION.md](CONFIGURATION.md#services-and-ports)) so a standalone run does
not collide with a running gateway.

**Do not edit anything under `features/`.** `npm run verify` hashes every file
against `docs/features.sha256` and fails on a difference. Changes belong in the
gateway's proxy layer — that is what it is for. If a change genuinely has to go
into an engine, regenerate the manifest with `node scripts/verify.js --write` and
record what changed in `docs/FEATURE-CHANGES.md`.

---

## Reports: building the data layer

Only needed if you are working on Reports.

```bash
cd features/reports
pip install -r requirements.txt
python run_pipeline.py                 # skips stages whose output exists
python run_pipeline.py --rebuild       # force
```

Individual stages:

```bash
python vwp/etl.py --stage all          # parse each source into data/parts/
python vwp/etl.py --merge              # dedupe + write the knowledge base
python vwp/index.py --stage tfidf      # ~35 s at 278k records
python vwp/index.py --stage svd        # ~15 s, also writes the lexical matrix
python run_pipeline.py --no-st         # force the TF-IDF fallback
```

The knowledge base is gzipped CSV; inspect it with
`zcat data/knowledge_base.csv.gz | head`. Pandas reads and writes it
transparently from the suffix.

---

## Conventions in this codebase

- **Comments explain decisions, not mechanics.** The block at the top of a file
  says what the file is for and what it deliberately is not; inline comments say
  why an alternative was rejected. Keep that when you edit — a comment recording
  a rejected approach is what stops it being reintroduced.
- **Zero dependencies in `gateway/`.** If you reach for a package, look for a
  `node:` module first. The SMTP client, the Razorpay client and the ZIP writer
  are all there because of this rule.
- **Money is integer paise.** Never a float, never a string.
- **The server is the authority.** Prices, tiers, statuses and permissions are
  resolved server-side. The browser is told the answer.
- **Fail loudly at boot, degrade quietly at runtime.** A missing admin password
  stops a production boot; a missing SMTP host makes mail a no-op.
