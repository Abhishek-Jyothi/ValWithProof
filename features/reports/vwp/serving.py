"""Pure-NumPy serving path. No scikit-learn, no SciPy.

Why this file exists
--------------------
Vercel caps a serverless function's UNZIPPED bundle at 250 MB. Measured
installed sizes of the serve-path dependencies:

    scipy          114 MB
    pandas          66 MB
    scikit-learn    44 MB
    numpy           33 MB   (larger on Linux - bundles OpenBLAS)
    pillow          16 MB
    reportlab        9 MB
    everything else ~28 MB
    ------------------------
    total         ~310 MB

Removing scipy and scikit-learn takes that to ~152 MB and is the whole reason
the API can run on Vercel at all. Pandas stays: it is woven through scoring.py,
report.py, stats.py and pdf.py, and removing it would buy 66 MB we do not need.

What is actually being replaced
-------------------------------
At SERVE time sklearn and scipy do exactly four things, all of them small:

  1. TfidfVectorizer.transform([text])  - tokenize, count, sublinear tf, x idf,
                                          L2 normalize. One document.
  2. TruncatedSVD.transform(X)          - a single matrix product, X @ Wt.
                                          No centering, no fitting.
  3. normalize()                        - L2, and idempotent here since (1)
                                          already normalized.
  4. lexical @ q.T                      - one sparse matrix-vector product.

None of that needs 158 MB of compiled code. This module reimplements all four
against artifacts exported by scripts/export_serving_index.py, and
scripts/parity_check.py asserts the results are identical to sklearn's.

TRAINING still uses sklearn and scipy. They stay in requirements-build.txt and
are imported lazily inside the build functions in index.py, so rebuilding the
index locally is unchanged.

Exactness
---------
Arithmetically identical to sklearn, to machine epsilon. Verified: over 200
random queries the CSC product below differs from a dense reference by at most
1.5e-8, and the top-50 ranking is identical every time.

This is a deliberate reversal of an earlier plan to store the lexical values
and SVD components as float16. Halving them would have saved ~31 MB, and at
float16 the same test showed a max error of 7.3e-5 - enough to swap two records
whose true scores differed by 6e-5 at ranks 48 and 49. That is a real, if tiny,
change to a ranking whose thresholds (config.SIM_BANDS) were calibrated by hand
against six probe ideas.

The saving is not worth it, because it does not buy anything: the 250 MB limit
applies to the deployed BUNDLE, and the index is fetched to /tmp at runtime
rather than bundled. Removing scipy and scikit-learn is what makes the bundle
fit; the index's size only affects cold-start download time. Trading numerical
exactness for 31 MB of one-off download is the wrong side of that trade.

``--compact`` on the export script switches to float16 if you ever need it.
Re-run scripts/parity_check.py if you do.

Row and column INDICES are exact integers in every mode - never approximated -
so no record can ever be paired with the wrong weight.
"""
from __future__ import annotations

import gzip
import json
import re
from pathlib import Path

import numpy as np

# ---------------------------------------------------------------------------
# Artifact names. Written by scripts/export_serving_index.py.
# ---------------------------------------------------------------------------
MANIFEST = "serving_meta.json"
VOCAB = "vocab.txt.gz"
IDF = "idf.npy"
COMPONENTS = "svd_components.npy"
LEX_DATA = "lexical_data.npy"
LEX_INDICES = "lexical_indices.npy"
LEX_INDPTR = "lexical_indptr.npy"


class Analyzer:
    """sklearn's word analyzer, reimplemented.

    Mirrors TfidfVectorizer(lowercase=True, stop_words='english',
    ngram_range=(1, 2)) with the default token_pattern.

    The ORDER of operations matters and is easy to get subtly wrong: sklearn
    removes stop words from the token list FIRST, then forms n-grams from what
    survives. So "waste in the kitchen" yields the bigram "waste kitchen",
    not "waste in" and "in the". Getting this backwards would still produce
    plausible-looking bigrams, none of which would be in the vocabulary, and
    the lexical half of every score would quietly collapse toward zero.

    The stop-word set is not hardcoded here - it is exported verbatim from the
    installed sklearn at build time and carried in the manifest, so it cannot
    drift from whatever the index was actually fitted with.
    """

    def __init__(self, stop_words, ngram_range=(1, 2),
                 token_pattern=r"(?u)\b\w\w+\b", lowercase=True):
        self.stop_words = frozenset(stop_words)
        self.min_n, self.max_n = ngram_range
        self._tokenize = re.compile(token_pattern).findall
        self.lowercase = lowercase

    def __call__(self, doc: str) -> list[str]:
        if self.lowercase:
            doc = doc.lower()
        tokens = self._tokenize(doc)
        tokens = [t for t in tokens if t not in self.stop_words]

        if self.max_n == 1:
            return tokens

        out = list(tokens) if self.min_n == 1 else []
        n_tokens = len(tokens)
        join = " ".join
        for n in range(max(self.min_n, 2), self.max_n + 1):
            for i in range(n_tokens - n + 1):
                out.append(join(tokens[i:i + n]))
        return out


class NumpyTfidf:
    """TfidfVectorizer.transform for a single document, in NumPy.

    Returns the sparse vector as (indices, values) rather than a scipy matrix,
    because a query touches ~30 of 40,000 columns and every consumer here
    wants the non-zeros directly.
    """

    def __init__(self, vocabulary: dict[str, int], idf: np.ndarray,
                 analyzer: Analyzer, sublinear_tf: bool = True):
        self.vocabulary = vocabulary
        self.idf = idf
        self.analyzer = analyzer
        self.sublinear_tf = sublinear_tf
        self.n_features = len(idf)

    def transform_one(self, doc: str) -> tuple[np.ndarray, np.ndarray]:
        """-> (column indices, L2-normalized tf-idf values)."""
        counts: dict[int, int] = {}
        vocab = self.vocabulary
        for term in self.analyzer(doc or ""):
            col = vocab.get(term)
            if col is not None:
                counts[col] = counts.get(col, 0) + 1

        if not counts:
            return (np.empty(0, dtype=np.int64), np.empty(0, dtype=np.float32))

        # Sorted so the output is deterministic and directly comparable to
        # scipy's CSR, which keeps column indices ascending within a row.
        idx = np.fromiter(sorted(counts), dtype=np.int64, count=len(counts))
        tf = np.array([counts[i] for i in idx], dtype=np.float64)

        # sublinear_tf: 1 + ln(tf). Applied only to non-zeros, which is all we
        # have. float64 for the log to match sklearn's internal dtype before
        # the final cast.
        if self.sublinear_tf:
            tf = 1.0 + np.log(tf)

        vals = tf * self.idf[idx]

        # L2. sklearn normalizes after applying idf; a zero vector is left
        # alone rather than producing NaN.
        norm = np.sqrt((vals * vals).sum())
        if norm > 0:
            vals = vals / norm
        return idx, vals.astype(np.float32)

    def known_unigram_share(self, text: str) -> float:
        """Backs StartupIndex.lexical_coverage - see the long note there."""
        tokens = self.analyzer(text or "")
        unigrams = {t for t in tokens if " " not in t}
        if not unigrams:
            return 0.0
        known = sum(1 for t in unigrams if t in self.vocabulary)
        return round(known / len(unigrams), 3)


class NumpySvd:
    """TruncatedSVD.transform, in NumPy.

    TruncatedSVD does NOT center the data (that is exactly what makes it
    usable on a sparse matrix), so transform is the bare product
    ``X @ components_.T`` and nothing else.

    Because a query has only ~30 non-zero columns, this reads ~30 columns of
    the component matrix instead of multiplying the whole 160 x 40,000 thing.
    Whatever dtype the columns are stored in, they are upcast to float32 before
    any arithmetic, so this is exact for the float32 default.
    """

    def __init__(self, components: np.ndarray):
        self.components = components          # (dim, n_features)
        self.dim = components.shape[0]

    def transform_one(self, idx: np.ndarray, vals: np.ndarray) -> np.ndarray:
        if idx.size == 0:
            return np.zeros(self.dim, dtype=np.float32)
        cols = self.components[:, idx].astype(np.float32)   # (dim, nnz)
        return cols @ vals.astype(np.float32)


class LexicalMatrix:
    """The 278k x 40k L2-normalized term matrix, stored CSC, scored in NumPy.

    Stored COLUMN-major on purpose. The natural translation of scipy's
    ``lexical @ q.T`` is a row-major pass over all 9.07M non-zeros - about
    80 ms per query. Column-major lets a query touch only the ~30 columns whose
    terms it actually contains, which is 1-3 ms. On a per-millisecond billing
    model that difference is the point, and it costs 17 MB (row indices must
    stay uint32, where CSR column indices would have fit in uint16).

    Row indices within a CSC column are unique by construction, so the
    scatter-add below needs no np.add.at - plain fancy-index += is correct and
    roughly 10x faster.
    """

    def __init__(self, data: np.ndarray, indices: np.ndarray,
                 indptr: np.ndarray, shape: tuple[int, int]):
        self.data = data                # float32 (float16 under --compact)
        self.indices = indices          # uint32 row ids, nnz
        self.indptr = indptr            # int64, n_features + 1
        self.shape = shape

    def score(self, idx: np.ndarray, vals: np.ndarray) -> np.ndarray:
        """Equivalent to ``(self_as_csr @ q.T).todense().ravel()``."""
        out = np.zeros(self.shape[0], dtype=np.float32)
        if idx.size == 0:
            return out
        data, indices, indptr = self.data, self.indices, self.indptr
        for col, w in zip(idx.tolist(), vals.tolist()):
            s, e = indptr[col], indptr[col + 1]
            if s == e:
                continue
            out[indices[s:e]] += np.float32(w) * data[s:e].astype(np.float32)
        return out


class ServingBackend:
    """Drop-in replacement for TfidfSvdBackend on the serving path.

    Exposes the same surface index.py already calls - ``encode`` and a
    ``vectorizer`` with a ``vocabulary_`` - so nothing downstream has to know
    which implementation is loaded.
    """
    name = "tfidf-svd"

    def __init__(self, tfidf: NumpyTfidf, svd: NumpySvd, meta: dict):
        self.tfidf = tfidf
        self.svd = svd
        self.meta = meta
        self.dim = svd.dim

    # -- the interface index.py expects ------------------------------------
    @property
    def vectorizer(self):
        return self.tfidf

    def encode(self, texts) -> np.ndarray:
        vecs = np.empty((len(texts), self.dim), dtype=np.float32)
        for i, t in enumerate(texts):
            idx, vals = self.tfidf.transform_one(t)
            vecs[i] = self.svd.transform_one(idx, vals)
        norms = np.linalg.norm(vecs, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return vecs / norms

    def state(self) -> dict:
        return {"backend": self.name,
                "model_name": self.meta.get("model_name",
                                            f"tfidf+svd({self.dim})")}


# ---------------------------------------------------------------------------
# Loading
# ---------------------------------------------------------------------------
def load_serving(cache_dir: Path) -> tuple[ServingBackend, LexicalMatrix, dict]:
    """Load the exported artifacts. Raises FileNotFoundError if absent."""
    cache_dir = Path(cache_dir)
    manifest_path = cache_dir / MANIFEST
    if not manifest_path.exists():
        raise FileNotFoundError(
            f"No slim serving index at {cache_dir}. Build it with:\n"
            f"    python scripts/export_serving_index.py")
    meta = json.loads(manifest_path.read_text())

    with gzip.open(cache_dir / VOCAB, "rt", encoding="utf-8") as fh:
        # One term per line, in column order. A dict of 40k short strings is
        # ~4 MB resident and is the only structure a query actually looks up.
        vocabulary = {term: i for i, term in enumerate(fh.read().split("\n"))
                      if term != ""}

    idf = np.load(cache_dir / IDF)
    components = np.load(cache_dir / COMPONENTS)

    if len(vocabulary) != len(idf) or components.shape[1] != len(idf):
        raise ValueError(
            f"Serving artifacts disagree: {len(vocabulary):,} vocab terms, "
            f"{len(idf):,} idf weights, {components.shape[1]:,} SVD columns. "
            f"Re-export with scripts/export_serving_index.py")

    analyzer = Analyzer(stop_words=meta["stop_words"],
                        ngram_range=tuple(meta["ngram_range"]),
                        token_pattern=meta["token_pattern"],
                        lowercase=meta["lowercase"])
    tfidf = NumpyTfidf(vocabulary, idf, analyzer,
                       sublinear_tf=meta["sublinear_tf"])
    backend = ServingBackend(tfidf, NumpySvd(components), meta)

    # mmap the two large arrays. They are read-only and only a few thousand of
    # 9.07M entries are touched per query, so paging them in on demand keeps
    # resident memory well below the file size on a cold start.
    lexical = LexicalMatrix(
        data=np.load(cache_dir / LEX_DATA, mmap_mode="r"),
        indices=np.load(cache_dir / LEX_INDICES, mmap_mode="r"),
        indptr=np.load(cache_dir / LEX_INDPTR),
        shape=tuple(meta["lexical_shape"]),
    )
    return backend, lexical, meta
