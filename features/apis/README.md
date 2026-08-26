# ValWithProof — AI API Recommendation Engine

Describe a startup idea in plain English. The engine works out which software
features you would actually have to build, then recommends real APIs for each
one from a vetted catalogue — ranked, explained, with alternatives and a
**Get API key** button that opens the provider's own page.

780 APIs across 12 categories: 76 curated by hand with verified official key
pages, plus 704 imported from an API directory and labelled as such.

---

## Run it

```bash
cd ValWithProof_APIEngine
npm install
npm run build:shared        # both packages compile against the shared types
npm run dev                 # API on :4000, web on :5173
```

Open <http://localhost:5173>. **No credentials are needed.** With an empty
`.env` the app serves the bundled catalogue and extracts features with the
deterministic engine. Every screen works.

Add credentials to upgrade each layer independently:

```bash
cp .env.example .env
cp web/.env.example web/.env
```

| Set this | And you get |
|---|---|
| `LLM_API_KEY` | The model reads the idea and writes the explanations. Without it, rules extract and templates explain. |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | The catalogue moves to Postgres and admin edits persist. |
| `ADMIN_TOKEN` | Catalogue writes are enabled. Without it, reads work and every write returns 503. |

`LLM_MODEL` and `LLM_BASE_URL` are both configurable — anything speaking the
OpenAI chat-completions shape works (OpenAI, OpenRouter, Groq, Together, a
local server). Set the model to one your account actually has; model names
change faster than this code will.

### Other commands

```bash
npm test                    # 39 tests
npm run typecheck           # both packages
npm run seed:sql            # regenerate db/seed/0002_seed.sql from the catalogue
npm run import:directory    # regenerate the imported rows from data/*.csv
npm run build               # production build of everything
```

### Database

```bash
psql "$SUPABASE_DB_URL" -f db/migrations/0001_init.sql
psql "$SUPABASE_DB_URL" -f db/seed/0002_seed.sql
```

Or paste both files into the Supabase SQL editor. The seed is idempotent — it
updates by slug, so you can re-run it after editing the catalogue.

---

## How it works

```
idea
  ↓  feature extraction      LLM constrained to a closed capability enum, plus rules
  ↓  capability mapping      index over the catalogue, never a text search
  ↓  ranking                 8 weighted signals + contextual adjustments
  ↓  explanation             model writes prose about APIs already chosen
  ↓  cost · stack · roadmap
```

### The model never picks an API

This is the design decision everything else follows from, and it is enforced
structurally rather than by prompt.

The extractor asks the model to map the idea onto a fixed list of 42 capability
ids — `auth`, `payments`, `speech_to_text` and so on. It is explicitly forbidden
from naming a vendor, and anything it returns that is not in that enum is
discarded before the recommender sees it. Selection and ranking then run
deterministically over database rows. The model is finally handed the APIs that
were chosen and asked to write one sentence about each; its output is matched
back by slug, and any slug that was not in the input is thrown away.

So a hallucinated API cannot reach a user. Not "is unlikely to" — cannot.
`npm test` asserts it against the real pipeline.

### Feature extraction is not keyword matching

The brief's own example makes the point: the idea never says "Database",
"Notifications" or "Analytics", yet all three belong in the output.

Two mechanisms produce them. **Implication rules** encode that capabilities drag
others in behind them — uploads imply storage, storage implies a CDN, payments
imply auth and a database and receipt emails. **Baselines** add the unglamorous
infrastructure nobody writes in a pitch, at low confidence so it informs the
stack without crowding out the real answer.

Each extracted feature carries the phrase from your idea that produced it, or
is marked `◇` in the UI to show it was inferred. You can see which is which.

### Ranking is deterministic and shows its working

Eight signals — fit, ease, pricing, documentation, popularity, SDK match,
reliability, scalability — weighted by project stage and budget preference. A
prototype and a product at scale get genuinely different answers, because a
prototype should not be told to adopt the most scalable option.

Contextual adjustments sit *outside* the weighted sum, because they are reasons
to prefer a choice rather than qualities of the API:

- **Region.** Say your market is India and Razorpay beats Stripe for payments.
  This started inside the weighted sum, where it was worth about three points
  and the global incumbent still won — which is the wrong answer, not a close
  one. A processor that cannot take UPI is unusable, not slightly worse.
- **Consolidation.** An API already chosen for another feature scores higher,
  because one vendor is one bill and one set of credentials.
- **Named in your idea.** "We already use Firebase" is a constraint, not a
  preference to overrule.

Every signal returns the sentence that justifies it, and the card renders them.
A number with no derivation is an assertion.

### Why this API?

Every card leads with a highlighted **Why this API?** block — the paragraph
that answers the question a founder actually arrived with. It sits directly
under the API name, above the scores, because scores answer "is this the
*best* option" and that only matters once you accept the API belongs in your
product at all.

`why` and `purpose` are separate fields on the wire and separate places on the
card. `why` is the one-line verdict for someone comparing options. `purpose` is
the paragraph for someone who has not decided anything yet: what this API does
inside *their* product, anchored to the phrase from their own idea that asked
for the capability. With an LLM key the model writes it, constrained to the
already-chosen APIs by the same slug-matching guard as everything else; without
one it is assembled from the catalogue record and reads as prose rather than as
a field dump.

Two things this cost, both found by running the engine rather than by a test:

- **Explanations were keyed by API slug.** But one vendor legitimately wins
  several capabilities — Supabase for both database and auth is a *good*
  outcome. The second card silently overwrote the first, so the Database card
  explained authentication. Explanations are now keyed by capability *and*
  slug. No unit test would have caught it: both strings were non-empty and
  named the right API.
- **Headings are not sentences.** `.toLowerCase()` on a capability label turns
  "LLM / AI Chat" into "llm / ai chat", and "your app needs database" is
  missing an article. Acronyms are now preserved, and the handful of
  capabilities that are countable nouns carry one — as a list, because English
  has no rule here a regex can express.

`prototype/ai-api-recommender.html` is a standalone, dependency-free mock of
this screen — open it in a browser, no install required.

### Get API key

Four states, because "show a button if the URL exists" is not the requirement:

| State | What the user sees |
|---|---|
| No key needed | Green **No API key required** badge |
| Key page known | **Get API key** → `window.open(url, '_blank', 'noopener,noreferrer')` |
| Key needed, no vetted URL | Disabled, *API key page unavailable* |
| URL fails validation | Disabled, *Link not verified* |

The last one matters. This button tells someone to go and create a secret, so a
bad row would make the product a phishing delivery mechanism. URLs are checked
on write, by database `CHECK` constraints, **and** again in the browser at the
point of click — https only, provider's own registrable domain, shorteners and
API marketplaces refused outright. Providers whose console legitimately lives
on another domain (Gemini docs on `google.dev`, keys on `google.com`) are
recorded as reviewed exceptions rather than handled by loosening the rule.

A test walks all 780 catalogue rows through the validator and fails the build if
any one of them would render a live button pointing somewhere unintended.

### Two kinds of row

Every API carries a `source`. `curated` means someone opened the key page,
worked out the cost model and argued about the sub-scores. `directory` means it
came from `npm run import:directory`, which reads a CSV of 759 APIs and infers
what the engine needs but the CSV does not carry.

The import is honest about what it invents:

| Field | Where it comes from |
|---|---|
| Capabilities | Keyword rules over the name and description, capped at three, with the category's own capability always kept as a fallback |
| Sub-scores | Deterministic functions of the directory's single popularity number |
| Key page | The provider's own domain, re-checked with `validateApiKeyUrl` — a derived URL that would fail at render time is dropped rather than shipped |
| Cost model | Nothing. Imported rows are excluded from the estimate rather than given a made-up unit price |

Directory rows are ranked, but they carry a visible −5 adjustment and lose
ties, because five numbers derived from one is not the same evidence as five
numbers someone argued about. The card shows the adjustment like any other, so
you can disagree with it. In practice curated APIs still win every top slot on
a typical idea; the imported rows widen the alternatives.

Two bugs this shook out, both found by reading the output rather than by a test:

- **`transaction` has no word boundary in `transactional email`.** The payments
  keyword rule matched Amazon SES, which put a transactional email provider in
  the payments index.
- **One capability per category is not enough for a heterogeneous one.** "Email
  & Messaging" holds SendGrid and the Discord API. Defaulting both to
  transactional email offered Discord as an alternative for email receipts.
  Categories now refine their fallback from the row's own text.

---

## Layout

```
data/               the directory CSV the importer reads
packages/shared/    the wire contract both sides compile against
server/
  domain/           catalogue (76 curated + 704 imported), strengths, lexicon
  scripts/          seed SQL generator, directory importer
  services/         extract · rank · explain · recommend · cost · stack
  repo/             one interface, Supabase and in-memory implementations
  lib/              url validation, cache, errors, logger
  routes/           recommend, catalogue CRUD, categories
web/
  components/       ApiCard, GetApiKeyButton, panels, primitives
  pages/            Home, Admin
db/migrations/      schema with RLS and CHECK constraints
db/seed/            generated from the catalogue, idempotent
```

---

## Admin panel

`http://localhost:5173/#admin`. Paste `ADMIN_TOKEN` to enable writes.

Full CRUD, search, category and key-status filters, pagination, bulk import.
The API-key field validates against the server as you type — the same check
that runs on save, so what you see cannot drift from what is enforced — and
renders a live preview of the exact button a user will get.

Bulk import validates every row before writing any of them. A half-applied
import leaves a catalogue nobody can reason about.

---

## Deploy

**Backend → Render.** `render.yaml` is a blueprint; point Render at the repo
and set the environment variables in the dashboard.

**Frontend → Vercel.** `vercel.json` is configured for the monorepo. Set
`VITE_API_BASE_URL` to your Render URL, and add that Vercel domain to
`CORS_ORIGINS` on the backend.

`/health` reports which mode the service is in. The most common confusion with
this app is "why are recommendations different on the deployed version", and
the answer is almost always that one environment has an LLM key and the other
does not — so the endpoint says so directly.

---

## Honest limits

- **The scores are editorial.** Popularity, documentation and reliability are
  curated judgements stored as data, not measurements. They live in the
  database so they can be corrected in the admin panel without a deploy, and
  the card shows exactly how each one fed the total.
- **Cost estimates are order-of-magnitude.** They assume average usage per
  user and ignore annual discounts and committed-use pricing. What they are
  good for is which line item dominates and when free tiers run out. (Running
  the estimator against a real idea is how a unit-mismatch bug surfaced —
  batch-priced units quoted against per-unit usage inflated one line by five
  orders of magnitude. The invariant is now documented at the definition site.)
- **The catalogue is the ceiling.** The engine cannot recommend what is not in
  it, and when nothing covers a capability it says so in `meta.warnings`
  instead of substituting something plausible.
- **Imported rows are inferred, not reviewed.** Their capabilities come from a
  regex and their sub-scores from one number, which is why they are labelled,
  penalised and excluded from the cost estimate. A keyword rule will
  occasionally file something oddly; the ranking penalty means it shows up as
  a third alternative rather than as an answer.
- **Derived key links reach the provider, not necessarily the key page.** They
  are guaranteed to be https and on the provider's own registrable domain —
  the phishing property the validator exists for — but nobody has confirmed
  each one lands on the console rather than the homepage, and the button's
  tooltip says so.
- **Framework choices in the stack panel are opinion**, and labelled as such.
  Only entries marked *from catalogue* were ranked from data.
