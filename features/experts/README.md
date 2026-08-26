# ValwithProof

Founders book verified business mentors. Credits are held in escrow, meetings
run on Google Meet, and the mentor shortlist is produced by a Python analysis
pipeline that reads the founder's brief.

No web framework: the server is native `node:http` and the front end is plain
HTML, CSS and ES modules. A generator emits an equivalent React + Vite project
when you want one.

---

## Stack

| Layer | Choice |
| --- | --- |
| Backend | Node.js (ESM, no dependencies) |
| HTTP server | native `node:http` — hand-rolled router, static server, body parsing |
| Backend framework | none — no Express |
| Frontend | HTML5 + CSS3 + ES modules |
| Frontend framework | none for the main web app |
| Data format | JSON files on disk, atomic writes |
| Intelligence pipeline | Python 3 (stdlib only) |
| React export | generates a React + Vite project |
| Package manager | npm |

Runtime dependencies: **zero**. The only dev dependency is `jsdom`, used by
the front-end test.

---

## Quick start

```bash
npm start                    # http://127.0.0.1:3000
```

The data files under `data/` are created on first boot. `data/mentors.json`
ships empty — the platform has no seeded profiles. To exercise the flows
locally, add one sample mentor:

```bash
npm run seed                 # adds a clearly-labelled sample record
npm run seed -- --clear      # removes it
```

Then open the app, write a brief, and hit **Analyse & recommend**.

Requirements: Node 18+ and `python3` on PATH. If your interpreter is named
something else, set `PYTHON=/path/to/python`.

---

## Layout

```
server/           native node:http
  index.js          request loop, error handling, graceful shutdown
  http.js           router, body parsing, static files, MIME, ETags
  routes.js         REST API — every business rule lives here
  store.js          JSON persistence, serialized writes, atomic rename
  pipeline.js       bridge to Python (spawn, JSON over stdio, timeout)
  meet.js           Google Meet room codes + Calendar deep links
  config.js         ports, paths, pricing bands, taxonomy

pipeline/         Python intelligence
  run.py            entry point — JSON in on stdin, JSON out on stdout
  analyze.py        brief parsing: infers domain, stage, market, topics
  score.py          six-dimension fit scoring
  taxonomy.py       vocabulary + keyword lexicons

public/           vanilla front end
  index.html        app shell
  css/app.css       design system
  js/               dom, api, store, router, ui, portrait, format
  js/views/         one module per route

scripts/
  export-react.js   generates the React + Vite project
  react-template/   what it generates
  seed.js           dev fixture
  test.js           API suite
  ui-test.js        front-end suite
  export-test.js    export suite

data/             JSON store (created on boot)
```

---

## The intelligence pipeline

Node never scores anything. It spawns `python3 pipeline/run.py`, writes one
JSON object to stdin and reads one back:

```bash
echo '{"op":"health"}' | python3 pipeline/run.py
python3 pipeline/run.py --selftest
```

**Operations**

| op | Does |
| --- | --- |
| `analyze` | Parses the brief — infers domain, stage, market and topics, extracts traction numbers, scores brief quality 0–100 |
| `rank` | Scores mentors against a brief |
| `match` | `analyze` then `rank` — what the app calls |
| `health` | Version probe |

**Brief analysis.** Weighted keyword matching over a lexicon. Multi-word
phrases outweigh short tokens, and single tokens must match on a word boundary
so `ml` does not fire inside `html`. Every inference carries its confidence and
the evidence that produced it, and anything the founder set explicitly wins —
inference only fills blanks. The UI shows all of it, so a wrong guess is
visible and correctable rather than silent.

**Fit scoring.** Six weighted dimensions totalling 100:

| Dimension | Weight |
| --- | --- |
| Skill match | 28 |
| Domain & market | 20 |
| Experience depth | 18 |
| Session quality | 14 |
| Reliability | 12 |
| Schedule overlap | 8 |

Minus 7 if the mentor does not work with your stage, minus 5 on a language
miss. The per-dimension breakdown ships with the score and the UI draws it.

A crash or timeout in Python surfaces as `502` with the stderr tail attached;
it cannot take the web server down.

---

## API

Money, tiers and unlock state are computed server-side on every request. The
browser is never trusted with them.

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/api/health` | Includes a live pipeline probe |
| GET | `/api/config` | Pricing bands, packs, taxonomy |
| GET | `/api/state` | Everything the app needs to paint, in one call |
| GET&nbsp;/&nbsp;PATCH | `/api/account` | |
| GET | `/api/mentors` · `/api/mentors/:id` | Tier resolved server-side |
| POST&nbsp;/&nbsp;DELETE | `/api/mentors` · `/api/mentors/:id` | Validated on write |
| POST | `/api/analyze` | Brief analysis only |
| POST | `/api/match` | Analyse + rank |
| GET&nbsp;/&nbsp;POST | `/api/bookings` | Creating one holds credits and allocates a Meet room |
| POST | `/api/bookings/:id/confirm` | Mentor accepts a slot; the room goes live |
| POST | `/api/bookings/:id/complete` | Releases escrow to the mentor |
| POST | `/api/bookings/:id/cancel` | Full refund |
| POST | `/api/bookings/:id/rate` | Folds into the public running mean |
| GET | `/api/threads` | |
| POST | `/api/threads/:mentorId/messages` · `/read` | No message caps |
| GET | `/api/wallet` · POST `/api/wallet/purchase` | |
| GET&nbsp;/&nbsp;POST | `/api/pitches` | 409 until 100 credits are purchased |
| GET&nbsp;/&nbsp;POST | `/api/tickets` | Support escalation |

Errors are `{ error, detail, status }`.

---

## How the money works

Credit cost follows verified experience — nobody sets their own price.

| Tier | Experience | Credits / 45 min |
| --- | --- | --- |
| Associate | 0–2 yrs | 2 |
| Practitioner | 3–5 yrs | 3 |
| Senior | 6–9 yrs | 4 |
| Expert | 10–14 yrs | 6 |
| Principal | 15+ yrs | 8 |

Verified company revenue above $10M moves a mentor up one tier.

Requesting a meeting moves credits from `balance` to `held`. Cancelling
returns them. Completing releases them to the mentor. Because meetings happen
on Google Meet rather than inside the app, the founder confirms completion —
that is what ends the escrow.

---

## Google Meet

A room is allocated when the request is sent, so the link exists before the
mentor has replied — it just stays inert until they confirm. Once confirmed the
booking also carries a Google Calendar deep link with the room as the location.

`server/meet.js` generates codes locally. To use real rooms, swap
`newMeetCode()` for a Calendar API insert with `conferenceDataVersion: 1` and
store the returned `hangoutLink`; nothing else changes, since the rest of the
app treats the URL as opaque.

---

## React export

```bash
npm run export                              # → ./export
npm run export -- --out ../vwp-react --force
```

Emits a complete Vite project: `package.json`, `vite.config.js` with a dev
proxy back to this server, an API client, `useAppState` / `useAction` hooks,
and a component per view. The design system is copied verbatim, so both front
ends are pixel-identical.

```bash
cd export && npm install && npm run dev     # http://localhost:5173
```

Keep `npm start` running so `/api` resolves. For a deployed backend:

```bash
VITE_API_TARGET=https://api.example.com npm run build
```

The export moves the **interface** to React, not the business logic — the
generated app calls the same API and recomputes nothing.

---

## Tests

```bash
npm test                # api + ui + pipeline
npm run test:api        # 60 checks — routes, escrow maths, validation, security
npm run test:ui         # 39 checks — real ES modules in jsdom, full journey
npm run test:pipeline   # 10 checks — inference and scoring
npm run test:export     # 27 checks — generate, build, run the React output
```

`test:export` expects `export/` to have been generated and built
(`npm run export && cd export && npm install && npm run build`).

Each suite boots a real server against a scratch data directory, so tests never
touch `data/`.

---

## Configuration

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `HOST` | `127.0.0.1` | |
| `PYTHON` | `python3` | Interpreter for the pipeline |
| `LOG` | on | `LOG=off` silences request logging |
| `DATA_DIR_OVERRIDE` | `./data` | Used by the test suites |

---

## Notes for whoever picks this up

- **`data/mentors.json` is empty on purpose.** There are no seeded profiles.
  `POST /api/mentors` is validated and ready; verification flags and the
  reliability figures are stored per mentor and rendered as-is.
- **Bookings need a real confirmation path.** `POST /api/bookings/:id/confirm`
  currently fires from a button in the UI labelled *Simulate confirmation*,
  standing in for the mentor-side app or an email action.
- **There is no auth.** `data/account.json` is the signed-in user. Adding real
  sessions means a middleware in `server/index.js` and swapping that file for a
  user lookup — no view changes.
- **Uploads are metadata only.** Pitch PDFs record name and size; wiring real
  storage means a multipart branch in `readBody`.
