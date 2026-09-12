# Architecture

One product, one port, five processes. This page explains how that is put
together and why it is put together that way.

---

## The gateway

`gateway/server.js` is the whole front door. It is a single `node:http` server
with **zero dependencies** — the same constraint two of the four engines hold
themselves to — and it does five distinct jobs:

1. **Serves the static product**: the landing page, the six portals, the app
   shell, the icons and the published policy pages.
2. **Owns the product's own domain logic**: accounts, sessions, ideas,
   meetings, threads, notifications, support, investors, money.
3. **Supervises the feature processes** and reports their state.
4. **Reverse-proxies each engine** under a path on its own origin.
5. **Gates and rewrites** engine traffic on the way past — payment,
   ownership, ended-meeting scrubbing — without editing a line inside
   `features/`.

Routing is a long, ordered `if (path === … && req.method === …)` chain rather
than a framework. The order matters: engine-proxy interception comes first,
then the control API, then the domain routes, then the portals, then static
files, then 404.

### Module map

| File | Lines | Responsibility |
|---|---:|---|
| `gateway/server.js` | ~6,300 | The request loop and every route not delegated below |
| `gateway/config.js` | ~510 | Service registry, ports, proxy rules, module manifest, `.env` reader |
| `gateway/auth.js` | ~1,150 | Credentials, scrypt hashing, sessions, cookies, locks, resets, admin seed |
| `gateway/supervisor.js` | — | Spawns, watches and reports the six feature processes |
| `gateway/log.js` + `log-install.js` | — | Level-gated, secret-redacting console; crash handlers |
| `gateway/money/*` | ~300 KB | The entire payment, ledger, settlement and payout layer |
| `gateway/threads.js` | — | The founder ↔ mentor inbox, one thread per pair |
| `gateway/support.js` | — | Support tickets and the admin inbox |
| `gateway/ideas.js` | — | A founder's ideas, per-idea consent, mentor offers |
| `gateway/founders.js` | — | The founder profile (claims, never verified) |
| `gateway/investors.js` | — | Investor accounts and introduction requests |
| `gateway/instant.js` | — | The instant-meeting handshake and its expiry |
| `gateway/notifications.js` | — | The durable per-person bell feed |
| `gateway/reminders.js` | — | The three meeting emails and the sweep that sends them |
| `gateway/files.js` | — | The attachment store (bytes beside the record, not inside it) |
| `gateway/terms.js` | — | Who agreed to which version of which document |
| `gateway/policies.js` | — | The terms and privacy text, and the pages that render them |
| `gateway/supabase.js` | — | Trading a Supabase access token for a local session |
| `gateway/state-sync.js` | — | Mirroring the non-store files to Postgres |
| `gateway/google/oauth.js`, `meet.js` | — | The one Google account, and creating Meet rooms under it |
| `gateway/mail.js` | — | An SMTP client written against `node:net` / `node:tls` |

---

## The six supervised processes

Declared in `gateway/config.js` as `SERVICES`. Each entry says how to start it,
which port it listens on, what proves it is alive, and what must be installed
first.

| id | Feature | Command | Default port | Health |
|---|---|---|---:|---|
| `reports-api` | Reports | `python -m uvicorn api.main:app` | 8000 | `/api/health` |
| `reports-web` | Reports | `npm run dev` (Vite) | 5191 | `/` |
| `prototypes` | Prototypes | `node app/server.js` | 4010 | `/api/examples` |
| `apis-server` | APIs | `node server/dist/index.js` *or* `npm run dev:server` | 4020 | `/health` |
| `apis-web` | APIs | `npm run dev -w @vwp/web` (Vite) | 5192 | `/` |
| `experts` | Experts | `node server/index.js` | 3010 | `/api/health` |

The gateway itself listens on **8080** (`GATEWAY_PORT`, falling back to `PORT`).

`reports-api` is pinned to 8000 because the Reports project's own Vite config
proxies `/api` there. The rest are moved off their projects' defaults so that a
developer running an engine standalone does not collide with the product.

**Two of these disappear when their output is built.** If
`features/apis/web/dist/index.html` exists, `apis-web` is dropped from the
service list entirely and the gateway serves the compiled files off disk. The
same is true of `reports-web`. A compiled UI has no process to start, watch or
report on.

**`VWP_SERVICES`** filters which are started at all. Unset means all six;
`none` starts nothing; a comma list starts what it names. A service that is
switched off reports itself as *off* rather than as broken — a feature that is
legitimately not deployed must not look like one that has crashed.

### Supervision policy

`gateway/supervisor.js` keeps a 60-line ring buffer of each child's output and
exposes it at `/api/logs/:id`. It is **deliberately not a restart-forever
loop**: if Reports cannot find its index, restarting it 200 times only buries
the real message. A dead service is reported as dead, with its last lines
attached.

---

## The reverse proxy

The shell used to frame `http://localhost:5191`. That is an instruction to the
browser, not to the server — so it only ever worked when the browser and the
engines were the same machine, and over HTTPS it was blocked as mixed content
before it got that far.

Now every engine lives under a path on the gateway's own origin. One port, one
certificate, no CORS, no mixed content, and nothing in the browser needs to
know an engine is a separate process.

`PROXY` in `gateway/config.js`, **longest prefix first**:

| Prefix | Target | Strips prefix? | Why |
|---|---|---|---|
| `/api/report` | reports-api | no | The Reports engine answers `pdf_url: "/api/report/<id>.pdf"` — a root path it builds itself, in a file this product does not edit |
| `/f/reports-api` | reports-api | yes | |
| `/f/reports` | reports-web *or* `frontend/dist` | yes | `dir` when built, `port` when not |
| `/f/prototypes` | prototypes | yes | Serves from its own root |
| `/f/apis-api` | apis-server | yes | |
| `/f/apis` | apis-web *or* `web/dist` | yes | `dir` when built, `port` when not |
| `/f/experts` | experts | yes | Serves from its own root |

`strip` is the difference between the two kinds of engine. The Vite dev servers
are told their base path with `--base` and *expect* to receive it. The two
zero-dependency node servers serve from their own root and would 404 on a
prefix they have never heard of.

For built bundles, `--base` and the API base URL are baked in **at build time**
(see the Dockerfile) because Vite inlines them. Change a proxy prefix in
`config.js` and the Dockerfile's build arguments must change with it.

### What the proxy does on the way past

This is the mechanism that lets the product add payment, privacy and ownership
to engines whose source is never touched:

| Intercept | Effect |
|---|---|
| `POST /f/experts/api/bookings` | The **meter** (`money/meter.js`) gates it. A paid mentor answers `402` with a quote and a slot hold until an order is paid; the created booking is then claimed for the founder in `money/ownership.js` |
| `POST /f/experts/api/bookings/:id/{confirm,complete,cancel,reschedule,decline}` | Refused for founders — these are the mentor's decisions, and the founder has parallel routes of their own |
| `GET /f/experts/api/mentors/:id` | Slots another founder is part-way through paying for are removed from the response |
| `GET` scoped Experts reads | Filtered to the calling founder's own rows; the shared single-founder `account.json` block is replaced with the caller's own details |
| Any booking carrying a `meetUrl` | Scrubbed once its meeting is over (`scrubEndedBooking`) |

---

## The static build

Three portals — the mentor console, the admin console and the meeting room —
are single self-contained HTML documents holding JSX that Babel compiles **in
the browser**. That is a good way to author them (one file, no toolchain, edit
and reload) and a bad way to serve them: `babel.min.js` is 2.8 MB, downloaded
and run before React paints anything.

`scripts/build.js` does that compilation once, ahead of time, into `dist/`,
using the same `shell/vendor/babel.min.js` the browser would have used — one
version of Babel, one set of semantics, no way for the built page and the dev
page to differ.

```
shell/portals/mentor-portal.html    155 KB JSX + a 2.8 MB compiler
dist/portals/mentor-portal.html     the same page, compiled, no compiler
```

`gateway/config.js` decides **once, at boot** which tree to serve:
`SHELL_IS_BUILT = existsSync(dist/portals)`. A server that checks the filesystem
per request is a server whose behaviour changes halfway through a deploy.

The build also writes `dist/terms.html` and `dist/privacy.html` from
`gateway/policies.js`, so a static host answers those paths without waking the
gateway — which is what a payment provider's compliance crawler needs.

```
node scripts/build.js            build into dist/
node scripts/build.js --clean    remove dist/ and stop
node scripts/build.js --check    build, verify, exit non-zero on any difference
```

`--check` fails if a portal came out with an uncompiled block, without a mount
point, or still shipping the compiler.

---

## The request lifecycle

```
request
  │
  ├─ 1. engine interception       paid bookings, mentor decisions, scoped reads
  │
  ├─ 2. proxy match               /f/… → a port, or a directory, or a remote origin
  │
  ├─ 3. liveness                  /healthz  (cheap, reads nothing, never fails)
  │
  ├─ 4. control API               /api/modules · /api/config · /api/status
  │                               /api/logs/:id · /api/health
  │
  ├─ 5. domain routes             google · ideas · offers · auth · founders
  │                               mentors · meetings · investors · intros
  │                               admin · terms · bookings · threads · support
  │                               files · live · instant · notifications
  │
  ├─ 6. money routes              handleMoney() — expert, payments, payout, admin
  │
  ├─ 7. redirects                 /go/:module → the module's framed URL
  │
  ├─ 8. published policy          /terms · /privacy   (self-contained HTML)
  │
  ├─ 9. portals                   / · /sign-in · /founder · /mentor
  │                               /investor · /intros · /admin · /meeting
  │
  ├─ 10. the app shell            /app · /app/:module   (session required)
  │
  ├─ 11. icons                    /favicon.ico · /favicon.png
  │
  ├─ 12. static                   anything under SHELL, path-normalised
  │
  └─ 13. 404
```

### Caching

| What | Header |
|---|---|
| `vendor/` (React, ReactDOM, Babel — pinned by version, byte-identical forever) | `public, max-age=31536000, immutable` |
| `assets/` (this product's own CSS and JS) | `public, max-age=60` |
| Everything else static | `no-cache` |
| `/terms`, `/privacy` | `public, max-age=3600` |
| Icons | `public, max-age=86400` |

---

## Crash handling

`installCrashHandlers()` runs **before the listener**, so a failure during
startup is reported rather than printed as a bare stack. It catches the three
that actually happen on a hosted deploy:

- a rejected promise from an upstream (Supabase, Razorpay, SMTP, Google) taking
  down every other in-flight connection;
- an `EPIPE` from writing to a log stream the platform detached during a
  rolling deploy;
- a client that hung up mid-response.

None of those is a reason for the gateway to stop serving, and until this
existed all three were. The one case that *is* fatal — an uncaught exception
that is not a stream error — takes the child processes down with it rather than
leaving them orphaned on their ports for the next boot to collide with.

`clientError` (a malformed request line, a TLS handshake sent to a plaintext
port, a scanner) answers `400` and is logged at `debug`. `EADDRINUSE` and
`EACCES` on the listener print a human explanation and exit 1.

---

## Shutdown

`SIGTERM` reaches the gateway directly (the Docker `CMD` uses `exec`, so it is
PID 1). The handler flushes the last unsent state push and stops the children.
A shell sitting in between would swallow the signal and lose the flush.
