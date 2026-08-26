# Curated structure corpus

This folder is the only ground truth for prototype structure in the entire
system. No public dataset records which screens, entities or flows a real product
has, so this is hand-curated — and the value of every recommendation the engine
makes depends on the honesty of what goes in here.

**Right now it contains 3 archetypes and 0 observed records.** Recommendations
work, but every bundle is correctly flagged low-evidence until real records exist.
Adding them is the highest-value contribution to this system.

## The one rule

`provenance` means exactly what it says:

| Value | Means | Counts as evidence? |
| --- | --- | --- |
| `observed` | A curator used the real product and recorded what is there | **Yes** |
| `documented` | Taken from the vendor's own public docs, sitemap or help centre | **Yes** |
| `archetype` | A generalised pattern, **not a claim about any real product** | No |

Never label a guess as `observed`. The validator enforces that `observed` and
`documented` records carry a checkable `evidence.url` and `capturedAt`, but it
cannot enforce honesty. If the corpus stops meaning something, so does the
product.

## Adding a record

1. Copy `structures/arch-b2b-saas.json` as a starting shape.
2. Pick a product you can actually inspect — a free tier, a public demo, a
   documented API, a published sitemap.
3. Record only what you verified. Put anything you could not check into
   `notCheckedNote`.
4. Feature keys must exist in `src/features/feature-map.*.json`. A typo silently
   removes the record from retrieval, so the validator treats unknown keys as an
   error rather than a warning.
5. Validate and load:

```bash
python3 intelligence/pipelines/p04_seed.py --strict
python3 intelligence/pipelines/p05_index.py
node examples/inteltest.js
```

## Empty array vs missing key

This distinction matters and is easy to get wrong:

- `"dashboards": []` — **confirmed absent**. You looked; there are none.
- key omitted — **not checked**. You did not look.

The engine treats these differently when computing support. Guessing here quietly
biases every recommendation.

## What the validator checks

Beyond the JSON schema:

- flow steps reference declared pages
- dashboard `widgetKeys` reference declared widgets
- `ref` entity fields name a target
- navigation groups reference declared pages
- feature keys exist in the engine's feature maps
- ids are unique across files
- `observed`/`documented` carry verifiable evidence

It is dependency-free — no `jsonschema` package needed, so contributors need
nothing installed beyond Python.

## Where to start

The corpus is most useful where it is thinnest. Coverage today:

| Industry | Records |
| --- | --- |
| marketplace | 1 archetype |
| saas | 1 archetype |
| ecommerce | 1 archetype |
| everything else | none |

Healthcare, education, fintech, food and logistics have no coverage at all, and
those are among the most common startup ideas. Two or three observed records in
each would change the quality of recommendations far more than any modelling work.

Aim for records that populate at least 6 of the 12 element types. A record with
only pages is thin enough that the validator warns about it.
