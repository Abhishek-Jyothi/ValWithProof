#!/usr/bin/env python3
"""Independent verification of the pipeline.

The point of this file is to re-derive the report's headline numbers WITHOUT
using stats.py, straight from the knowledge-base CSV and the vector file. If
stats.py has a bug, these checks disagree with it. Checks that merely call the
same function twice would prove nothing.

    python tests/verify.py
"""
from __future__ import annotations
import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import config
from vwp.index import StartupIndex
from vwp.pipeline import ValidationPipeline
from vwp import parsers

PASS, FAIL = "PASS", "FAIL"
results = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((PASS if ok else FAIL, name, detail))
    print(f"  [{PASS if ok else FAIL}] {name}" + (f" - {detail}" if detail else ""))


# ============================================================ 1. parsers
def test_parsers():
    print("\n1. Parser unit tests")
    cases = [
        ("$3,000,000", 1.0, 3_000_000),
        ("$225", 1e9, 225_000_000_000),
        ("$2.4M", 1.0, 2_400_000),
        ("$5,000+", 1.0, 5_000),
        ("undisclosed amount", 1.0, None),
        ("", 1.0, None),
    ]
    for raw, unit, want in cases:
        got = parsers.parse_money(raw, unit)
        check(f"parse_money({raw!r})", got == want, f"got {got}, want {want}")

    check("parse_money_list sums disclosed rounds only",
          parsers.parse_money_list("$2800000, $2100000, undisclosed amount") == 4_900_000)
    check("parse_money_list returns None when nothing disclosed",
          parsers.parse_money_list("undisclosed amount") is None)
    check("YC batch S05 -> 2005", parsers.parse_yc_batch_year("S05") == 2005)
    check("YC batch W21 -> 2021", parsers.parse_yc_batch_year("W21") == 2021)
    check("US state suffix implies country",
          parsers.parse_location("Los Altos, CA") == ("Los Altos", "United States"))
    check("employee band midpoint",
          parsers.parse_employee_band("50 - 249") == 149)


# ==================================================== 2. taxonomy traps
def test_taxonomy():
    print("\n2. Taxonomy false-positive traps")
    from vwp.taxonomy import (detect_customers, detect_technologies,
                              classify_industry, has_product_signal)
    check("'career' does not stem into healthcare 'care'",
          "Healthcare Providers" not in detect_customers("career advice for people"))
    check("'air'/'aim' do not trigger the AI keyword",
          detect_technologies("the air is clear and we aim high") == [])
    check("plural 'restaurants' matches 'restaurant'",
          "Restaurants & Food Service" in
          detect_customers("software for restaurants"))
    check("stemmed keyword matches 'sustainability'",
          classify_industry("carbon and sustainability reporting")[0]
          == "Climate & Sustainability")
    check("a real restaurant is not a product company",
          has_product_signal("Fast Food Franchise Restaurants") is False)
    check("a restaurant SaaS is a product company",
          has_product_signal("Winnow provides systems that help restaurants") is True)


# ================================== 3. re-derive stats from raw sources
def test_stats_independently(pipe: ValidationPipeline, idea: str):
    print("\n3. Re-derive report numbers from the raw CSV and vectors")
    model = pipe.validate(idea)
    st = model.stats
    ix = pipe.index

    # StartupIndex._kb_path() picks the serve-only knowledge base when it
    # exists, which is the same table minus text_blob. Reading whichever file
    # the index itself read is what keeps the row alignment below meaningful.
    kb = pd.read_csv(StartupIndex._kb_path(), low_memory=False)
    if "text_blob" in kb.columns:
        kb = kb[kb["text_blob"].notna()]
    kb = kb.reset_index(drop=True)

    # -- recompute similarity from scratch
    #
    # Rebuilt here from the stored artifacts rather than by calling the
    # index's own scoring method, so this stays an independent check on the
    # numbers rather than a restatement of them. It has to mirror the hybrid
    # exactly: the semantic half runs on the ENRICHED search text and the
    # lexical half on the user's RAW idea (see StartupIndex._similarities).
    vecs = np.load(config.CACHE_DIR / "vectors.npy").astype(np.float32)
    sims = vecs @ ix.backend.encode([model.idea.search_text])[0]

    if ix.slim:
        # Slim serving path. The lexical half is rebuilt here from the raw CSC
        # arrays with an explicit column loop, NOT by calling
        # LexicalMatrix.score - otherwise this stops being an independent check
        # and becomes a restatement of the thing it is checking.
        L = ix.lexical
        qi, qv = ix.backend.tfidf.transform_one(model.idea.raw_idea)
        lex = np.zeros(L.shape[0], dtype=np.float64)
        for col, weight in zip(qi.tolist(), qv.tolist()):
            start, end = int(L.indptr[col]), int(L.indptr[col + 1])
            for row, value in zip(L.indices[start:end].tolist(),
                                  L.data[start:end].tolist()):
                lex[row] += weight * value
        w = config.HYBRID_LEXICAL_WEIGHT
        sims = w * lex.astype(np.float32) + (1.0 - w) * sims
    elif (config.CACHE_DIR / "lexical.npz").exists():
        import scipy.sparse as sp
        from sklearn.preprocessing import normalize
        L = sp.load_npz(config.CACHE_DIR / "lexical.npz")
        qs = normalize(ix.backend.vectorizer.transform([model.idea.raw_idea]))
        lex = np.asarray((L @ qs.T).todense()).ravel()
        w = config.HYBRID_LEXICAL_WEIGHT
        sims = w * lex + (1.0 - w) * sims
    bands = ix.bands()

    want_cmp = int((sims >= bands["medium"]).sum())
    want_dir = int((sims >= bands["high"]).sum())
    check("corpus_comparables matches a from-scratch cosine sweep",
          st.corpus_comparables == want_cmp,
          f"report {st.corpus_comparables} vs recomputed {want_cmp}")
    check("corpus_direct matches a from-scratch cosine sweep",
          st.corpus_direct == want_dir,
          f"report {st.corpus_direct} vs recomputed {want_dir}")
    check("top_similarity equals the max cosine",
          abs(st.top_similarity - float(sims.max())) < 1e-4,
          f"{st.top_similarity:.5f} vs {float(sims.max()):.5f}")

    # -- the comparables shown must be the true top-k by cosine
    top_idx = np.argsort(-sims)[:len(model.comparables)]
    want_names = kb.iloc[top_idx]["record_id"].tolist()
    got_names = model.comparables["record_id"].tolist()
    check("comparables table is exactly the top-k by cosine",
          want_names == got_names)

    # -- funding aggregates, recomputed over the same wide pool
    wide_idx = np.argsort(-sims)[:config.WIDE_K]
    pool = kb.iloc[wide_idx]
    amounts = pd.to_numeric(pool["funding"], errors="coerce").dropna()
    amounts = amounts[amounts > 0]
    check("disclosed_amount_count matches the wide pool",
          st.disclosed_amount_count == len(amounts),
          f"report {st.disclosed_amount_count} vs recomputed {len(amounts)}")
    if len(amounts):
        check("median_funding matches the wide pool",
              abs(st.median_funding - float(amounts.median())) < 1,
              f"{st.median_funding} vs {float(amounts.median())}")
    want_funded = int((pool["funding_signal"] == True).sum())
    check("funded_count matches the wide pool",
          st.funded_count == want_funded,
          f"report {st.funded_count} vs recomputed {want_funded}")

    # -- every figure must trace to a real row, not be invented
    if st.unicorn_count:
        vals = pd.to_numeric(pool["valuation"], errors="coerce").dropna()
        check("unicorn_count equals rows with valuation >= $1B",
              st.unicorn_count == int((vals >= 1e9).sum()))

    # -- denominators must never exceed their populations
    check("funded_count <= funding pool size",
          st.funded_count <= st.funding_pool_size)
    check("similarity bands partition the retrieved set",
          st.high_similarity + st.medium_similarity + st.low_similarity
          == st.total_retrieved)
    check("tech + non-product <= retrieved",
          st.tech_products + st.non_product_local <= st.total_retrieved)
    check("known outcomes decompose exactly",
          st.active_count + st.acquired_count + st.public_count + st.dead_count
          == st.known_status)

    # -- demand layer, recomputed from the same wide pool
    ph = pool[pool["record_type"] == "product_launch"]
    check("demand_products matches product launches in the pool",
          st.demand_products == len(ph),
          f"report {st.demand_products} vs recomputed {len(ph)}")
    if len(ph):
        rt = pd.to_numeric(ph["demand_rating"], errors="coerce").fillna(0)
        rv = pd.to_numeric(ph["demand_reviews"], errors="coerce").fillna(0)
        want = int(((rt >= 4.0) & (rv >= 10)).sum())
        check("demand_well_received requires BOTH rating and review count",
              st.demand_well_received == want,
              f"report {st.demand_well_received} vs recomputed {want}")
        check("demand_total_reviews matches the pool",
              st.demand_total_reviews == int(rv.sum()))
    check("demand counts never exceed the pool",
          st.demand_well_received <= st.demand_products <= st.funding_pool_size)
    return model


# ================================================ 4. scoring arithmetic
def test_scoring(model):
    print("\n4. Scoring arithmetic")
    sc = model.score
    total = sum(c.score * c.weight for c in sc.components)
    check("total equals the weighted sum of components",
          abs(sc.total - total) < 0.05, f"{sc.total} vs {total:.4f}")
    check("weights sum to 1.0",
          abs(sum(c.weight for c in sc.components) - 1.0) < 1e-9)
    check("every component is within 0-100",
          all(0 <= c.score <= 100 for c in sc.components))
    check("every component is within 0-1 confidence",
          all(0 <= c.confidence <= 1 for c in sc.components))
    check("band matches the configured thresholds",
          any(sc.total >= t and sc.band == lbl
              for t, lbl, _ in config.SCORE_BANDS))
    check("demand evidence is a scored component",
          any(c.key == "demand_evidence" for c in sc.components))
    check("no component reports a funding rate",
          not any("rate" in c.rationale.lower() and "funding" in c.label.lower()
                  for c in sc.components),
          "funding rate is ~100% by construction in these datasets")


# ============================================= 5. score discrimination
def test_discrimination(pipe: ValidationPipeline):
    """Scores must separate genuinely different markets.

    Only PARSEABLE ideas are compared here. A one-word input is gated by the
    vague-idea guard (tested separately) rather than by scoring low, so
    comparing its raw number would assert the wrong mechanism - the score of an
    idea we did not understand is not a claim about that idea.
    """
    print("\n5. Score discrimination across parseable ideas")
    cases = {
        "restaurant food waste AI": (
            "AI platform that helps small restaurants predict food demand "
            "and reduce food waste."),
        "payments API": "Payments infrastructure API for online marketplaces",
        "developer tooling": ("A developer tool that turns API documentation "
                              "into runnable test suites"),
        "consumer notes app": ("A minimalist note taking app for students "
                               "with offline sync"),
    }
    scores, demand = {}, {}
    for label, idea in cases.items():
        m = pipe.validate(idea)
        scores[label] = m.score.total
        demand[label] = m.stats.demand_products
        check(f"'{label}' parses cleanly", not m.score.idea_too_vague,
              f"score {m.score.total}, idea conf {m.idea.confidence}")
        print(f"       {label:<26} {m.score.total:5.1f}  "
              f"cmp={m.stats.corpus_comparables:>4} "
              f"direct={m.stats.corpus_direct:>4} "
              f"launches={m.stats.demand_products:>4}")

    spread = max(scores.values()) - min(scores.values())
    check("scores spread meaningfully across markets", spread >= 10,
          f"spread {spread:.1f} points")
    # This used to assert 60 <= restaurant-food-waste <= 90. That range was
    # calibrated against pure-LSA retrieval, which returned roughly ten times
    # as many "comparables" for any idea because the 160-dimension projection
    # matched on broad topic alone. Hybrid retrieval (config.HYBRID_LEXICAL_
    # WEIGHT) returns far fewer and far tighter matches, so the same idea now
    # scores 52.8 - not because the system became pessimistic, but because it
    # stopped counting loosely-related companies as comparables.
    #
    # Asserting a range for one hand-picked idea was always brittle. What
    # actually needs guarding is that the scale is USED: that ideas spread
    # out, that a well-evidenced market clearly outscores a thin one, and that
    # nothing is pinned at a default. Those are checked instead.
    strong = scores["developer tooling"]
    thin = scores["restaurant food waste AI"]
    check("a well-evidenced market outscores a thin one",
          strong > thin + 5, f"developer tooling {strong} vs "
                             f"restaurant food waste {thin}")
    check("scores are not pinned to a neutral default",
          all(abs(s - 50.0) > 1.0 for s in scores.values()), str(scores))
    check("every score is inside the reportable range",
          all(0 <= s <= 100 for s in scores.values()), str(scores))
    # Demand evidence must actually vary - a constant would mean the layer is
    # not really contributing.
    check("demand evidence varies by market",
          len(set(demand.values())) > 1, str(demand))
    check("a developer tool finds more launch evidence than a restaurant tool",
          demand["developer tooling"] > demand["restaurant food waste AI"],
          f"{demand['developer tooling']} vs {demand['restaurant food waste AI']}")


def test_vague_guard(pipe: ValidationPipeline):
    """An unparseable idea must not produce a confident-looking score."""
    print("\n5b. Vague-idea guard")
    m = pipe.validate("socks")
    check("one-word idea is flagged too vague", m.score.idea_too_vague,
          f"idea confidence {m.idea.confidence}")
    check("band says so", "Vague" in m.score.band, m.score.band)
    check("recommendation asks for detail", "DETAIL" in m.score.recommendation)
    check("limitations lead with the parse warning",
          any("parseable" in x for x in m.limitations))
    good = pipe.validate("AI platform that helps small restaurants predict "
                         "food demand and reduce food waste.")
    check("a well-specified idea is NOT flagged", not good.score.idea_too_vague,
          f"idea confidence {good.idea.confidence}")


# ==================================================== 6. PDF integrity
def test_pdf(pipe: ValidationPipeline, idea: str):
    print("\n6. PDF integrity")
    out = config.REPORT_DIR / "_verify.pdf"
    model, path = pipe.to_pdf(idea, out)
    check("PDF file was written", path.exists() and path.stat().st_size > 8000,
          f"{path.stat().st_size:,} bytes")
    try:
        import pdfplumber
    except ImportError:
        print("       (pdfplumber not installed; skipping text checks)")
        return
    with pdfplumber.open(path) as pdf:
        pages = [(p.extract_text() or "") for p in pdf.pages]
    check("PDF has pages", len(pages) >= 3, f"{len(pages)} pages")
    check("no page is empty", all(len(t.strip()) > 80 for t in pages),
          f"min {min(len(t.strip()) for t in pages)} chars")
    joined = "\n".join(pages)
    # Glyphs outside WinAnsi render as solid black boxes in base-14 fonts.
    bad = [ch for ch in set(joined) if ord(ch) > 126 and ch not in "\n\t "]
    check("no non-WinAnsi glyphs that would render as black boxes",
          not bad, f"found {bad[:8]}")
    for must in [f"{model.score.total:.0f}", "Limitations of this evidence",
                 "Closest comparable companies", "Score breakdown",
                 "Demand evidence", "Demand Evidence",
                 str(model.stats.corpus_comparables)]:
        check(f"PDF contains {must!r}", must in joined)


def main() -> int:
    idea = ("AI platform that helps small restaurants predict food demand "
            "and reduce food waste.")
    print("=" * 66)
    print("ValWithProof - verification")
    print("=" * 66)
    test_parsers()
    test_taxonomy()
    pipe = ValidationPipeline(verbose=False)
    model = test_stats_independently(pipe, idea)
    test_scoring(model)
    test_discrimination(pipe)
    test_vague_guard(pipe)
    test_pdf(pipe, idea)

    n_fail = sum(1 for r, _, _ in results if r == FAIL)
    print("\n" + "=" * 66)
    print(f"{len(results) - n_fail}/{len(results)} checks passed")
    if n_fail:
        print("\nFailures:")
        for r, name, detail in results:
            if r == FAIL:
                print(f"  - {name}: {detail}")
    print("=" * 66)
    return 1 if n_fail else 0


if __name__ == "__main__":
    sys.exit(main())
