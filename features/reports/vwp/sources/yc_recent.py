"""Recent YC cohorts and long-form YC descriptions - four small exports.

    Y_Combinator_2025.csv        629  Fall 2025 / Summer 2025, one-line pitches
    yc_f2024.csv                  95  Fall 2024, with founder names
    yc_summer_2025_startups.xlsx 134  Summer 2025, industry + sub-industry
    startups.csv               4,342  YC S05-onward, LONG extended descriptions

The first three exist for recency. The corpus's read on whether a space is
accelerating depends entirely on what its most recent cohort is, and 2024-25 YC
batches are the densest available sample of what founders are building right
now - which is exactly the comparison set a user validating an idea today needs.

The fourth is loaded for text depth rather than coverage: it overlaps the YC
directory almost completely on names, but carries multi-paragraph company
descriptions where the directory carries a single line. Because etl's merge
keeps the LONGEST text blob for a company, these descriptions upgrade the
embedding of ~4,000 YC records that were previously represented by one
sentence, without adding a single duplicate record.
"""
from __future__ import annotations
import ast
import pandas as pd

from ..schema import StartupRecord
from ..parsers import parse_location, parse_yc_batch_year, parse_year
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Y Combinator Recent Batches"


def _industries(raw) -> str:
    """The long-form export stores industries as a stringified JSON list."""
    if raw is None or str(raw).strip() in {"nan", "[]", ""}:
        return ""
    try:
        val = ast.literal_eval(str(raw))
        return ", ".join(str(v) for v in val) if isinstance(val, list) else str(raw)
    except (ValueError, SyntaxError):
        return str(raw)


def _long_form(path) -> pd.DataFrame | None:
    """startups.csv - name, location, description, batch, extended_description."""
    df = pd.read_csv(path, low_memory=False)
    if "extended_description" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["name"],
        "desc": df["extended_description"].fillna(df["description"]),
        "tagline": df["description"],
        "industry": df["industry"].map(_industries),
        "sub_industry": None,
        "location": df["location"],
        "year": df["batch"].map(parse_yc_batch_year),
        "batch": df["batch"],
    })


def _f2024(path) -> pd.DataFrame | None:
    df = pd.read_csv(path, low_memory=False, encoding="utf-8-sig")
    if "Demo" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["Company"], "desc": df["Description"],
        "tagline": df["Description"], "industry": df["Sector"],
        "sub_industry": None, "location": df["Headquarters"],
        "year": 2024, "batch": "Fall 2024",
    })


def _yc2025(path) -> pd.DataFrame | None:
    df = pd.read_csv(path, low_memory=False)
    if "company_description" not in df.columns:
        return None
    # This export has two columns literally both named 'industry_1_url';
    # pandas suffixes the duplicate, so the usable label is 'industry_2'.
    ind = df["industry_2"] if "industry_2" in df.columns else None
    return pd.DataFrame({
        "name": df["company_name"], "desc": df["company_description"],
        "tagline": df["company_description"], "industry": ind,
        "sub_industry": None, "location": df.get("location"),
        "year": df["batch_name"].map(parse_year), "batch": df["batch_name"],
    })


def _summer2025(path) -> pd.DataFrame | None:
    df = pd.read_excel(path)
    if "sub_industry" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["company_name"], "desc": df["description"],
        "tagline": df["description"], "industry": df["industry"],
        "sub_industry": df["sub_industry"],
        "location": df["city"].fillna("") + ", " + df["country"].fillna(""),
        "year": 2025, "batch": df.get("batch "),
    })


def _read_any(path):
    p = str(path)
    readers = ((_summer2025,) if p.endswith(".xlsx")
               else (_long_form, _yc2025, _f2024))
    for reader in readers:
        try:
            out = reader(path)
        except (KeyError, ValueError, FileNotFoundError, pd.errors.ParserError):
            continue
        if out is not None and len(out):
            return out
    return None


def load(paths) -> list[StartupRecord]:
    if not isinstance(paths, (list, tuple)):
        paths = [paths]
    frames = [f for f in (_read_any(p) for p in paths) if f is not None]
    if not frames:
        return []
    df = pd.concat(frames, ignore_index=True)

    df["c_name"] = df["name"].map(clean_name)
    df["c_desc"] = df["desc"].map(lambda x: clean_text(x, 1200))
    df = df[df["c_name"].notna() & df["c_desc"].notna()]
    # Keep the longest description per company across the four exports.
    df["_len"] = df["c_desc"].str.len()
    df = (df.sort_values("_len", ascending=False)
            .drop_duplicates(subset=["c_name"]).reset_index(drop=True))

    cls = batch_classify((df["c_name"] + ". " + df["c_desc"]).tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        city, country = parse_location(r.location)
        industry = clean_text(r.industry, 80)
        year = None if pd.isna(r.year) else int(r.year)
        out.append(StartupRecord(
            startup_name=r.c_name,
            source=SOURCE,
            description=r.c_desc,
            industry=cls["industry"][i] or industry,
            sub_industry=clean_text(r.sub_industry, 80) or (
                industry if cls["industry"][i] else cls["sub_industry"][i]),
            city=city,
            country=country,
            evidence_year=year,        # batch year, not founding year
            status="Unknown",
            business_model=cls["business_model"][i],
            funding_signal=True,       # every YC company took YC's cheque
            record_type="startup",
            is_tech_product=True,
            record_id=make_id("ycr", r.c_name, str(r.batch)),
            text_blob=build_text_blob(r.c_name, r.tagline, r.c_desc, industry,
                                      f"Y Combinator {r.batch}"),
        ))
    return out
