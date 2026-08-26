"""Vector index over the knowledge base. FAISS when available, NumPy otherwise.

At ~45k x 384 the whole matrix is ~66 MB, so a brute-force NumPy dot product
takes single-digit milliseconds. FAISS is wired in for when the KB grows past a
few hundred thousand records.
"""
from __future__ import annotations
import json
import pickle
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config
from vwp.embeddings import get_backend, load_backend, save_backend

VEC_PATH = config.CACHE_DIR / "vectors.npy"
TFIDF_X_PATH = config.CACHE_DIR / "_tfidf_X.npz"
TFIDF_V_PATH = config.CACHE_DIR / "_tfidf_vec.pkl"
# The L2-normalized term matrix, kept AFTER the SVD stage rather than deleted.
# It is the lexical half of hybrid retrieval (see config.HYBRID_LEXICAL_WEIGHT)
# and is what stops a rare-term query from collapsing onto its category.
LEXICAL_PATH = config.CACHE_DIR / "lexical.npz"
BACKEND_PATH = config.CACHE_DIR / "backend.pkl"
META_PATH = config.CACHE_DIR / "index_meta.json"
IDS_PATH = config.CACHE_DIR / "record_ids.pkl"


class StartupIndex:
    def __init__(self, df: pd.DataFrame, vectors: np.ndarray, backend, meta: dict,
                 lexical=None):
        self.df = df.reset_index(drop=True)
        self.vectors = vectors
        self.backend = backend
        self.meta = meta
        self.lexical = lexical          # sparse, L2-normalized, or None
        self._faiss = None
        if lexical is not None:
            # FAISS indexes the dense vectors only, so it cannot serve a
            # hybrid score. A full 278k x 160 dot product plus one sparse
            # product is ~25ms, which is not worth splitting the scoring path
            # in two to optimize.
            self.meta["search"] = (
                f"hybrid lexical={config.HYBRID_LEXICAL_WEIGHT:.2f}"
                f"/semantic={1 - config.HYBRID_LEXICAL_WEIGHT:.2f}")
            return
        try:
            import faiss
            idx = faiss.IndexFlatIP(vectors.shape[1])
            idx.add(np.ascontiguousarray(vectors, dtype=np.float32))
            self._faiss = idx
            self.meta["search"] = "faiss-IndexFlatIP"
        except Exception:
            self.meta["search"] = "numpy-bruteforce"

    # ---------------------------------------------------- memory management
    # Columns the serving path never touches. text_blob is the text that was
    # embedded at build time: 123 MB of the 446 MB dataframe, and completely
    # dead weight once the vectors exist. Dropping it plus casting the
    # low-cardinality string columns to `category` takes the resident
    # dataframe from 446 MB to 186 MB, which is the difference between fitting
    # on a 512 MB host and not.
    DROP_AT_SERVE = ["text_blob"]
    CATEGORICAL = ["source", "industry", "record_type", "status",
                   "sub_industry", "country", "business_model", "city",
                   "failure_reason"]
    # Descriptions are truncated at serve time, not at build time: the full
    # text still feeds the embeddings (via text_blob), it just is not held in
    # RAM for all 278k rows. Nothing downstream renders more than this - the
    # comparables table cuts at 116 characters and the PDF does not show the
    # column at all - so the cap is generous by ~2x and loses nothing visible.
    DESC_MAX_CHARS = 240

    @staticmethod
    def _shrink(df: pd.DataFrame) -> pd.DataFrame:
        for col in StartupIndex.DROP_AT_SERVE:
            if col in df.columns:
                df = df.drop(columns=[col])
        for col in StartupIndex.CATEGORICAL:
            # Only worth it when values repeat; a near-unique column would get
            # bigger, not smaller, because the category index is overhead.
            if col in df.columns and str(df[col].dtype) != "category" \
                    and df[col].nunique(dropna=True) < len(df) * 0.5:
                df[col] = df[col].astype("category")
        return df

    # ------------------------------------------------------------- scoring
    # True when the pure-NumPy serving path is active (vwp/serving.py) rather
    # than the sklearn/scipy objects. Set by load(); build() leaves it False.
    slim = False

    def _similarities(self, query: str, raw_query: str | None = None) -> np.ndarray:
        """Similarity of one query against every record in the corpus.

        Two texts, on purpose:

          query      the ENRICHED search text, carrying the inferred category
                     labels. Used for the semantic half, where the labels help
                     by pulling the vector into the right neighbourhood.
          raw_query  the user's own words. Used for the lexical half, because
                     an inferred label like "Industrials & Manufacturing"
                     otherwise produces exact term matches against thousands of
                     manufacturing companies that the user never mentioned -
                     phantom evidence generated by our own classifier.

        Passing only `query` scores both halves on it, which is the right
        behaviour for a bare keyword search.
        """
        if self.slim:
            # One tokenization instead of two: the slim vectorizer hands back
            # the sparse query directly, so the semantic half reuses the same
            # (indices, values) the lexical half scores on rather than
            # re-analyzing the text inside .encode().
            tfidf = self.backend.tfidf
            sem_idx, sem_vals = tfidf.transform_one(query)
            sem_q = self.backend.svd.transform_one(sem_idx, sem_vals)
            n = np.linalg.norm(sem_q)
            sem = self._semantic(sem_q / n if n else sem_q)
            if self.lexical is None:
                return sem
            if raw_query is None or raw_query == query:
                lex_idx, lex_vals = sem_idx, sem_vals
            else:
                lex_idx, lex_vals = tfidf.transform_one(raw_query)
            lex = self.lexical.score(lex_idx, lex_vals)
        else:
            sem = self._semantic(self.backend.encode([query])[0])
            if self.lexical is None:
                return sem
            from sklearn.preprocessing import normalize
            qv = normalize(self.backend.vectorizer.transform([raw_query or query]))
            lex = np.asarray((self.lexical @ qv.T).todense()).ravel()
        w = config.HYBRID_LEXICAL_WEIGHT
        return w * lex + (1.0 - w) * sem

    def _semantic(self, qv: np.ndarray) -> np.ndarray:
        """Dense half of the score, computed without ever materialising the
        matrix in float32.

        The vectors are stored float16 (89 MB). Upcasting the whole matrix to
        float32 for BLAS would double that to 178 MB for the entire process
        lifetime; converting a chunk at a time caps the extra to ~26 MB. It is
        slower per call - one pass instead of a single BLAS gemv - but the
        pipeline now computes this ONCE per validation rather than three
        times, so the request is faster overall despite the slower primitive.

        Results are bit-identical to the float32 path (verified: max abs
        difference 0.0), because the inputs are the same float16 values either
        way - only the accumulation buffer differs.
        """
        if self.vectors.dtype != np.float16:
            return self.vectors @ qv
        out = np.empty(len(self.vectors), dtype=np.float32)
        step = 40_000
        for i in range(0, len(self.vectors), step):
            block = self.vectors[i:i + step]
            out[i:i + step] = block.astype(np.float32) @ qv
        return out

    # ---------------------------------------------------------------- build
    @classmethod
    def build(cls, kb_csv: Path = None, prefer_st: bool = True, verbose=True):
        kb_csv = Path(kb_csv or config.KB_CSV)
        df = pd.read_csv(kb_csv, low_memory=False)
        df = df[df["text_blob"].notna()].reset_index(drop=True)
        texts = df["text_blob"].astype(str).tolist()
        if verbose:
            print(f"Indexing {len(texts):,} records")
        backend = get_backend(prefer_st=prefer_st, verbose=verbose)
        vectors = backend.fit_transform(texts)
        meta = backend.state() | {"n_records": int(len(df)),
                                  "dim": int(vectors.shape[1])}

        # Stored as float16: halves the file to ~23 MB and cuts the write to
        # the user's disk from 7.6s to 3.9s. Ranking is unaffected - fp16 has
        # ~3 decimal digits, far more than similarity ranking needs.
        np.save(VEC_PATH, vectors.astype(np.float16))
        save_backend(backend, BACKEND_PATH)
        with open(IDS_PATH, "wb") as fh:
            pickle.dump(df["record_id"].tolist(), fh)
        META_PATH.write_text(json.dumps(meta, indent=2))
        if verbose:
            print(f"  vectors: {vectors.shape} -> {VEC_PATH.name}")
        return cls(df, vectors, backend, meta)

    # -------------------------------------------------------- staged build
    # On the 278k-record v3 corpus the TF-IDF fit takes ~35s and the SVD
    # another ~14s. Splitting them lets each stage finish independently and
    # means a failure part-way does not throw away the expensive first half.
    #
    #   python vwp/index.py --stage tfidf
    #   python vwp/index.py --stage svd
    @staticmethod
    def stage_tfidf(kb_csv: Path = None, verbose=True) -> None:
        import pickle
        import scipy.sparse as sp
        from sklearn.feature_extraction.text import TfidfVectorizer

        df = pd.read_csv(Path(kb_csv or config.KB_CSV), low_memory=False)
        df = df[df["text_blob"].notna()].reset_index(drop=True)
        texts = df["text_blob"].astype(str).tolist()
        if verbose:
            print(f"  fitting TF-IDF on {len(texts):,} documents")
        vec = TfidfVectorizer(
            lowercase=True, stop_words="english", ngram_range=(1, 2),
            min_df=3, max_df=0.5, sublinear_tf=True,
            max_features=getattr(config, "FALLBACK_MAX_FEATURES", 200_000))
        X = vec.fit_transform(texts)
        sp.save_npz(TFIDF_X_PATH, X)
        with open(TFIDF_V_PATH, "wb") as fh:
            pickle.dump(vec, fh)
        if verbose:
            print(f"  term matrix {X.shape}, {X.nnz:,} non-zeros -> staged")

    @staticmethod
    def stage_svd(kb_csv: Path = None, verbose=True) -> None:
        import pickle
        import scipy.sparse as sp
        from sklearn.decomposition import TruncatedSVD

        from vwp.embeddings import TfidfSvdBackend, _l2, save_backend

        if not TFIDF_X_PATH.exists():
            raise FileNotFoundError("Run --stage tfidf first.")
        X = sp.load_npz(TFIDF_X_PATH)
        with open(TFIDF_V_PATH, "rb") as fh:
            vec = pickle.load(fh)

        be = TfidfSvdBackend()
        dim = min(be.dim, X.shape[1] - 1, max(2, X.shape[0] - 1))
        if verbose:
            print(f"  fitting SVD({dim}) on {X.shape}")
        be.vectorizer = vec
        be.svd = TruncatedSVD(n_components=dim, n_iter=be.n_iter,
                              random_state=42)
        vectors = _l2(be.svd.fit_transform(X))

        df = pd.read_csv(Path(kb_csv or config.KB_CSV), low_memory=False)
        df = df[df["text_blob"].notna()].reset_index(drop=True)
        np.save(VEC_PATH, vectors.astype(np.float16))
        save_backend(be, BACKEND_PATH)
        with open(IDS_PATH, "wb") as fh:
            pickle.dump(df["record_id"].tolist(), fh)
        meta = be.state() | {"n_records": int(len(df)),
                             "dim": int(vectors.shape[1]),
                             "lexical_weight": config.HYBRID_LEXICAL_WEIGHT}
        META_PATH.write_text(json.dumps(meta, indent=2))
        # The term matrix is KEPT (normalized once, here, so every query
        # avoids the work) as the lexical half of hybrid retrieval. It used to
        # be deleted at this point as a large intermediate.
        from sklearn.preprocessing import normalize
        sp.save_npz(LEXICAL_PATH, normalize(X), compressed=False)
        for f in (TFIDF_X_PATH, TFIDF_V_PATH):
            f.unlink(missing_ok=True)
        if verbose:
            print(f"  vectors {vectors.shape} -> {VEC_PATH.name}")

    # ----------------------------------------------------------------- load
    @classmethod
    def load(cls, kb_csv: Path = None, verbose=True):
        # Two on-disk formats, in preference order:
        #
        #   slim   vwp/serving.py artifacts - plain NumPy arrays, no sklearn
        #          and no scipy. This is what deploys, because those two
        #          packages are 158 MB of the 250 MB Vercel function budget.
        #   legacy backend.pkl + lexical.npz - the fitted sklearn objects.
        #          Still what `run_pipeline.py` produces locally.
        #
        # Both are loaded from the same directory and produce an identical
        # ranking (scripts/parity_check.py asserts it), so a machine with the
        # build dependencies installed can run either and get the same answers.
        from vwp import serving
        slim_available = (config.CACHE_DIR / serving.MANIFEST).exists()

        if not slim_available and not (VEC_PATH.exists() and BACKEND_PATH.exists()):
            raise FileNotFoundError(
                "No index found. Run: python run_pipeline.py")
        # text_blob is never READ, not merely dropped afterwards. Loading it
        # only to filter on it and discard it put a 123 MB spike at the top of
        # every boot - the single largest transient in the process.
        #
        # Skipping the filter is safe because etl.build() already applies
        # `text_blob.notna() & len > 15` when writing the knowledge base, so no
        # surviving row can have a null. And if that ever stopped being true,
        # the record-id comparison below would catch the resulting misalignment
        # and refuse to serve rather than pairing vectors with the wrong
        # companies.
        # dtype=category is declared UP FRONT rather than converted afterwards:
        # letting pandas build the column as object and then casting it holds
        # both representations at once, which showed up as a real spike on a
        # 278k-row read. Declaring it costs nothing and parses straight into
        # the compact form.
        #
        # description is truncated by a CONVERTER, during parsing, rather than
        # with .str.slice() afterwards. Slicing the finished column allocates
        # 278k replacement strings while the originals are still referenced,
        # and measured *worse* than leaving it alone (545 -> 600 MB) because
        # the freed memory fragments rather than returning to the OS. The
        # converter never creates the long string in the first place.
        kb_path = Path(kb_csv) if kb_csv else cls._kb_path()
        df = pd.read_csv(kb_path, low_memory=False,
                         usecols=lambda c: c != "text_blob",
                         dtype={c: "category" for c in cls.CATEGORICAL},
                         converters={"description":
                                     lambda s: s[:cls.DESC_MAX_CHARS]})
        df = cls._shrink(df.reset_index(drop=True))
        # Left as float16 deliberately - see _semantic(). Upcasting here would
        # cost 89 MB of resident memory for the process lifetime.
        vectors = np.load(VEC_PATH, mmap_mode="r") if slim_available \
            else np.load(VEC_PATH)
        if len(df) != len(vectors):
            raise ValueError(
                f"Index is stale: {len(vectors):,} vectors vs {len(df):,} KB rows. "
                "Rebuild with: python run_pipeline.py --rebuild")

        if slim_available:
            backend, lexical, meta = serving.load_serving(config.CACHE_DIR)
            cls._check_ids(df, digest=meta.get("record_ids_sha256"))
            if lexical.shape[0] != len(df):
                raise ValueError(
                    f"Lexical matrix is stale: {lexical.shape[0]:,} rows vs "
                    f"{len(df):,} KB rows. Re-export with: "
                    f"python scripts/export_serving_index.py")
            idx = cls(df, vectors, backend, meta, lexical)
            idx.slim = True
            if verbose:
                print(f"  index: slim NumPy serving path "
                      f"({meta.get('n_features', 0):,} terms, "
                      f"{'exact' if meta.get('exact', True) else 'LOSSY'})")
            return idx

        # Row count alone is a weak check - the KB could be rebuilt with the
        # same number of rows in a different order, silently pairing every
        # vector with the wrong company. Compare the actual record ids.
        cls._check_ids(df)
        meta = json.loads(META_PATH.read_text()) if META_PATH.exists() else {}
        lexical = None
        if LEXICAL_PATH.exists():
            import scipy.sparse as sp
            lexical = sp.load_npz(LEXICAL_PATH)
            if lexical.shape[0] != len(df):
                raise ValueError(
                    f"Lexical matrix is stale: {lexical.shape[0]:,} rows vs "
                    f"{len(df):,} KB rows. Rebuild with: "
                    f"python run_pipeline.py --rebuild")
        return cls(df, vectors, load_backend(BACKEND_PATH), meta, lexical)

    # ------------------------------------------------------- staleness check
    @staticmethod
    def _kb_path() -> Path:
        """Prefer the serve-only knowledge base when it exists.

        knowledge_base.serve.csv.gz is the same table without text_blob and
        with descriptions pre-truncated. load() already refuses to READ
        text_blob, but on a serverless host the column still has to be
        downloaded before it can be ignored, which is the more expensive half.
        """
        serve_kb = config.DATA_DIR / "knowledge_base.serve.csv.gz"
        return serve_kb if serve_kb.exists() else config.KB_CSV

    @classmethod
    def _check_ids(cls, df, digest: str | None = None) -> None:
        """Refuse to serve if the vectors were built from a different KB.

        The slim format carries a sha256 over the ordered record ids instead of
        the ids themselves - same guarantee, 32 bytes instead of 4.6 MB. The
        legacy format still carries the full list.
        """
        if digest:
            import hashlib
            h = hashlib.sha256()
            for rid in df["record_id"].tolist():
                h.update(str(rid).encode("utf-8"))
                h.update(b"\x00")
            if h.hexdigest() != digest:
                raise ValueError(
                    "Index is stale: record ids do not match the knowledge "
                    "base. Re-export with: "
                    "python scripts/export_serving_index.py")
            return
        if IDS_PATH.exists():
            with open(IDS_PATH, "rb") as fh:
                saved_ids = pickle.load(fh)
            if saved_ids != df["record_id"].tolist():
                raise ValueError(
                    "Index is stale: record ids do not match the knowledge "
                    "base. Rebuild with: python run_pipeline.py --rebuild")

    # --------------------------------------------------------------- search
    def search(self, query: str, top_k: int = None,
               raw_query: str | None = None) -> pd.DataFrame:
        top_k = top_k or config.TOP_K
        if self._faiss is not None:
            qv = self.backend.encode([query])
            scores, idx = self._faiss.search(
                np.ascontiguousarray(qv, dtype=np.float32), top_k)
            return self._rows(idx[0], scores[0])
        return self.top_k_from_sims(self._similarities(query, raw_query), top_k)

    def top_k_from_sims(self, sims: np.ndarray, top_k: int) -> pd.DataFrame:
        """Rank an ALREADY-COMPUTED similarity vector.

        Exists because one validation needs three different views of the same
        scores - the closest 50, a wider 400-record funding pool, and the full
        corpus distribution - all from the identical query. Recomputing the
        similarity vector for each meant doing the same 278k-row dot product
        three times per request. Callers now compute it once and slice it.
        """
        k = max(1, min(top_k, len(sims)))
        idx = np.argpartition(-sims, k - 1)[:k]
        idx = idx[np.argsort(-sims[idx])]
        return self._rows(idx, sims[idx])

    def _rows(self, idx, scores) -> pd.DataFrame:
        out = self.df.iloc[idx].copy()
        out["similarity"] = np.clip(scores, 0.0, 1.0)
        return out.reset_index(drop=True)

    def similarity_distribution(self, query: str,
                                raw_query: str | None = None) -> np.ndarray:
        """Cosine of the query against the ENTIRE corpus.

        Used to express the best match as a percentile, which is comparable
        across backends in a way a raw cosine is not. No sampling: a 45k x 256
        dot product takes ~10ms, and sampling cannot resolve the upper tail
        (the 99.95th percentile of an 8k sample is 4 records).
        """
        return self._similarities(query, raw_query)

    def bands(self) -> dict:
        return config.SIM_BANDS.get(self.meta.get("backend"),
                                   config.SIM_BANDS["tfidf-svd"])

    # ------------------------------------------------------------- coverage
    def lexical_coverage(self, idea: str) -> float:
        """Share of the idea's own words that the index has ever seen.

        Why this exists
        ---------------
        A TF-IDF index can only match on terms in its vocabulary. Words it has
        never seen contribute nothing, and the query silently collapses to
        whatever generic terms remain - so an idea about authenticating
        saffron by near-infrared spectroscopy becomes, in effect, a query for
        "hardware manufacturing", and comes back with thousands of confident
        matches that have nothing to do with saffron.

        That failure is invisible in the cosine: those matches score 0.95+.
        Without this number there is no way to tell a genuine dense market
        from a query that fell out of vocabulary, and the two produce opposite
        conclusions from identical-looking evidence.

        Measured on the RAW idea only, never on the enriched search text,
        whose inferred category labels are in the vocabulary by construction
        and would score every idea as well covered.

        Returns 1.0 for a backend with no fixed vocabulary (sentence
        transformers embed unseen words fine), so callers need no special case.
        """
        if self.slim:
            return self.backend.tfidf.known_unigram_share(idea)
        vec = getattr(self.backend, "vectorizer", None)
        vocab = getattr(vec, "vocabulary_", None)
        if not vocab:
            return 1.0
        try:
            tokens = vec.build_analyzer()(idea or "")
        except Exception:
            return 1.0
        # Unigrams only: bigram coverage is much sparser and would understate
        # a perfectly well-understood idea.
        unigrams = [t for t in tokens if " " not in t]
        if not unigrams:
            return 0.0
        known = sum(1 for t in set(unigrams) if t in vocab)
        return round(known / len(set(unigrams)), 3)


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Build the vector index.")
    ap.add_argument("--stage", choices=["tfidf", "svd"],
                    help="run one stage of the build (for large corpora)")
    args = ap.parse_args()
    if args.stage == "tfidf":
        StartupIndex.stage_tfidf()
    elif args.stage == "svd":
        StartupIndex.stage_svd()
    else:
        StartupIndex.build()
