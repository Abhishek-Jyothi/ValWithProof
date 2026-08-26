"""archive (12)/startups.csv  ->  name, city, tagline, description

Largest text-bearing source (~42k rows). No funding, no year, no industry, so
industry is inferred from the text via the taxonomy. This is the backbone of
semantic retrieval; it is deliberately weak on funding evidence.

Uses the batch taxonomy path so the corpus is tokenized once.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Kaggle Startup Directory (42k)"


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    df["c_name"] = df["name"].map(clean_name)
    df["c_tag"] = df["tagline"].map(lambda x: clean_text(x, 300))
    df["c_desc"] = df["description"].map(lambda x: clean_text(x, 1200))
    df["c_city"] = df["city"].map(lambda x: clean_text(x, 80))
    df = df[df["c_name"].notna() & (df["c_tag"].notna() | df["c_desc"].notna())]
    df = df.reset_index(drop=True)

    blob = (df["c_tag"].fillna("") + " " + df["c_desc"].fillna("")).tolist()
    cls = batch_classify(blob)

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=r.c_desc or r.c_tag,
            industry=cls["industry"][i],
            sub_industry=cls["sub_industry"][i],
            city=r.c_city,
            business_model=cls["business_model"][i],
            status="Unknown",
            record_id=make_id("sd", name, str(r.c_city or "")),
            text_blob=build_text_blob(name, r.c_tag, r.c_desc),
        ))
    return out
