"""Assert the pure-NumPy serving path ranks identically to sklearn+scipy.

    python scripts/parity_check.py

MUST be run locally, where BOTH implementations can be loaded - that is the
whole point. It cannot run on Vercel, because the reference half needs the
158 MB of scikit-learn and scipy that the deployment exists to remove.

Run it after every `export_serving_index.py`, and treat a failure as a blocker
on deploying. The failure mode being guarded against is not a crash - it is a
service that boots happily and returns subtly different similarity scores,
which would silently invalidate the thresholds in config.SIM_BANDS.

What is checked, in increasing order of what a break would cost you
-------------------------------------------------------------------
  1. Tokenization      the analyzers produce identical term lists. A mismatch
                       here (e.g. n-grams built before stop-word removal)
                       poisons everything downstream.
  2. Query vectors     tf-idf and SVD outputs match to float tolerance.
  3. Full ranking      top-K record ids and their order match, on real queries.
  4. Band counts       the number of records above SIM_BANDS['high'] matches
                       for each of the six probe ideas in config.py. This is
                       the number that appears in the report as "direct
                       competitors", so it is the one a user would see.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config
from vwp import serving
from vwp.index import StartupIndex

# The six ideas config.py records measured direct-match counts for. Keeping the
# same set means a regression shows up against numbers that were reasoned about
# once already, rather than against whatever this script happened to try.
PROBES = [
    ("taxi booking app",
     "deliberately generic, should be crowded"),
    ("saffron authentication using near-infrared spectroscopy",
     "rare terms - the case hybrid retrieval exists for"),
    ("construction site safety monitoring",
     ""),
    ("credit scoring for gig workers",
     ""),
    ("marketplace for marine biologists",
     ""),
    ("restaurant food waste reduction",
     ""),
]

TOL = 1e-5


FAILURES: list[str] = []


def _fail(msg: str) -> None:
    print(f"\n  FAIL  {msg}")
    FAILURES.append(msg)


def main() -> int:
    if not (config.CACHE_DIR / serving.MANIFEST).exists():
        raise SystemExit(
            "No slim index found. Run scripts/export_serving_index.py first.")

    print("Loading both implementations (this loads the index twice, ~1.5 GB)")

    # Reference: force the legacy sklearn/scipy path by hiding the manifest.
    manifest = config.CACHE_DIR / serving.MANIFEST
    hidden = manifest.with_suffix(".json.hidden")
    manifest.rename(hidden)
    try:
        ref = StartupIndex.load(verbose=False)
        assert not ref.slim, "expected the legacy path"
    finally:
        hidden.rename(manifest)

    new = StartupIndex.load(verbose=False)
    assert new.slim, "expected the slim path"
    print(f"  legacy: {ref.meta.get('search')}")
    print(f"  slim  : {new.meta.get('search')}\n")

    # ---- 1. tokenization ---------------------------------------------------
    print("1. analyzer")
    ref_analyze = ref.backend.vectorizer.build_analyzer()
    new_analyze = new.backend.tfidf.analyzer
    before = len(FAILURES)
    for text, _ in PROBES:
        a, b = ref_analyze(text), new_analyze(text)
        if a != b:
            _fail(f"tokens differ for {text!r}\n        sklearn: {a}\n"
                  f"        numpy  : {b}")
    if len(FAILURES) == before:
        print(f"   identical term lists on {len(PROBES)} probes")

    # ---- 2. query vectors --------------------------------------------------
    print("\n2. query vectors")
    from sklearn.preprocessing import normalize
    worst_tfidf = worst_sem = 0.0
    for text, _ in PROBES:
        r = normalize(ref.backend.vectorizer.transform([text]))
        idx, vals = new.backend.tfidf.transform_one(text)
        dense = np.zeros(r.shape[1], dtype=np.float32)
        dense[idx] = vals
        worst_tfidf = max(worst_tfidf,
                          float(np.abs(np.asarray(r.todense()).ravel() - dense).max()))
        worst_sem = max(worst_sem, float(np.abs(
            ref.backend.encode([text])[0] - new.backend.encode([text])[0]).max()))
    print(f"   tf-idf   max abs diff {worst_tfidf:.3e}")
    print(f"   svd      max abs diff {worst_sem:.3e}")
    if worst_tfidf > TOL:
        _fail(f"tf-idf vectors diverge by {worst_tfidf:.3e} (> {TOL:.0e})")
    if worst_sem > TOL:
        _fail(f"svd vectors diverge by {worst_sem:.3e} (> {TOL:.0e})")

    # ---- 3 + 4. ranking and band counts ------------------------------------
    print("\n3. full-corpus ranking and direct-match counts")
    high = ref.bands()["high"]
    print(f"   band 'high' = {high}\n")
    print(f"   {'idea':<52}{'sklearn':>9}{'numpy':>8}{'maxdiff':>11}  top50")
    print(f"   {'-' * 52}{'-' * 9}{'-' * 8}{'-' * 11}  -----")

    for text, note in PROBES:
        rs = ref.similarity_distribution(text)
        ns = new.similarity_distribution(text)
        diff = float(np.abs(rs - ns).max())
        rc, nc = int((rs >= high).sum()), int((ns >= high).sum())

        k = min(50, len(rs))
        r_top = ref.top_k_from_sims(rs, k)["record_id"].tolist()
        n_top = new.top_k_from_sims(ns, k)["record_id"].tolist()
        same = "yes" if r_top == n_top else "NO"

        print(f"   {text[:50]:<52}{rc:>9}{nc:>8}{diff:>11.2e}  {same}")
        if rc != nc:
            _fail(f"direct-match count moved {rc} -> {nc} for {text!r}")
        if same == "NO":
            first = next(i for i, (a, b) in enumerate(zip(r_top, n_top)) if a != b)
            _fail(f"top-50 order differs from rank {first} for {text!r}")
        if diff > TOL:
            _fail(f"similarity diverges by {diff:.3e} for {text!r}")

    # ---- 5. lexical coverage ----------------------------------------------
    print("\n4. lexical coverage")
    for text, _ in PROBES:
        a, b = ref.lexical_coverage(text), new.lexical_coverage(text)
        if a != b:
            _fail(f"coverage {a} != {b} for {text!r}")
    print(f"   identical on {len(PROBES)} probes")

    print()
    if FAILURES:
        print(f"{len(FAILURES)} FAILURE(S). Do not deploy this index.")
        return 1
    print("All checks passed. The slim index ranks identically to sklearn.")
    print("config.SIM_BANDS needs no re-calibration.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
