"""World_startups.csv - 95,737 global companies with written descriptions.

The largest single coverage addition in v3, and the one that fixes the corpus's
most obvious geographic bias. v1's country field was populated for 19.6% of
records and the populated ones were overwhelmingly US; this file is a global
directory with a consistent 11-way industry taxonomy and a real description on
98.7% of rows.

Reading notes
-------------
  * The file contains embedded NUL bytes and ragged rows, so it is read with
    the python engine and bad lines skipped rather than the C parser.
  * `exit` and `unicorn` are present but useless - 95,730 of 95,737 rows are
    0.0 in both. They are NOT read; leaving them out keeps a column of zeros
    from being mistaken for evidence that nobody in a space has ever exited.
  * `when` is a Unix timestamp of when the row was scraped, not a founding
    date, so it is deliberately not written to evidence_year. These records
    contribute text and geography, not dates.
  * `stage` is an unlabelled 1-5 integer with no key shipped alongside it.
    Recorded as sub_industry-adjacent text only where it is unambiguous, which
    is nowhere, so it is dropped.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Global Startup Directory (96k)"

# The file's own taxonomy, mapped onto the internal one so a query does not
# have to match two vocabularies for the same concept.
INDUSTRY_ALIAS = {
    "Software & Data": "Enterprise Software",
    "Healthtech": "HealthTech",
    "Fintech": "FinTech",
    "Social & Leisure": "Consumer Apps",
    "Ecommerce & Retail": "E-Commerce & Retail",
    "Hardware & IoT": "Hardware & IoT",
    "Marketing & Sales": "Marketing & AdTech",
    "Edtech": "EdTech",
    "Energy & Environment": "Climate & Sustainability",
    "Transportation": "Mobility & Transport",
    "Foodtech": "FoodTech",
}


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, engine="python", on_bad_lines="skip",
                     encoding="utf-8", encoding_errors="replace")
    df["c_name"] = df["title"].map(clean_name)
    df["c_desc"] = df["description"].map(lambda x: clean_text(x, 900))
    # A directory row with no description is a name and a dot on a map. It
    # cannot be retrieved meaningfully and would only pad the corpus size that
    # every density figure divides by, so it is dropped.
    df = df[df["c_name"].notna() & df["c_desc"].notna()]
    df = df[df["c_desc"].str.len() > 25].reset_index(drop=True)

    raw_ind = df.get("industry_name", pd.Series(index=df.index, dtype=object))
    sub_ind = df.get("subindustry_name", pd.Series(index=df.index, dtype=object))
    cls = batch_classify((df["c_name"] + ". " + df["c_desc"]).tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        src_ind = clean_text(raw_ind.iloc[i], 60)
        out.append(StartupRecord(
            startup_name=r.c_name,
            source=SOURCE,
            description=r.c_desc,
            industry=INDUSTRY_ALIAS.get(src_ind, src_ind) or cls["industry"][i],
            sub_industry=clean_text(sub_ind.iloc[i], 60) or cls["sub_industry"][i],
            business_model=cls["business_model"][i],
            status="Unknown",
            record_type="startup",
            record_id=make_id("wsu", r.c_name, str(getattr(r, "id", i))),
            text_blob=build_text_blob(r.c_name, r.c_desc, src_ind,
                                      clean_text(sub_ind.iloc[i], 60)),
        ))
    return out
