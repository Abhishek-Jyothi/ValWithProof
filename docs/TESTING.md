# Testing

There are three kinds of check in this repository, and they answer three
different questions.

| Kind | Question | Where |
|---|---|---|
| **Integrity** | Are the vendored engines still what they were? | `scripts/verify.js` |
| **Behaviour** | Does the API do what it says? | `scripts/test-*.js` |
| **Interface** | Does the page in front of a person actually work? | `scripts/ui-*.js` (Playwright) |

The third exists because of a specific failure mode: every one of the five
things checked by `ui-console-test.js` was reported as "it does nothing", and
every one is a place where an API test passes and the screen does not.

---

## The suite

```bash
npm test
```

runs, in order:

```
check-portals · test-security --boot · test-join-alert --boot
test-accounts --boot · test-mentor-id-and-link --boot · test-presence --boot
test-payments · test-supabase · test-store-supabase
```

A test that drives a mentor signs the Mentor Confidentiality Agreement first
(`POST /api/security/nda/sign`), and confirms it for a room or booking before
acting in it — the same two steps the console asks a real mentor for. See
[SECURITY.md](SECURITY.md).

`--boot` means the script starts its own gateway on a throwaway `VWP_DATA_DIR`
and stops it afterwards. Scripts without it expect a gateway already running at
`BASE` (default `http://127.0.0.1:8080`).

### Named targets

```bash
npm run test:money        # payment, access and messaging acceptance
npm run test:payments     # settlement — pay → deliver → payout
npm run test:booking      # paying sends a request; only the mentor confirms
npm run test:instant      # the handshake, store rules + end to end
npm run test:portals      # do the JSX portals still parse?
npm run test:accounts     # locks, unlocks, adding, the investor role
npm run test:id           # ID documents, and an ended session is not a door
npm run test:join         # does the other side actually get told?
npm run test:security     # NDA, roles, redaction, reports, suspension, the log
node scripts/ui-security-test.js   # the same, in a browser
npm run test:supabase     # sign-in against a Supabase that is not there
npm run test:store        # the Supabase driver's compare-and-swap
npm run test:ui           # all five Playwright harnesses
npm run test:ui:money     # the two money screens
npm run test:console      # the five things a person does first
npm run test:meet         # the mentor owns the room
npm run google:doctor     # does Google Meet work on THIS deploy?
npm run verify            # the four engines, byte for byte
npm run preflight         # everything fine locally and wrong on a server
npm run deploy:check      # build --check && preflight --prod
```

---

## What each script guards

### Behaviour

| Script | The claim it exists to keep true |
|---|---|
| `test-accounts.js` | Locking and unlocking work, and the investor role is separate. Getting either wrong is a security bug rather than a bug |
| `test-booking-flow.js` | Slot → pay → confirm, the terms gate, and payment setup on both sides, walked in the order the two people actually meet it |
| `test-meeting-booking.js` | **Paying sends a request. Only the mentor confirms a meeting** |
| `test-payments.js` | Everything between "the founder pressed Pay" and "the mentor has the money" |
| `test-money.js` | Payment, access and messaging, against a **real** gateway over **real** HTTP — nothing reaches into a module |
| `test-paywall.js` | The expert paywall end to end, in the order a founder meets it |
| `test-payment-flow.js` | The payment layer driven over HTTP |
| `test-instant.js` | The handshake's store rules: who may answer, withdraw and start; the fixed two-minute ring and the mentor's 2/5/10-minute start window; confirm → start; both clocks running out; legacy mentor invitations |
| `test-instant-e2e.js` | The same handshake over the wire — request, confirm **with a start window** (and `400 bad_start_window` leaving the row pending), start, join; the founder never sees the room before the start, and does see the minutes the mentor named; decline, cancel-after-confirm, mentor withdraw; `/api/instant/invite` is 410. The isolated suite once passed while the feature was broken in practice, which is why this one exists |
| `test-instant-roles.js` | One browser, two roles — the founder tab asks, the mentor tab confirms and starts, both join; the bug where one sign-in silently broke the other tab |
| `test-join-alert.js` | When one person's workspace opens, the other is notified — stored, counted and ringing |
| `test-realtime.js` | The other screen learns in real time: a mentor accepting, either side answering a ring |
| `test-notifications.js` | Dedupe, unread accounting and the trim. Runs on the `memory` driver — no files, no gateway |
| `test-mentor-id-and-link.js` | **A session that is over is not a door**, and an ID document is readable only by its owner and an administrator |
| `test-meet.js` | The mentor owns the room |
| `test-meeting-mail.js` | Which notices a booking has earned, and what each says — everything that happens before a socket is needed |
| `test-ideas.js` | The consent rule. An idea is the most private text in this product |
| `test-admin.js` | The administrator's read-only routes, and the disclosure inside them: the routes are administrators-only, an unknown id is a 404, and **a founder's private idea comes back with no title, no text and no prose about it** — while an idea they opened comes back whole |
| `test-journey.js` | One idea, four steps, kept. Ownership (another founder's journey is a 404), honesty (an engine this image does not ship says so before anything is run), the run itself — the supervisor can address Reports remotely, so `scripts/stub-reports.js` stands behind `VWP_REPORTS_ORIGIN` and the real call path is exercised with nothing installed — staleness after an edit, and deletion taking the results with it |
| `test-supabase.js` | The gateway's whole interaction with Supabase is one request, tested against a Supabase that is not there |
| `test-store-supabase.js` | **Two writers racing on the same collection cannot both win** — the entire reason that driver exists |
| `test-logging.js` | Levels, redaction and that a dead log stream does not kill the process |

### Interface (Playwright)

| Script | What no API test can check |
|---|---|
| `ui-console-test.js` | The five things a person does before they do anything else — including an instant request driven end to end in a browser (window chips, "Confirmed — waiting to start", Join only after Start) and the mentor console without the "Founders can ring you now" card |
| `ui-money-test.js` | The two money screens, where the numbers are |
| `ui-admin-test.js` | The Investors tab exists, is reachable, and shows the queue |
| `ui-investor-test.js` | The form submits and the page moves |
| `ui-supabase-test.js` | The buttons appear **only** when they should, against a stand-in Supabase |
| `ui-admin-record-test.js` | The console's new screens: it opens on Home, System reports which engines are answering and carries no idea text, a founder's record draws an open idea whole and a private one as a row with no words, and every one of the eleven sections fits on the bar. Needs `scripts/stub-reports.js` and a gateway started with `VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=…` |
| `ui-proof-test.js` | The founder's evidence on the mentor's card, both states on one screen: a card the mentor has signed for shows the score and the comparables, a card they have not shows a count of steps run and nothing else. Needs `scripts/stub-reports.js` and a gateway started with `VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=…` |
| `ui-journey-test.js` | The validation panel: one Validate press starts the run without a second button and without jumping into a feature, a finished step shows the engine's own numbers, an engine that is not deployed is drawn as absent rather than as broken, the result survives a reload, and nothing spills sideways at 390px. Needs `scripts/stub-reports.js` and a gateway started with `VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=…` |

Playwright is an **optional dependency**. The harnesses boot a stand-in gateway
and drive the real UI at desktop and mobile widths. `PW_CHROMIUM` points at an
explicit Chromium binary if the bundled one is not available.

---

## Integrity

```bash
npm run verify                     # check against docs/features.sha256
node scripts/verify.js --write     # regenerate the manifest
```

The promise this product makes is that nothing inside `features/` has been
modified. A promise is worth more when it can be checked, so this walks every
vendored file, hashes it, and compares. `node_modules`, `.git`, `__pycache__`,
`venv` and build output are excluded — they are not source.

---

## Pre-deploy

```bash
npm run preflight            # check the current environment
node scripts/preflight.js --prod   # check it as if NODE_ENV=production
npm run deploy:check         # build --check && preflight --prod
```

Deliberately **not** a test suite. `verify` checks the engines are unmodified
and the engines have their own tests; this asks the questions that only have an
answer once you know where the thing is going: who the administrator is, whether
the data directory survives a restart, whether secrets are about to be
committed, whether the reset link is still being echoed over the network.

Every finding says which of three it is:

| | |
|---|---|
| `BLOCK` | Deploying with this is a security or data-loss problem — **exits non-zero** |
| `WARN` | It will work; you probably do not want it |
| `NOTE` | A fact worth knowing about this configuration |

It reads `.env` the same way `gateway/config.js` does, so it checks what the
server will actually see rather than what your shell happens to export.

---

## The engines' own tests

| Engine | Command | Coverage |
|---|---|---|
| Experts | `npm test` in `features/experts` | API + UI (jsdom) + `python3 pipeline/run.py --selftest` |
| APIs | `npm test` in `features/apis` | 39 tests (vitest) |
| Reports | `python tests/verify.py` | 64 checks — re-derives the numbers independently |
| Reports | `python tests/test_api_contract.py` | 37 checks — the UI's fields exist in the API |

The Reports verifier is worth singling out: it does not assert against recorded
output, it **re-derives** the report's numbers by an independent path and
compares.

---

## Writing a new test

The conventions the existing ones follow:

- **Run against a real gateway over real HTTP** where the claim is about the
  product. Reaching into a module proves the module, not the product — which is
  how `test-instant.js` passed 33/33 while the feature did not work.
- **Use a throwaway `VWP_DATA_DIR`.** The fixtures in `purge-fixtures.js` exist
  because a harness once ran against the real one.
- **Use `VWP_STORE=memory`** where the claim has nothing to do with persistence.
- **Open with the claim, in one sentence.** Every script in `scripts/` does, and
  it is what makes a failure readable a year later.
- Add it to the `test` script in `package.json` if it should gate a deploy.
