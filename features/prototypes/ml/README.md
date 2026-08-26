# Training the industry classifier

Turns the ValWithProof startup datasets into a JSON model the engine loads at
startup. Training happens offline in Python; **inference is plain JavaScript**, so
production keeps the engine's contract: no network, no LLM, no Python, no
dependencies.

```bash
pip install -r ml/requirements.txt

python3 ml/build_corpus.py --data "/path/to/ValWithProofDataSets"
python3 ml/train.py
npm run test:model        # asserts JS inference matches scikit-learn
```

## What the datasets could and could not give us

The folder holds 60 CSVs, 244 MB. **None of them contain a prototype.** They are
funding rounds, valuations, unicorn lists, layoffs, Shark Tank deals and company
directories. There are no (idea → screens) pairs anywhere, so no model here can be
trained to *generate* a prototype. That part of the engine stays rule-based.

What they do hold is company descriptions paired with the dataset's own category
taxonomy. Nine files carry both; the other 51 have no prose to learn from and are
ignored.

| Source | Rows read | Kept |
| --- | ---: | ---: |
| `companies.csv` (Crunchbase) | 196,553 | 66,741 |
| `yc_startups_dataset.csv` | 5,785 | 3,528 |
| `startups.csv` (YC) | 4,342 | 3,638 |
| `Indian Startup.csv` | 1,209 | 915 |
| `shark_tank_pitches.csv` | 1,271 | 612 |
| `shark_tank.csv` | 495 | 287 |
| `Startups1.csv` | 300 | 239 |
| `Y_Combinator_2025.csv` | 629 | 215 |
| `yc_f2024.csv` | 95 | 58 |
| **after dedupe** | | **75,658** |

## Labels come from the label column, never the text

`label_map.py` maps each dataset's taxonomy onto the 20 industries in
`src/normalize/lexicon.json`. Descriptions are the model's *input*, so deriving
labels from them would be circular and the accuracy figure would be worthless.

Labels resolve through specificity tiers — a vertical beats a product shape beats
a generic delivery model, because the vertical is what selects a useful template:

| Tier | Classes | Example |
| --- | --- | --- |
| 1 vertical | healthcare, fintech, education, food, legal, … | `"Fintech, AI"` → fintech |
| 2 product shape | marketplace, ondemand, booking, socialnetwork | `"E-Commerce, Marketplace"` → marketplace |
| 3 generic | ecommerce, saas, aitool | `"Software"` → saas |

A tie *within* a tier (`"Fintech, Healthcare"`) is genuinely ambiguous and the row
is dropped. Roughly 40% of rows are discarded this way — label purity is worth
more than volume.

## Model

TF-IDF (1–2 grams, sublinear, L2) into multinomial logistic regression with
balanced class weights. Deliberately not a transformer: a linear model exports to
JSON that JavaScript can score exactly, whereas a fine-tuned BERT would need a
Python process in production and break the engine's guarantees for a few points of
macro-F1.

Training runs in two passes. Pass 1 fits a wide 25k vocabulary and ranks features
by the weight the classifier put on them. Pass 2 refits on only the surviving
9,000 features, so the exported vocabulary *is* the model's vocabulary and the L2
norm computed in JS matches scikit-learn exactly rather than approximately.

### Held-out results (15,132 rows, 16 classes)

| | accuracy | macro-F1 |
| --- | ---: | ---: |
| Lexicon keyword match (what `Normalizer.js` did before) | 0.252 | 0.298 |
| **Trained classifier** | **0.675** | **0.564** |

The baseline matters more than the headline: the old keyword scan found no match
at all on **41%** of texts. Strongest classes are healthcare (F1 0.79), legal
(0.76), saas (0.74), gaming (0.72). Weakest is agriculture (0.23) — only 76
training examples survived labelling.

### Confidence is calibrated, and the threshold comes from data

| min confidence | covers | accuracy on covered |
| ---: | ---: | ---: |
| 0.30 | 94.5% | 70.0% |
| 0.50 | 75.9% | 75.8% |
| **0.70** | **55.7%** | **82.1%** |
| 0.90 | 31.8% | 87.5% |

`train.py` picks the lowest threshold clearing 80% precision and writes it into
the model as `threshold`. Nothing is hand-tuned.

## How the engine uses it

`Normalizer.js` resolves industry through an escalation ladder, most trustworthy
evidence first:

1. **declared** — the caller named an industry; the model never overrules a human
2. **lexicon** — keyword hit on an industry the model *cannot* predict
3. **model** — classifier at or above its calibrated threshold
4. **lexicon** — any keyword hit
5. **model** — low-confidence guess, still better than returning nothing
6. **unknown** — no evidence; template scoring decides downstream

Step 2 exists because four engine industries — **marketplace, ondemand, booking,
aitool** — appear nowhere in any dataset's taxonomy. The model has no output
neuron for them, so a confident-looking score there would be meaningless. Those
stay with the lexicon permanently, and the model declares them in
`uncoveredIndustries`.

Every generated spec records which rule fired in `meta.industryDecidedBy`, with
the classifier's full top-3 in `meta.industryModel` — visible in the app's Proof
tab. An industry call you can audit is the point.

## Files

```
ml/
├── label_map.py        dataset taxonomy -> 20 engine industries, tiered
├── build_corpus.py     9 CSVs -> ml/data/corpus.csv
├── train.py            corpus -> model JSON + metrics + parity fixtures
└── data/
    ├── corpus.csv          75,658 labelled rows
    ├── features.json       cached pass-1 selection (delete to re-select)
    ├── metrics.json        held-out scores, per class, confidence sweep
    └── parity-cases.json   fixtures replayed by examples/modeltest.js

src/normalize/
├── IndustryModel.js               zero-dependency inference
└── model/industry-model.json      1.2 MB artifact (vocab, idf, coefficients)
```

## Retraining

`train.py` caches its feature selection. After changing the corpus:

```bash
rm ml/data/features.json
python3 ml/train.py
npm run test:model
```

`SEED` is fixed, so the same corpus always produces the same model.

## Honest limitations

- **75% of the data is unusable for this.** Funding, valuation and layoff files
  have no text; they are untouched.
- **Domain shift.** Training text is company marketing prose; user input is a
  one-line idea. The model is measurably worse on short input than the 67.5%
  suggests — which is exactly why the lexicon stays in the loop and why the
  threshold is 0.70 rather than 0.50.
- **`saas` is 42% of the corpus.** Balanced class weights compensate, but recall
  on saas (0.64) is lower than its precision (0.89): it over-predicts elsewhere.
- **Four industries have no coverage at all** and can never be model-decided.
- **Accuracy is flattered** by descriptions that name their own industry
  ("a fintech platform for…"). Real user ideas rarely do.
