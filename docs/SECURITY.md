# Security — protecting a founder's idea

A founder brings an unreleased idea to a stranger. This page is the design of
the layer that makes that safe enough to do, and the record of what it
enforces. The code is `gateway/security.js` (decisions, stores, routes) and a
block near the top of `gateway/server.js` headed *Protecting a founder's idea*
(everything that reads or changes the records `server.js` owns).

Tests: `npm run test:security` (API, 105 checks) and
`node scripts/ui-security-test.js` (browser, 36 checks).

---

## 1. Requirements

### What it must do

| # | Requirement | Where it is enforced |
|---|---|---|
| R1 | **Mentor verification** — only a mentor an administrator approved, and nobody has suspended, reads founder content or takes a meeting | `mentorBlocked()` on every mentor route that touches founder content; the Experts registry lists `active` mentors only; `instantBlocker()` |
| R2 | **NDA before private meetings** — a mentor signs the Mentor Confidentiality Agreement once per version, then confirms it for *each* booking, room and idea | `ndaGate()` → 428; `security.signNda()` |
| R3 | **Secure founder information** — brief, idea text, files, chat and email are withheld until R1 + R2 hold; a forwarded room link does not carry them | `meetingFor()`, `bookingForMentor()`, `/api/ideas/browse`, `roomWriteBlocked()` |
| R4 | **Role-based access** — every route answers only the roles it was built for | `expertsProxyDecision()` table, plus route-level checks |
| R5 | **Meeting / activity records** — signatures, readings, openings, joins, decisions, reports and suspensions are logged; the founder sees their own | `security.record()`, hash-chained; `GET /api/security/activity` |
| R6 | **Report misuse** — founders report mentors, mentors report founders, from the profile, the console and the room | `POST /api/security/reports` |
| R7 | **Admin control to suspend mentors** — hide, sign out, stop rings, cancel and fully refund upcoming sessions, reinstate later | `suspendMentor()`, `reinstateMentor()`; Admin → Trust & Safety |

### Constraints

- **Zero dependencies in `gateway/`**, `node:` modules only — the hash chain is `node:crypto`.
- **One Node process**, storage through `gateway/money/store.js` (`json` / `memory` / `supabase`), so the new collections are durable wherever money is.
- **Existing features keep working.** Every existing test suite still passes; where a suite drives a mentor, it now signs the NDA the way the console does.
- **The server is the authority.** Every screen change below is the honest front of a rule the gateway already enforces.

### Non-goals

- Tamper-*proof* logging. The chain makes an edit detectable; whoever can edit the file can rebuild the chain. The admin console says so.
- DRM on documents. A mentor who has confirmed the NDA can still screenshot; the watermark and the record are the deterrent, and the NDA is the remedy.
- Protecting a founder from themselves: a founder who opens an idea to mentors has chosen to show its *title* to every verified mentor.

---

## 2. High-level design

```
 founder app (/f/experts) ─┐
 mentor console (/mentor) ──┤        ┌──────────── gateway/server.js ────────────┐
 meeting room (/meeting) ───┼──HTTP──▶ security headers (XFO, Referrer-Policy)    │
 admin console (/admin) ────┘        │ expertsProxyDecision()  ── R4             │
                                     │ mentorBlocked()         ── R1             │
                                     │ ndaGate() → 428         ── R2             │
                                     │ meetingFor / bookingForMentor ── R3       │
                                     │ suspendMentor()         ── R7             │
                                     └──────┬───────────────────────┬────────────┘
                                            │ decides / records     │ acts on
                                     ┌──────▼───────────┐   ┌───────▼────────────┐
                                     │ gateway/security │   │ mentors, meetings, │
                                     │  signNda         │   │ credentials (lock),│
                                     │  record (chain)  │   │ Experts bookings,  │
                                     │  reports         │   │ refunds, instant   │
                                     │  pitch owners    │   └────────────────────┘
                                     └──────┬───────────┘
                                            │ money/store.js
                         security_nda · security_audit · security_reports · security_owners
```

### The access rule, once

A mentor sees a founder's brief, idea text, files, chat or email only when

1. an administrator has approved them and nobody has suspended or locked them,
2. they have signed the **current** Mentor Confidentiality Agreement, and
3. they have confirmed it for **that** room, booking or idea.

Everything else — who, when, topic, the Meet link that is the mentor's own —
stays visible, so a mentor can decide whether to confirm without being shown
what the confirmation protects. Declining a request needs none of it.

**The validation is part of the idea.** A founder's score, prototype and API
plan (`gateway/journey.js`) are derived from the idea text and are as private
as it is, so they ride on the *same* signature and are released in the same
answer — `proofForMentor()` in `gateway/server.js`, on
`/api/ideas/browse` and `/api/ideas/:id/view`. Before the signature a mentor
is told only **how many** steps have been run: a count carries nothing about
the idea, and it is what lets them decide which card is worth opening.

Two things are withheld even after the signature. A **stale** result — one
computed against wording the founder has since edited — is dropped rather
than shown, because it is an answer about text the mentor is not reading. And
the report's `pdfUrl` / `reportId` never cross: they are handles on the
Reports engine's cache, they are not scoped to a mentor, and an informed hour
needs the number, the band and the risks rather than a URL that hands over
the whole report.

**And an administrator is not an exception to the consent rule.** The
operator console (`gateway/admin.js`) shows a founder's ideas: one they have
opened to mentors comes back whole, and one they have not comes back as a
row — a date, a length, how many steps ran and the score — with no title, no
text, and none of the prose *about* that idea (the recommendation, the risk
sentences, the prototype's template name). A number and a band say how the
market reads an idea; the rest says what it is. See the head of
`gateway/admin.js`, and `test-admin.js`, which is the thing that keeps it
true.

---

## 3. Deep dive

### 3.1 NDA scopes

| Scope | Covers | Confirmed by |
|---|---|---|
| `platform` | the agreement, once per version | the console's full-screen gate (`MentorNdaGate`) |
| `room:<meetingId>` | a meeting room **and** the booking that leads to it (`mt-x-<meet code>`) | "Confirm NDA & read" on a request; the room's own gate; *Confirm* on an instant request (`instant-accept`) — *Start meeting* then requires it; a founder accepting an offer on an idea the mentor already confirmed (`offer-accepted`). (`instant-invite` signatures exist from before mentors stopped ringing founders.) |
| `idea:<ideaId>` | one idea a founder opened | "Confirm NDA & read" in Browse founder ideas (`POST /api/ideas/:id/view`) |

Rules: the version is the server's, never the caller's (a stale page gets 409
and the new text); a scope signature needs a current platform signature;
signing is idempotent; a new version re-asks everything. The document lives in
`gateway/policies.js` as `MENTOR_NDA` and is published on `/terms`.

### 3.2 Data model

```js
security_nda      { signatures: [{ id, mentorId, mentorName, founderId, scope,
                                   version, at, method, ip /*salted hash*/, userAgent }] }
security_audit    { seq, head, anchor, dropped,
                    entries: [{ seq, at, action, actor:{role,sub,name},
                                target:{kind,id,label}, founderId, mentorId,
                                meta, ip /*salted hash*/, prev, hash }] }
security_reports  { reports: [{ id, at, status, reporter, against, category,
                                details, context:{meetingId,bookingId,ideaId},
                                notes:[…], resolution, resolvedAt, resolvedBy }] }
security_owners   { pitches: { <pitchId>: <founderId> } }
mentor.suspension { at, by, reason, prevStatus, reportId }   // on the registry record
```

`hash = sha256(prev + "\n" + canonicalJSON(entry without hash))`. The log keeps
the newest 1,500 lines; the hash of the last dropped line is the `anchor`, so
the retained window still verifies. IP addresses are stored as a 16-hex salted
hash (`VWP_AUDIT_SALT`, falling back to the process token), enough to correlate
inside an incident and not a list of home addresses.

Events written: `nda.signed`, `nda.confirmed`, `idea.read`, `meeting.opened`
and `meeting.joined` (once per person per 30 minutes — the room polls),
`meeting.file_shared`, `booking.confirm|reschedule|decline|cancel|complete`,
`report.filed`, `report.updated`, `mentor.suspended`, `mentor.reinstated`.

### 3.3 API

| Method & path | Who | Does |
|---|---|---|
| `GET /api/security/nda` | anyone | the agreement, its version, and (mentor) whether I signed |
| `POST /api/security/nda/sign` `{version?, scope?}` | mentor | sign; 409 on a stale version, 428 for a scope before the agreement, 403/404 for a scope that is not theirs |
| `GET /api/security/trust/:mentorId` | signed in | verification label, NDA status, protections, report categories — 404 for a mentor who is not listed |
| `GET /api/security/activity` | founder, mentor | founder: every line about their ideas and meetings; mentor: their own actions |
| `GET/POST /api/security/reports` | founder, mentor | my reports / file one (5 a day; one open report per person) |
| `GET /api/admin/security` | admin | reports, per-mentor NDA and report counts, recent signatures, chain check |
| `GET /api/admin/security/audit?action=&founderId=&mentorId=&actor=&target=` | admin | the log, filtered, with the chain check |
| `PATCH /api/admin/security/reports/:id` `{status, note, resolution}` | admin | work a report; the reporter is notified |
| `POST /api/admin/security/mentors/:id/suspend` `{reason, cancelUpcoming=true, reportId?}` | admin | suspend (§3.5) |
| `POST /api/admin/security/mentors/:id/reinstate` `{note}` | admin | restore the previous status and the sign-in |

`428 nda_required` carries `scope` and `version`, the same shape as the terms
gate's `428 terms_not_accepted`.

### 3.4 Role policy for the Experts engine

The engine has no authentication and the gateway used to forward everything
under `/f/experts/`. First match wins:

| Route | Roles |
|---|---|
| UI files, `GET /api/health`, `GET /api/config` | public |
| `GET /api/mentors[/:id]` | any signed-in role |
| `POST /api/mentors`, `DELETE /api/mentors/:id` | admin |
| `GET /api/state`, `GET /api/bookings` | founder (own rows), mentor (own rows, briefs withheld), admin |
| `POST /api/bookings/:id/{confirm,…}` | passed to the existing "not your decision" check |
| `/api/threads*`, `/api/tickets*` | admin — the engine's pre-account shared stores |
| everything else under `/api/` | founder, admin |

On the way back a founder's `state` loses the engine's shared thread list and
keeps only their own pitches; a rating is accepted only from the founder who
owns the booking.

### 3.5 Suspension

In this order, because this is the order a founder cares about:

1. status `suspended` (the registry lists only `active`), off the instant board;
2. credential locked, sessions dropped — sign-in answers 423 with the reason;
3. open instant requests closed — waiting ones declined, confirmed-not-started
   ones cancelled — and refunded (`instant.close(…, 'suspended')`);
4. every upcoming booking declined (pending) or cancelled (confirmed) in the
   engine and **refunded in full** through `cancelAndRefund(…, {fullRefund:true})`;
   each founder notified; failures are returned to the administrator, not retried;
5. scheduled rooms cancelled, live rooms ended (after step 4 — a closed room
   makes its booking read as over);
6. the linked report closed as *actioned*; everything written to the log.

A plain `PATCH /api/mentors/:id {status:'suspended'}` is refused (409), and so
is un-suspending that way, so the side effects cannot be skipped.

---

## 4. Holes this closed

Found while inspecting the code, fixed here, each covered by a test:

| Was | Now |
|---|---|
| `GET /f/experts/api/state` and `/bookings` answered **anyone**, with every founder's booking brief and the shared account's name, email and phone | 401 without a session; own rows only |
| `POST`/`DELETE /f/experts/api/mentors` open to anyone | administrators only |
| `GET /api/idea` and `GET /api/health` handed out a process-wide `idea` — **the last idea any founder saved** — to unauthenticated callers, and framed one founder's idea into another founder's features | the caller's own idea, or nothing |
| `GET /api/ideas/browse` checked the role only, so a mentor nobody had approved could read every open idea | approved, unlocked, NDA-signed mentors; text per idea under the NDA |
| A founder's `state` carried the engine's shared thread list (every booking brief) and every founder's investor pitches | stripped; pitches filtered by recorded owner |
| `POST /api/meetings` (upsert) and `PATCH /api/meetings/:id` let a caller re-point a room's `mentorId`, and let any signed-in account write to a room it was not on | `mentorId` is not writable except by an admin; other accounts get 403 |
| A room materialised by the mentor had no `founderId` — a guest room anyone with the link could read and write — and carried the shared account's details | owner resolved from the ownership ledger |
| A mentor's `availableUntil` alone decided whether they could be rung, so an unapproved mentor could be | the instant blockers (`pending`, `nda`, locked) are checked where the ring is made |
| The founder's email was sent to the mentor on every request | only once the booking is confirmed and the NDA confirmed |
| "Suspend" in the admin console set `status: rejected` — the mentor stayed signed in and founders stayed booked | the full suspension above |
| The Pay Now bar offered a ₹2,000 checkout for a draft whose mentor is now free | drafts for a mentor who no longer sells that session are not offered, and cannot be paid |
| The profile hero printed "✓ ID · LinkedIn · Company verified" regardless | the checks actually done |

Plus two response headers on everything: `X-Frame-Options: SAMEORIGIN` and
`Referrer-Policy: strict-origin-when-cross-origin` (a room URL is a
capability and must not leak in a Referer).

---

## 5. Scale and reliability

- Load is small: signatures and reports are human-rate; the log is written on
  human actions and at most once per person per room per 30 minutes.
- Each append rewrites one store document (≤ ~600 KB at the cap). Fine on
  `json`; on `supabase` it is one row update. Revisit (a table per event, or an
  append-only object store) past a few thousand events a day.
- `platformSignedSync()` is an in-memory set primed at boot and kept in step by
  the only writer; like the json driver's lock, it assumes one process.
- An audit write that fails is logged and does not fail the action — the checks
  are the control, the log is the evidence of them.

---

## 6. Trade-offs, and what to revisit

| Decision | Why | Revisit when |
|---|---|---|
| Hash chain, not an external log | zero dependencies, verifiable in the console | the platform needs evidence that holds against its own operators — ship heads to an external timestamping or write-once store |
| Per-room confirmation is a click, not a signature ceremony | a mentor confirming inside a 2–10 minute window cannot read an NDA; the platform signature carries the legal text | legal review asks for per-founder e-signatures |
| Request goal visible to a platform-signed mentor before *Confirm* | the request is what the founder chose to send; the room holds the rest | founders put confidential detail in request goals |
| The founder gets the room link only once the mentor starts | `hideRoomUntilStarted()`; `POST /api/meetings` refuses a reserved `mt-now-` id | — |
| Anonymous link holders on an **owned** room see no founder content | the link used to be the whole credential | never — rooms without an owner (a mentor's guest link) are unchanged |
| Reports never auto-suspend | a queue that suspends on three complaints is a tool for a pile-on | there are enough reports that "3+ reporters" needs automation |
| Idea titles visible before the NDA | a mentor must be able to decide what to open | founders ask for fully blind listings |
