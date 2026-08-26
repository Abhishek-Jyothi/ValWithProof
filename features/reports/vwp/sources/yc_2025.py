"""yc_startups_dataset.csv - 5,785 YC companies, batches W2005 to S2025.

Overlaps the existing `yc_companies` adapter by design. It is loaded anyway
because it carries four things that source does not, and dedup merges rather
than duplicates:

  * Batches through Summer 2025. The v2 YC directory stops earlier, which
    mattered: 'is this space accelerating?' was being answered from a corpus
    whose most recent cohort was several years stale.
  * `Current Status` - Active / Acquired / Inactive / Public, per company.
    Real outcome labels on 5,785 companies, against 587 acquisitions in the
    whole of v1.
  * `Top Company` - YC's own flag for its outliers, used here as a success
    marker independent of valuation, which is unknown for most private YC
    companies.
  * Team Size, which is the only headcount signal in the corpus.

Batch year is written to evidence_year, not founded_year: a company is
typically 6-18 months old when it is accepted, so the batch is a lower bound
on age, and conflating the two would make the whole corpus look younger.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord, canon_status
from ..parsers import parse_location, split_list
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Y Combinator Directory (through S2025)"

# YC's funding-stage labels. Every YC company has taken YC's own cheque, so
# funding_signal is True across the board regardless of this column.
_STAGE_TO_STATUS = {"active": "Active", "inactive": "Inactive",
                    "acquired": "Acquired", "public": "Public"}


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    df["c_name"] = df["Company Name"].map(clean_name)
    df["c_desc"] = df["Company Description"].map(lambda x: clean_text(x, 700))
    df = df[df["c_name"].notna()].reset_index(drop=True)

    def col(name):
        return (df[name].astype(object) if name in df.columns
                else pd.Series([None] * len(df), index=df.index))

    blob = (df["c_desc"].fillna("") + " " + col("Tags").fillna("") + " "
            + col("Industry").fillna(""))
    cls = batch_classify(blob.tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        batch_year = pd.to_numeric(df["Batch Year"].iloc[i], errors="coerce")
        season = clean_text(df["Batch Season"].iloc[i], 20)
        industry = clean_text(df["Industry"].iloc[i], 60)
        sub = clean_text(df["Sub-Industry"].iloc[i], 80)
        tags = split_list(df["Tags"].iloc[i], limit=8)
        loc = clean_text(df["All Locations"].iloc[i], 120)
        city, country = parse_location(loc)
        region = clean_text(df["HQ Region"].iloc[i], 60)
        team = pd.to_numeric(df["Team Size"].iloc[i], errors="coerce")
        status_raw = str(df["Current Status"].iloc[i]).strip().lower()
        top = str(df["Top Company"].iloc[i]).strip().lower() == "true"

        desc = r.c_desc or (f"{name} is a {industry or 'technology'} company "
                            f"in the Y Combinator {season or ''} "
                            f"{int(batch_year) if pd.notna(batch_year) else ''} "
                            f"batch.".replace("  ", " "))
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=desc,
            industry=industry or cls["industry"][i],
            sub_industry=sub or cls["sub_industry"][i],
            city=city,
            country=country or (region if region and len(region) > 2 else None),
            evidence_year=None if pd.isna(batch_year) else int(batch_year),
            status=_STAGE_TO_STATUS.get(status_raw, canon_status(status_raw)),
            business_model=cls["business_model"][i],
            # Accepted into YC == took YC's investment. Amount is standard and
            # public but is NOT written to `funding`, because a uniform
            # $125k-$500k across 5,785 records would dominate every median
            # raise figure the report computes.
            funding_signal=True,
            record_type="startup",
            is_tech_product=True,
            record_id=make_id("yc25", name, str(df["Company ID"].iloc[i])),
            text_blob=build_text_blob(
                name, desc, industry, sub, ", ".join(tags),
                "Y Combinator backed" + (" top company" if top else ""),
                f"team of {int(team)}" if pd.notna(team) and team > 0 else None),
        ))
    return out
