# Frontend

Everything the browser loads lives in `shell/`. There is no bundler, no
framework CLI and no toolchain: React, ReactDOM and Babel are pinned files in
`shell/vendor/`, and the one build step compiles JSX ahead of time.

---

## The surfaces

| Path | Document | Size | What it is |
|---|---|---:|---|
| `/` | `portals/home.html` | 21 KB | The landing page — what the product is, for somebody who has not signed in |
| `/sign-in` | `portals/sign-in.html` | 10 KB | The role picker |
| `/founder` | `portals/founder-auth.html` | 30 KB | The founder door: register, sign in, Supabase providers |
| `/app`, `/app/:module` | `index.html` | — | The founder app shell — one chrome, four framed engines |
| `/mentor` | `portals/mentor-portal.html` | 334 KB | The mentor console |
| `/investor`, `/intros` | `portals/investor-portal.html` | 58 KB | Investor and founder views of the same introduction records |
| `/admin` | `portals/admin-portal.html` | 158 KB | The administrator console |
| `/meeting` | `portals/meeting-room.html` | 75 KB | The meeting room, both roles |

Each portal is a **standalone document with its own React**, served at a clean
path rather than framed. Only `/admin` asks for a password; founder and mentor
are role choices at their own doors.

`/investor` and `/intros` are the same document entered from two sides — which
half paints is decided by the session, not by the path. The meeting room follows
the same rule for the same reason: two people in one meeting, one codebase, so
the two views cannot drift apart.

`/app` requires a session on the server. A role marker in `sessionStorage` used
to be the whole gate, and that stopped being enough once a founder owned things
— paid bookings, meeting rooms, private threads. Storage is something the
browser owns. Mentors and administrators are let through rather than bounced out
of the product they are part of.

---

## The app shell

`shell/index.html` plus `assets/shell.js` and `assets/shell.css` (37 KB). One
chrome for the landing page and for all four engines: a 264 px rail, a 72 px top
bar, and a main pane that either shows the product's own page or frames a
feature.

### Why it frames rather than merges

Each engine is a complete application with its own routing, state and idea of a
page. Merging four of those into one SPA means owning four routers. Framing them
under one origin means the gateway proxies them at `/f/…`, the browser sees one
host, and each engine keeps working exactly as its authors built it — which is
the same promise `npm run verify` checks.

`GET /api/modules` is the sidebar manifest. `GET /api/health` tells the shell
which engines are up, which are starting, and which are legitimately off — a
feature that is not deployed shows as *off*, not as broken, with its hint
attached.

`/go/:module` opens one engine in its own tab, unframed, carrying the idea.

### The validation panel

Framing alone made four engines reachable from one place; it did not make them
one product. The shell handed each of them `?idea=` and nothing knew whether
any had answered — a score did not survive a reload, and no screen could tell
a founder what they had already learned about their own idea.

`assets/journey.js` draws that record: the idea, five steps, what each one
found and the single next thing worth doing. It reads `GET /api/journey` and
writes nothing except by asking the gateway to run a step — the answers live in
`gateway/journey.js`, which is why they outlast the tab.

Three rules it keeps. It never invents a number: everything on a card came out
of an engine that produced it deterministically. It never reaches into a frame
and it does not route — navigation is a `vwp:go` event, the same contract
`profile.js` uses, which is what lets `shell.js` stay the only router. And it
polls only while the gateway says something is running.

`shell.js` tells it the idea changed with a `vwp:idea` event; `{ run: true }`
on that event is the Validate button, which starts the whole validation rather
than jumping into one engine.

---

## Assets

| File | Size | Purpose |
|---|---:|---|
| `shell.css` / `shell.js` | 37 KB / 28 KB | The chrome, the rail, the framing, the live stream client |
| `journey.css` / `journey.js` | 6 KB / 13 KB | The validation panel: five steps over one idea, and what each one found |
| `pay.css` / `pay.js` | 21 KB / 51 KB | The payment sheet: quote, split, terms gate, Razorpay Checkout |
| `profile.css` / `profile.js` | 12 KB / 31 KB | Founder and mentor profile editing |
| `attach.css` / `attach.js` | 10 KB / 16 KB | The attachment control used by threads, the meeting room and support |
| `supabase-auth.js` | 13 KB | Provider buttons, token exchange against `/api/auth/supabase` |
| `role.js` | 4 KB | Sends the role hint on every request |
| `polish.css` | 11 KB | Late corrections layered over the rest |

`vendor/` holds `react.min.js`, `react-dom.min.js` and `babel.min.js`, pinned by
version and byte-identical forever — served `immutable` for a year, because a
change to any of them is a new filename rather than new bytes at the old one.
`assets/` changes with a deploy and gets 60 seconds.

---

## The design system

Two colours, read off the mark itself (`assets/favicon.svg`): the navy the
monogram sits on, and the teal its V is drawn in.

This replaced **three palettes running at once** — the shell was Tailwind blue,
the mentor and admin portals were a forest green left over from an earlier
version, and the founder app had already moved to the mark's teal. Three
products' worth of colour under one logo, and a founder walking from the landing
page to a mentor's profile passed through all of it.

Token names and roles were unchanged, which is why moving the whole chrome
across took no component edits.

### Tokens — `shell/assets/shell.css`, `:root`

**Surfaces** — cool paper, brighter as it comes forward, so depth still reads.

| Token | Value | Where |
|---|---|---|
| `--bg` | `#EDF4F3` | behind the page |
| `--bg-page` | `#F6F9F9` | the canvas |
| `--bg-rail` | `#FFFFFF` | the sidebar |
| `--surface` | `#FFFFFF` | cards, panels |
| `--surface-2` | `#F2F7F6` | inputs, hover |
| `--surface-hover` | `#E6F1EF` | the top of the stack |

**Lines** — alpha rather than solid, so they hold up over any surface in the
stack without needing a variant per layer.

| Token | Value |
|---|---|
| `--line` | `rgba(15, 33, 55, .10)` |
| `--line-strong` | `rgba(15, 33, 55, .18)` |

**Type** — on `#FFFFFF`: primary 15.4:1, secondary 8.9:1, tertiary 4.6:1.

| Token | Value |
|---|---|
| `--text` | `#0F2137` |
| `--text-2` | `#3D4F5C` |
| `--text-3` | `#5F727C` |

**Brand** — a step darker than a dark theme's would be, because `#2DD4BF` on
white is decorative rather than legible.

| Token | Value |
|---|---|
| `--brand` | `#0E7C70` |
| `--brand-600` | `#0B6A61` |
| `--indigo` | `#0F2137` |
| `--cyan` | `#2DD4BF` |

**Gradients** — both are read as text or carry white text across their whole
length, so the constraint is the **lightest stop**, not the average. The mark's
`#2DD4BF` is 1.86:1 on white and appears in neither; it belongs on dark
surfaces, where it is 8.7:1.

| Token | Range |
|---|---|
| `--grad` | navy → accent under `.grad` text: 15.4:1 down to 5.1:1 |
| `--grad-btn` | carries `#fff` on a button: 9.4:1 down to 5.1:1 |

**Status** — the 600s, which is where these are legible on white.

| Token | Value |
|---|---|
| `--ok` | `#0E7C70` — the brand accent, deliberately |
| `--warn` | `#B45309` |
| `--down` | `#DC2626` |

A teal-green product cannot also own a distinct teal-green "success": two
near-identical greens meaning different things is worse than one colour meaning
both. `--warn` and `--down` keep hues of their own, because those two *do* have
to be told apart at a glance.

**Geometry and type**

```
--rail-w 264px   --top-h 72px
--r-sm 8px   --r-md 12px   --r-lg 16px   --r-full 999px
--font 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, …
```

Inter is loaded from Google Fonts at weights 400–800, with `preconnect` to both
font hosts.

**The one exception:** the meeting room stays dark. Every video tool is, because
a bright frame around a face is what makes the face look wrong.

`docs/DESIGN-TOKENS.md` records the migration from the earlier dark theme. Its
surface values predate the teal palette above — where the two disagree,
`shell/assets/shell.css` is the source of truth.

### Mentor tier colours

Defined in `features/experts/server/config.js` and painted with a white label,
so each was measured against `#fff`: Associate `#1B8071` (4.80:1), Practitioner
`#16776A` (5.41:1), Senior `#11685D` (6.64:1), Expert `#0C564D` (8.56:1),
Principal `#08403A` (11.64:1). Every step clears 4.5:1 and each is darker than
the one below, so seniority reads from the colour before the word does — and the
word is printed in the pill regardless.

---

## The favicon set

One drawing, five files, the SVG as master so the tab icon and the app icon
cannot drift apart. Four declarations, because the things that read a favicon do
not all read the same one:

| File | Who asks for it |
|---|---|
| `/assets/favicon.svg` | Chrome, Edge, Firefox, Safari — the only one sharp on a 4K tab strip |
| `/favicon.png` (48×48, at the root) | Google Search, which wants a raster at a multiple of 48 and indexes it by URL |
| `/favicon.ico` (16→256, at the root) | Every crawler and old browser, declared or not |
| `apple-touch-icon.png` (180×180) | iOS — corners pre-filled with the tile's navy, because iOS masks and a transparent corner comes out black |

Declared above the stylesheets so the icon request is in flight while the CSS is
still downloading. The gateway serves the *right bytes* for each root path
rather than whatever file shares the name: it once served the SVG under the
`.ico` URL, and a crawler handed an SVG labelled `image/x-icon` is entitled to
discard it — a discarded icon is a blank square next to your result in Google.

---

## The live stream

`GET /api/live` is Server-Sent Events, session-gated, with `retry: 3000` and
`x-accel-buffering: no` (nginx and friends otherwise turn a live stream into a
batch delivered whenever the buffer flushes). The first frame is
`event: ready, data: { role }`.

Every event is addressed: the publisher takes a predicate over connected
clients, so one mentor's stream never carries another's rows. The full event
list is in [API.md](API.md#notifications-and-the-live-stream).

Bells are backed by the stored feed, so a console that was closed still finds
what it missed.

---

## The build

Three portals compile their own JSX in the browser with `babel.min.js` — 2.8 MB
downloaded, parsed and run before React paints anything. On a laptop that is a
few hundred milliseconds of blank screen; on a mid-range phone on 4G it is
several seconds, and the first thing a mentor sees is nothing at all.

`npm run build` does that compilation once into `dist/`, using the same
`shell/vendor/babel.min.js` the browser would have used — one version of Babel,
one set of semantics, no way for the built page and the dev page to differ. The
source under `shell/` is untouched and still reloadable.

```
npm run build          build into dist/ and verify
npm run build:clean    remove dist/
```

`--check` fails if any portal came out with an uncompiled block, without a mount
point, or still shipping the compiler.

`gateway/config.js` decides **once at boot** which tree to serve. The build also
writes `dist/terms.html` and `dist/privacy.html`, so a static host answers those
paths without waking the gateway.

### Checking the portals parse

`npm run test:portals` (`scripts/check-portals.js`) parses each JSX document
without a browser. The cost of the no-toolchain trade is that a syntax error is
otherwise invisible until somebody opens the page — not a red line in an editor,
not a failing build, but a blank screen and a message in a console nobody has
open.

---

## Security headers

Set by `vercel.json` on the static host:

```
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Content-Security-Policy: frame-ancestors 'self'
Permissions-Policy: camera=(), microphone=(), geolocation=()
```
