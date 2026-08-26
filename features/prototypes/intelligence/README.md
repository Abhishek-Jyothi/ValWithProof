# Prototype Intelligence Engine — architecture

Turns startup datasets into evidence-backed prototype recommendations. Training,
mining and indexing happen offline in Python. **At runtime there is no LLM, no
network, no database and no randomness** — the Node engine reads three JSON
artifacts and computes. `examples/inteltest.js` asserts that statically across
every runtime file, because the guarantee *is* the product.

```
                    OFFLINE (Python, hours)                RUNTIME (Node, ~20ms)
 ┌──────────────────────────────────────────────┐   ┌───────────────────────────┐
 │ 01 discover ─→ 02 normalize ─→ 03 extract    │   │  idea text                │
 │      │              │              │         │   │      ↓                    │
 │  registry       dedupe        signals +      │   │  Normalizer + classifier  │
 │  + classify     + schemas     co-occurrence  │   │      ↓                    │
 │                       ↓                      │   │  FeatureEngine  (req 9)   │
 │                 knowledge graph (SQLite)     │   │      ↓                    │
 │                       ↓                      │   │  SimilarityEngine (req 11)│
 │ 04 seed ────→ 05 index ──→ 3 JSON artifacts ─┼──→│      ↓                    │
 │ curated                                      │   │  12 recommenders (14-25)  │
 │ structures                                   │   │      ↓                    │
 └──────────────────────────────────────────────┘   │  bundle + coverage        │
                                                    └───────────────────────────┘
```

## The honest problem, and the design that follows from it

Requirement 8 asks the engine to learn the relationship between startups and
prototype structures. **No public dataset contains that relationship.** Across all
60 CSVs in `ValWithProofDataSets` — and across Crunchbase, YC and Kaggle generally
— there is not one record of "this product has these screens." Nobody publishes it.

So the system splits the problem at the only place the data allows:

| Layer | Question | Where the answer comes from | Honest? |
| --- | --- | --- | --- |
| Idea → industry | What kind of product is this? | Classifier trained on 75,658 labelled descriptions | Supervised |
| Idea → features | What will it need to do? | Co-occurrence mined from real tag lists | Supervised |
| Features → structure | What screens does that imply? | **Curated corpus** + deterministic rules | Curated |

The middle layer is the one people skip. `P(payments | booking, reviews)` is a
real, measurable statistic over 3,801 companies — it is not an opinion. The
bottom layer cannot be learned from public data, so it is hand-curated with strict
provenance instead of being faked.

## Requirement map

| # | Requirement | Component |
| --- | --- | --- |
| 1 | Discover datasets | `config/sources.registry.json` + `p01_discover.py` |
| 2 | Categorize datasets | `categoryTaxonomy` + signature classifier in `p01` |
| 3 | Preprocessing | `lib/common.py`, `p02_normalize.py` |
| 4 | Remove duplicates | `CompanyIndex` in `p02` — domain → exact-name → normalized |
| 5 | Normalize schemas | role-driven column mapping → `company-record.schema.json` |
| 6 | Knowledge graph | `db/schema.sql`, loaded by `p02`/`p03` |
| 7 | Extract 9 signal types | `p03_extract.py` |
| 8 | Learn startup ↔ structure | co-occurrence (`p03`) + curated corpus (`p04`) |
| 9 | Feature mapping engine | `src/intelligence/FeatureEngine.js` |
| 10 | Rule engine | existing `src/rules/` + `RULE_PACKS` in `recommenders/index.js` |
| 11 | Similarity engine | `src/intelligence/SimilarityEngine.js` |
| 12 | Recommendation engine | `src/intelligence/index.js` |
| 13 | Prototype generation | existing `src/core/PrototypeGenerator.js` |
| 14–25 | The twelve recommenders | `src/intelligence/recommenders/index.js` |

## Running it

```bash
pip install -r ml/requirements.txt

python3 intelligence/pipelines/p01_discover.py --data "/path/to/ValWithProofDataSets"
python3 intelligence/pipelines/p02_normalize.py
python3 intelligence/pipelines/p03_extract.py
python3 intelligence/pipelines/p04_seed.py
python3 intelligence/pipelines/p05_index.py

node examples/inteltest.js
```

Set `VWP_GRAPH_DB` if the repo lives on a volume that cannot host SQLite
(network shares, some CI mounts).

### What a real run produced

| Stage | Result |
| --- | --- |
| 01 discover | 58 files catalogued, 7 categories; layoff files weighted 0 and excluded from modelling |
| 02 normalize | 46,955 rows → 31,628 companies; 32.6% merged (2,705 by domain, 7,512 exact name, 5,094 normalized) |
| 03 extract | 59,151 signals over 5 observable kinds; 904 feature associations from 3,801 companies |
| 04 seed | 3 structures, 201 elements, 0 observed |
| 05 index | 3 artifacts, 115 KB total, 20 industries with priors |

Stage 02 above was run with `--limit-rows 3000` for speed. Drop the flag for the
full ~300k rows.

## The knowledge graph

Nodes are namespaced (`company:`, `feature:`, `industry:`, `structure:`, `tag:`)
and edges are typed: `HAS_FEATURE`, `IN_INDUSTRY`, `SERVES`, `RUNS_ON`,
`MONETIZES_BY`, `HAS_TAG`, `IMPLEMENTS`. Relational storage, not a graph server —
it stays queryable in plain SQL and needs no infrastructure.

Two rules the schema enforces rather than merely suggests:

- **Every fact carries provenance.** `company_mention` records which dataset row
  and which match strategy produced every merge, so dedupe is reversible and
  auditable. A row you cannot trace is a bug.
- **Observed and derived never blur.** `signal_kind.observed` marks which of the
  nine signal types are read from data (industry, businessModel, targetUser,
  monetization, platform, feature) and which are not (workflow, dashboard,
  module). The latter three are deliberately empty in `signal` — nothing in any
  dataset observes them, so writing them would be inventing evidence.

## Signal extraction (requirement 7)

| Signal | Source | Rows extracted |
| --- | --- | ---: |
| feature | tag map + text scan over 151 engine feature keys | 18,228 |
| industry | trained classifier + lexicon | 18,007 |
| targetUser | persona lexicon | 11,466 |
| platform | platform lexicon | 7,985 |
| businessModel | revenue-model lexicon | 3,465 |
| workflow / dashboard / module | — | 0, by design |

Extraction reads its vocabulary from the generator's own `feature-map.*.json`, so
extraction and generation cannot drift apart.

## What the co-occurrence miner actually learned

Support ≥ 8, lift ≥ 1.25, over companies with 2+ features:

| a → b | P(b\|a) | lift | n |
| --- | ---: | ---: | ---: |
| reminders → notifications | 0.61 | 22.6 | 30 |
| sms-alerts → chat | 0.63 | 7.6 | 54 |
| predictive-analytics → analytics-dashboard | 0.79 | 6.1 | 45 |
| file-uploads → media-gallery | 0.39 | 6.4 | 24 |
| collaboration → task-management | 0.17 | 5.4 | 19 |

These are observed regularities, not assertions. `FeatureEngine` surfaces them as
**suggestions with their evidence** — inferred features are reported in
`input.inferredFeatures` and do not drive recommendations unless the caller passes
`acceptInferred: true`. A founder who did not ask for payments should be shown why
the engine thinks they need it, not handed it silently.

## Similarity (requirement 11)

Explicit weighted sum, not a learned metric — with tens of structures there is
nothing to learn a metric from, and every component here can be shown to a user
as a reason:

```
0.55 · weighted Jaccard over features   (rare shared features count for more)
0.25 · industry match                   (partial credit for related industries)
0.10 · business model
0.10 · platform overlap
       × 0.85 if the neighbour is an archetype rather than an observed product
```

## The twelve recommenders (requirements 14–25)

All twelve share one evidence aggregator. They differ only in how they read an
element and shape its payload — twelve copies of the aggregation loop would be
twelve places for the evidence accounting to drift.

```
confidence = Σ score(neighbours having X) / Σ score(all neighbours)
priority   = core ≥ 0.60 · expected ≥ 0.28 · optional
```

An element is only recommended if one of its declared `featureKeys` is actually in
play. Rule packs then add requirements that hold by construction — a product
taking money needs a refund path whether or not a neighbour recorded one — and
mark anything both sources agree on as `evidence+rule`.

**Every recommendation carries a `why`**: which neighbours have it, which rules
fired, which features justify it. A recommendation with an empty `why` fails the
test suite rather than shipping.

## Coverage reporting

The engine reports how thin its evidence is instead of hiding it. With only
archetypes loaded, every bundle carries:

> Every neighbour is an archetype, not an observed product. Treat this bundle as a
> starting point rather than evidence.

`coverage.observedNeighbours` counts only `observed`/`documented` records.
Archetypes never count as proof.

## Adding a source

Append to `config/sources.registry.json` and re-run stage 01. No code changes:
column mapping is role-driven, so a new CSV with different column names is handled
as long as its columns *mean* the same things. Network sources declare an
`auth` env var and an `allowedLicences` list; the pipeline refuses any dataset
whose licence is not on it, and never crawls outside the registry.

## Known issues

- **Implied features are indistinguishable from stated ones upstream.** The
  generator's `Normalizer` expands business-model implications, so "a place to
  share poems" arrives carrying `payments` and `checkout`. The intelligence layer
  keeps inferred features separate; the normalizer should too.
- **`iot-monitoring` is over-extracted** across unrelated industries — an alias in
  the feature map is matching too broadly.
- **Stage 01's classifier has false positives**: one file is categorised
  `product-structure` on column names alone.
- **No fuzzy name matching in dedupe.** On 300k names it produces more false
  merges than true ones, and a wrong merge silently corrupts every downstream
  statistic. Domain and normalized-name matching only.
- **Three archetypes is not a corpus.** Retrieval works, but until observed
  records exist every bundle is correctly flagged low-evidence. This is the
  single highest-value thing to fix — see `seed/README.md`.

## Layout

```
intelligence/
├── config/sources.registry.json     vetted sources, licences, categories
├── db/schema.sql                    knowledge graph DDL
├── schemas/                         company-record, seed-structure, recommendation
├── lib/common.py                    ids, normalisation, encoding fallback, build ledger
├── pipelines/p01..p05               discover → normalize → extract → seed → index
├── seed/structures/*.json           curated ground truth
└── artifacts/                       runtime JSON (the only thing Node reads)

src/intelligence/
├── index.js                         recommendPrototype()
├── IntelligenceIndex.js             artifact loading + schema/build-id checks
├── SimilarityEngine.js              requirement 11
├── FeatureEngine.js                 requirement 9
└── recommenders/
    ├── aggregate.js                 the shared evidence algorithm
    └── index.js                     the twelve + rule packs
```
