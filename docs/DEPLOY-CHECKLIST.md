# Deploying: the runbook

`DEPLOY-VERCEL.md` answers *where this can run* — read it first, because the
short version is that Vercel gets the static shell and everything else needs a
host with a process and a disk. `DEPLOY.md` covers the container.

This is the other half: the sequence, and the things that are fine on a laptop
and wrong on a server.

---

## The two commands

```
  npm run deploy:check      build the portals, then check the environment
  npm run start:prod        build, then start with NODE_ENV=production
```

`deploy:check` exits non-zero on anything that would be a security or
data-loss problem, so it can sit in front of a deploy step in CI and actually
stop it.

---

## 1. Administrators

**This is the one that matters.** Two administrator accounts ship in the
source — `000001` / `15081947` and `000002` / `15081948` — and they are printed
in the README. An administrator can verify any mentor, change the platform fee
and release any payout.

```
  VWP_ADMIN_ACCOUNTS=000001:<a long random password>,000002:<another one>
```

That variable is the single source of truth: passwords are re-seeded from it on
every boot, so removing an account there removes it on the next restart.
`VWP_ADMIN_BUILTIN=off` drops the shipped pair entirely and generates one
random password instead, printed once.

**The gateway will not start with the shipped defaults on anything that is not
a laptop.** Bound to `0.0.0.0`, `NODE_ENV=production`, or an `https://`
`PUBLIC_URL` — any one of those plus the default credentials and the process
refuses to come up and says why. A warning in a deploy log is a thing that
scrolls past; a server that will not start is a five-minute problem, and a
public admin console is not.

`VWP_ALLOW_DEFAULT_ADMIN=yes` overrides it. It exists for a demo on a trusted
network. `preflight` treats its presence in a deploy as a blocking finding.

---

## 2. Where the data lives

```
  VWP_DATA_DIR=/data          and mount a volume there
```

Everything the product remembers is under that directory:

| File | What it is | Losing it means |
|---|---|---|
| `credentials.json` | founder, mentor and admin passwords | everybody is locked out |
| `sessions.json` | live sessions | everybody is signed out |
| `mentors.json` | every application and its verification state | every mentor re-applies, every verification is redone |
| `meetings.json` | rooms: chat, notes, recommendations | the record of every session |
| `threads.json` | founder ↔ mentor conversations | every conversation |
| `support.json` | support tickets and their replies | every open ticket |
| `uploads/` | **the bytes of every attachment** | every deck, screenshot and document anybody sent |

`uploads/` is the new one and it is the one that grows. Attachments are capped
at 8 MB for an image and 25 MB for a document, six per message, and they are
kept on disk rather than inlined into the JSON — see the note at the head of
`gateway/files.js` for why. Size the volume for it: a hundred active
conversations is comfortably a gigabyte.

Deploying without a mounted volume works, right up until the first redeploy
replaces the container and takes all of it.

---

## 3. Build the portals

```
  npm run build
```

Three portals are single self-contained documents that compile their own JSX in
the browser, with a 2.8 MB compiler loaded ahead of them. That is a good way to
author them and a bad way to serve them: on a mid-range phone the first thing a
mentor sees is a blank screen while the compiler downloads and runs.

`npm run build` does that compilation once and writes `dist/`. The gateway
serves `dist/` when it exists and `shell/` when it does not, so development is
unchanged and production is one command. `--check` — which `npm run build`
already passes — fails the build if any portal came out uncompiled, without a
mount point, or still shipping the compiler.

`dist/` is gitignored. The Dockerfile builds it inside the image.

```
  shell/   3.4 MB   sources, with the compiler
  dist/    620 KB   the same product, compiled
```

---

## 4. TLS and the public origin

```
  PUBLIC_URL=https://app.example.com
```

Session cookies are marked `Secure` only behind TLS — the gateway decides that
from `X-Forwarded-Proto` or from `PUBLIC_URL` starting `https://`. Over plain
`http` the session token travels in clear text, and the reset links, the Google
OAuth callback and every absolute URL the product prints will point at
localhost.

`Caddyfile` in the repository root terminates TLS and forwards correctly.

---

## 5. Everything else

| Variable | Why |
|---|---|
| `VWP_RESET_ECHO=off` | Password-reset links are echoed back to the page on loopback requests, because there is no mail server. Already withheld over a network; this closes even that. Wire real email in `deliverReset` (`gateway/auth.js`). |
| `RAZORPAY_KEY_ID` / `_SECRET` | Paid sessions are refused without them. Free sessions work either way. |
| `RAZORPAY_WEBHOOK_SECRET` | Without it a payment confirmation cannot be verified, so it cannot be trusted. |
| `VWP_SERVICES` | Which feature engines this instance starts. `none` for the gateway-only image. |
| `INTERNAL_TOKEN` | How the Experts engine proves itself to the gateway. Set it to something random if both are deployed. |

`.env.example` documents every knob. `.env` is gitignored; preflight blocks if
it exists and is not.

---

## 6. Run the check

```
  npm run deploy:check
```

```
  ✗ BLOCK   deploying with this is a security or data-loss problem
  ! WARN    it will work; you probably do not want it
  · NOTE    a fact worth knowing about this configuration
```

Blocking findings exit non-zero. Warnings do not — a staging box with data in
the application directory is a legitimate thing to run on purpose, and a check
that refuses to distinguish the two gets switched off.

---

## What is deliberately not automated

**Migrating the JSON store to a database.** The store is correct for one
process and one process is correct until it is not — `gateway/money/drivers/`
already has the seam, and `drivers/README.md` explains what a second driver has
to guarantee. Doing that before there are users is work spent on a shape the
usage has not chosen yet.

**Backups.** Whatever is mounted at `VWP_DATA_DIR` is the whole of the
product's memory. Snapshot it on the host, on a schedule, and restore it once
to prove the snapshot works — an untested backup is a belief, not a backup.
