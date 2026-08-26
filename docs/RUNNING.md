# Running ValWithProof

Every command below is run from the product root:

```
C:\Users\sunny\Downloads\ValWithProof-Product
```

---

## The short version

```cmd
npm run setup      ::  first time only — installs each feature's own deps
npm start          ::  starts all six processes
```

Then open **http://localhost:8080**.

Or just double-click `start.cmd` — it runs setup on first launch, starts everything,
and opens the browser for you. `Ctrl+C` stops all six processes together.

---

## Signing in

The product opens on a role picker, not on the landing page. There are three ways in:

| Choose | Goes to | Asks for |
|---|---|---|
| **Founder** | `/app` — the landing page and all four features | nothing |
| **Mentor** | `/mentor` — the mentor console | email and password |
| **⋮** (bottom-right of the card) | `/admin` — the verification queue | username and password |

Founders need no account — a founder is a role, not a login, and that is deliberate.
Mentors and administrators are real accounts, checked by the gateway.

**The administrator account.** No password ships in any file. On first boot the gateway
seeds one administrator and, unless you gave it a password, prints a generated one to the
console **once**:

```
  ADMINISTRATOR — no VWP_ADMIN_PASSWORD was set, so one account
  was created. This is shown ONCE. Save it now:

      username   admin
      password   Qz7pR2mK9wt4bX
```

Set `VWP_ADMIN_USER` and `VWP_ADMIN_PASSWORD` in `.env` to choose your own. When
`VWP_ADMIN_PASSWORD` is set it is applied on every boot, so it is the single source of
truth for the admin password. Eight wrong attempts from one address pause that address
for a minute; the console keeps its own 60-second lockout on top for feel.

**Mentor accounts.** A mentor sets a password when they apply, and signs back in with
their email and password from the **Already registered?** box on the application screen.

Passwords are hashed with scrypt — a salt each, a constant-time compare — and kept in
`VWP_DATA_DIR/credentials.json`. A session is an opaque token in an **HttpOnly** cookie,
so a script on the page cannot read it and an injected one cannot steal it; it maps
server-side in `VWP_DATA_DIR/sessions.json`. Signing out, or thirty days, ends it.

The role you picked at the door is still kept in `sessionStorage` for the life of the
tab, but it is only a marker for which of the three applications you are in — the check
that carries weight is the cookie the gateway sets once your password checks out. `/app`
and `/mentor` check for the role marker before they paint and send you back to `/` if it
is missing, so bookmarking `/app/reports` does not skip the door.

---

## Verifying a mentor

There are no seeded mentor profiles anywhere in the product. The admin console is
empty until somebody applies, and the round trip is:

1. **`/mentor`** — a mentor fills in the three-step application, including a password,
   and submits it. Registration creates their credential and a **pending** record in
   `data/mentors.json` in one step, with every verification flag off. The form cannot set
   its own status — and neither can the mentor afterwards: the gateway strips the
   verification flags and the status out of anything a mentor sends about their own
   profile, so self-verification is impossible however the request is made.
2. **`/admin`** — the application appears in the **Pending** tab within about five
   seconds, no refresh needed. **View** opens the full record: contact details,
   the verification checklist, the resume, pricing and availability.
3. **Verify** (or **Reject**) writes the decision back to the gateway. Verifying also
   turns on the identity, LinkedIn and company checks, so the badge and the status
   cannot disagree.
4. The mentor's own console picks the decision up on its next poll and swaps its
   "Waiting on verification" banner for "Verified" — again without a refresh.

A mentor who closes the tab signs back in from the **Already registered?** box on the
application screen with the email and password they registered with. That is a real
login now — a wrong password is refused, and nothing behind it (their profile, their
meeting history) is reachable without it.

`data/mentors.json`, `data/meetings.json`, `data/credentials.json` and
`data/sessions.json` are the files the gateway writes. Delete any of them and that part
starts empty again — deleting `credentials.json` forgets every password, so the admin is
re-seeded (from `VWP_ADMIN_PASSWORD`, or a freshly printed one) on the next boot.

---

## Availability and booking

The mentor's **Availability** tab edits the next seven days. Three ways in, in
descending order of how often you want them:

- **Set a repeating pattern** — pick weekdays, pick a from/to, apply. It adds to
  what is already open and never closes anything.
- **Drag a column** — hold and drag across hours to open or close a run in one
  gesture. Whether you are opening or closing is decided by the hour you started
  on, so one drag never does both.
- **Copy / Clear** on a column — copy a day's hours to the whole week, or close
  a day outright.

Times are shown in the mentor's own zone with the founder's underneath. The
store is UTC; both sides convert.

The founder sees those hours at **Experts → a mentor → Pick a time**, in their
own timezone with the mentor's local time below each one. An hour already
requested by anybody shows struck through and labelled *taken* rather than
disappearing — a slot that quietly vanishes reads as a broken calendar.

**The server is what decides.** The picker works from a snapshot; between
painting it and pressing the button the mentor can close an hour and somebody
else can take it. `POST /api/bookings` re-checks every offered time against the
published availability and against every live booking, and answers `409` if they
have all gone. If only some have, the dead ones are dropped and the booking goes
through on the rest rather than making the founder start over.

Both consoles work on the same seven days — `upcomingDays()` in the Experts app
and `TODAY` in the mentor portal are both UTC midnight today. They have to agree
or the two sides edit and read different weeks.

---

## Running a meeting

The room is one document with two roles, at `/meeting`:

```
  /meeting?id=<meeting>&role=mentor      the mentor's way in
  /meeting?id=<meeting>&role=founder     the founder's way in
```

From the mentor console, **Confirmed → Join meeting** creates the meeting and opens it;
**Copy founder link** puts the founder's link on your clipboard. To see both sides at
once, open the two links in two windows — the chat, files, notes, startup details and
recommendations are one shared record and each side sees the other's changes within a
couple of seconds.

**Session setup** in the mentor console holds three things: the mentor's **Google Meet
link**, the session length (15/30/45/60 minutes) and the price (free, or an amount). The
room counts down from the length; all three are saved to the mentor's record.

**Video is Google Meet, and the link is the mentor's own.** They paste it once — from
[meet.google.com/new](https://meet.google.com/new) — and every session they take carries
it: onto the founder's booking card, into the calendar invitation, and onto the Join
button in the meeting room. The mentor owns the room, so the mentor is the host and can
admit a founder who arrives first.

**The call opens in its own tab.** `meet.google.com` refuses to be put in a frame, so
there is no version of this where the video sits inside the product. What stays here is
the workspace: **Chat**, **Files**, **Notes**, the founder's brief and the mentor's
wrap-up, all shared through the meeting record. Two tabs, side by side, and the workspace
never touches your camera — so a single browser can hold both without them fighting over
the device.

> **A mentor with no link set has founders with nothing to click**, and the product says
> so rather than rendering a Join button that goes nowhere. The mentor sees it in Session
> setup and on every booking row; the founder sees it on the booking card and in the
> meeting room. The mentor can also paste the link from inside the room itself — it saves
> to their profile from there, so the next booking is already fixed.

Files are capped at **3 MB each, 30 per meeting**, and are stored as data URLs inside
`data/meetings.json` — fine for a deck or a report, not a video.

---

## Running each piece by hand

You do not need any of this to use the product — `npm start` does all of it. It is here
for when you want to work on one feature and watch its output on its own.

Open one terminal per command. Windows `cmd` and PowerShell set environment variables
differently, so both are given.

### Reports — Python backend

```cmd
cd features\reports
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
```

→ http://localhost:8000/api/health

Keep this on **8000**. `features/reports/frontend/vite.config.js` proxies `/api` to
`127.0.0.1:8000`, and that file is not ours to edit.

### Reports — frontend

```cmd
cd features\reports\frontend
npm run dev -- --port 5191
```

→ http://localhost:5191

### Prototypes — backend and frontend in one process

```cmd
cd features\prototypes
set PORT=4010 && node app\server.js
```

```powershell
cd features\prototypes
$env:PORT="4010"; node app\server.js
```

→ http://localhost:4010 — zero dependencies, no build step, no `npm install` needed.

### APIs — build the shared types first

```cmd
cd features\apis
npm run build:shared
```

Both the API server and its UI import `@vwp/shared` from `dist/`. Skip this and the
server exits with `ERR_MODULE_NOT_FOUND` on boot. You only need to re-run it if you
change something in `packages/shared`.

### APIs — backend

```cmd
cd features\apis
set PORT=4020 && set CORS_ORIGINS=* && npm run dev:server
```

```powershell
cd features\apis
$env:PORT="4020"; $env:CORS_ORIGINS="*"; npm run dev:server
```

→ http://localhost:4020/health

### APIs — frontend

```cmd
cd features\apis
set VITE_API_BASE_URL=http://localhost:4020 && npm run dev -w @vwp/web -- --port 5192
```

```powershell
cd features\apis
$env:VITE_API_BASE_URL="http://localhost:4020"; npm run dev -w @vwp/web -- --port 5192
```

→ http://localhost:5192

Without `VITE_API_BASE_URL` the UI defaults to port 4000 and every request fails.

### Experts — backend and frontend in one process

```cmd
cd features\experts
set PORT=3010 && set LOG=off && node server\index.js
```

```powershell
cd features\experts
$env:PORT="3010"; $env:LOG="off"; node server\index.js
```

→ http://localhost:3010 — zero dependencies. Drop `LOG=off` to see every request logged.

### The gateway on its own

```cmd
node gateway\server.js
```

→ http://localhost:8080

It supervises all six of the above. Run it *instead of* them, not alongside — otherwise
two processes fight for the same port.

---

## Ports at a glance

| What | Port | Command |
|---|---|---|
| **Product** | **8080** | `npm start` |
| Reports backend | 8000 | `python -m uvicorn api.main:app --port 8000` |
| Reports frontend | 5191 | `npm run dev -- --port 5191` |
| Prototypes | 4010 | `node app/server.js` with `PORT=4010` |
| APIs backend | 4020 | `npm run dev:server` with `PORT=4020` |
| APIs frontend | 5192 | `npm run dev -w @vwp/web -- --port 5192` |
| Experts | 3010 | `node server/index.js` with `PORT=3010` |

To change any of them, copy `.env.example` to `.env` and edit. Nothing inside
`features/` needs to know.

---

## Checking on it

```cmd
curl http://localhost:8080/api/health      :: all four features, aggregated
curl http://localhost:8080/api/status      :: six processes: pid, uptime, failures
curl http://localhost:8080/api/logs/apis-server
```

`/api/status` is the one to reach for first. It reports why a process is not answering —
missing `node_modules`, a port already taken, a command not on PATH — instead of leaving
you to guess.

---

## When something will not start

**`python` is not on PATH** — Windows often installs it as `python`, other systems as
`python3`. Set the right one in `.env`:

```
PYTHON=python
```

**A port is already in use** — find what has it, then either stop that or change the port
in `.env`:

```cmd
netstat -ano | findstr :4010
taskkill /PID <pid> /F
```

**`Cannot find module '@vwp/shared'`** — run `npm run build:shared` in `features\apis`.

**Reports says `No index found`** — expected. The ~500 MB search index is not in this
folder. Everything else works. To bring it over from your original project:

```powershell
robocopy "$env:USERPROFILE\Downloads\Report - valwithproof\valwithproof\data" `
         "$env:USERPROFILE\Downloads\ValWithProof-Product\features\reports\data" /E
```

Or rebuild it: `python run_pipeline.py` inside `features\reports`.

**Reports and APIs sit on "starting…" while Prototypes and Experts go green** — those two
are the ones that run a Vite dev server, and there are two ordinary causes.

*It is still bundling.* Vite's first cold start on Windows can take 30–60 seconds while it
optimizes dependencies, and antivirus scanning `node_modules` makes it slower. After 20
seconds the boot screen stops showing a bare spinner and prints which process it is waiting
on plus that process's own last lines — read those rather than waiting.

*It bound to IPv6 only.* Vite's default host is `localhost`, and on Windows that usually
resolves to `::1` before `127.0.0.1`, so the dev server can end up listening on IPv6 while
everything checking on it asks for IPv4 and hears silence. The gateway now starts both Vite
servers with `--host 127.0.0.1`, and probes `127.0.0.1`, `localhost` and `[::1]` in turn,
framing whichever one actually answered. If you start a Vite server by hand and it goes
quiet, add the same flag:

```cmd
npm run dev -- --port 5191 --host 127.0.0.1
```

**A feature loads but looks broken** — open it unframed to rule out the shell:
`http://localhost:8080/go/prototypes` sends you straight to the feature on its own origin.

---

## Stopping everything

`Ctrl+C` in the terminal running `npm start` stops the gateway and all six child
processes. If something is left behind:

```cmd
taskkill /IM node.exe /F
taskkill /IM python.exe /F
```
