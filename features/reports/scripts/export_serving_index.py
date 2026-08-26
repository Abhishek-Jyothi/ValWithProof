"""Convert the fitted sklearn/scipy index into the pure-NumPy serving format.

    python scripts/export_serving_index.py

Runs LOCALLY, where scikit-learn and scipy are installed. Never runs on Vercel
- that is the entire point. Reads:

    data/cache/backend.pkl      pickled TfidfVectorizer + TruncatedSVD
    data/cache/lexical.npz      scipy CSR, 278,288 x 40,000
    data/cache/vectors.npy      float16 document vectors
    data/knowledge_base.csv.gz  the knowledge base

and writes a slim, dependency-free equivalent alongside them.

Precision: EXACT by default
---------------------------
An earlier draft of this script stored the lexical values and SVD components
as float16 to halve them. That has been reverted, because it saved nothing that
mattered and cost numerical exactness.

The 250 MB Vercel limit applies to the deployed BUNDLE. The index is not in the
bundle - it is fetched to /tmp on cold start. What makes the bundle fit is
dropping scipy (114 MB) and scikit-learn (44 MB), which this format is what
enables. The index's own size only affects how long a cold start takes.

So the default here is full float32, matching what sklearn had in memory, and
the real saving comes from things that cost nothing at all:

    record_ids.pkl        4.6 MB  ->   0.0 MB   (one sha256 in the manifest)
    knowledge_base.gz    56.0 MB  ->   see export_serving_kb (text_blob gone)
    lexical              73.7 MB  ->  72.9 MB   (CSC - same bytes, ~25x faster)
    backend.pkl          27.1 MB  ->  26.3 MB   (raw arrays, no pickle)
    vectors.npy          89.1 MB  ->  89.1 MB   (unchanged)

Pass --compact for float16 lexical values and components (-31 MB). It perturbs
the ranking: measured max score error is 7.3e-5, enough to swap adjacent
records around rank 50. Re-run scripts/parity_check.py afterwards, and expect
to re-check config.SIM_BANDS against the six probe ideas.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import pickle
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config
from vwp import serving

CACHE = config.CACHE_DIR
OUT = CACHE


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def export(compact: bool = False, verbose: bool = True) -> dict:
    import scipy.sparse as sp
    from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

    def say(msg):
        if verbose:
            print(msg)

    # ---- 1. the fitted vectorizer and SVD ---------------------------------
    with open(CACHE / "backend.pkl", "rb") as fh:
        payload = pickle.load(fh)
    if payload.get("kind") != "tfidf":
        raise SystemExit(
            "backend.pkl holds a sentence-transformers backend. The slim "
            "serving path only covers TF-IDF+SVD, which is what the shipped "
            "index was built with.")

    vec, svd = payload["vectorizer"], payload["svd"]
    vocab = vec.vocabulary_
    n_features = len(vocab)
    say(f"  vocabulary: {n_features:,} terms")

    if n_features > 65_536:
        # Not fatal for this format (CSC stores ROW ids), but it would break
        # any future CSR variant, and it means the index was rebuilt with
        # different settings than the ones this script was measured against.
        say(f"  ! vocabulary exceeds 65,536 - check FALLBACK_MAX_FEATURES")

    # Terms written one per line in COLUMN ORDER, so the loader can rebuild the
    # dict from line numbers and never has to trust a serialized mapping.
    terms = [None] * n_features
    for term, col in vocab.items():
        terms[col] = term
    if any(t is None for t in terms):
        raise SystemExit("vocabulary_ is not a dense 0..n-1 mapping")
    with gzip.open(OUT / serving.VOCAB, "wt", encoding="utf-8") as fh:
        fh.write("\n".join(terms))

    idf = np.asarray(vec.idf_, dtype=np.float32)
    np.save(OUT / serving.IDF, idf)

    value_dtype = np.float16 if compact else np.float32
    components = np.asarray(svd.components_, dtype=value_dtype)
    np.save(OUT / serving.COMPONENTS, components)
    say(f"  svd components {components.shape} {components.dtype} -> "
        f"{components.nbytes / 1e6:.1f} MB")

    # ---- 2. lexical matrix, CSR -> CSC ------------------------------------
    say("  converting lexical matrix to CSC (this takes ~20s)")
    lex = sp.load_npz(CACHE / "lexical.npz").tocsc()
    lex.sort_indices()

    if lex.shape[0] > np.iinfo(np.uint32).max:
        raise SystemExit("more rows than uint32 can index")
    lex_data = lex.data.astype(value_dtype)
    np.save(OUT / serving.LEX_DATA, lex_data)
    np.save(OUT / serving.LEX_INDICES, lex.indices.astype(np.uint32))
    np.save(OUT / serving.LEX_INDPTR, lex.indptr.astype(np.int64))
    say(f"  lexical {lex.shape} nnz={lex.nnz:,} {lex_data.dtype} -> "
        f"{(lex_data.nbytes + lex.indices.astype(np.uint32).nbytes) / 1e6:.1f} MB")

    # ---- 3. vectors -------------------------------------------------------
    # Passed through untouched. They are already float16 and index.py mmaps
    # them, so they cost download bandwidth but almost no resident memory.
    vectors = np.load(CACHE / "vectors.npy", mmap_mode="r")
    vector_dtype = str(vectors.dtype)

    # ---- 4. manifest ------------------------------------------------------
    # The analyzer settings are captured from the FITTED vectorizer rather than
    # copied from config.py, so the serving analyzer can never disagree with
    # the one the vocabulary was actually built by.
    stop_words = vec.get_stop_words()
    if stop_words is None:
        stop_words = ENGLISH_STOP_WORDS
    meta = json.loads((CACHE / "index_meta.json").read_text())
    manifest = {
        **meta,
        "format_version": 1,
        "n_features": n_features,
        "lexical_shape": [int(lex.shape[0]), int(lex.shape[1])],
        "lexical_nnz": int(lex.nnz),
        "ngram_range": list(vec.ngram_range),
        "token_pattern": vec.token_pattern,
        "lowercase": bool(vec.lowercase),
        "sublinear_tf": bool(getattr(vec, "sublinear_tf", True)),
        "stop_words": sorted(stop_words),
        "vector_dtype": vector_dtype,
        "value_dtype": str(np.dtype(value_dtype)),
        "exact": not compact,
        # Replaces record_ids.pkl (4.6 MB). The check it backs is "were the
        # vectors built from THIS knowledge base", which a digest answers just
        # as well as the full list, and the full list was the third-largest
        # file in the cache.
        "record_ids_sha256": _record_ids_digest(),
    }
    (OUT / serving.MANIFEST).write_text(json.dumps(manifest, indent=2))

    total = sum((OUT / f).stat().st_size for f in
                (serving.VOCAB, serving.IDF, serving.COMPONENTS,
                 serving.LEX_DATA, serving.LEX_INDICES, serving.LEX_INDPTR,
                 serving.MANIFEST))
    say(f"\n  slim artifacts: {total / 1e6:.1f} MB "
        f"(+ {vectors.nbytes / 1e6:.1f} MB vectors)")
    return manifest


def _record_ids_digest() -> str:
    """sha256 over the record ids, in order. Same guarantee as comparing the
    lists, at 32 bytes instead of 4.6 MB."""
    ids_path = CACHE / "record_ids.pkl"
    if not ids_path.exists():
        return ""
    with open(ids_path, "rb") as fh:
        ids = pickle.load(fh)
    h = hashlib.sha256()
    for rid in ids:
        h.update(str(rid).encode("utf-8"))
        h.update(b"\x00")
    return h.hexdigest()


def export_serving_kb(verbose: bool = True) -> Path:
    """Re-emit the knowledge base without text_blob and with descriptions
    already truncated.

    The shipped knowledge_base.csv.gz carries text_blob - the text that was
    embedded at build time. index.py already refuses to read that column
    (usecols=lambda c: c != 'text_blob') because loading it put a 123 MB spike
    at the top of every boot. But the bytes still have to be DOWNLOADED on
    every cold start, which on a serverless host is worse than the memory was.

    Truncating description here rather than at load time is the same trade: the
    converter in index.py exists precisely to avoid allocating 278k long
    strings, and doing it once at export means it never has to happen at all.
    """
    import pandas as pd
    from vwp.index import StartupIndex

    out = config.DATA_DIR / "knowledge_base.serve.csv.gz"
    df = pd.read_csv(config.KB_CSV, low_memory=False,
                     usecols=lambda c: c != "text_blob",
                     converters={"description":
                                 lambda s: s[:StartupIndex.DESC_MAX_CHARS]})
    df.to_csv(out, index=False, compression="gzip")
    if verbose:
        before = config.KB_CSV.stat().st_size / 1e6
        after = out.stat().st_size / 1e6
        print(f"  knowledge base {before:.1f} MB -> {after:.1f} MB ({out.name})")
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--compact", action="store_true",
                    help="float16 lexical values and SVD components (-31 MB). "
                         "Introduces ~7e-5 score error; RE-RUN parity_check.py")
    ap.add_argument("--skip-kb", action="store_true",
                    help="do not re-emit the knowledge base")
    args = ap.parse_args()

    print("Exporting slim serving index"
          + ("  [LOSSY MODE - re-check SIM_BANDS]" if args.compact else ""))
    export(compact=args.compact)
    if not args.skip_kb:
        export_serving_kb()
    print("\nNext: python scripts/parity_check.py")
