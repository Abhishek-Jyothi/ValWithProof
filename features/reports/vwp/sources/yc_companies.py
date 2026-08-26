"""archive (2)/companies.csv (+ industries.csv, tags.csv, regions.csv)

The highest-quality source: real one-liners, long descriptions, curated
industry tags, an outcome status (Active/Acquired/Public/Inactive) and a batch
we can convert to a year. Status is what makes success-rate maths possible.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord, canon_status
from ..parsers import parse_yc_batch_year, canon_country
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Y Combinator Company Directory"


def _group(path, key_col, val_col, limit=6):
    try:
        df = pd.read_csv(path)
    except Exception:
        return {}
    return (df.dropna(subset=[val_col])
              .groupby(key_col)[val_col]
              .apply(lambda s: list(dict.fromkeys(s))[:limit])
              .to_dict())


def load(path, industries_path=None, tags_path=None, regions_path=None) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    ind_map = _group(industries_path, "id", "industry") if industries_path else {}
    tag_map = _group(tags_path, "id", "tag") if tags_path else {}
    reg_map = {}
    if regions_path:
        try:
            rdf = pd.read_csv(regions_path)
            for r in rdf.itertuples(index=False):
                reg_map.setdefault(getattr(r, "id"), (getattr(r, "region", None),
                                                      getattr(r, "country", None)))
        except Exception:
            pass

    # Pre-pass: assemble the text once so classification can be vectorized.
    rows = []
    for r in df.itertuples(index=False):
        name = clean_name(getattr(r, "name", None))
        if not name:
            continue
        cid = getattr(r, "id", None)
        one = clean_text(getattr(r, "oneLiner", None), 300)
        long_d = clean_text(getattr(r, "longDescription", None), 1200)
        curated = ind_map.get(cid, []) + tag_map.get(cid, [])
        if not one and not long_d and not curated:
            continue
        rows.append((name, cid, one, long_d, curated,
                     getattr(r, "batch", None), getattr(r, "status", None)))

    blobs = [f"{o or ''} {l or ''} {' '.join(c)}" for _, _, o, l, c, _, _ in rows]
    cls = batch_classify(blobs)

    out = []
    for i, (name, cid, one, long_d, curated, batch, raw_status) in enumerate(rows):
        ind_rule, sub = cls["industry"][i], cls["sub_industry"][i]
        # Prefer YC's own curated industry label; fall back to the rule engine.
        industry = ind_map.get(cid, [None])[0] or ind_rule
        sub_industry = sub or (ind_map.get(cid, [None, None])[1]
                              if len(ind_map.get(cid, [])) > 1 else None)
        city, country = reg_map.get(cid, (None, None))
        year = parse_yc_batch_year(batch)
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=long_d or one,
            industry=industry,
            sub_industry=sub_industry,
            city=clean_text(city, 80),
            country=canon_country(country),
            founded_year=year,
            evidence_year=year,
            status=canon_status(raw_status),
            # Every company in a YC batch takes YC's standard investment, so
            # directory membership is itself evidence of a raise.
            funding_signal=True,
            business_model=cls["business_model"][i],
            record_id=make_id("yc", name, str(cid)),
            text_blob=build_text_blob(name, one, long_d, ", ".join(curated)),
        ))
    return out
