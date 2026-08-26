"""archive (4)/unicorn_startup_companies.csv - 1,221 $1B+ companies.

Valuation is stored in billions ('$225' = $225B). No descriptions, so the text
blob is built from name + industry + city; retrieval on these records is
coarse, which is fine - they exist in the KB to answer 'has anyone in this
space reached escape velocity?', not to be semantic matches.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord
from ..parsers import parse_money, parse_year, canon_country, split_list
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "CB Insights Unicorn List"

INDUSTRY_ALIAS = {
    "Enterprise Tech": "Enterprise Software",
    "Financial Services": "FinTech",
    "Consumer & Retail": "E-Commerce & Retail",
    "Healthcare & Life Sciences": "HealthTech",
    "Media & Entertainment": "Media & Entertainment",
    "Industrials": "Industrials & Manufacturing",
    "Insurance": "FinTech",
}


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Company"))
        if not name:
            continue
        raw_ind = clean_text(r.get("Industry"), 80)
        industry = INDUSTRY_ALIAS.get(raw_ind, raw_ind)
        valuation = parse_money(r.get("Valuation ($B)"), default_unit=1e9)
        joined = parse_year(r.get("Date Joined"))
        city = clean_text(r.get("City"), 80)
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=f"{name} is a {industry or 'technology'} company"
                        f"{' based in ' + city if city else ''} valued at over $1B.",
            industry=industry,
            sub_industry=raw_ind if raw_ind != industry else None,
            city=city,
            country=canon_country(r.get("Country")),
            evidence_year=joined,          # date joined, NOT founded
            valuation=valuation,
            investors=split_list(r.get("Select Investors")),
            status="Active",
            funding_signal=True,      # a $1B+ valuation is not bootstrapped
            record_id=make_id("uni", name),
            text_blob=build_text_blob(name, industry, raw_ind, city,
                                      "unicorn billion dollar valuation"),
        ))
    return out
