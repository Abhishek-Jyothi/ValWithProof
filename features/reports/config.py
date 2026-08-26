"""Central configuration for the ValWithProof prototype."""
import os
from pathlib import Path

# ---------------------------------------------------------------- paths
PROJECT_ROOT = Path(__file__).resolve().parent

# Where mutable state lives. Two env vars because the two directories move
# independently on a serverless host:
#
#   VWP_DATA_ROOT    the index. On Vercel the bundle is read-only and the
#                    index is ~190 MB - far too big for the 250 MB function
#                    limit - so it is downloaded to /tmp at cold start by
#                    scripts/fetch_index.py and read from there.
#   VWP_REPORT_DIR   generated PDFs. Must be writable, so /tmp as well.
#
# Unset, both resolve to the repository layout, which is what every local
# command and the Render deployment already expect.
DATA_DIR = Path(os.environ.get("VWP_DATA_ROOT",
                               PROJECT_ROOT)).resolve() / "data"
REPORT_DIR = Path(os.environ.get("VWP_REPORT_DIR", PROJECT_ROOT / "reports"))
CACHE_DIR = DATA_DIR / "cache"

# Root that contains the raw Kaggle archive folders.
RAW_ROOT = PROJECT_ROOT.parent


# ---------------------------------------------- second dataset root (v3)
# The v3 sources live in a SEPARATE folder from the archive/ dirs, because
# they were downloaded as one bundle rather than as individual Kaggle
# archives. Rather than hard-code one machine's path, resolve it: the
# env var wins, then the usual sibling locations. Sources under this root
# are declared as absolute paths in SOURCES below, and `Path(a) / Path(b)`
# returns b unchanged when b is absolute, so etl's `raw_root / rel` still
# works for both roots without a special case.
def _find_datasets_root() -> Path:
    env = os.environ.get("VWP_DATASETS_ROOT")
    candidates = ([Path(env)] if env else []) + [
        RAW_ROOT.parent / "ValWithProofDataSets" / "ValWithProofDataSets",
        RAW_ROOT.parent / "ValWithProofDataSets",
        RAW_ROOT / "ValWithProofDataSets" / "ValWithProofDataSets",
        RAW_ROOT / "ValWithProofDataSets",
    ]
    for c in candidates:
        if (c / "layoffs.csv").exists():
            return c
    # Not found: return the most likely path so the error message downstream
    # names a real location instead of failing on a None.
    return candidates[0 if not env else 0]


DATASETS_ROOT = _find_datasets_root()
_D = DATASETS_ROOT  # shorthand used in SOURCES below

# Gzipped CSV, not plain. At 204k records the plain file is 133 MB, which is
# slow over a mounted drive and wasteful on disk; gzip takes it to ~38 MB and
# pandas reads/writes it transparently from the .gz suffix. Inspect with
# `zcat data/knowledge_base.csv.gz | head`.
KB_CSV = DATA_DIR / "knowledge_base.csv.gz"
KB_JSONL = DATA_DIR / "knowledge_base.jsonl"
KB_QUALITY = DATA_DIR / "kb_quality_report.json"

# Creating these at import time is a convenience for local use. On a
# serverless host the bundle is mounted read-only, so an unguarded mkdir here
# raises OSError during `import config` - which happens before any application
# code runs, and therefore before anything can produce a useful error message.
# The directories that actually matter at runtime are created by
# scripts/fetch_index.py (the index) and by the PDF endpoint (reports), both of
# which point at /tmp and both of which can report a failure properly.
for _d in (DATA_DIR, REPORT_DIR, CACHE_DIR):
    try:
        _d.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass

# ------------------------------------------------------------- sources
# Only the 5 high-signal datasets. The four overlapping unicorn exports and
# the 876k-row exploded file are deliberately excluded: they are duplicates of
# the same ~1,200 companies and would inflate every count in the report.
SOURCES = {
    "startups_52k":  "archive (12)/startups.csv",
    "yc_companies":  "archive (2)/companies.csv",
    "yc_rich":       "archive (2)/Startups.csv",
    "unicorns":      "archive (4)/unicorn_startup_companies.csv",
    "ai_companies":  "archive (8)/AI_Companies.csv",
    # --- startup evidence, added in v2 -------------------------------------
    "crunchbase_startups":     "newdata/crunchbase_startups.csv",
    "crunchbase_companies":    "newdata/crunchbase_companies.csv",
    "crunchbase_acquisitions": "newdata/crunchbase_acquisitions.csv",
    # --- customer/demand evidence, added in v2 -----------------------------
    "producthunt":             "newdata/producthunt_posts.csv",

    # ======================= v3: ValWithProofDataSets =======================
    # A source may map to a LIST of files when one logical dataset arrived as
    # several overlapping exports; the adapter concatenates and dedups them
    # rather than each export becoming its own half-covered source.
    #
    # --- FAILURE / DISTRESS evidence, added in v3 --------------------------
    # The knowledge base could previously only see companies that started and
    # companies that won. It had 26 records with status 'Dead' out of 44,902.
    # Layoffs are the only large, dated, real record of companies contracting,
    # and they are what makes "this space is cooling" an observation rather
    # than an inference from founding dates.
    "layoffs": [
        _D / "layoffs.csv",                 # 4,523 events, through Jul 2026
        _D / "layoffs_data.csv",            # 3,642 events
        _D / "Cleaned_tech_layoffs.csv",    # 1,745, with before/after headcount
        _D / "tech_layoffs.csv",            # 489
    ],
    "startup_failures": _D / "Startup Failure (Finance and Insurance).csv",

    # --- PITCH OUTCOME evidence, added in v3 -------------------------------
    # The closest thing in the corpus to the question the product actually
    # asks. Every other source describes a company that already exists; Shark
    # Tank records an IDEA, described in a sentence, and whether an investor
    # in the room put money behind it. ~2,400 idea/verdict pairs.
    "shark_tank": [
        _D / "shark_tank_pitches.csv",      # 1,271, ask/valuation/deal terms
        _D / "Sharktankpitchesdeals.csv",   # 706, description + deal status
        _D / "shark_tank.csv",              # 495, US, with valuations
        _D / "dataset.csv",                 # 117, Shark Tank India
    ],

    # --- COVERAGE: global startup directory, added in v3 -------------------
    # 95,737 real companies with written descriptions and a consistent
    # industry taxonomy. Skews non-US, which is the corpus's weakest axis
    # (country was populated for 19.6% of v1 records).
    "world_startups": _D / "World_startups.csv/World_startups.csv",

    # --- COVERAGE: recency. YC batches through Summer 2025 -----------------
    "yc_2025": _D / "yc_startups_dataset.csv",          # 5,785, batch + status
    "yc_recent": [
        _D / "Y_Combinator_2025.csv",                   # 629, F25/S25
        _D / "yc_f2024.csv",                            # 95, F24
        _D / "yc_summer_2025_startups.xlsx",            # 134, S25
        _D / "startups.csv",                            # 4,342, long-form text
    ],

    # --- FUNDING AMOUNTS + geography, added in v3 --------------------------
    # v1/v2 had a disclosed amount for 317 of 44,902 records (0.7%). These are
    # round-level records where the amount IS the point, and they are the
    # single biggest fix available to that number.
    "india_funding": [
        _D / "startup_funding.csv",                     # 3,044 rounds
        _D / "startup_cleaned.csv",                     # 2,822 rounds
        _D / "Indian Startup.csv",                      # 1,209, with sector text
        _D / "Listofstartups.csv",                      # 241, incubator-backed
        _D / "Jan_2015.csv", _D / "Feb_2015.csv", _D / "Mar_2015.csv",
        _D / "Apr_2015.csv", _D / "May_2015.csv", _D / "Jun_2015.csv",
        _D / "Jul_2015.csv", _D / "Aug_2015.csv", _D / "Sep_2015.csv",
        _D / "Oct_2015.csv", _D / "Nov_2015.csv", _D / "Dec_2015.csv",
    ],

    # --- SCALE / OUTCOME enrichment, added in v3 ---------------------------
    "saas_top100":      _D / "top_100_saas_companies_2025.csv",   # ARR, rare
    "emerging_unicorns": _D / "emergingunicorn_companies.csv",     # 392
    "mega_deals_2023":  _D / "Largest US Venture Funding Deals Of 2023.csv",
    "bigtech_acquisitions": _D / "acquisitions_update_2021.csv",   # 1,455
    "unicorn_enrich":   _D / "Unicorn_Companies (1).csv",  # founded yr + raised
}

# Datasets deliberately EXCLUDED after profiling. Recorded here so nobody
# re-adds them believing more data is automatically better.
#
#   startup_valuation_dataset.csv (50,000 rows) - SYNTHETIC. Every name matches
#     one of Faker's three company templates in an even 33/33/33 split, and
#     funding is uniformly distributed with a $440M median (real startup
#     funding is log-normal, median ~$2M). At 50k rows it would have been the
#     single largest source and would have fabricated every funding figure.
#   startup_failure_prediction.csv / startup_data.csv - SYNTHETIC, names are
#     literally "Startup_1", "Startup_2", ...
#   technical_discussions_dataset.csv - SYNTHETIC, 500 templated posts by
#     invented users ("claude_cara", "jenkins_jen").
#   comments.csv (410 MB) - real, but 100% r/worldnews. No startup relevance.
#   archive/reddit_database.csv (325 MB) - real, but only 8 subreddits, all
#     ML/data-science. Would only ever fire for ML ideas.
#   Global-Unicorn / unicorn / Unicorn_Companies / List of 700 Unicorn -
#     duplicates of the unicorn list already loaded.
#
# --- additionally excluded from ValWithProofDataSets (v3 triage) ------------
# Excluded as ALREADY LOADED under another name - adding them would double
# every count they touch:
#   big_startup_secsees_dataset.csv (66,368 rows) == newdata/crunchbase_startups
#   investments_VC.csv (54,294)      - same Crunchbase 2015 snapshot, wider
#   companies.csv (196,553)          - subset of newdata/crunchbase_companies
#   acq.csv (18,968)                 == newdata/crunchbase_acquisitions
#   acquisitions.csv (9,562)         - same Crunchbase acquisitions, id-only
#   Startups1.csv                    == archive (5)/Startups1.csv
#   World_Wide_Unicorn_Startups.csv  == archive (7)/, already excluded as dup
#
# Excluded as SYNTHETIC (confirmed by inspection, see the v1 notes above):
#   startup_valuation_dataset.csv (50,000), startup_failure_prediction.csv
#   (5,000), startup data.csv / startup_data.csv (923 / 500 - names are
#   literally 'Startup_1'), ai_startup_funding.csv (60 rows, double-quoted
#   single-column export of invented AI companies).
#
# Excluded as NOT COMPANY RECORDS - no startup name to attach evidence to,
# so nothing to embed or retrieve:
#   50_Startups.csv        - a 50-row regression teaching set (R&D spend vs
#                            profit). No company names at all.
#   abc.csv (790)          - industry/city/amount with the name column dropped.
#   badges.csv (2,641)     - YC badge flags keyed by numeric id only.
#   career_skills_transition_matrix.csv (12) - job-role reskilling table.
#   uniorn_companies.csv   - unreadable (cp1252-mangled), and a unicorn dup.
#
#   indian_startup_funding_2020_2025_sample.csv (1,100) - SYNTHETIC, and the
#     most convincing of the fakes, which is why it is called out separately.
#     It was staged and loaded before inspection caught it. Most names are
#     real (Groww, Udaan, Ola, Rapido), but 50 follow the generator pattern
#     <Word>_<number> drawn from a small vocabulary - NextSense_10,
#     CloudSolutions_576, HealthAnalytics_1095 - and the ATTRIBUTES are
#     invented even on the real names: row 1 lists Housejoy, a Bangalore
#     home-services company, as an EdTech K12 company in Mumbai. A file that
#     is right about the name and wrong about everything else is worse than
#     an obvious fake, because it survives a spot check of the name column.
#     'sample' in the filename is the tell.
#
# Excluded as REDUNDANT AND TINY:
#   startups_funding_dataset_2024_2025.csv (25 rows, all mega-caps already in
#   the unicorn and mega-deal sources).
#
# Kept as AGGREGATE-ONLY, not as knowledge-base records:
#   indian_startups_by_state.csv (7,091) - state x year x industry counts with
#   no company names. Loaded by vwp/stats.py as a formation-rate reference,
#   never embedded, because a row is a tally and not a company.
EXCLUDED_SOURCES_NOTE = "see comment above"
INDIA_FORMATION_STATS = _D / "indian_startups_by_state.csv"
YC_INDUSTRIES = "archive (2)/industries.csv"
YC_TAGS = "archive (2)/tags.csv"
YC_REGIONS = "archive (2)/regions.csv"

# ---------------------------------------------------------- embeddings
ST_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
# Sized for a 204k-record corpus on a constrained disk.
#   dim 160  -> vectors.npy ~65 MB at float16 (256 dims would be 104 MB)
#   max 40k features -> backend.pkl ~26 MB (the SVD component matrix is
#                       dim x vocab, so vocabulary size drives the cache size)
# If you have disk headroom, 256 dims / 80k features retrieves noticeably
# better on a corpus this size - raise these and rebuild.
FALLBACK_SVD_DIM = 160
FALLBACK_SVD_ITER = 3
FALLBACK_MAX_FEATURES = 40_000
MAX_TEXT_CHARS = 1200

# Similarity bands. Cosine scales differ per backend, so each backend gets its
# own thresholds.
#
# These are ABSOLUTE thresholds on purpose. A percentile threshold (e.g. "top
# 0.05% of the corpus") would force the number of "direct competitors" to be a
# near-constant artifact of corpus size rather than a property of the idea, so
# a crowded space and an empty one would report the same count.
#
# The tfidf-svd values were calibrated against the observed retrieval
# distribution on this corpus (best match ~0.66, 99.9th corpus percentile
# ~0.47). RE-CALIBRATE THESE if you change backend or add datasets - run
# `python run_pipeline.py --calibrate "<your idea>"` to see the distribution.
SIM_BANDS = {
    "sentence-transformers": {"high": 0.55, "medium": 0.40},
    # Re-calibrated for the 278k v3 corpus AND for hybrid retrieval, which
    # shifts the whole cosine scale down (see HYBRID_LEXICAL_WEIGHT). Measured
    # direct-match counts at high=0.35 across six probe ideas:
    #
    #   taxi booking app        131   deliberately generic, should be crowded
    #   saffron NIR sensor       11
    #   construction safety       9
    #   gig-worker credit         7
    #   marine-biologist mktpl    7
    #   restaurant food waste     6
    #
    # Under the previous pure-LSA scoring the same probes gave 580, 2,913,
    # 34, 73, 134 and 2 - i.e. the single most novel idea in the set came back
    # as by far the most crowded market. The ordering above is the point of
    # the change; the absolute values are what these bands are set from.
    "tfidf-svd":             {"high": 0.35, "medium": 0.25},
}

# ------------------------------------------------------------ retrieval mix
# Share of the similarity score taken from exact term overlap (TF-IDF cosine)
# rather than from the SVD/LSA space.
#
# LSA at 160 dimensions keeps broad topics and discards rare terms entirely.
# That is fine for recall and catastrophic for precision on a specific idea:
# every word that carries the actual novelty - "saffron", "spectroscopy",
# "aquarium" - is exactly the kind of low-frequency term the projection throws
# away, so the query collapses onto its generic category and returns thousands
# of unrelated companies at cosine 0.95+. The lexical term restores the
# evidence that those companies do NOT in fact mention saffron.
#
# 0.7 was chosen by sweeping 0.5-0.8 against the probe ideas above. Below 0.6
# the LSA term still dominates and the niche/crowded ordering stays inverted;
# above 0.8 retrieval becomes near-keyword-only and loses genuine synonyms.
#
# RE-CALIBRATE SIM_BANDS if this is changed - the two move together.
HYBRID_LEXICAL_WEIGHT = 0.7

TOP_K = 50
# Wider pool used ONLY for funding/valuation aggregates. Disclosed amounts
# covered just 317 of ~45k records in v1 (56,885 of 278,288 after the v3
# funding-round sources), so the top 50 rarely contain enough of
# them; the wider pool trades precision for a usable denominator and is
# labelled as such everywhere it appears.
WIDE_K = 400

# ------------------------------------------------------------- scoring
# Two evidence layers now feed the score. Demand evidence takes 15 points,
# drawn down from market/funding/activity, because "did users react to
# comparable products" is a more direct signal of a real market than "did
# investors fund comparable companies" - and it was the layer the v1 score was
# blind to.
SCORE_WEIGHTS = {
    "market_evidence":  0.20,
    "demand_evidence":  0.15,
    "funding_evidence": 0.17,
    "startup_activity": 0.15,
    "industry_growth":  0.13,
    "success_evidence": 0.10,
    "competitive_gap":  0.10,
}

SCORE_BANDS = [
    (80, "Strong Potential",   "PROCEED TO CUSTOMER VALIDATION"),
    (65, "Promising",          "PROCEED WITH A NARROWER WEDGE"),
    (50, "Mixed Evidence",     "RUN CUSTOMER DISCOVERY BEFORE BUILDING"),
    (35, "Weak Evidence",      "RESHAPE THE IDEA OR THE TARGET SEGMENT"),
    (0,  "Insufficient Evidence", "DO NOT BUILD YET - EVIDENCE IS TOO THIN"),
]
