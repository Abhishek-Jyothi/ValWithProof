"""The orchestration layer: idea text in, ReportModel + PDF out."""
from __future__ import annotations
import re
from pathlib import Path
from typing import Optional

import config
from .idea_analyzer import IdeaAnalyzer
from .index import StartupIndex
from . import report as report_mod
from . import scoring, stats
from .pdf import build_pdf


class ValidationPipeline:
    """Load once, validate many. Loading the index takes ~2s; reuse it."""

    def __init__(self, index: Optional[StartupIndex] = None, verbose: bool = True):
        self.index = index or StartupIndex.load(verbose=verbose)
        self.analyzer = IdeaAnalyzer()

    def validate(self, idea_text: str, top_k: int = None):
        profile = self.analyzer.analyze(idea_text)

        # Both texts are passed everywhere: the enriched one drives semantic
        # matching, the user's own wording drives exact term matching. See
        # StartupIndex._similarities for why they must not be the same string.
        enriched, raw = profile.search_text, idea_text

        # ONE similarity pass, three views of it.
        #
        # These three lines used to call the index separately, each running the
        # same 278k-row hybrid dot product against the same query - three
        # identical computations per validation. Scoring once and slicing the
        # result is exactly equivalent and cuts retrieval work by two thirds,
        # which is what pays for keeping the vectors in float16 (see
        # StartupIndex._semantic).
        corpus_sims = self.index.similarity_distribution(enriched, raw_query=raw)
        # Closest comparables drive competition, composition and geography.
        close = self.index.top_k_from_sims(corpus_sims, top_k or config.TOP_K)
        # A wider pool is needed for funding aggregates - disclosed amounts
        # are far too sparse to appear reliably in the top 50.
        wide = self.index.top_k_from_sims(corpus_sims, config.WIDE_K)

        # Measured on the RAW idea, not the enriched search text: the inferred
        # category labels are in the vocabulary by construction and would make
        # every idea look well covered.
        coverage = self.index.lexical_coverage(idea_text)

        st = stats.compute(close, self.index.bands(), corpus_sims,
                           funding_pool=wide, lexical_coverage=coverage)
        sc = scoring.score(st, idea_confidence=profile.confidence)
        return report_mod.build(profile, st, sc, close, self.index.meta)

    def to_pdf(self, idea_text: str, out_path: Path = None,
               top_k: int = None) -> tuple:
        model = self.validate(idea_text, top_k)
        if out_path is None:
            slug = re.sub(r"[^a-z0-9]+", "-",
                          idea_text.lower())[:48].strip("-") or "idea"
            out_path = config.REPORT_DIR / f"valwithproof-{slug}.pdf"
        build_pdf(model, out_path)
        return model, Path(out_path)
