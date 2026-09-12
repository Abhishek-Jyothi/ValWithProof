# Configuration

Every environment variable the product reads. Nothing is compiled in.

`gateway/config.js` reads `.env` with a three-line reader rather than a
dependency, using the same precedence as dotenv: **a variable already present in
the real environment always wins.** Copy the template and fill it in:

```bash
cp .env.example .env
```

`.env.example` is committed and holds **placeholders only** — a private
repository is one fork, one collaborator or one visibility toggle away from
being a public one. Nothing with a real value belongs in it.

---

## Networking

| Variable | Default | What it does |
|---|---|---|
| `GATEWAY_PORT` | `8080` | The port the gateway listens on. **Wins over `PORT`** |
| `PORT` | — | Fallback. A PaaS assigns it; the gateway honours it so it listens where the platform is routing |
| `HOST` | `127.0.0.1`, or `0.0.0.0` when `PORT` is set | A container that binds loopback accepts nothing from outside itself, and the platform's health check reads that as a dead deploy |
| `PUBLIC_URL` | — | Where this install answers from outside. Used for absolute links in reset emails and calendar invitations, and to decide whether the session cookie is `Secure`. Empty means absolute URLs are built from the request's own Host header |

---

## Storage and state

| Variable | Default | What it does |
|---|---|---|
| `VWP_DATA_DIR` | `./data` | Where the gateway writes credentials, sessions, the mentor registry, meetings, threads and uploads. **Mount a volume here** — most hosts throw the filesystem away on every deploy |
| `VWP_STORE` | `json` | Store driver: `json` \| `memory` \| `supabase`. See [DATA.md](DATA.md#the-three-drivers) |
| `VWP_STATE_SYNC` | `off` | `on` mirrors the synchronous files to Supabase and hydrates them before boot. **Refuses to boot if it is on and Supabase is unreachable** |
| `PYTHON` | `python3` (`python` on Windows) | The interpreter for the Reports engine and the Experts pipeline |

---

## Services and ports

| Variable | Default | What it does |
|---|---|---|
| `VWP_SERVICES` | all six | Which feature processes to start. `none` starts nothing; a comma list starts what it names. Anything not named reports itself as *off* rather than as broken |
| `VWP_REPORTS_ORIGIN` | — | When set, the Reports engine is somebody else's origin: the supervisor probes it instead of spawning uvicorn, and the proxy dials it instead of loopback |
| `REPORTS_API_PORT` | `8000` | **Pinned** — the Reports Vite config proxies `/api` there |
| `REPORTS_WEB_PORT` | `5191` | |
| `PROTOTYPES_PORT` | `4010` | |
| `APIS_SERVER_PORT` | `4020` | |
| `APIS_WEB_PORT` | `5192` | |
| `EXPERTS_PORT` | `3010` | |
| `VWP_INTERNAL_TOKEN` | random per boot | The shared secret for the one write a feature makes back to the gateway (the Experts server recording a delivered session). Set it in `.env` to keep it stable across restarts |
| `LOG` | `off` | Passed to the Experts engine's own logger. Without `off`, every health probe prints a line and the real messages drown |

---

## Administration

| Variable | Default | What it does |
|---|---|---|
| `VWP_ADMIN_ACCOUNTS` | — | `id:password` pairs, comma-separated. The production form |
| `VWP_ADMIN_USER` | `admin` | Single-account form |
| `VWP_ADMIN_PASSWORD` | — | With `VWP_ADMIN_USER`. Absent and with no `VWP_ADMIN_ACCOUNTS`, one account is generated and **printed once** at boot |
| `VWP_ADMIN_LABEL` | `Administrator` | Display name |
| `VWP_ADMIN_BUILTIN` | on | `off` removes the accounts that ship in the source entirely |
| `VWP_ALLOW_DEFAULT_ADMIN` | — | `yes` overrides the refusal to boot on the shipped admin passwords. Deliberately spelled out and deliberately ugly. **Not for production** |

**The gateway refuses to start** on the shipped administrator passwords when it
is bound to `0.0.0.0`/`::`, or `NODE_ENV=production`, or `PUBLIC_URL` is
`https://…`. It fails loudly with the fix printed rather than quietly going live
with a public admin console.

---

## Supabase

| Variable | Default | What it does |
|---|---|---|
| `SUPABASE_URL` | — | Project URL |
| `SUPABASE_ANON_KEY` | — | Served to the sign-in pages. Public by design |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Bypasses row-level security. **Never reaches a browser.** Required for `VWP_STORE=supabase` and `VWP_STATE_SYNC=on` |
| `SUPABASE_AUTH_EMAIL` | — | Render the email sign-in form |
| `SUPABASE_AUTH_GOOGLE` | — | Render the Google button |
| `SUPABASE_AUTH_LINKEDIN` | — | Render the LinkedIn button (Supabase provider `linkedin_oidc`) |
| `SUPABASE_AUTH_PHONE` | — | Render the phone form |

The four `SUPABASE_AUTH_*` flags are the operator's declaration of which
providers are enabled — Supabase does not tell an anonymous caller, and a Google
button that opens a provider-not-enabled page is worse than no Google button.

---

## Google Meet

| Variable | Default | What it does |
|---|---|---|
| `GOOGLE_CLIENT_ID` | — | OAuth client |
| `GOOGLE_CLIENT_SECRET` | — | Never leaves the server |
| `GOOGLE_REDIRECT_URI` | `${PUBLIC_URL}/api/google/callback` when `PUBLIC_URL` is set | Must match the Google Cloud console exactly |
| `VWP_MEET_PROVIDER` | auto | Force `meet` or `calendar` for a deploy that already knows which works on its account |
| `VWP_GOOGLE_AUTH_URL`, `VWP_GOOGLE_TOKEN_URL`, `VWP_GOOGLE_USERINFO_URL`, `VWP_GOOGLE_MEET_URL`, `VWP_GOOGLE_CALENDAR_URL` | Google's real endpoints | Overridable for tests |

The three credentials **travel together**. Two out of three is not a partial
configuration, it is a misconfiguration that looks fine at boot and fails at the
first founder who presses a button — so `missing` is computed at load and
reported by `/api/google/status` and the admin console. Deliberately *not*
validated by throwing at boot: a deploy that only wants the
mentor-pastes-their-own-link path should not be prevented from starting by
variables it does not use.

---

## Payments

| Variable | Default | What it does |
|---|---|---|
| `RAZORPAY_KEY_ID` | — | Public — the browser needs it for Checkout |
| `RAZORPAY_KEY_SECRET` | — | No accessor exists. Nothing outside `money/razorpay.js` can read it |
| `RAZORPAY_WEBHOOK_SECRET` | — | What makes a webhook trustworthy. An unsigned "payment succeeded" is a stranger telling you they paid |
| `RAZORPAY_ROUTE` | on | Only read under `VWP_PAYOUT_MODE=route`. `off` keeps Route out of a deployment whose account does not have it activated. Payments still work; the mentor's share stays in the platform balance and is recorded as owed |
| `RAZORPAY_LA_CATEGORY` | `education` | Linked-account business category |
| `RAZORPAY_LA_SUBCATEGORY` | `coaching` | Linked-account subcategory |

**With no keys the money layer runs in simulated mode** and nothing reaches a
bank, which is the right state for a fresh checkout. Test keys look like
`rzp_test_…`; production keys look like `rzp_live_…` and belong only in a
deployment's own environment.

---

## Pricing and refunds

| Variable | Default | What it does |
|---|---:|---|
| `VWP_EXPERT_PLATFORM_FEE_PCT` | `20` | The platform's cut |
| `VWP_EXPERT_FEE_MODEL` | `inclusive` | `inclusive` \| `additive` — see [MONEY.md](MONEY.md#the-fee-model) |
| `VWP_EXPERT_DEFAULT_PRICE_INR` | `1000` | Only for a paid mentor who named no price. A `free` mentor stays free |
| `VWP_EXPERT_SESSION_MINS` | `30` | Default session length |
| `VWP_REFUND_FULL_HOURS` | `24` | Cancel this far ahead and the founder is made whole |
| `VWP_REFUND_LATE_PCT` | `50` | Cancel inside that window |
| `VWP_REFUND_NO_SHOW_PCT` | `100` | A mentor who does not appear |
| `VWP_REFUND_PLATFORM_FEE` | `true` | `false` keeps the fee on a full refund |
| `VWP_PAYOUT_MODE` | `manual` | How mentors are paid. `manual`: the platform holds the whole payment and a person sends the mentor's share by UPI from the admin payout queue. `route`: Razorpay Route allocates and releases it |
| `VWP_PAYOUT_DUE_HOURS` | `48` | Under `manual`, how long after a session is judged delivered the platform undertook to have paid. A promise, not a mechanism — nothing retries |
| `VWP_PAYOUT_HOLD_HOURS` | `0` under `manual`, `72` under `route` | How long after delivery before the mentor's money is eligible. Zero under manual because the money is still the platform's until a person sends it, so the dispute window is the one before they do |
| `VWP_FOUNDER_NO_SHOW_REFUND_PCT` | `0` | |
| `VWP_BOTH_NO_SHOW_REFUND_PCT` | `100` | |
| `VWP_TECH_FAILURE_REFUND_PCT` | `100` | |

A mentor no-show is always 100 % and is **not** configurable.

## Settlement

| Variable | Default | What it does |
|---|---:|---|
| `VWP_MEETING_MIN_PRESENCE_SEC` | `120` | Per side, from the attendance log |
| `VWP_MEETING_MIN_DURATION_SEC` | `300` | How long the call must have lasted |
| `VWP_MEETING_GRACE_MINUTES` | `15` | After the agreed start, before absence is a no-show |
| `VWP_MEETING_SETTLE_AFTER_MINUTES` | `30` | After the scheduled end, before the sweep decides for a meeting nobody closed |
| `VWP_SETTLE_SWEEP_MS` | 60 000 | Sweep interval |

---

## Meetings and presence

| Variable | Default | What it does |
|---|---:|---|
| `VWP_PRESENCE_WINDOW_MS` | `240000` (4 min, floor 60 s) | How long one mentor heartbeat keeps them on the board |
| `VWP_DEPART_GRACE_MS` | `45000` | How long a departure is debounced, so a refresh does not announce leaving and arriving two seconds apart |

---

## Email

| Variable | Default | What it does |
|---|---|---|
| `SMTP_HOST` | — | **Absent means mail is off.** Every send becomes a no-op that says so, and nothing throws |
| `SMTP_PORT` | `465` | 465 implicit TLS, 587 STARTTLS, 25 plain |
| `SMTP_USER` | — | Absent means no `AUTH` is attempted at all |
| `SMTP_PASS` | — | Password, or an app password |
| `SMTP_FROM` | falls back to `SMTP_USER` | `ValWithProof <no-reply@yourdomain>`. **Get this name right** — a `MAIL_FROM` that nothing reads means the From falls back to `SMTP_USER`, and on a provider whose username is not an email address the whole deploy sends no mail, silently |
| `SMTP_SECURE` | inferred from the port | Force implicit TLS on or off |
| `SMTP_EHLO` | the machine's hostname | The name this client announces |
| `SMTP_REJECT_UNAUTHORIZED` | `yes` | `no` accepts a self-signed certificate — for a mail server on your own network, and nothing else |
| `REMINDER_LEAD_MINUTES` | `15` | How far ahead of a meeting the last reminder goes |
| `BOOKING_MAIL_MAX_AGE_HOURS` | `24` | How far back the reminder sweep looks |

Gmail needs an App Password (`smtp.gmail.com`, port 465); Google refuses an
account password whatever it is.

---

## Logging

| Variable | Default | What it does |
|---|---|---|
| `VWP_LOG_LEVEL` | `info` | `silent` \| `error` \| `warn` \| `info` \| `debug` \| `trace`. An unknown value prints a warning once and falls back to `info` |
| `VWP_LOG_REDACT` | on | `off` disables redaction of reset links, session ids, bearer tokens, keys and meeting URLs. **Do not** |
| `VWP_RESET_ECHO` | on for local requests | `off` stops reset links being printed even locally |

---

## Feature-local

Read by an engine rather than by the gateway.

| Variable | Engine | Notes |
|---|---|---|
| `ADMIN_TOKEN` | APIs | Enables catalogue writes. Without it, reads work and every write returns `503` |
| `LLM_API_KEY`, `OPENAI_API_KEY`, `LLM_ENABLED`, `LLM_MODEL`, `LLM_BASE_URL`, `LLM_TIMEOUT_MS`, `LLM_MAX_RETRIES` | APIs | **Blanked by the supervisor.** Set explicitly to empty so an operator's exported key cannot be inherited by a child process |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | APIs | Also blanked, so the engine uses its bundled catalogue rather than reaching for tables that were never created |
| `CORS_ORIGINS` | APIs | Set to `*` by the supervisor; irrelevant behind the proxy |
| `DATA_DIR_OVERRIDE` | Experts | Set to `$VWP_DATA_DIR/experts` only in a container |
| `VWP_MENTOR_REGISTRY` | Experts | Set to `$VWP_DATA_DIR/mentors.json` — the verified registry the gateway writes |
| `VITE_API_URL`, `VITE_API_BASE_URL` | Reports UI, APIs UI | Baked in at build time; must match the proxy prefixes |
| `NODE_ENV` | all | `production` skips dev dependencies and arms the admin-password refusal |

---

## Test-only

| Variable | Used by |
|---|---|
| `BASE` | test scripts — the gateway they dial (default `http://127.0.0.1:8080`) |
| `STUB_PORT` | the Playwright harnesses' stand-in gateway |
| `PW_CHROMIUM` | an explicit Chromium path for Playwright |
| `VERCEL` | build-time detection |

---

## A minimal `.env` for a laptop

```dotenv
GATEWAY_PORT=8080
HOST=127.0.0.1
VWP_ADMIN_USER=admin
VWP_ADMIN_PASSWORD=<something long>
```

Everything else has a working default. No Razorpay keys means simulated
payments; no Google credentials means mentors paste their own Meet links; no
SMTP means mail is off; no Supabase means password sign-in only.
