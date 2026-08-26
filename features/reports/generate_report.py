#!/usr/bin/env python3
"""Validate an idea and write the PDF report.

    python generate_report.py "AI platform that helps small restaurants
                               predict food demand and reduce food waste"
    python generate_report.py --json "idea"     # also dump the raw evidence
"""
from __future__ import annotations
import argparse
import json
import sys
from dataclasses import asdict

import config
from vwp.pipeline import ValidationPipeline

DEFAULT_IDEA = ("AI platform that helps small restaurants predict food demand "
                "and reduce food waste.")


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate a validation report.")
    ap.add_argument("idea", nargs="*", help="the startup idea, in plain English")
    ap.add_argument("-o", "--out", help="output PDF path")
    ap.add_argument("-k", "--top-k", type=int, default=config.TOP_K,
                    help=f"comparables to retrieve (default {config.TOP_K})")
    ap.add_argument("--json", action="store_true",
                    help="also write the evidence as JSON")
    args = ap.parse_args()

    idea = " ".join(args.idea).strip() or DEFAULT_IDEA
    print(f"Idea: {idea}\n")

    try:
        pipe = ValidationPipeline()
    except FileNotFoundError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    model, path = pipe.to_pdf(idea, args.out, args.top_k)
    st, sc = model.stats, model.score

    print(f"  industry            : {model.idea.industry} / "
          f"{model.idea.sub_industry}")
    print(f"  comparables         : {st.corpus_comparables:,} "
          f"({st.corpus_direct} direct)")
    print(f"  confirmed funded    : {st.funded_count} of "
          f"{st.funding_pool_size} in funding pool")
    print(f"  disclosed amounts   : {st.disclosed_amount_count}")
    print(f"  validation score    : {sc.total}/100  {sc.band}")
    print(f"  evidence confidence : {sc.confidence*100:.0f}%")
    print(f"  recommendation      : {sc.recommendation}")
    for c in sc.components:
        print(f"      {c.label:<20} {c.score:>5.1f} x {c.weight:.2f} "
              f"= {c.contribution:>5.2f}")
    print(f"\nPDF: {path}")

    if args.json:
        jpath = path.with_suffix(".json")
        jpath.write_text(json.dumps({
            "idea": model.idea.to_dict(),
            "stats": st.to_dict(),
            "score": sc.to_dict(),
            "index": model.index_meta,
            "comparables": model.comparables[
                ["startup_name", "similarity", "industry", "country",
                 "status", "funding", "valuation", "source"]
            ].to_dict(orient="records"),
        }, indent=2, default=str))
        print(f"JSON: {jpath}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
