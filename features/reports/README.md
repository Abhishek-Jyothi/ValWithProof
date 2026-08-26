# ValWithProof - Version 3

Idea text in, evidence-backed PDF validation report out.

```
idea  ->  IdeaAnalyzer  ->  embedding  ->  hybrid search      ->  278k-record
          (rules)           (MiniLM /      (FAISS / NumPy)        knowledge base
                             TF-IDF)                                    |
PDF  <-  ReportLab  <-  report template  <-  scoring engine  <-  statistics engine
```

Built on 21 startup datasets across two folders (`Report - valwithproof/` and
`ValWithProofDataSets/`). No model training, no LLM in the loop, and no
generated numbers.

## Quick start

**1. Build the data layer** (once)

```bash
pip install -r requirements.txt
python run_pipeline.py
```

At 278k records the build is staged so a failure part-way does not throw away
the expensive earlier work. `run_pipeline.py` runs the stages for you; to drive
them individually:

```bash
python vwp/etl.py --stage all      # parse each source into data/parts/
python vwp/etl.py --merge          # dedupe + write the knowledge base
python vwp/index.py --stage tfidf  # ~35s at 278k records
python vwp/index.py --stage svd    # ~15s, also writes the lexical matrix
```

The knowledge base is written as **gzipped CSV** (`knowledge_base.csv.gz`, 58 MB
against 200 MB uncompressed), streamed in batches so peak memory stays flat as
the corpus grows. Inspect it with `zcat data/knowledge_base.csv.gz |
head`. Pandas reads and writes it transparently from the suffix.

**2a. Use it from the command line**

```bash
python generate_report.py "AI platform that helps small restaurants \
    predict food demand and reduce food waste."
python generate_report.py --json "your idea"   # also dump the raw evidence
```

**2b. Or run the web app** - two terminals:

```bash
# terminal 1 - API on :8000
uvicorn api.main:app --reload --port 8000

# terminal 2 - UI on :5173
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` to the backend, so there is no
CORS setup to do in development.

**3. Verify**

```bash
python tests/verify.py             # 64 checks - pipeline correctness
python tests/test_api_contract.py  # 37 checks - API + frontend contract
```

### Command reference

| Command | Does |
|---|---|
| `python run_pipeline.py` | build knowledge base + index (skips if present) |
| `python run_pipeline.py --rebuild` | force a full rebuild |
| `python vwp/etl.py --stage <key>` | re-parse one source only |
| `python vwp/etl.py --merge` | merge staged parts into the knowledge base |
| `python vwp/index.py --stage tfidf\|svd` | run one half of the index build |
| `python run_pipeline.py --no-st` | force the TF-IDF fallback |
| `python run_pipeline.py --calibrate "idea"` | print the similarity distribution to re-tune bands |
| `python generate_report.py "idea"` | write a PDF report |
| `python generate_report.py --json "idea"` | PDF plus the raw evidence JSON |
| `python generate_report.py -k 100 "idea"` | retrieve 100 comparables instead of 50 |
| `uvicorn api.main:app --reload --port 8000` | start the API |
| `cd frontend && npm run dev` | start the UI (dev) |
| `cd frontend && npm run build` | production build into `frontend/dist` |

## What was actually built

| Stage | File | Notes |
|---|---|---|
| Source adapters | `vwp/sources/*.py` | 21, one per dataset, each mapping to the common schema |
| Cleaning + merge | `vwp/etl.py` | dedup that enriches rather than discards |
| Idea understanding | `vwp/idea_analyzer.py` | keyword + taxonomy rules, deterministic |
| Taxonomy | `vwp/taxonomy.py` | ~20 industries, sub-industries, tech, customer, model |
| Embeddings | `vwp/embeddings.py` | sentence-transformers, TF-IDF+SVD fallback |
| Vector index | `vwp/index.py` | hybrid lexical + LSA scoring over the corpus |
| Statistics | `vwp/stats.py` | every number, with its own denominator |
| Scoring | `vwp/scoring.py` | transparent weighted formula |
| Report model | `vwp/report.py` | narrative from templates, numbers from stats |
| PDF | `vwp/pdf.py` | ReportLab Platypus |
| API | `api/main.py` | FastAPI, index loaded once at startup |
| Frontend | `frontend/src/` | React + Vite evidence explorer |
| Verification | `tests/verify.py` | re-derives the numbers independently |
| Contract test | `tests/test_api_contract.py` | asserts the UI's fields exist in the API |

## The knowledge base

Datasets are **not** concatenated. Each is parsed by its own adapter into
`StartupRecord` objects, then merged on a normalized name so a company appearing
in two sources ends up with the description from one and the valuation from the
other.

Result: **278,288 records** from 388,570 raw (109,122 duplicate names merged
across sources - a company in both Crunchbase and YC keeps the description from
one and the funding from the other).

| Source | Records | Contributes |
|---|---|---|
| Crunchbase Company Directory | 131,598 | descriptions + `closed_at` - the retrieval backbone |
| **Global Startup Directory** | 93,476 | **non-US coverage**, descriptions, industry taxonomy |
| Crunchbase Company Funding | 66,367 | disclosed funding totals, real outcomes |
| Kaggle Startup Directory | 37,859 | descriptions |
| Crunchbase Acquisitions | 18,968 | exit evidence with disclosed prices |
| Product Hunt Launches | 8,704 | user ratings, review counts, comment text |
| **Y Combinator (through S2025)** | 5,785 | **current cohorts**, per-company outcome status |
| **YC recent batches + long-form** | 4,968 | **F24/S25 companies**, multi-paragraph descriptions |
| Y Combinator Directory | 4,844 | curated tags, outcomes, batch year |
| **Indian funding rounds** | 3,378 | **round-level disclosed amounts**, geography |
| Clutch AI Service Companies | 3,099 | AI ecosystem breadth (agencies, flagged as such) |
| **Layoff trackers 2020-2026** | 2,971 | **distress: companies contracting** |
| **Shark Tank pitches** | 1,524 | **pitch outcomes, incl. 626 rejections** |
| Big Tech Acquisitions | 1,455 | exit prices back to 1988 |
| CB Insights Unicorn List | 1,221 | valuations, scale evidence |
| Unicorn list w/ founding years | 1,037 | founded year + total raised (enrichment) |
| Seed-DB / YC Funding Detail | 606 | round-level amounts, investors |
| Emerging Unicorn Watchlist | 392 | sub-$1B valuations |
| Largest US Venture Deals 2023 | 171 | disclosed 2023 round sizes |
| Top 100 SaaS Companies 2025 | 100 | ARR - the only revenue figures present |
| Startup Failure Post-Mortems | 47 | stated causes of death |

### What each version changed

| | v1 | v2 | v3 |
|---|---|---|---|
| Records | 44,902 | 204,327 | **278,288** |
| Disclosed funding amounts | 317 | 52,676 | **56,885** |
| Records with a usable year | 5,930 | - | **143,903** |
| Companies that shut down | ~0 | 6,117 | **6,458** |
| Acquired companies | 587 | - | **19,048** |
| Priced exits | 0 | 4,899 | **5,134** |
| User-reception records | 0 | 8,259 | **8,594** |
| Companies on record contracting | 0 | 0 | **3,013** |
| Recorded pitch outcomes | 0 | 0 | **1,464** (838 funded / 626 rejected) |
| Country populated | 19.6% | - | **47.5%** |
| Retrieval | LSA only | LSA only | **hybrid lexical + LSA** |

Excluded on purpose: the four overlapping unicorn exports and the 876k-row file,
which are duplicates of the same ~1,200 companies. Including them would have
multiplied every count in the report by their duplication factor. More CSVs is
not more signal.

**v3 excluded 20 of the 60 files in `ValWithProofDataSets`** for the same
reason, and the full triage with a rationale per file is recorded in
`config.py`. Three of the largest files there (`companies.csv`,
`big_startup_secsees_dataset.csv`, `acq.csv`) were already loaded under other
names; six more are synthetic. The one worth naming is
`indian_startup_funding_2020_2025_sample.csv`: most of its company names are
real, but its attributes are invented - it lists Housejoy, a Bangalore
home-services company, as an EdTech K12 company in Mumbai. A file that is right
about the name and wrong about everything else is more dangerous than an obvious
fake, because it survives a spot check.

### The two evidence layers added in v3

Everything in v1 and v2 was a **survivor list**. Directories list companies that
exist; funding databases list companies that raised; unicorn lists list
companies that won. v1 had 26 records with status `Dead` out of 44,902, which
meant "success rate" was computed almost entirely from companies that had not
yet had the chance to fail.

**Distress** (`distress_signal`, `layoff_count`, `layoff_year`,
`failure_reason`) is the first large record of companies *contracting*. It is
tri-state for the same reason `funding_signal` is: the trackers only list
companies that cut staff, so absence of a record means unknown, never healthy.
No distress *rate* is reported anywhere.

**Pitch outcomes** (`pitch_outcome`, `pitch_ask`) are the corpus's only real
negative examples - 626 ideas that were pitched to investors and turned down.
Every other record in the knowledge base already cleared some bar. This is also
the only labelled outcome data available if the scoring formula is ever replaced
by a trained model.

### Schema

The 13 requested fields (`startup_name`, `description`, `industry`,
`sub_industry`, `country`, `city`, `founded_year`, `funding`, `valuation`,
`investors`, `status`, `business_model`, `source`) plus five the pipeline needs:

- **`record_id`** - stable key linking a KB row to its vector.
- **`record_type`** - `startup` or `agency`. The Clutch rows are consultancies,
  not product startups, so they must not be counted as product competitors.
- **`evidence_year`** - best available year signal. The unicorn file has a
  *date joined*, not a founding date; putting that in `founded_year` would be
  wrong, so trend maths uses this field and the report says so.
- **`funding_signal`** - tri-state `True` / `False` / **unknown**. See below.
- **`is_tech_product`** - see below.

Missing values are expected and everything downstream is written to expect them.

## Three data problems that would have produced a misleading report

These are the findings that changed the design, not just the implementation.

**1. A "funding rate" is still impossible, even with Crunchbase.**
Funding databases only list companies that raised - Crunchbase's minimum is one
recorded round per company - so every source contributes positives only. Any
rate computed from them is ~100% by construction. The scoring engine uses
**absolute counts and disclosed sizes**, never a rate, and `tests/verify.py`
asserts no component reports one. What v2 *did* fix is amount coverage (317 ->
52,676) and outcome coverage, which makes survival and exit rates real.

**2. Four of the supplied datasets were synthetic and are permanently excluded.**
`startup_valuation_dataset.csv` was the dangerous one: 50,000 rows where 100% of
names match one of Faker's three company templates in an even 33/33/33 split,
and funding is uniformly distributed with a $440M median (real startup funding
is log-normal, median ~$2M). At 50k rows it would have been the single largest
source and would have fabricated every funding figure in the report. Also
excluded: `startup_failure_prediction.csv` and `startup_data.csv` (names are
literally "Startup_1", "Startup_2"), and `technical_discussions_dataset.csv`
(500 templated posts by invented users). The exclusion list and the reasoning
live in `config.py` so nobody re-adds them believing more data is better.

**3. The 42k directory contains real restaurants, not just startups.**
A restaurant-software query returns "Capitaine Pizza" and "Leena Restaurants &
Resorts" - real businesses in the right industry that are not competitors. Left
alone, they inflate every competitive count. `is_tech_product` separates
product companies (250,939) from local businesses (27,349) using product-language
signals; the report marks them `[local]` and excludes them from competitive
maths.

## The two evidence layers

v1 measured only what investors did. v2 adds what users did.

```
                     USER IDEA
                         |
          +--------------+--------------+
          v                             v
   STARTUP EVIDENCE               DEMAND EVIDENCE
   Crunchbase, YC, unicorns       Product Hunt reception
   funding, outcomes, exits       ratings, reviews, comments
   270k records                   8.7k records
          +--------------+--------------+
                         v
                  Scoring engine (7 components)
```

Demand Evidence carries 15% of the score. A launch counts as *well received*
only if it has **both** a 4.0+ rating **and** 10+ reviews - either alone is
noise, and a single five-star review is not evidence of demand.

Where Product Hunt is silent the component is held at neutral (50) rather than
scored zero, because its audience is tech-early-adopter: it covers developer and
consumer tools well and vertical B2B poorly. Silence about a restaurant
back-office tool is not evidence against that tool. Observed behaviour: a
developer-tooling idea finds 104 comparable launches, a payments API 133, and
the restaurant idea 0 - and the report says so explicitly rather than quietly
scoring it badly.

## Vague ideas are refused, not scored

Below 35% extraction confidence the report stops claiming a verdict. "socks"
retrieves 721 apparel companies and would otherwise score ~60 - a number about
the sock market, not about an idea. The band becomes *Idea Too Vague To
Validate* and the recommendation asks for detail. `tests/verify.py` asserts both
that the guard fires on one-word input and that it does not fire on a
well-specified idea.

## Retrieval

Idea text is enriched with its inferred labels before embedding, which pulls the
query toward the right neighbourhood.

### Hybrid scoring, added in v3

Similarity is **0.7 x exact term overlap + 0.3 x LSA cosine**
(`config.HYBRID_LEXICAL_WEIGHT`). Pure LSA at 160 dimensions was producing
confidently wrong answers, and the failure was invisible in the score.

LSA keeps broad topics and discards rare terms - but the rare terms are exactly
where an idea's novelty lives. An idea about *authenticating saffron by
near-infrared spectroscopy* had every distinguishing word projected away, so the
query collapsed to "hardware manufacturing" and matched **2,913 companies at
cosine 0.65+**. Nothing in the output revealed this: those were real companies
with high similarity scores. The report called one of the emptiest markets
imaginable one of the most crowded - the exact inverse of the truth, which is
the single most consequential thing this product outputs.

Measured direct-match counts, before and after, over six probe ideas:

| Probe idea | LSA only | Hybrid |
|---|---|---|
| taxi booking app *(should be crowded)* | 580 | **131** |
| saffron NIR sensor *(should be empty)* | 2,913 | **11** |
| construction safety SaaS | 34 | 9 |
| gig-worker credit | 73 | 7 |
| marine-biologist marketplace | 134 | 7 |
| restaurant food waste | 2 | 6 |

The ordering is the point. The absolute values are what `SIM_BANDS` is set from.

Two further details, both of which matter:

- The lexical half scores against the **user's raw words** while the semantic
  half scores against the **enriched text**. Feeding inferred labels to the
  lexical half generated phantom exact matches against thousands of companies
  the user never mentioned - evidence manufactured by our own classifier.
- `StartupIndex.lexical_coverage` reports what share of the idea's words the
  index has ever seen. Below 70% the report says so, and the retrieval-driven
  score components are pulled toward neutral in proportion.

**Similarity bands are absolute thresholds, not percentiles.** A percentile
threshold would force the "direct competitor" count to be a near-constant
artifact of corpus size, so a crowded market and an empty one would report the
same number. Density is also measured across the **whole corpus**, not the
retrieved page: `high_similarity` can never exceed `top_k`, so using it to
measure crowding would report the same ceiling for every busy market.

Bands are calibrated per backend in `config.py` and **must be re-tuned** if you
change backend or add datasets:

```bash
python run_pipeline.py --calibrate "your idea here"
```

### On the embedding backend

`sentence-transformers/all-MiniLM-L6-v2` is the primary path. If it is not
installed the pipeline falls back to TF-IDF + SVD(256) and says so in the
report. The fallback is genuinely weaker: it matches term co-occurrence, so it
will not know "demand forecasting" relates to "inventory optimization" unless
the corpus says so. Install sentence-transformers and rebuild for real
semantics. Both backends L2-normalize, so cosine is a dot product and nothing
downstream changes.

## Scoring

| Component | Weight | Driven by |
|---|---|---|
| Market Evidence | 20% | corpus-wide comparable count + closeness of best match |
| **Demand Evidence** | **15%** | **well-received comparable launches + engagement volume** |
| Funding Evidence | 17% | confirmed-funded count + median disclosed size |
| Startup Activity | 15% | comparable volume, quality-adjusted, + recency |
| Industry Growth | 13% | last 5 years vs the 5 before, on dated comparables |
| Success Evidence | 10% | exits, priced acquisitions and $1B+ outcomes |
| Competitive Gap | 10% | direct comparable density, non-monotonic |

A transparent formula, not a learned model: with no labelled outcome data a
trained model would fit noise while making the result impossible to explain to
the founder acting on it. Two deliberate choices:

- **Competition is non-monotonic.** Zero comparables scores *below* neutral, not
  high. An empty field usually means the market is absent or retrieval failed -
  it is not a moat. The sweet spot is validated but unconsolidated.
- **Unknown is not zero.** Thinly evidenced components are shrunk toward the
  neutral midpoint (50) rather than scored 0, so missing data never reads as bad
  news. Each component reports its own confidence, and the report shows overall
  evidence confidence separately from the score.
- **Thresholds are densities, not counts.** Every "how many comparables"
  threshold is expressed per 100k records. The corpus went from 45k to 278k in
  one step; absolute thresholds would have silently broken and every market
  would have looked crowded.

Observed behaviour: 80.7 for developer tooling, 69.3 for the restaurant idea,
67.1 for a payments API, 64.1 for a consumer notes app - and "socks" is refused
rather than scored.

## What this does not measure

**A high score means "this space is real and active". It never means "customers
will buy this."** The knowledge base describes startups, funding and outcomes -
it contains no signal about customer pain or willingness to pay, which is the
risk that kills most ideas at this stage. An absurd idea in a well-funded
category ("blockchain social network for competitive ferret grooming") scores
76, because the *space* has evidence even though the niche is nonsense. That is
the documented limit of a startup-evidence-only layer, and it is why the second
evidence layer matters:

```
                     USER IDEA
                         |
          +--------------+--------------+
          v                             v
   STARTUP EVIDENCE               CUSTOMER EVIDENCE
   (built - Kaggle data)          (not built - Reddit, reviews,
   funding, competition,           support forums, pain points)
   outcomes, geography
          +--------------+--------------+
                         v
                  Scoring engine
```

Coverage is also skewed toward Y Combinator, the US, and companies that raised.
Companies that never raised and non-US markets are under-represented, and the
report says this on every run.

## Next steps

1. Add the customer-evidence layer. It is the single biggest accuracy gain
   available and no amount of extra startup CSVs substitutes for it.
2. Install sentence-transformers and re-calibrate the bands.
3. Move the knowledge base to Postgres/Supabase with pgvector once it outgrows
   a CSV; `vwp/index.py` already isolates the search interface.
4. Add report history. The API keeps the last 40 reports in memory, so a
   refresh loses them; SQLite or Supabase would make them permanent.
5. Replace the hand-set weights in `config.py` with fitted ones once you have
   real outcome data. Not before.

## API

| Endpoint | Returns |
|---|---|
| `GET /api/health` | index status, record count, active embedding backend |
| `GET /api/examples` | sample ideas for the UI |
| `POST /api/validate` | `{idea, top_k}` -> full evidence payload + `report_id` |
| `GET /api/report/{id}.pdf` | the PDF, rendered on demand |

Interactive docs at <http://localhost:8000/docs>.

Two implementation notes that matter:

- **The index loads once at startup**, not per request. Loading it per request
  would turn a ~0.3s validation into a multi-second one.
- **Every float is NaN-scrubbed before serialization.** `NaN` is a valid Python
  float but not valid JSON, and `JSON.parse` rejects it outright. Missing values
  are everywhere in this dataset, so unscrubbed output would break the UI on
  most requests. The contract test asserts this.

## Frontend

React 18 + Vite, plain CSS, no component library. Structure:

```
frontend/src/
  App.jsx                     state, data fetching, layout
  api.js                      the only file that knows about the backend
  components/
    HealthBanner.jsx          index status; warns when the fallback embedding is live
    IdeaForm.jsx              idea input, examples, top-k selector
    ScorePanel.jsx            score, band, recommendation, PDF download
    ScoreBreakdown.jsx        six component bars with their rationales
    Interpretation.jsx        how the idea was parsed - check this first
    EvidenceGrid.jsx          headline metrics with their denominators
    ComparablesTable.jsx      sortable, filterable evidence table
    DemandPanel.jsx           user-reception layer, or why it is absent
    NarrativeSection.jsx      opportunity / risks / next steps / limitations
    format.js                 null-safe formatters
```

The UI is built to make the evidence auditable rather than to make the score
look authoritative: the parsed interpretation sits above the comparables so a
mis-read industry is obvious, every metric shows what it is a proportion *of*,
each score component shows its own rationale and confidence, and the
limitations panel is styled to be read rather than skipped.
