# Deployment

Production is three pieces:

```
   valwithproof.com                    Vercel — the static shell
        │  rewrites /api /f /go /app /healthz
        ▼
   valwithproof-*.onrender.com         Render — the gateway, in Docker
        │                                (Experts + Prototypes + APIs inside)
        ├─────────► Supabase             Postgres store, state-sync, Auth
        ├─────────► Razorpay             orders, Route transfers, refunds
        ├─────────► Google               Meet rooms
        └─────────► VWP_REPORTS_ORIGIN   the Reports engine, its own service
```

`npm run deploy:check` before any of it.

---

## The Docker image

`Dockerfile` — three stages.

| Stage | Builds |
|---|---|
| 1 · `apis-build` | `npm ci` in `features/apis`, then `build:shared`, the server, and the web bundle with `VITE_API_BASE_URL=/f/apis-api --base=/f/apis/`, then `npm prune --omit=dev` |
| 2 · `reports-build` | The Reports UI with `VITE_API_URL=/f/reports-api --base=/f/reports/` |
| 3 · the product | `node:22-alpine` + `python3`, the gateway, the shell, the scripts, Experts, Prototypes, and the two builds' output |

**Both `--base` and the API base URL are decided at build time** because Vite
inlines them. Change a proxy prefix in `gateway/config.js` and these have to
change with it.

`apk add python3` is the one non-JavaScript thing in the image: the Experts
engine spawns `pipeline/run.py` per call, and without an interpreter that fails
with `spawn python3 ENOENT` — surfacing where it hurts most, at a founder
pressing "Build my shortlist" on a page that is otherwise running perfectly. All
745 lines of that pipeline import only `json`, `os`, `re` and `sys`, so it is
one `apk` line rather than a second builder stage.

### What ships and what does not

| Engine | In the image? | Why |
|---|---|---|
| Experts | **yes** | Zero dependencies, `node:http`, a JSON store — a few hundred kilobytes |
| Prototypes | **yes** | Same, 5 MB once `ml/` and `examples/` are excluded |
| APIs | **yes**, compiled | A dev server is not a thing to deploy; its build output is |
| Reports engine | **no** | Python, pip and a ~190 MB index held in memory. Its own service |
| Reports UI | **yes**, compiled | 170 kB of static files. It was only ever absent because it shared a name with the engine |

### Baked-in environment

```dockerfile
ENV HOST=0.0.0.0            # loopback in a container accepts nothing from outside
ENV GATEWAY_PORT=8080
ENV VWP_DATA_DIR=/data
ENV VWP_STATE_SYNC=on       # /data does not survive without a volume
ENV VWP_SERVICES=experts,prototypes,apis-server
ENV NODE_ENV=production     # arms the admin-password refusal; skips dev deps
VOLUME ["/data"]
USER node
EXPOSE 8080
```

`VWP_STATE_SYNC=on` is set here rather than inferred from the keys, so a laptop
with the same keys in `.env` never writes to the deployed project.
`VWP_STATE_SYNC=off` opts back out.

### Health and start

```dockerfile
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:8080/healthz')…"
CMD ["sh", "-c", "node scripts/hydrate-state.js && exec node gateway/server.js"]
```

`/healthz` rather than `/api/health`: the rich one reads a lot to run every 30
seconds and goes `partial` whenever an engine is legitimately not deployed,
which is always true here.

`&&` rather than `;` — the hydrate script pulls `credentials.json` and
`sessions.json` down from Supabase and exits, and a gateway that boots on an
empty `/data` looks like every account has been deleted, then pushes that
emptiness back over the top. `exec` so the gateway is PID 1 and receives
`SIGTERM` directly; the shutdown handler flushes the last unsent state push, and
a shell in between would swallow the signal.

```bash
docker build -t valwithproof .
docker run -p 8080:8080 -v vwp-data:/data valwithproof
```

---

## Render — the backend

`render.yaml` is a blueprint: point Render at the repository and Apply.

```yaml
type: web · runtime: docker · plan: starter · region: singapore
healthCheckPath: /healthz · autoDeploy: true
disk: { name: vwp-data, mountPath: /data, sizeGB: 1 }
```

### The disk is not optional

`gateway/auth.js` holds credentials and sessions in `DATA_DIR` and reads them
**synchronously at import time**, before any `await` in the process can have
happened — which is why they cannot go through the async store.

**Without the disk, every account is lost on every deploy and every restart.**
Mentors re-apply, founders re-register, and the administrator passwords fall
back to the ones in the source.

Render's free plan has no disks. On free, expect exactly that and treat the
install as a demo — or set `VWP_STATE_SYNC=on`, which mirrors those documents to
Supabase and hydrates them before boot.

A disk also **pins the service to one instance** — Render will not scale a
service with a disk attached. That is correct for this product as it stands: the
JSON store's critical section is a per-process promise chain and is worthless
across two. `VWP_STORE=supabase` moves every collection except credentials into
Postgres and lifts that half of the restriction.

### The three that will bite

Marked ⚠ in `render.yaml` and set in the dashboard, not in the file:

1. **`VWP_ADMIN_ACCOUNTS`** — `000001:<long random>`. Two administrator accounts
   ship in the source and are public because the source is; an administrator can
   verify any mentor, change the platform fee and release any payout. The
   gateway **refuses to start** while those passwords are in use on a
   non-loopback address, so a deploy that skips this fails loudly with the fix
   printed rather than quietly going live with a public admin console.
2. **`PUBLIC_URL`** — the address your users actually type, which is your
   **Vercel domain**, not the `onrender.com` one. Every password-reset link a
   mentor receives is built from it.
3. **`SUPABASE_SERVICE_ROLE_KEY`** — bypasses row-level security entirely. It
   must never reach a browser; the gateway serves the anon key to the sign-in
   pages and keeps this one.

Render provides `PORT`; the gateway reads `GATEWAY_PORT` first and falls back,
so nothing needs to be set.

Full variable list: [CONFIGURATION.md](CONFIGURATION.md).

---

## Vercel — the static host

`vercel.json`. Builds `dist/` with `npm run build` and serves it, rewriting the
dynamic paths to Render:

```
/api/*  /f/*  /go/*  /app  /app/*  /healthz   →   https://<render-service>/…
```

and mapping the clean paths to the built portals:

```
/ → /portals/home.html          /sign-in  → /portals/sign-in.html
/founder → /portals/founder-auth.html
/mentor  → /portals/mentor-portal.html
/investor, /intros → /portals/investor-portal.html
/admin   → /portals/admin-portal.html
/meeting → /portals/meeting-room.html
/terms   → /terms.html          /privacy  → /privacy.html
```

`/terms` and `/privacy` are served as **static files** so they are crawlable
without JavaScript and answer even when a free-tier gateway is asleep. Razorpay's
page-compliance check requires both before Netbanking is enabled, and a
compliance crawler hitting a sleeping gateway gets a timeout it reports as "page
not reachable".

Headers set here: `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`,
`Content-Security-Policy: frame-ancestors 'self'`,
`Permissions-Policy: camera=(), microphone=(), geolocation=()`. `vendor/` is
immutable for a year; `assets/` gets 300 seconds.

**The rewrite target is a hardcoded Render hostname.** If the backend service is
renamed or recreated, `vercel.json` must be updated with it.

---

## Supabase

1. Create the project.
2. Run `supabase/migrations/0001_vwp_store.sql` — `supabase db push`, or paste
   it into the SQL editor.
3. Copy the project URL, the anon key and the service-role key into the Render
   environment.
4. Enable the auth providers you want and declare them with
   `SUPABASE_AUTH_EMAIL`, `SUPABASE_AUTH_GOOGLE`, `SUPABASE_AUTH_LINKEDIN`,
   `SUPABASE_AUTH_PHONE` — Supabase does not tell an anonymous caller which are
   enabled, and a Google button that opens a provider-not-enabled page is worse
   than no Google button.

The table has RLS **on with no policies**, which refuses every `anon` and
`authenticated` request. The service-role key bypasses RLS and lives only in the
gateway. If a query fails, use the service-role key from the server — **do not
add a policy**, because the anon key ships in every browser that loads the
sign-in page.

`docs/SUPABASE-AUTH.md` is the click-by-click.

---

## The Reports engine

Its own service, from `features/reports/render.yaml`. Start on the free plan and
upgrade only if it proves too big for it.

Then set `VWP_REPORTS_ORIGIN` on the gateway service. The supervisor probes that
URL instead of spawning uvicorn, and the proxy dials it instead of loopback. The
Reports **UI** is already in the gateway image and calls `/f/reports-api`, so the
browser never learns the engine is on another host.

The ~190 MB index is gitignored and fetched from object storage at build time —
`scripts/fetch_index.sh` / `scripts/fetch_index.py`.

---

## Razorpay

1. Test keys during development. **Never live keys locally.**
2. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in
   the deployment's own environment.
3. Point the webhook at `https://<your-domain>/api/payments/webhook`.
4. Activate Route, or set `RAZORPAY_ROUTE=off`.
5. Confirm `/terms` and `/privacy` are live and match `money/config.js`.

The boot banner states the mode:

```
  Payments     razorpay · live
  Payouts      live
```

A simulated payment and a live one look identical in every other line of output,
and finding out which a deployment is on by making a booking is not a test
anybody should have to run. The two are separately configurable, and the
dangerous state is the one where money comes **in** and cannot go **out** —
which is why they are printed next to each other.

`docs/PAYMENTS.md` has the dashboard configuration each of these needs.

---

## Google Meet

Optional. Without it, mentors paste their own Meet links and everything works.

1. Create an OAuth client in Google Cloud.
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and — if `PUBLIC_URL` is not
   set — `GOOGLE_REDIRECT_URI`.
3. An administrator connects the account once at `/api/google/connect`.
4. `npm run google:doctor`, or `POST /api/google/preflight` from the console.

The three credentials travel together; two out of three looks fine at boot and
fails at the first founder who presses a button.

`docs/GOOGLE-MEET.md` is the click-by-click.

---

## Deploy checklist

```bash
npm run deploy:check      # build --check && preflight --prod
```

- [ ] `npm run verify` — the engines are unmodified
- [ ] `npm test` passes
- [ ] `VWP_ADMIN_ACCOUNTS` set to something long and random
- [ ] `PUBLIC_URL` is the domain users type
- [ ] A disk is mounted at `/data`, **or** `VWP_STATE_SYNC=on` with Supabase
      reachable
- [ ] `SUPABASE_SERVICE_ROLE_KEY` set in the deployment only, never committed
- [ ] Razorpay keys are the right ones for this environment, webhook pointed and
      secret set
- [ ] `/terms` and `/privacy` load, and their refund clauses match
      `money/config.js`
- [ ] `SMTP_FROM` set (not `MAIL_FROM`, which nothing reads)
- [ ] `VWP_SERVICES` names only what is in this image
- [ ] `VWP_LOG_LEVEL=info` — quiet production logs
- [ ] `.env` is not committed, and nothing real is in `.env.example`

### On secrets

Live Razorpay keys and a Supabase service-role key were once committed inside
`.env.example`. **Treat any key that has ever been in a committed file as
compromised and rotate it.** `.env.example` holds placeholders; `.env` is
gitignored; real values live in the deployment's own environment and nowhere
else.
