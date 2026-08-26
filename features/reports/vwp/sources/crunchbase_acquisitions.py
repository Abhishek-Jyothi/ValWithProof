"""newdata/crunchbase_acquisitions.csv - 18,968 acquisitions, 5,004 priced.

Exit evidence. The knowledge base previously had almost no successful
outcomes to point at - a typical query surfaced one exit - so the Success
Evidence component was scoring on almost nothing.

Acquisition price lands in `exit_price`, NOT `valuation`: a company acquired
for $1.2B is a $1.2B outcome, but it is not a live company carrying a $1.2B
valuation, and conflating the two would inflate the "companies at $1B+" count
with historical exits.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord
from ..parsers import parse_money, parse_year, split_list, canon_country
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Crunchbase Acquisitions"


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    df.columns = [c.strip() for c in df.columns]
    df["c_name"] = df["company_name"].map(clean_name)
    df = df[df["c_name"].notna()].reset_index(drop=True)

    cats = df["company_category_list"].fillna("").astype(str).str.replace(
        "|", ", ", regex=False)
    cls = batch_classify(cats.tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        cat_list = split_list(cats.iloc[i])
        price = parse_money(getattr(r, "price_amount", None))
        acq_year = parse_year(getattr(r, "acquired_at", None))
        acquirer = clean_text(getattr(r, "acquirer_name", None), 80)
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=(f"{name} ({', '.join(cat_list) or 'technology'}) was "
                         f"acquired{' by ' + acquirer if acquirer else ''}"
                         f"{' in ' + str(acq_year) if acq_year else ''}."),
            industry=cls["industry"][i] or (cat_list[0] if cat_list else None),
            sub_industry=cls["sub_industry"][i],
            country=canon_country(clean_text(getattr(r, "company_country_code", None), 40)),
            city=clean_text(getattr(r, "company_city", None), 80),
            evidence_year=acq_year,
            exit_price=price if (price and price > 0) else None,
            status="Acquired",
            funding_signal=True,      # you do not get acquired without a cap table
            is_tech_product=True,
            record_id=make_id("cba", name, str(acq_year or "")),
            text_blob=build_text_blob(name, ", ".join(cat_list),
                                      "acquired exit acquisition", acquirer),
        ))
    return out
