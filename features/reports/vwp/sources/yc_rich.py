"""archive (2)/Startups.csv - 688 rows but the richest fields we have:
description, categories, investors, per-round amounts, HQ, status, year.

Small, so it contributes little to retrieval recall, but it is the main source
of *disclosed funding amounts* and therefore carries the funding evidence.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord, canon_status
from ..parsers import (parse_money_list, has_funding_signal, parse_year,
                       canon_country, split_list)
from ..taxonomy import classify_industry, detect_business_model
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Seed-DB / YC Funding Detail"

COLS = {
    "name": "Company", "status": "Satus", "year": "Year Founded",
    "desc": "Description", "cats": "Categories", "investors": "Investors",
    "amounts": "Amounts raised in different funding rounds",
    "city": "Headquarters (City)", "country": "Headquarters (Country)",
}


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get(COLS["name"]))
        if not name:
            continue
        desc = clean_text(r.get(COLS["desc"]), 900)
        cats = split_list(r.get(COLS["cats"]))
        if not desc and not cats:
            continue
        blob = f"{desc or ''} {' '.join(cats)}"
        ind, sub, _ = classify_industry(blob)
        raw_amounts = r.get(COLS["amounts"])
        funding = parse_money_list(raw_amounts)
        year = parse_year(r.get(COLS["year"]))
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=desc or ", ".join(cats),
            industry=cats[0] if cats else ind,
            sub_industry=sub or (cats[1] if len(cats) > 1 else None),
            city=clean_text(r.get(COLS["city"]), 80),
            country=canon_country(r.get(COLS["country"])),
            founded_year=year,
            evidence_year=year,
            funding=funding,
            investors=split_list(r.get(COLS["investors"])),
            status=canon_status(r.get(COLS["status"])),
            business_model=detect_business_model(blob),
            # Preserve "raised, amount undisclosed" as a positive signal so the
            # funding rate is not understated by missing amounts.
            funding_signal=(funding is not None or has_funding_signal(raw_amounts)),
            record_id=make_id("sdb", name),
            text_blob=build_text_blob(name, desc, ", ".join(cats)),
        ))
    return out
