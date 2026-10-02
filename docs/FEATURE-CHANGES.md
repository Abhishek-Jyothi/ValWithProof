# What changed inside `features/`

The product originally vendored all four engines byte-for-byte. Four product
decisions then required editing them, because none of them could be done from
outside:

1. **Remove pricing** from the product.
2. **Remove every feature's own idea input**, and collect the idea once, on the
   home page, for all four.
3. **Move Investor Pitch** into the product sidebar, below Experts.
   *(Reversed — see "Investor Pitch removed" below.)*
4. **Remove the credit system** from Experts and from Investor Pitch.
5. ~~**Remove Investor Pitch** from the product entirely.~~ *(Reversed again — it is
   back as its own sidebar entry below Experts. See "Investor Pitch removed" below,
   which now records both directions.)*
6. **One chrome for the whole product** — each feature stops drawing its own header
   and sidebar when it is running inside the shell.
7. **Two copy removals** — the fit score on recommended mentor cards, and the
   pipeline-internals line in the Prototypes loading state.
8. **Instant meetings, and the real price** on the mentor profile.
9. **Product Credits removed from the whole product** — the wallet, the ledger,
   the packs and the download paywall are gone, not disabled.
10. **The message inbox moved onto the gateway**, because the Experts app's own
    thread store could not represent a conversation with two real accounts, and
    the mentor console could not read it at all.
11. **Attachments in every conversation** — images, PDFs, decks and documents,
    in the founder's inbox as well as the mentor's.
12. **Support tickets moved onto the gateway**, for the same reason the inbox
    did: the admin console is a document the gateway serves and could not see
    this app's private store, so escalations arrived nowhere.
13. **Paid placement removed** — the `boosted` field went with it.
14. **Mentor photographs and listing currency** carried through to the founder,
    who is the person both of them exist for.
15. **Prototype accuracy** — the industry classifier, the screen budget and the
    landing-page copy.
16. **Three notification icons** in the founder's bell, for three kinds of event
    the product did not have when the icon set was written.
17. **The mentor profile tells the truth, and carries the security layer** —
    see `docs/SECURITY.md`.
18. **Instant meetings are Request → Confirm → Start → Join** — and the
    founder gets a Join button only once the mentor has started the meeting.
    See `docs/MEETINGS.md`.
19. **The mentor says when** — the request rings for a fixed two minutes, and
    the mentor's confirm carries how soon they can be in the room (2, 5 or 10
    minutes). That number is what the founder's card counts down.
20. **Prototypes removed from the product entirely** — the engine, its proxy
    route, its sidebar entry and the journey step that ran it. See
    "Prototypes removed" below.

Below is every file touched and why. `node scripts/verify.js` checks the current
state against `docs/features.sha256`, which was re-baselined after these edits.

---

## 19. The mentor says when, not the founder

**`features/experts/public/js/call.js`**, **`ring.js`**, **`views/mentor.js`**,
**`public/css/app.css`**.

#18 let the founder choose how long the mentor had to confirm — which asks a
person to guess at somebody else's next ten minutes. The ring is a fixed two
minutes now, and the choice moved to the end of the call that can actually
answer it: the mentor confirms *and says how soon they can be in the room* —
**2, 5 or 10 minutes** — in one press. That number is what the founder's card
counts down. "Ada said she can start in 5 min" is a person keeping an
appointment; "waiting for confirmation" is a spinner.

| File | Was | Now |
|---|---|---|
| `views/mentor.js` | the Instant option carried **"How long does X have to confirm?"** with 2 / 5 / 10 chips; the bar said "They have N min to confirm" | no chips — one line saying what the waiting will look like ("X has 2 minutes to answer, and their answer says how soon they can start"); the bar says "X has 2 min to answer, and says when they can start"; `ringMentor(m, { goal })` |
| `call.js` | exported `CONFIRM_WINDOWS` / `DEFAULT_CONFIRM_MINS`, sent `confirmMins`, handled `400 bad_confirm_window` | sends no window; the 400 branch is gone with the choice; expiry copy says "did not answer in time" |
| `ring.js` | confirmed phase: "Confirmed — waiting for X to start", clock labelled "left to confirm" / "left to start" | confirmed phase prints the mentor's own number — "X said they can start in N min", eyebrow "will start in N min", clock "until they start"; waiting says "Waiting for an answer…". `startMins` is read off the row, falling back to a pre-change row's `confirmMins` |
| `app.css` | `.cwin-opts` / `.cwin-opt` chips on the founder's profile | those are gone; `.cwin` keeps the label and the help line. The picker now lives in the mentor console as `.startwin*` |

Gateway side, for the record: `POST /api/instant/request` no longer takes a
window (one sent by an older tab is ignored, not refused), `POST
/api/instant/:id/confirm` takes `startMins` and answers `400 bad_start_window`
without touching the row, and `startMinsOf(row)` is the single place that says
which window a row is on — because the founder's card, the mentor's sheet and
the notification that reaches whoever is looking at neither all print that
number, and they have to print the same one.

## 18. Instant meetings: confirm window, Confirm → Start → Join

**`features/experts/public/js/call.js`**, **`ring.js`**, **`bell.js`**,
**`views/mentor.js`**, **`views/browse.js`**, **`views/match.js`**,
**`public/css/app.css`**.

The gateway now runs an instant request in three steps (`docs/MEETINGS.md`):
the founder asks with a confirm window, the mentor confirms inside it, the
mentor starts the meeting, and only then may the founder join. The mentor
console's "Founders can ring you now" card was removed in the same change, and
mentors no longer ring founders.

| File | Was | Now |
|---|---|---|
| `views/mentor.js` | Instant option: "They have three minutes to accept"; the request needed a goal typed under the calendar, which a mentor with no published hours does not have | choosing Instant shows **"How long does X have to confirm?"** with **2 / 5 / 10 min** chips (5 preselected) and its own goal field; the bar says "They have N min to confirm, then they start it"; `ringMentor(m, { goal, confirmMins })`. Opens with Instant selected when `state.wantInstant` names this mentor |
| `views/browse.js` | "⚡ Start now" rang straight away with no window | sets `state.wantInstant` and opens the profile, so the founder chooses the window |
| `views/match.js` | "View & start" opened the profile on Scheduled | opens it with Instant selected |
| `call.js` | sent no window; the outgoing card had Cancel and an expiry toast | sends `confirmMins`; handles `400 bad_confirm_window`; `followOutgoing()` puts up — or moves on — the founder's card, with Cancel, an expiry sentence per phase and `onJoin`; `joinRoom()` opens the room as the top document |
| `ring.js` | outgoing card: "Ringing…", one clock | three phases drawn in place (`update()`): **waiting** ("is being asked to confirm", confirm clock, Cancel), **confirmed** ("Confirmed — waiting for X to start", start clock, Cancel), **started** ("Join meeting", no clock). `phaseOf()` exported |
| `bell.js` | `instant-update` with `accepted` navigated the founder straight into the room | a confirm or a start is handed to `followOutgoing()`; a start also rings the bell; nothing navigates until the founder presses Join. Endings are said per `endReason` (declined, didn't confirm, didn't start, withdrawn, no longer available). A reload restores a waiting or confirmed card from `/api/instant/state` |
| `app.css` | — | `.cwin*` (window chips, goal field), `.ring-status` (Confirmed / Started line), `.ring-waiting.ok` |

The incoming half of `ring.js` (a mentor's own invitation to a founder) is
untouched; the gateway no longer creates those, and rows made before the change
still answer the old way.

---

## 17. The mentor profile, and the security layer

**`features/experts/public/js/views/mentor.js`**, **`public/css/app.css`**,
**`public/js/app.js`**.

The profile a founder reads before booking said several things that were not
true, and it is where a founder decides whether to share an idea — so it is
also where the security layer (`gateway/security.js`, `docs/SECURITY.md`) has
to be visible.

| Was | Now |
|---|---|
| Hero badge hard-coded to "✓ ID · LinkedIn · Company verified" | lists only the checks the registry record has (`✓ ID verified`, or "Verification in progress"), plus "🔒 NDA signed" when the mentor has signed |
| `0.0★ · 0 REVIEWS`, `0 yrs`, `100% COMPLETION` for a mentor with no sessions | `New · NO REVIEWS YET`, the experience band, `— COMPLETION` |
| About printed "Advisory areas / Domains / Works with" headings over nothing | empty sections are left out; a missing bio is said once |
| Reliability boxes showed `100% ON TIME` and `~0h REPLY TIME` with no sessions | `—`, with "No sessions yet" |
| Languages row blank | `—` |
| Two-column grid was an inline style, so on a phone the sticky booking column slid over the page | `.profile-grid` / `.profile-side`, one column under 900px |
| Topic drop-down empty for a mentor with no advisory areas | offers the default topic |
| — | **Confidentiality & safety** card: the mentor's NDA status and date from `GET /api/security/trust/:id`, what is protected, **Privacy & activity** (the founder's access record) and **Report misuse** |
| — | booking card: "Only after confirming the NDA for your meeting" |
| App boot on a 401 showed an error bar reading `sign_in_required` | "Sign in to continue", because the engine's data is no longer served to signed-out callers |

No behaviour of the booking flow, the slot picker, the payment path or the
instant ring changed. Re-baseline after this with
`node scripts/verify.js --write` on a checkout that holds only tracked files
under `features/` — the walk hashes whatever is on disk, including local data
and the Reports index.

---

## 16. Three icons in the founder's bell

**`features/experts/public/js/bell.js`** — three entries added to `ICONS`.

The bell renders a notification by looking up `n.icon` in that map, and falls
back to a dot for a name it does not know. Three kinds of notification arrived
that the map predates:

| Kind | Icon | What it is |
|---|---|---|
| `meeting-joined` / `meeting-left` | `video` | somebody walked into the meeting room, or left it |
| `account-locked` / `account-unlocked` | `lock` | an administrator switched an account off, or back on |
| `investor-intro` | `spark` | an investor asked for an introduction |

Without them all three drew as the fallback dot, which is not broken — it is
worse than broken in a panel, because three different events that look
identical have to be opened one at a time to find out which is which.

`video` is deliberately **not** the bolt already in the set. An instant meeting
REQUEST and somebody ARRIVING in a booked meeting are two different events, and
the whole reason this file keeps an icon per kind is so a reader can tell them
apart without reading.

Nothing else in the file changed: no behaviour, no layout, no logic. The same
three icons were added to the mentor console's own copy of the set in
`shell/portals/mentor-portal.html`, which is a gateway file and not vendored.

Re-baseline after this: `node scripts/verify.js` will report `bell.js` as moved
until `docs/features.sha256` is regenerated.

---

## The shared idea

The idea is entered once, in the hero on the home page. The gateway holds it for
the life of the process and hands it to each feature in the URL:

```
http://127.0.0.1:5191/?idea=<the idea>&home=http://localhost:8080/
```

Every feature reads the same two parameters:

| Parameter | Meaning |
|---|---|
| `idea` | The idea to run. Present means "do not ask; run this now." |
| `home` | Where the "Change idea" link goes. Passed rather than hardcoded so the gateway port stays configurable. |

Each feature's "Change idea" link carries `target="_top"` — the feature runs
inside the shell's frame, and the link has to move the whole page, not the frame.

A feature opened with no `idea` shows an empty state pointing back at the home
page. That includes opening it directly on its own port; `/go/:module` on the
gateway redirects with the idea attached, so the New tab button behaves the same
as the framed view.

---

## Reports — `features/reports/`

| File | Change |
|---|---|
| `frontend/src/App.jsx` | Reads `?idea=` and `?home=`. Runs the validation once on mount, guarded by a ref because `submit` is rebuilt whenever `topK` changes. Renders `IdeaBanner` where `IdeaForm` used to be. Dropped the now-unused `examples` state and its fetch. |
| `frontend/src/components/IdeaBanner.jsx` | **New.** Shows the idea being validated and a "Change idea" link. With no idea, it is the empty state. |

`IdeaForm.jsx` is left in place, unimported. Nothing renders it. It is the one
piece of the original UI kept on disk, because it is the only record of what the
comparables-count control used to offer — `topK` is now fixed at 50.

---

## Prototypes removed

`features/prototypes/` is **gone**, and with it everything that pointed at it:
`PROTOTYPES_PORT`, the supervisor entry, the `/f/prototypes` proxy rule and the
`prototypes` module in `MODULES` (all `gateway/config.js`); the `prototype`
step and its summariser in `gateway/journey.js`; the sidebar item in
`shell/index.html`; the card, the how-it-works step and the FAQ entry on the
landing page; the COPY stage and the `VWP_SERVICES` entry in the `Dockerfile`
and `render.yaml`.

The journey is **four steps** now — score, APIs, mentor, pitch — of which two
are run and kept. A founder who had run the step keeps nothing: the summary
lived under `steps.prototype` in the journeys document and is simply no longer
read, so an old row carries a key nothing looks at rather than an orphaned
screen.

The suites that used this engine as their real-but-dependency-free stand-in
moved to Reports, which the supervisor can address remotely — see
`scripts/stub-reports.js` and `docs/TESTING.md`.

The section below is the record of what was edited inside the engine while it
was still here, kept because this file is the archaeology of `features/`.

### What had been changed inside it

| File | Change |
|---|---|
| `app/public/index.html` | The composer's label, textarea, examples rail, live toggle, character counter and Generate button are replaced by an idea banner. |
| `app/public/app.js` | Reads `?idea=` and generates on load. Removed the examples fetch, the 450 ms live-typing debounce and the counter — all of which existed to serve a textarea that is no longer there. The `AbortController` stays: swapping themes still regenerates, and a slow response from two swaps ago must not overwrite the current one. |
| `app/public/styles.css` | Added `.idea-banner`, `.idea-label`, `.idea-text`, `.idea-change`. |

---

## APIs — `features/apis/`

| File | Change |
|---|---|
| `web/src/pages/Home.tsx` | Reads `?idea=` and runs the recommendation once on mount. The idea textarea and its four example chips become an idea banner. Stage, priority and market controls stay — those tune the answer rather than restate the question, and the submit button becomes "Re-run with these settings" once results exist. |

`npm run typecheck` passes across `shared`, `server` and `web`.

---

## Experts — `features/experts/`

Two changes at once here: the shared idea, and removing credits.

### The shared idea

| File | Change |
|---|---|
| `public/js/views/match.js` | Reads `?idea=`, seeds the brief with it, and matches on arrival. The brief's idea textarea becomes an idea banner. A saved brief from an earlier visit no longer outranks a newer idea. Match cards show "Free · 45 min video" instead of a credit cost. |

### Credits removed

Meetings are free. There is no wallet, no escrow, no credit pack, and Investor
Pitch is open to everyone.

| File | Change |
|---|---|
| `server/config.js` | Dropped `PACKS` entirely. Removed `creditInr` and `pitchUnlock` from `RULES`, and `credits` from every band. `tierOf`/`isBumped` stay — they resolve seniority now, not price, and a mentor still does not get to declare their own. |
| `server/routes.js` | `/api/wallet` and `/api/wallet/purchase` deleted (26 endpoints → 24). Booking no longer checks a balance or places an escrow hold, and no longer stores a `credits` field. Completion releases nothing; it closes the meeting and counts a session. Cancellation refunds nothing. `POST /api/pitches` no longer checks purchased credits. `/api/state` no longer returns `wallet` or `unlocked`. |
| `server/store.js` | `wallet` removed from the defaults, so a fresh install never creates one. |
| `public/js/app.js` | Credits tab, route and view removed. The wallet chip and the padlock badge on Investor Pitch are gone. |
| `public/js/views/credits.js` | **Deleted.** |
| `public/js/views/pitch.js` | The lock screen, progress meter and "buy the 100-credit pack" call to action are gone. The dashboard renders directly. |
| `public/js/views/mentor.js` | Booking card reads "Free · 45 min video". No balance check disabling the request button, no "not enough credits" banner, no rupee conversion. Hero stat shows the tier; the escrow bullet becomes "They read your brief before you meet". |
| `public/js/views/meetings.js` | No "credits held" tag, no "credits released" or "credits returned" toasts. |
| `public/js/store.js` | `wallet` and `unlocked` removed from client state. |
| `public/js/api.js` | `wallet()` and `purchase()` removed. |
| `public/js/format.js` | `tierPill` shows tier and experience band rather than a credit price. |
| `public/js/support.js` | Two FAQ answers rewritten; the greeting no longer counts credits towards an unlock. |
| `public/js/router.js` | `#/credits` removed from the route list. |
| `public/index.html` | The **Buy credits** button in the header is gone — it pointed at a route that no longer exists. Meta description no longer advertises escrow. |
| `public/css/app.css` | Added the `.idea-banner` block. Removed `.wallet`, `.tabs .lockic`, and the `.lockwrap / .blur / .lockover / .lockcard / .prog` group — the frosted overlay and progress bar that gated Investor Pitch. |
| `scripts/seed.js` | Console output no longer prints a credit price, and uses `BASE` rather than a hardcoded port. |

### Second pass: every remaining trace

A sweep after the first pass found copy that still described a system that no
longer exists:

- The **Buy credits** button in the Experts header, wired to the deleted
  `#/credits` route. Clicking it did nothing.
- `format.js` exported `inr`, a rupee formatter, imported by `mentor.js` and
  called nowhere. Both the export and the import are gone — there is no money
  left to format.
- The support bot still answered "Associate 2, Practitioner 3, Senior 4,
  Expert 6, Principal 8 per 45-minute meeting", still offered "How do refunds
  work?" and "Why is Investor Pitch locked?" as suggested questions, and still
  promised "a full credit refund" on cancellation.
- The Investor Pitch heading carried an **Unlocked** badge — meaningless once
  nothing locks it — and `dashboard(preview)` still branched for the blurred
  teaser that used to sit behind the lock screen. The parameter is gone.

---

## The payment system — and why it is barely in this file

Expert payments, founder accounts and the one paywall the product has were
added without editing a single file under `features/`.

The gateway already proxies every request to every engine, so the gate is
applied on the way past — matched route, founder session, price from the price
list, forward or refuse. A feature is never asked to enforce a rule it was not
built to know about; it simply never receives the request.

**Product Credits are gone entirely.** They used to be metered here too, on the
report and prototype download routes. That whole system was removed — the
wallet, the ledger, the packs, the SKUs, the 402 on a download — so Reports and
APIs are now free by construction rather than by configuration.
No file under `features/` had to change for the removal either: the meter
simply stopped matching those routes.

Two consequences worth recording here, because this is the file that tracks
what feature code owes to product decisions:

**`ScorePanel.jsx` was not edited, and its PDF link was broken.** The Reports
engine answers `/api/validate` with `pdf_url: "/api/report/<id>.pdf"` — a root
path with no base — and `ScorePanel.jsx` renders it straight into an `<a href>`.
Standalone, the Vite dev proxy resolved it. Framed under the shell it resolved
against the gateway's origin, which served nothing there, so **every PDF
download inside the product 404'd**. Rather than edit the component to prepend
the API base, the gateway now serves the path the feature already asks for
(`PROXY` in `gateway/config.js`). One rule outside `features/` instead of one
edit inside it.

**Nothing is charged for a download any more.** `GET /api/report/{id}.pdf` used
to be the paid surface, alongside the prototype export routes that have since
left the product with their engine. It is an ordinary proxied route now. The rule above still applies to the one thing
that does cost money — `POST /f/experts/api/bookings` for a mentor who charges.

See [`MONETIZATION.md`](MONETIZATION.md).

---

## Two copy removals

Both are one-line deletions of copy, made because the product decided the
information was not worth the space. Neither changes any behaviour.

| File | Change |
|---|---|
| `experts/public/js/views/match.js` | The **FIT SCORE** block on each recommended mentor card — the large `r.total` number and its label — is gone. The per-dimension breakdown bars underneath it stay: those say *why* this mentor was matched, which is useful, where a single composite number invited a founder to shop on a figure whose scale nothing on the page explained. `r.total` is still computed server-side and still orders the list; it is simply no longer displayed. The now-unused `.fit` rules are left in `public/css/app.css` rather than swept, to keep this a one-file change. |
| `prototypes/app/public/index.html` | The loading line **"Running the pipeline — normalize → rules → template → screens → flows → theme…"** becomes **"Building your prototype…"**. The original narrated this engine's internal stage names to a founder who has no way to act on them, and named vocabulary that appears nowhere else in the product. |

---

## Instant meetings, and the real price — `features/experts/`

One file, for two things that had to happen together.

### The price on the profile was a lie

`bookingCard()` in `public/js/views/mentor.js` printed **"Free"** and
**"Nothing to pay, nothing to set up."** in 31px type. That was true when it
was written — the credits sweep had made every meeting free — and stopped
being true when expert sessions started taking real money. A founder read
"Free", pressed the button, and was asked for ₹1,200. Drip pricing, by
accident rather than by design, but drip pricing.

The card now shows the **total the founder actually pays**, with the fee
broken out underneath:

```
₹1,200                          30 min video
Total you pay. Cannot be paid with Product Credits.

Expert fee                              ₹1,000
Platform service fee (20%)                ₹200
Total                                   ₹1,200
```

Those three numbers are **fetched from `GET /api/expert/quote`**, not computed
here. The mentor's own rate is on the record in this app, but the platform fee
and the total are not and must not be — nothing in a browser is allowed to
decide what a mentor is owed. Until the quote lands the headline shows the
mentor's own rate, which is true and is never the larger number; if the quote
fails, the card says "Paid session. The full price is shown before you pay."
and still works.

A free mentor is unchanged: "Free", and the original copy.

### Start now, on the profile

A **⚡ Start now** button, rendered only while the mentor's availability window
is actually open — read at render time, because the whole point of storing
availability as an expiry is that it stops being true on its own.

It posts to `/api/meetings` on the gateway, which owns both the room and the
paywall. There is **no payment code in this file**: a paid mentor with nothing
paid for answers 402, the product shell shows the fee breakdown, takes the
payment and retries the same request. From inside this app one fetch simply
takes longer.

| File | Change |
|---|---|
| `experts/public/js/views/mentor.js` | `bookingCard()` shows the server-computed total and fee breakdown instead of a hardcoded "Free", and gains a **⚡ Start now** button while the mentor is available. Adds `loadQuote()`, `startInstant()`, `availableNow()` and an `instantToken()` with ~80 bits of randomness (the same reasoning as `browse.js`, so a room id cannot be swept). Session length reads from `m.sessionMins` rather than a hardcoded 45. |

#### A regression, and what it cost

The first version of this edit declared `availableNow` and `breakdown` as
`const` **below** the functions that use them. `bookingCard()` is called from
the render near the top of `mentorView`, long before those lines are reached,
so both names were still in their temporal dead zone: the call threw a
`ReferenceError`, `mentorView` unwound, and the profile sat on **"Loading
profile…"** forever. Every mentor profile in the product was unreachable.

`node --check` does not catch it — it validates syntax, and the syntax is
fine. Only running the code does.

Both are now hoisted or locally scoped: `availableNow` is a `function`
declaration, and `breakdown` is created inside `bookingCard()` before its
first use. Everything else in this module was already a `function` for the
same reason.

`browse.js` needed no change: its existing **⚡ Start now** posts to the same
route and therefore meets the same paywall.

### The hole this closed

Worth recording, because it is the reason the gateway change exists.

`POST /api/meetings` was **open** — correct while every meeting was free, and a
hole the moment expert sessions cost money. The Start now button posts there
directly and never touches the booking route the paywall was watching, so a
founder could walk into a ₹1,000 mentor's room for nothing.

Two doors into one room have to want the same ticket. `gateway/server.js` now
requires a paid, unspent expert booking before it will create a room naming a
paid mentor, and spends that booking in the same critical section that finds
it, so one payment admits exactly one session. Still open, because none of it
is the thing being sold: updating an existing meeting (the room does that on
every heartbeat), a mentor opening their own room, an administrator, and any
mentor who does not charge.

---

## The meeting room the booking flow promised — no feature edited

`features/experts/server/meet.js` hands out a room link for every booking:

```
/meeting?id=mt-x-<code>&role=founder
```

That room lives in the **gateway's** store, and nothing ever created it. The
booking existed, the link looked right, and clicking it landed on *"This
meeting could not be opened — meeting not found (404)"*. **Every meeting link
the Experts booking flow has ever produced was dead on arrival.**

Two ways to fix it: edit the Experts server to POST a meeting to the gateway
when a booking is confirmed — a change inside `features/`, in a feature that
has no business knowing the gateway has a meeting store — or notice that the
room code **is** the booking reference and look it up on the way past.

`gateway/server.js` now does the second: `GET /api/meetings/mt-x-<code>` for an
id it does not hold asks the Experts service for the booking that owns that
code, and creates the room from it. No feature is edited, an id nobody booked
stays a 404 (the Experts store is the authority, not the URL), and a paid
mentor's booking only exists because the paywall let it through — so this
cannot become a way around paying.

`features/experts/server/meet.js` is **untouched**.

---

## One chrome — all four features

Every feature shipped its own sticky header, and Reports its own full-height sidebar
as well. Framed under the shell's own rail and topbar, `/app/reports` showed three
stacked bars and two sidebars. None of that is a bug in any one feature — each was
built to stand alone, and standing alone it still does.

The fix is a flag, not a rewrite. The gateway appends `embed=1` to the URL it frames;
each feature reads it and stands its own chrome down. Opened on its own port, or
through **New tab**, the flag is absent and every feature is the complete application
it was built as.

| File | Change |
|---|---|
| `reports/frontend/src/App.jsx` | Reads `embed=1`. The `<aside class="sidebar">` and `<header class="topbar">` are wrapped in `{!EMBED && …}`. The sidebar's section jump-links — the one part of it worth keeping — render instead as a row of pills inside the content, which scrolls away with the page rather than becoming a fourth fixed bar. |
| `reports/frontend/src/styles.css` | `.app.embed{display:block}` so the flex row holding a 100vh column open goes away, plus the `.section-nav` / `.section-pill` block. |
| `apis/web/src/App.tsx` | Reads `embed=1`. The brand header is dropped; the Recommend / Catalogue switch stays, because that is this app's own navigation and dropping it would lose the Catalogue page. `min-h-screen` goes with the header. |
| `prototypes/app/public/app.js` | Reads `embed=1`, adds `body.embed`, and moves the "no LLM at runtime" badge out of the header it is about to hide and into the page. |
| `prototypes/app/public/styles.css` | `body.embed .topbar{display:none}` and top padding for the content. |
| `experts/public/js/app.js` | Reads `embed=1` and adds `body.embed`. The tab row stays — those are sections, not chrome. |
| `experts/public/css/app.css` | Hides the topbar when embedded, and drops the 100px of bottom padding `.app` was applying to the tab strip as well as to the content — 122px of nothing between the tabs and the first heading. |

Outside `features/`: the shell's own `.frame-bar` is gone, its contents folded into the
one product header, which now changes with the route instead of stacking.

---

## Investor Pitch removed — and put back — `features/experts/`

**Removed**, then restored as its own sidebar entry below Experts rather than as a tab
inside Experts. `public/js/app.js` has the route, the render case and the import back;
`public/js/support.js` has its three answers back; `public/js/router.js` lists `#/pitch`
again. It is deliberately *not* in the Experts tab bar: the sidebar entry and a tab
would be the same destination twice.

The record of the removal follows, because it is still the reason the tab is absent.

### The original removal

Decision 3 above is reversed. Investor Pitch is not part of what Experts does —
Experts matches a brief to operators and gets a meeting booked — and a fifth
sidebar entry pointing at a hash route inside a fourth feature was the seam
showing through the product.

Nothing was deleted to do it. The view, its API endpoints and its data file are
all still on disk and still served; only the ways in are gone, so the feature
can be put back by restoring four lines.

| File | Change |
|---|---|
| `public/js/app.js` | The `pitch` tab, its route, its `render` case and the `pitchView` import removed. The tab bar is three entries. An old `#/pitch` bookmark falls through the router's default and lands on Find a mentor rather than on a blank pane. |
| `public/js/support.js` | Three FAQ answers removed — the investor-pitch unlock answer, the pitch PDF upload answer and the two-line idea description answer, all describing a screen that can no longer be reached. The greeting offers "mentors, meetings or how matching works". |
| `public/js/router.js` | `#/pitch` dropped from the route list in the header comment. |

`public/js/views/pitch.js`, `server/routes.js` (`/api/pitches`) and
`data/pitches.json` are **untouched**.

Outside `features/`, the same removal took `gateway/config.js` (the fifth
`MODULES` entry), `shell/index.html` (the sidebar link) and
`shell/assets/shell.js` (its icon).

---

## One design system across all four

Full palette in [`DESIGN-TOKENS.md`](DESIGN-TOKENS.md). Reports was light
editorial, Prototypes dark navy, the API engine light Tailwind slate, Experts
light green — four design languages behind one dark shell. They now share the
shell's palette.

**Seven files.** No component was rewritten, no layout moved, no screen changed
shape. Each feature already routed its colours through variables or utility
classes, so the palette swaps at the root and every screen follows.

| File | Change |
|---|---|
| `reports/frontend/src/styles.css` | `:root` values light → dark. The variable *names* were already the ones the shell uses (`--bg`, `--text`, `--border`, `--brand-500`) and the brand blue was already identical, so only values changed. Ten hardcoded `#fff` surfaces repointed at the card colour; shadows retuned from grey to near-black; the skeleton shimmer band inverted. |
| `prototypes/app/public/styles.css` | Already dark. Navy realigned (`#0b0d12` → `#0B1120`), accent moved from indigo `#6d7cff` to the brand blue, off-palette red and mono-text greys brought in line. |
| `experts/public/css/app.css` | The largest shift: green-on-white to navy. Its `--g500…--g900` ramp keeps its name — a hundred rules reference it — but is now the brand blue, ordered the same way, so every `var(--g600)` picks up the new colour untouched. ~45 hardcoded light values repointed. |
| `experts/server/config.js` | Tier colours. See below. |
| `apis/web/tailwind.config.js` | **The slate ramp is inverted.** `slate-50` becomes the darkest surface, `slate-900` the lightest text, and `white` becomes the card colour. Every existing `bg-white` / `text-slate-900` / `border-slate-200` resolves correctly with no `className` touched. Same inversion for the seven accent ramps this app uses. |
| `apis/web/src/index.css` | Body gains an explicit page colour — an unpainted body showed white through every gap between cards. |
| `apis/web/src/components/ui.tsx` | One deliberate exception: vendor logo chips stay white. Most API logos are dark-on-transparent and would vanish on navy. |

### The tier pill, and why it inverted

Experts coloured its tier pills green, deepening with seniority, with a white
label. On white that is right. On navy it is backwards twice over: a darker fill
sinks into the card, and white text on a mid-blue measures 2.5:1.

Trying to keep white labels didn't work either — any ramp dark enough for white
text (8:1) is too dark to separate from the card (2:1). The ramp had to sit
entirely on one side of the luminance midpoint.

So it inverted: **brighter now reads as more senior**, running blue to cyan with
the brand gradient, with a dark ink label. Every step clears 4.5:1 against its
label and 3:1 against the card.

The same problem appeared eight more times in Experts, wherever white text sat on
`--g600` (`#3B82F6`, 3.68:1). Those fills moved one stop to `--g500`
(`#2563EB`, 5.17:1). The two logo marks take dark ink, because their gradient
ends in cyan.

### Contrast, measured

Every text/background pair in the new palette was computed rather than eyeballed:

```
  body text on card        16.20:1   PASS
  secondary text           6.92:1    PASS
  links / accents          6.98:1    PASS
  tertiary metadata        3.73:1    large text only, by design
  white on primary fill    5.17:1    PASS
  dark ink on tier pills   5.12 – 14.19:1   PASS
```

---

### What is *not* pricing, and stayed

Three things survived a "remove pricing completely" sweep on purpose, because
they are analysis about your idea rather than anything ValWithProof charges:

| Kept | What it is |
|---|---|
| Reports — `PricingPanel` + `vwp/pricing.py` | What comparable companies charge, computed from the knowledge base. Market evidence. |
| APIs — `CostPanel` + `costEstimate` | Projected monthly bill for the recommended API stack, scaled by expected users. |
| APIs — "Pricing model" field in Admin | Catalogue metadata: whether an API is free, freemium or paid. |
| Experts — `mrr: '₹7,200'` in the pitch form | A placeholder for *your* revenue in an investor pitch, not a price you pay. |

### Your existing data

`features/experts/data/wallet.json` is **untouched** — balance 314, 326
purchased, three ledger entries. Nothing reads or writes it any more. Deleting
real records to tidy up is not a fix, so it stays on disk.

---

## Authentication — the gate the product admitted it lacked

For most of its life this product carried its own security note: the admin password was
a SHA-256 digest sitting in the browser, a mentor's password was collected and checked by
nothing, and `/api/mentors` and `/api/meetings` answered anyone who could reach the port.
On `127.0.0.1` that was the same trust boundary as the files. On a public address it meant
a stranger could register a mentor, flip it to verified, and read every meeting on the box.

The gate now lives in the gateway (`gateway/auth.js`), so most of this change is outside
`features/`. Two things inside `features/` moved with it:

- **`features/experts/server/store.js`** — the one write this feature makes back to the
  gateway, recording a delivered session against a verified mentor, now carries a shared
  `x-vwp-internal` token. That `PATCH /api/mentors/:id` route is administrator-only now;
  a feature is not an administrator, so it proves it is the product itself. The token is
  minted by the gateway and handed to this process through its environment, so nothing
  has to be configured for the two to agree. The write is still swallowed on failure — a
  booking that completed did complete.

- **`features/experts/public/js/views/browse.js`** — the instant-meeting id gained ~80
  bits of real randomness. Reading a meeting is gated on knowing its id, the way any
  meeting link is, and a timestamp plus a public mentor id was a small space to sweep; a
  random token is not.

What did **not** change: founders. A founder is a role, not an account, exactly as before.
What a founder must not be able to do — list every meeting, verify a mentor — is closed on
the routes themselves; what a founder does do — create an instant meeting, join a room they
were sent — stays open, because holding the unguessable room id is the capability.

## The inbox moved to the gateway — `features/experts/`

| File | Change |
|---|---|
| `public/js/gateway.js` | **New.** A client for the gateway's thread API: load, open, send, mark read, and an SSE subscription. Also records whether the gateway answered at all, so the view can tell "no conversations" apart from "this app is running standalone and there is no account". |
| `public/js/store.js` | `refresh()` now fetches `state.threads` from the gateway alongside `api.state()`, instead of taking them from the feature's own `/api/threads`. A gateway that is not there resolves to `[]` rather than failing the boot. |
| `public/js/views/messages.js` | Rewritten against the new shape. Threads are addressed by their own id; messages carry `from: 'founder' \| 'mentor' \| 'system'` instead of `me/them/sys`. Arriving at `/messages/<mentorId>` with no thread yet opens one. Live over SSE. An ended meeting shows "This meeting has ended" instead of a Join button. |
| `public/js/views/mentor.js` | A **💬 Message** button on the profile, so a founder can ask one question without booking an hour for it. |

### Why it had to move

The Experts app has had a `threads` collection since it was written, and it
could not be made to work once founders became real accounts:

- **The rows are keyed on `mentorId` alone.** There is no founder on them,
  because when they were designed a founder was a role and `data/account.json`
  held exactly one person. With real accounts that means every founder reads
  and writes the same conversation with a given mentor.
- **The mentor console cannot reach it.** `shell/portals/mentor-portal.html` is
  a document served by the gateway; the Experts store is private to a process
  on another port. The half of the product that needed to *reply* had no way to
  see what had been said. There was no mentor-side inbox at all.

Both are properties of where the data lives, so the fix is to move it to the
only place that can see both people: `gateway/threads.js`, keyed on
`(founderId, mentorId)`, with `data/threads.json` behind it. The Experts UI
still renders the founder's half — it reads a different API.

The feature's own `/api/threads` routes are still there and still work. Nothing
calls them.

---

## A latent bug this uncovered — `features/experts/public/js/api.js`

| File | Change |
|---|---|
| `public/js/api.js` | `MOUNT` strips the hash and query before taking the trailing path segment off. |

`MOUNT` is how this app works out where it is served from, and it was:

```js
const MOUNT = document.baseURI.replace(/\/[^/]*$/, '');
```

`document.baseURI` is the whole current URL, **fragment included**. On a deep
link like `/f/experts/#/mentor/abc` the trailing-segment strip left
`…/f/experts/#/mentor`, so every API call went to
`…/f/experts/#/mentor/api/state`. The browser drops the fragment on the wire,
so that request quietly fetched `index.html`, `JSON.parse` got a page of HTML,
`request()` returned `null`, and the app booted with empty state and **no error
anywhere** — a blank page with a spinner.

It stayed hidden because you normally land on `/f/experts/` and move between
hash routes without a page load. Open a deep link cold — a bookmark, a shared
profile URL, the shell restoring a route — and the whole app came up blank.
Found while wiring the Message button, which is a link to `#/messages/<id>`.

---

## Pricing copy — `features/experts/`

| File | Change |
|---|---|
| `public/js/support.js` | The FAQ answer about cost. Said "Meetings are free. There is no wallet, no credit pack…", which contradicted the ₹ pricing the product actually charges. Now: each mentor sets their own price, many are free, and you see the total before you confirm. |
| `public/js/views/mentor.js` | The note under the quote on a mentor profile. Said "Cannot be paid with Product Credits" — a sentence about a system that no longer exists. |

---

## Verified after the changes

Booted end to end, all six processes up:

```
  book a meeting          201 · pending · no credits field on the booking
  confirm → complete      201 → done
  investor pitch          removed from the UI; #/pitch falls back to Find a mentor
  match on shared idea    1 ranked, brief quality 30
  apis typecheck          clean across shared, server and web

  npm run test:money      204 checks — payments, resets, inbox, meeting lifecycle
  npm run test:meet        70 checks — zero rooms created, with Google up
  deep link cold          /f/experts/#/mentor/<id> now boots  (was blank)
```

`wallet.json` is still in `features/experts/data/`, holding a balance and a
ledger from the credit system that no longer exists. Nothing reads it. Deleting
real records to tidy up is not a fix, so it stays.

Every module URL carries the idea, and no feature has an idea textarea left.


---

## 11. Attachments in every conversation

`features/experts/public/js/views/messages.js`
`features/experts/public/js/gateway.js`
`features/experts/public/js/format.js`
`features/experts/public/index.html`

A founder could type to a mentor and could not send them anything — the one
thing a founder most wants to send is a deck. The composer now has a paperclip,
accepts a drop anywhere over the conversation, and takes a pasted screenshot;
`sendMessage()` carries file references alongside the text.

Nothing about the bytes is this app's business. Picking, downscaling and
uploading live in `/assets/attach.js`, served by the gateway and shared with the
two portals and the meeting room, and the store is `gateway/files.js`. This app
holds `{ id }` and renders what comes back. `attachmentChip()` was added to
`format.js` so the inbox and support draw an attachment the same way.

Standalone on its own port there is no gateway, so `window.VWPAttach` is absent
and the paperclip is not offered. That is the same degradation the inbox
already has, for the same reason: without an account there is nobody to send to.

## 12. Support tickets moved onto the gateway

`features/experts/public/js/support.js`  (rewritten)
`features/experts/public/js/api.js`      (`escalate` removed)

The support window answered FAQ keywords and, when it could not, offered
"Escalate to admin". That called `api.escalate()`, which POSTed to this app's
own `/api/tickets`, got an id back and printed it. **Nothing read that
collection.** No queue, no console, no notification, no reply path. The sentence
"a person will pick it up" was addressed to nobody.

Escalation now POSTs to the gateway's `/api/support`, lands in
`data/support.json`, appears in the admin console immediately over SSE, and the
administrator's reply comes back into the same window. The bot transcript
travels with the ticket, because what somebody tried to ask before they gave up
is the most useful thing in it.

The FAQ stayed and grew — currency, attachments and the removal of promoted
placement are all things founders will now ask about.

## 13. Paid placement removed

`features/experts/server/registry.js`

`boosted: Boolean(m.boosted)` is gone from the registry mapping, and the
`BOOSTS` catalogue is gone from both portals. A marketplace that sells position
sells the one thing a founder is here to trust — that the mentor at the top of
their results is the best match for their brief, and not the one who paid the
most this week. Deleted rather than switched off: there is no flag left.

Nothing in the Experts app ever consumed the field; the ranking never read it.

## 14. Mentor photographs and listing currency

`features/experts/server/registry.js`
`features/experts/public/js/views/mentor.js`
`features/experts/public/js/format.js`

`photo: ''` was hard-coded in the registry mapping, so a mentor could upload a
photograph in their portal and no founder would ever see it. It is carried
through now; `portrait()` already preferred a photo and falls back to the
generated illustrated face, so a mentor without one is unchanged.

`minPrice`, `maxPrice` and `currency` are carried through too, and the mentor
profile shows the range — a field literally named "Price range shown to
founders" was not being shown to founders. `money()` and `priceRange()` in
`format.js` render it in the currency the mentor quotes in, with a line saying
the booking itself is still charged in rupees. Display only: nothing in the
payment path reads `currency`.

## 15. Prototype accuracy

*History. The engine these files belonged to was removed from the product —
see "Prototypes removed" above.*

`features/prototypes/src/normalize/Normalizer.js`
`features/prototypes/src/normalize/lexicon.json`
`features/prototypes/src/templates/TemplateRegistry.js`
`features/prototypes/src/templates/*.template.json`
`features/prototypes/src/features/FeatureRegistry.js`
`features/prototypes/src/features/implications.json`
`features/prototypes/src/screens/ScreenGenerator.js`
`features/prototypes/src/screens/sections.json`
`features/prototypes/src/renderers/sample.js`
`features/prototypes/src/renderers/styles.js`
`features/prototypes/src/renderers/html/HtmlRenderer.js`

The product hands this engine one thing — the idea sentence — and the engine's
README example passes six fields. Everything below is about the gap between
those two.

Measured on 66 held-out ideas, template choice went from **83% to 95%** and
screen relevance from **88% to 100%**. Determinism and schema validity are
unchanged at 66/66.

**Morphology.** Lexicon terms were matched with a `(s|es)?` suffix. Founders
write "veterinarians", "physiotherapy", "reserving", "scheduled" — none of which
matched, so the classifier fell through to whichever generic word did. "Pet
owners can book veterinarians" came out as an e-commerce store. A short, fixed
suffix list fixed that class of failure outright.

**Spans.** "Machine **learning**" matched the education lexicon and won, because
nothing knew the word was already spoken for by a longer, more specific phrase.
Matches are recorded as spans now, and one wholly inside a longer match from a
different key is dropped as the same words counted twice.

**Vertical and archetype separated.** `healthcare` and `booking` sat in one
list as if they were alternatives. They are not: "book a physiotherapy
appointment" is a healthcare product that books; "reserve a table at a
restaurant" is a booking product about food. Worse, any hit on one of the four
classes the model cannot predict won outright — so the word "appointments"
outranked "physiotherapy". Both are computed now, and both are handed on.

**The two sources are blended, not ranked.** The classifier is 67.5% accurate
and sat *above* "any lexicon hit" on a priority ladder, so a 0.996 hospitality
score beat three separate food words without consulting any of them. One score
per industry — `0.72 · lexicon + 0.28 · model` — with the model contributing its
whole distribution rather than only its argmax.

**The archetype adds screens rather than fighting for the template.** A template
is a starting point. "Reserve a table" resolves to the food vertical, correctly,
and the food template has a menu, a cart and a rider tracker and no reservation
flow. The mechanic now implies features, so the prototype gets booking,
availability and rescheduling screens on top of whichever template the vertical
chose — a better answer than either template alone in every mixed case.

**The screen budget was dropping them.** `#applyBudget` ranks screens the
founder asked for above screens the template suggests, and the new `archetype`
source was not in that list — so it landed in the optional bucket and was the
first thing dropped. An idea about buying and selling books produced a prototype
with no listings in it.

**Landing-page copy.** "How it works" was three numbered cards containing two
grey bars each; the FAQ said "Question 1, Question 2". Real sentences per
vertical now, from the same bank that already gave the product screens real
names and prices. The duplicate headline — the hero and the search block both
rendered `copy.heroTitle` — is gone, and the empty image placeholders read as
"picture goes here" rather than as a broken image.

## 16. APIs engine binds to the host it is given

`features/apis/server/src/index.ts`

`app.listen(port)` listened on every interface regardless of `HOST`. Under the
gateway the supervisor passes `HOST=127.0.0.1`, but the engine ignored it, so in
the Render container port 4020 was open on the public interface: Render's port
scan detected it ("additional ports HTTP:4020") and every probe was logged as a
`HEAD / 404` warning. The engine now listens on `HOST` when one is set and on
every interface otherwise, so a standalone deploy of `features/apis` behaves
exactly as before.
