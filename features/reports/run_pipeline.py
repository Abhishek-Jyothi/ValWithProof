#!/usr/bin/env python3
"""Build the knowledge base and the vector index.

    python run_pipeline.py                 # build KB + index (skip if current)
    python run_pipeline.py --rebuild       # force a full rebuild
    python run_pipeline.py --no-st         # force the TF-IDF fallback
    python run_pipeline.py --calibrate "your idea here"
                                           # print the similarity distribution,
                                           # to re-tune config.SIM_BANDS
"""
from __future__ import annotations
import argparse
import sys

import numpy as np

import config
from vwp import etl
from vwp.index import StartupIndex


def calibrate(idea: str) -> None:
    from vwp.idea_analyzer import IdeaAnalyzer
    ix = StartupIndex.load()
    profile = IdeaAnalyzer().analyze(idea)
    sims = ix.similarity_distribution(profile.search_text)
    print(f"\nBackend: {ix.meta.get('model_name')}   corpus: {len(sims):,}")
    print(f"Current bands: {ix.bands()}\n")
    print("  percentile   cosine   records above")
    for q in (50, 90, 99, 99.5, 99.9, 99.95, 99.99):
        thr = float(np.percentile(sims, q))
        print(f"  {q:>9}   {thr:6.3f}   {int((sims >= thr).sum()):>13,}")
    print("\n  threshold  records above")
    for thr in (0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70):
        print(f"  {thr:>9.2f}  {int((sims >= thr).sum()):>13,}")
    print("\nPick 'high' so that a genuinely crowded market yields roughly "
          "10-40 records and a niche one yields 0-5.")


def main() -> int:
    ap = argparse.ArgumentParser(description="Build the ValWithProof data layer.")
    ap.add_argument("--rebuild", action="store_true",
                    help="rebuild even if outputs already exist")
    ap.add_argument("--no-st", action="store_true",
                    help="skip sentence-transformers, use the TF-IDF fallback")
    ap.add_argument("--calibrate", metavar="IDEA",
                    help="print the similarity distribution for an idea")
    args = ap.parse_args()

    if args.calibrate:
        calibrate(args.calibrate)
        return 0

    if args.rebuild or not config.KB_CSV.exists():
        print("=" * 62)
        print("STEP 1/2  Build the startup knowledge base")
        print("=" * 62)
        etl.build()
    else:
        print(f"Knowledge base exists ({config.KB_CSV.name}); "
              f"use --rebuild to regenerate.")

    print()
    print("=" * 62)
    print("STEP 2/2  Build the vector index")
    print("=" * 62)
    StartupIndex.build(prefer_st=not args.no_st)
    print("\nDone. Generate a report with:")
    print('  python generate_report.py "your startup idea"')
    return 0


if __name__ == "__main__":
    sys.exit(main())
