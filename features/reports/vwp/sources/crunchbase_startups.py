"""newdata/crunchbase_startups.csv - 66,368 Crunchbase companies.

The single most valuable addition to the knowledge base:

  * funding_total_usd on 53,583 records - the rest of the KB had 317 - with a
    realistic log-normal distribution (median ~$2M)
  * a real outcome on every record: 53,034 operating, 6,237 closed,
    5,549 acquired, 1,547 IPO. Survival and exit rates are now computable
    against a meaningful denominator.

What it does NOT fix: minimum funding_rounds in this file is 1, so every
company in it raised at least once. It is a funding database, not a company
census, and it therefore contributes no confirmed-UNFUNDED companies. A
funding *rate* remains uncomputable across the knowledge base, and the report
still says so. Amount and outcome coverage are what improved here.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord, canon_status
from ..parsers import parse_money, parse_year, split_list
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Crunchbase Company Funding"


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    df.columns = [c.strip() for c in df.columns]
    df["c_name"] = df["name"].map(clean_name)
    df = df[df["c_name"].notna()].reset_index(drop=True)

    cats = df["category_list"].fillna("").astype(str).str.replace("|", ", ",
                                                                 regex=False)
    cls = batch_classify(cats.tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        cat_list = split_list(cats.iloc[i])
        total = parse_money(getattr(r, "funding_total_usd", None))
        rounds = pd.to_numeric(getattr(r, "funding_rounds", None),
                               errors="coerce")
        rounds = 0 if pd.isna(rounds) else int(rounds)

        # Every row here has at least one recorded round, so the signal is
        # always positive. Kept explicit rather than hardcoded True so the
        # logic still holds if a future export includes unfunded companies.
        # The 12,785 rows with rounds but no disclosed total are exactly the
        # "raised, amount undisclosed" case the schema is built to preserve.
        signal = True if ((total and total > 0) or rounds > 0) else None

        status = canon_status(getattr(r, "status", None))
        year = parse_year(getattr(r, "founded_at", None))
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=", ".join(cat_list) or None,
            industry=cls["industry"][i] or (cat_list[0] if cat_list else None),
            sub_industry=cls["sub_industry"][i] or (cat_list[1] if len(cat_list) > 1 else None),
            country=clean_text(getattr(r, "country_code", None), 40),
            city=clean_text(getattr(r, "city", None), 80),
            founded_year=year,
            evidence_year=year,
            funding=total if (total and total > 0) else None,
            funding_signal=signal,
            status=status,
            business_model=cls["business_model"][i],
            is_tech_product=True,
            record_id=make_id("cb", name, str(getattr(r, "permalink", ""))),
            text_blob=build_text_blob(name, ", ".join(cat_list),
                                      getattr(r, "region", None)),
        ))
    return out
