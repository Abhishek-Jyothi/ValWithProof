"""newdata/crunchbase_companies.csv - 131,618 Crunchbase companies WITH TEXT.

Pre-filtered from the raw 196k-row entity dump to companies that carry at
least one of short_description / description / overview, since a record with
no text cannot be retrieved by embedding search and would only pad the counts.

This roughly triples the retrievable corpus and materially widens industry
coverage beyond the YC/US-centric sources.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord, canon_status
from ..parsers import parse_year, split_list, canon_country
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Crunchbase Company Directory"


# Rows per chunk. The file is 456,027 rows and only ~131,000 of them carry any
# text; reading it whole materialized four full-length string columns and a
# 456k-element object list before a single row was discarded, which is enough
# to be killed by the OOM reaper on a 4 GB machine. Chunking bounds peak
# memory to one chunk regardless of how the file grows, and the no-text rows
# are dropped inside the chunk, before any object is built for them.
CHUNK_ROWS = 50_000


def load(path) -> list[StartupRecord]:
    out: list[StartupRecord] = []
    for chunk in pd.read_csv(path, low_memory=False, chunksize=CHUNK_ROWS):
        out.extend(_load_chunk(chunk))
    return out


def _load_chunk(df: pd.DataFrame) -> list[StartupRecord]:
    df = df.copy()
    df.columns = [c.strip() for c in df.columns]
    # Drop the no-text rows FIRST. A record with no description cannot be
    # retrieved by embedding search, so building it only pads the corpus size
    # that every density figure in the report divides by.
    text_cols = [c for c in ("short_description", "description", "overview")
                 if c in df.columns]
    if text_cols:
        df = df[df[text_cols].notna().any(axis=1)]
    if df.empty:
        return []
    df["c_name"] = df["name"].map(clean_name)
    df["c_short"] = df["short_description"].map(lambda x: clean_text(x, 300))
    df["c_desc"] = df["description"].map(lambda x: clean_text(x, 600))
    df["c_over"] = df["overview"].map(lambda x: clean_text(x, 900))
    df = df[df["c_name"].notna()].reset_index(drop=True)

    tags = df["tag_list"].fillna("").astype(str).str.replace("|", ", ",
                                                             regex=False)
    # Classification input is truncated to ~350 chars. Industry keywords sit in
    # the opening sentence and the tags; feeding the full 1,800-char overview
    # tripled build time for no change in the assigned label. The untruncated
    # text is still used for text_blob, which is what actually gets embedded.
    blob = (df["c_short"].fillna("") + " " + tags + " "
            + df["c_desc"].fillna("").str.slice(0, 200)).str.slice(0, 350)
    cls = batch_classify(blob.tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        cat = clean_text(getattr(r, "category_code", None), 60)
        year = parse_year(getattr(r, "founded_at", None))
        closed = parse_year(getattr(r, "closed_at", None))
        status = canon_status(getattr(r, "status", None))
        # A closed_at date is harder evidence than the status column, which
        # goes stale.
        if closed and status not in {"Acquired", "Public"}:
            status = "Dead"
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=r.c_over or r.c_desc or r.c_short,
            industry=cls["industry"][i] or cat,
            sub_industry=cls["sub_industry"][i],
            country=canon_country(clean_text(getattr(r, "country_code", None), 40)),
            city=clean_text(getattr(r, "city", None), 80),
            founded_year=year,
            evidence_year=closed or year,
            status=status,
            business_model=cls["business_model"][i],
            is_tech_product=True,
            record_id=make_id("cbd", name, str(getattr(r, "city", ""))),
            text_blob=build_text_blob(name, r.c_short, r.c_desc, r.c_over,
                                      ", ".join(split_list(tags.iloc[i], 8))),
        ))
    return out
