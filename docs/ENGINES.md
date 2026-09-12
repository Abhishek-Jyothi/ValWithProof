# The four engines

Each engine is a complete product that was built on its own and is vendored
here unmodified. `npm run verify` hashes every file under `features/` against
`docs/features.sha256` and fails on any difference — the promise that nothing
inside has been edited is checkable, which is the only kind of promise worth
making.

Everything the product adds to an engine happens in the gateway's proxy on the
way past. See [ARCHITECTURE.md](ARCHITECTURE.md#what-the-proxy-does-on-the-way-past).

---

## Reports — *Validate your startup idea*

`features/reports/` · Python 3 · FastAPI + ReportLab · React + Vite UI

Idea text in, evidence-backed PDF validation report out.

```
idea → IdeaAnalyzer → embedding      → hybrid search   → 278,288-record
       (rules)        (MiniLM /        (FAISS / NumPy)   knowledge base
                       TF-IDF+SVD)                            │
PDF ← ReportLab ← report template ← scoring engine ←──────────┘
```

### The knowledge base

**278,288 records** merged from **21 startup datasets** (388,570 raw rows;
109,122 duplicate names merged across sources). Datasets are not concatenated —
each has its own adapter mapping it into a common `StartupRecord`, then records
are merged on a normalised name so a company in both Crunchbase and YC keeps the
description from one and the funding from the other.

The largest contributors: Crunchbase Company Directory (131,598), Global Startup
Directory (93,476), Crunchbase Company Funding (66,367), Kaggle Startup
Directory (37,859), Crunchbase Acquisitions (18,968), Product Hunt Launches
(8,704), Y Combinator through S2025 (5,785).

Two of the layers matter more than their size suggests, because everything else
is a survivor list:

- **Distress** — `distress_signal`, `layoff_count`, `layoff_year`,
  `failure_reason`. 3,013 companies on record contracting. Tri-state: the
  trackers only list companies that *cut*, so absence means unknown, never
  healthy. No distress *rate* is reported anywhere.
- **Pitch outcomes** — `pitch_outcome`, `pitch_ask`. 1,464 recorded outcomes,
  of which **626 are rejections**: the corpus's only real negative examples.

Twenty of the sixty files in the source dataset folder were **excluded on
purpose**, with a rationale recorded per file in `config.py`. Several were the
same companies under other names; six are synthetic; one
(`indian_startup_funding_2020_2025_sample.csv`) has real company names and
invented attributes, which is more dangerous than an obvious fake because it
survives a spot check.

The base is stored as gzipped CSV (`data/knowledge_base.csv.gz`, 58 MB against
200 MB uncompressed), streamed in batches so peak memory stays flat.
`knowledge_base.serve.csv.gz` (21 MB) is the trimmed serving copy.

### Pipeline stages

| Stage | File |
|---|---|
| Source adapters (21) | `vwp/sources/*.py` |
| Cleaning + merge | `vwp/etl.py` |
| Idea understanding | `vwp/idea_analyzer.py` |
| Taxonomy (~20 industries) | `vwp/taxonomy.py` |
| Embeddings (sentence-transformers, TF-IDF+SVD fallback) | `vwp/embeddings.py` |
| Vector index (hybrid lexical + LSA) | `vwp/index.py` |
| Statistics — every number with its own denominator | `vwp/stats.py` |
| Scoring — transparent weighted formula | `vwp/scoring.py` |
| Report model — narrative from templates, numbers from stats | `vwp/report.py` |
| PDF (ReportLab Platypus) | `vwp/pdf.py` |
| API | `api/main.py` |
| UI | `frontend/src/` |

### API

| Route | Method | Returns |
|---|---|---|
| `/api/health` | GET | Index state, record count, embedding backend |
| `/api/examples` | GET | Sample ideas for the UI |
| `/api/validate` | POST | The full report model, including `pdf_url` |
| `/api/report/{report_id}.pdf` | GET | The PDF |

`/api/validate` answers with a root-path `pdf_url`, which is why the gateway
proxies `/api/report` unprefixed — the file that builds that URL is inside
`features/` and is not this product's to edit.

### Build and run

```bash
pip install -r features/reports/requirements.txt
python run_pipeline.py              # build knowledge base + index (skips if present)
python run_pipeline.py --rebuild    # force a full rebuild
uvicorn api.main:app --port 8000
```

Command-line use without the API:

```bash
python generate_report.py "AI platform that predicts restaurant food demand"
python generate_report.py --json "your idea"     # PDF plus the raw evidence
python generate_report.py -k 100 "your idea"     # 100 comparables instead of 50
```

### Deployment note

Reports is the one engine **not** in the product's Docker image. It wants
Python, pip and a ~190 MB search index it holds in memory. It runs as its own
service (`features/reports/render.yaml`) and the gateway reaches it over the
network via `VWP_REPORTS_ORIGIN`. Its **UI** *is* in the image — compiled in a
builder stage to 170 kB of static files and served off disk — so the front half
of the feature works even while the engine is elsewhere.

---

## Prototypes — *Turn your idea into screens*

`features/prototypes/` · Node ESM · **zero dependencies** · no build step

Takes the signals extracted from an idea and emits a JSON **prototype spec**:
screens, navigation, user flows, a sitemap, a theme, and a decision trace.

```
idea → normalize → rules → template → rules → screens → navigation
     → flows → sitemap → theme → spec → renderer
```

**No LLM is called at runtime. No network. No randomness.** `Math.random()` and
`Date.now()` appear nowhere in `src/`. The same idea always produces
byte-identical output, which is what makes prototypes diffable, cacheable and
explainable. `spec.meta.buildId` is a hash of the extracted signals, so it works
directly as a cache key.

### What is in the box

| Piece | Count | Where |
|---|---:|---|
| Prototype templates | 11 (+ abstract base) | `src/templates/*.template.json` |
| Baseline screens every template inherits | 11 | `src/templates/base.template.json` |
| Feature mappings | 151 | `src/features/feature-map.*.json` |
| Rules | 60 across 4 rule sets | `src/rules/rulesets/*.json` |
| Layout archetypes | 24 | `src/screens/archetypes.json` |
| UI primitives | 25, reached by ~180 component names | `src/renderers/aliases.js` |
| Industry themes | 1,000 across 100 industries | `src/theme/industry-themes.json` |
| Base themes | 7 | `src/theme/themes.json` |
| Export targets | React + Vite (TS or JS) | `src/export/targets/` |

Industry detection is backed by a classifier trained on **75,658 real startup
descriptions** (`ml/README.md`). Training happens in Python; inference is plain
JavaScript scoring a JSON model, so the runtime stays dependency-free.

### Public API

```js
import { generatePrototype, renderPrototypeToHtml } from '@valwithproof/prototype-engine';

const spec = generatePrototype({ idea, problem, industry, users,
                                 platform, businessModel, coreFeatures });

spec.meta.templateId;        // 'healthcare'
spec.screens.length;         // 26
spec.screens[4].regions;     // { header, toolbar, main }
spec.flows.flows[0].steps;   // landing → search → listing-detail → booking → …
spec.trace;                  // every rule that fired, and what it produced

renderPrototypeToHtml(spec);           // one self-contained HTML file
```

Also `@valwithproof/prototype-engine/react` (a `PrototypePreview` component) and
`/html`.

### Export

`ProjectExporter` turns a spec into a runnable React + Vite project and zips it
with `ZipWriter` — a reproducible ZIP written against `node:zlib` only, no
dependency.

### Its own documentation

`features/prototypes/docs/` carries six deep dives the engine's authors wrote:
`ARCHITECTURE.md`, `PIPELINE.md`, `AUTHORING.md`, `THEMING.md`, `EXPORT.md`,
`SCHEMA.md`.

### Design constraints

- No hardcoded HTML. Screens are JSON; the renderer is the only place markup
  exists, written against 25 primitives rather than per-template markup.
- Content is data. Templates, features, rules, archetypes, sections and themes
  are all JSON — a new vertical is a JSON edit, not a code change.
- Explainable output. `spec.trace` records every rule that fired; each screen
  carries `meta.sources` and `meta.injections`. That is the *proof* half.
- Degrades instead of failing. Unknown features become synthesised screens,
  unknown components become labelled placeholders, thin input produces a
  smaller prototype plus a warning.

---

## APIs — *Find the APIs you need*

`features/apis/` · TypeScript · three npm workspaces (`packages/shared`,
`server`, `web`) · Express + React/Vite/Tailwind

Describe an idea in plain English; the engine works out which software features
you would have to build, then recommends real APIs for each one — ranked,
explained, with alternatives and a **Get API key** button that opens the
provider's own page.

**780 APIs across 12 categories**: 76 curated by hand with verified official key
pages, plus 704 imported from an API directory and labelled as such.

```
idea
  ↓  feature extraction    a closed capability enum (LLM optional, rules always)
  ↓  capability mapping    an index over the catalogue, never a text search
  ↓  ranking               8 weighted signals + contextual adjustments
  ↓  explanation           prose about APIs already chosen
  ↓  cost · stack · roadmap
```

### The model never picks an API

This is the design decision everything else follows from, and it is enforced
structurally rather than by prompt: extraction is constrained to a closed
capability enum, and selection happens by index lookup over the catalogue. In
this product the model is switched off entirely — the supervisor blanks
`LLM_API_KEY`, `OPENAI_API_KEY` and sets `LLM_ENABLED=false` — so the
deterministic extractor and templated explanations are the only path taken.

### Routes (under `/f/apis-api`)

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/health` | GET | — | Liveness and mode |
| `/api/recommend` | POST | rate-limited | The endpoint the whole engine exists for |
| `/api/recommend/features` | POST | rate-limited (120) | Extraction only — fast, called while the user types |
| `/api/capabilities` | GET | — | The closed vocabulary, for admin pickers |
| `/api/apis` | GET | — | List / filter the catalogue |
| `/api/apis/:id` | GET | — | One API |
| `/api/apis/validate-url` | POST | — | Check a key-page URL |
| `/api/apis` | POST | `ADMIN_TOKEN` | Create |
| `/api/apis/:id` | PATCH / DELETE | `ADMIN_TOKEN` | Update / remove |
| `/api/apis/import` | POST | `ADMIN_TOKEN` | Bulk import |
| `/api/categories` | GET | — | List |
| `/api/categories` | POST | `ADMIN_TOKEN` | Create |
| `/api/categories/:id` | PATCH / DELETE | `ADMIN_TOKEN` | Update / remove |

`POST /api/recommend` request fields: `idea` (required), `stage`, `budget`
(`free_first` \| `balanced` \| `performance_first`), `region` (ISO-2),
`expectedUsers`, `preferredLanguages`, `capabilityOverrides: { add, remove }`.
Validation is hand-written rather than schema-driven — eight fields, better
error messages, no dependency.

### Catalogue source

Postgres when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are both present;
otherwise the catalogue compiled into the source. **In this product it is always
the bundled one** — the supervisor blanks both variables, because a child
inherits its parent's environment and the gateway's Supabase credentials point
at a project where this engine's tables were never created
(`PGRST205: Could not find the table 'public.apis_with_capabilities'`).
To use Postgres instead, run `db/migrations/0001_init.sql` and
`db/seed/0002_seed.sql` and remove those two lines from `gateway/config.js`.

### Build

Three workspaces, and `packages/shared` is the single source of wire types both
others import from `dist/`. It must be built first — `npm run dev` does that;
`npm run dev:server` on its own does not, which is why the service registry
declares `packages/shared/dist/index.js` as a precondition rather than letting
it fail as a module-not-found.

---

## Experts — *Ask people who have done it*

`features/experts/` · Node ESM, **zero runtime dependencies**, native
`node:http` · vanilla ES-module frontend · Python 3 stdlib-only pipeline

Founders write a brief; a Python pipeline ranks verified mentors against it;
the founder offers up to three time slots and the mentor answers.

### Server

Hand-rolled router, static server, body parsing, MIME and ETags in
`server/http.js`. **All business rules live in `server/routes.js`** — the
browser is never trusted with tier resolution or booking state.

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Service + Python pipeline health |
| `/api/config` | GET | `RULES`, `BANDS`, `TAXONOMY` |
| `/api/state` | GET | One call: account, mentors, bookings, threads, pitches, config |
| `/api/account` | GET | The (single-tenant) account record |
| `/api/mentors` | GET | Own records plus every administrator-verified mentor |
| `/api/mentors/:id` | GET | One mentor |
| `/api/analyze` | POST | Brief → structured signals |
| `/api/match` | POST | Analyse + rank in one call |
| `/api/bookings` | GET / POST | List / create |
| `/api/bookings/:id/confirm` | POST | Mentor accepts a slot |
| `/api/bookings/:id/reschedule` | POST | Mentor proposes another |
| `/api/bookings/:id/decline` | POST | Mentor refuses |
| `/api/bookings/:id/cancel` | POST | Either side cancels |
| `/api/bookings/:id/complete` | POST | Mark delivered |
| `/api/bookings/:id/rate` | POST | Rate a completed meeting |
| `/api/threads`, `/api/threads/:mentor` | GET / POST | Legacy messages (superseded by the gateway's inbox) |
| `/api/pitches` | GET / POST | Investor Pitch records |
| `/api/tickets` | GET / POST | Legacy support (superseded by the gateway's) |

Booking statuses: `pending` → `confirmed` \| `rescheduled` \| `declined` \|
`cancelled` → `done`.

### Business rules (`server/config.js`)

```
meetingMinutes   45        ideaLineMax   95
maxTimeOptions   3         maxChallenges 4
```

**Experience bands** — seniority, not price. Tier resolution stays server-side;
a mentor does not get to declare their own. A verified revenue of `$10M – $50M`
or `$50M+` bumps one band.

| Band | Tier | Pill |
|---|---|---|
| 0–2 yrs | Associate | `#1B8071` |
| 3–5 yrs | Practitioner | `#16776A` |
| 6–9 yrs | Senior | `#11685D` |
| 10–14 yrs | Expert | `#0C564D` |
| 15+ yrs | Principal | `#08403A` |

Every step clears 4.5:1 against the white label it is painted with, and each is
darker than the one below, so seniority reads from the colour before the word
does.

**Taxonomy**: 12 topics, 10 domains, 5 stages, 7 geographies, 10 languages,
6 revenue bands. Shared with the gateway through `/api/config`.

### The Python pipeline

`pipeline/run.py` — one JSON object on stdin, one on stdout, spawned per call
from Node. Standard library only; 745 lines importing `json`, `os`, `re`, `sys`.

```json
{"op": "analyze", "brief": {...}}
{"op": "rank",    "brief": {...}, "mentors": [...], "window": [9,22], "limit": 4}
{"op": "match",   "brief": {...}, "mentors": [...], "window": [9,22]}
{"op": "health"}
```

Every response carries `{"ok": bool}`; errors return `ok:false` with a message
rather than a traceback. `python3 pipeline/run.py --selftest` exercises it
without the server. The three standard streams are forced to UTF-8 regardless of
locale — on Windows the default is cp1252, which cannot encode the `·`, `⚠` and
`₹` this pipeline actually emits, and the failure arrived *mid-object* after
several kilobytes had already been written.

**`analyze.py`** turns free text into structured signals by weighted term
matching over the lexicons in `taxonomy.py`. Every inference carries the
evidence that produced it, so the UI can show *why* a field was pre-filled and
the founder can override it.

**`score.py`** ranks mentors on six weighted dimensions totalling 100:

| Dimension | Weight |
|---|---:|
| skill | 28 |
| domain | 20 |
| exp | 18 |
| quality | 14 |
| trust | 12 |
| avail | 8 |

Penalties: stage mismatch −7, language mismatch −5. The breakdown is returned
alongside the total so the UI can show the maths rather than an unexplained
number.

The heaviest dimension, `skill`, is one question: does what the founder said
they are stuck on appear in what the mentor said they advise on? Comparison is
normalised rather than byte-equal (labels drift between profile saves and
imports), and a shallow `NEIGHBOURS` map gives partial credit for adjacent
areas — advising on *Go-to-market strategy* is real evidence you can help with
*Distribution channels*. One hop only, no transitivity: two hops connects
everything to everything, and a skill score that is always high says nothing.
An adjacent hit is worth `ADJACENT_CREDIT = 0.5` of a direct one, so a
specialist always outranks a generalist on their own subject.

### Where its data lives

`features/experts/data/` on a laptop — `account.json`, `bookings.json`,
`briefs.json`, `mentors.json`, `pitches.json`, `threads.json`, `tickets.json`,
`wallet.json`. In a container the gateway sets `DATA_DIR_OVERRIDE` to
`$VWP_DATA_DIR/experts` so it lands on the mounted volume with everything else.

`wallet.json` is dead: the credit wallet, the escrow-on-booking hold, the credit
packs and the 100-credit gate on Investor Pitch were all removed. The file is
left on disk and nothing reads or writes it.

The **verified mentor registry** is not the engine's own file. The gateway
passes `VWP_MENTOR_REGISTRY=$DATA_DIR/mentors.json`, because `registry.js`
resolves that path relative to its own location — which is the product root on a
laptop and `/app/data` in the container, where nothing writes. That mismatch was
the cause of a founder portal showing 0 verified mentors while an administrator
was looking at a verified one.

### React export

`npm run export` emits an equivalent React + Vite project from
`scripts/react-template/`. It is a demonstration that the vanilla frontend is a
choice rather than a limitation; the product serves the vanilla one.
