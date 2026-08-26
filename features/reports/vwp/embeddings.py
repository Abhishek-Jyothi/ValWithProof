"""Text -> vector, with two interchangeable backends.

Primary:  sentence-transformers/all-MiniLM-L6-v2 (true semantic similarity).
Fallback: TF-IDF + TruncatedSVD (LSA), which needs no model download.

Both expose the same interface and both L2-normalize their output, so cosine
similarity is a plain dot product and the rest of the pipeline never needs to
know which one is active. The active backend is recorded in the report, because
the similarity thresholds differ between them (see config.SIM_BANDS).

The fallback is genuinely weaker: LSA captures term co-occurrence, so it links
"food waste" to "spoilage" only if those words co-occur in this corpus. It will
not know that "demand forecasting" and "inventory optimization" are related if
the corpus never says so. Install sentence-transformers for real semantics.
"""
from __future__ import annotations
import pickle
from pathlib import Path
from typing import List, Sequence

import numpy as np

import config


def _l2(mat: np.ndarray) -> np.ndarray:
    mat = np.asarray(mat, dtype=np.float32)
    if mat.ndim == 1:
        mat = mat.reshape(1, -1)
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms


class SentenceTransformerBackend:
    name = "sentence-transformers"

    def __init__(self, model_name: str = None):
        from sentence_transformers import SentenceTransformer
        self.model_name = model_name or config.ST_MODEL
        self.model = SentenceTransformer(self.model_name)

    def fit_transform(self, texts: Sequence[str]) -> np.ndarray:
        return self.encode(texts)

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        vecs = self.model.encode(list(texts), batch_size=64,
                                 show_progress_bar=len(texts) > 5000,
                                 convert_to_numpy=True)
        return _l2(vecs)

    def state(self) -> dict:
        return {"backend": self.name, "model_name": self.model_name}


class TfidfSvdBackend:
    name = "tfidf-svd"

    def __init__(self, dim: int = None, n_iter: int = None):
        self.dim = dim or config.FALLBACK_SVD_DIM
        self.n_iter = n_iter or config.FALLBACK_SVD_ITER
        self.vectorizer = None
        self.svd = None

    def fit_transform(self, texts: Sequence[str]) -> np.ndarray:
        from sklearn.decomposition import TruncatedSVD
        from sklearn.feature_extraction.text import TfidfVectorizer
        self.vectorizer = TfidfVectorizer(
            lowercase=True, stop_words="english",
            ngram_range=(1, 2), min_df=3, max_df=0.5,
            sublinear_tf=True,
            max_features=getattr(config, "FALLBACK_MAX_FEATURES", 200_000),
        )
        X = self.vectorizer.fit_transform(texts)
        dim = min(self.dim, X.shape[1] - 1, max(2, X.shape[0] - 1))
        self.svd = TruncatedSVD(n_components=dim, n_iter=self.n_iter,
                                random_state=42)
        return _l2(self.svd.fit_transform(X))

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        if self.vectorizer is None or self.svd is None:
            raise RuntimeError("Backend not fitted. Build the index first.")
        return _l2(self.svd.transform(self.vectorizer.transform(list(texts))))

    def state(self) -> dict:
        return {"backend": self.name, "model_name": f"tfidf+svd({self.dim})"}


def get_backend(prefer_st: bool = True, verbose: bool = True):
    """Return the best available backend, falling back without crashing."""
    if prefer_st:
        try:
            be = SentenceTransformerBackend()
            if verbose:
                print(f"  embeddings: {be.model_name}")
            return be
        except Exception as exc:
            if verbose:
                print(f"  sentence-transformers unavailable ({type(exc).__name__}); "
                      f"falling back to TF-IDF+SVD")
    be = TfidfSvdBackend()
    if verbose:
        print(f"  embeddings: TF-IDF + SVD({be.dim}) [fallback]")
    return be


def save_backend(backend, path: Path) -> None:
    """ST backends are re-instantiated from the model name; the fallback must
    persist its fitted vectorizer or query vectors land in a different space."""
    if isinstance(backend, SentenceTransformerBackend):
        payload = {"kind": "st", "model_name": backend.model_name}
    else:
        # The SVD component matrix is 256 x ~58k float64 = ~116 MB, which
        # dominates the cache. float32 halves it with no measurable effect on
        # ranking (cosine needs nowhere near 15 significant digits).
        if getattr(backend.svd, "components_", None) is not None:
            backend.svd.components_ = backend.svd.components_.astype("float32")
        payload = {"kind": "tfidf", "dim": backend.dim, "n_iter": backend.n_iter,
                   "vectorizer": backend.vectorizer, "svd": backend.svd}
    with open(path, "wb") as fh:
        pickle.dump(payload, fh)


def load_backend(path: Path):
    with open(path, "rb") as fh:
        payload = pickle.load(fh)
    if payload["kind"] == "st":
        return SentenceTransformerBackend(payload["model_name"])
    be = TfidfSvdBackend(payload["dim"], payload.get("n_iter"))
    be.vectorizer, be.svd = payload["vectorizer"], payload["svd"]
    return be
