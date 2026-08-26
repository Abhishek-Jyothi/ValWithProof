"""Shark Tank pitches - the corpus's only real NEGATIVE examples.

Four exports (US seasons 1-15 plus Shark Tank India season 1), ~2,400 raw
pitches covering ~1,900 distinct businesses after dedup.

Why this source matters more than its size suggests
---------------------------------------------------
This product answers "here is an idea, is it worth building?". Every other
source in the knowledge base can only answer a *different* question, because
every other source is a roster of companies that already cleared the bar: a
directory lists companies that exist, a funding database lists companies that
raised. Retrieval against them can tell you a space is busy. It cannot tell you
what happened to the ideas that were pitched and turned down, because those
ideas are not in the data at all.

Shark Tank is. Each row is an idea described in one or two sentences - the same
form as the user's input - paired with a verdict from someone who was asked to
put money behind it. Roughly half the pitches were rejected. That makes this the
only place in the corpus where `pitch_outcome=False` exists, and the only
material available if the scoring formula is ever replaced by a trained model.

What it is NOT
--------------
  * Not a market oracle. Sharks reject good businesses over valuation, and fund
    bad ones for television. Treat a deal as one investor's judgement on one
    day, not as validation.
  * Heavily consumer-goods weighted - food, apparel, novelty. A deep-tech or
    B2B idea will find few comparables here, and that silence is not a verdict.
  * Stated asks and valuations are the founder's own numbers, unaudited.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord
from ..parsers import parse_money, parse_year
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Shark Tank Pitches"

# Shark Tank US season 1 aired in 2009; India season 1 in 2021. Used only
# where the export gives a season number and no air date.
US_S1_YEAR = 2008
IN_S1_YEAR = 2021

_TRUE = {"1", "true", "yes", "y", "deal"}
_FALSE = {"0", "false", "no", "n", "no deal"}

# Most Shark Tank businesses are physical consumer goods, a category the
# software-oriented taxonomy has no good bucket for.
_CONSUMER_DEFAULT = "Consumer Products"


def _as_deal(raw):
    """Tri-state. None when the export did not record an outcome."""
    if raw is None:
        return None
    s = str(raw).strip().lower()
    if s in _TRUE:
        return True
    if s in _FALSE:
        return False
    return None


def _pitches_export(path) -> pd.DataFrame | None:
    """shark_tank_pitches.csv - the richest: ask, valuation, deal terms."""
    df = pd.read_csv(path, low_memory=False)
    if "ask_valuation" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["name"], "desc": df["summary"],
        "deal": df["is_deal"].map(_as_deal),
        "ask": pd.to_numeric(df["ask_amt"], errors="coerce"),
        "valuation": pd.to_numeric(df["ask_valuation"], errors="coerce"),
        "category": df.get("category"),
        "year": df["air_date"].map(parse_year),
        "investors": df.get("investors"), "country": "United States",
    })


def _deals_export(path) -> pd.DataFrame | None:
    """Sharktankpitchesdeals.csv - description plus a 0/1 deal flag."""
    df = pd.read_csv(path, low_memory=False, encoding="utf-8-sig")
    if "Pitched_Business_Identifier" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["Pitched_Business_Identifier"],
        "desc": df["Pitched_Business_Desc"],
        "deal": df["Deal_Status"].map(_as_deal),
        "ask": None, "valuation": None, "category": None,
        # Season_Epi_code is packed as SEE (e.g. 826 = season 8, episode 26).
        "year": pd.to_numeric(df["Season_Epi_code"], errors="coerce")
                  .floordiv(100).add(US_S1_YEAR),
        "investors": df.get("Deal_Shark"), "country": "United States",
    })


def _classic_export(path) -> pd.DataFrame | None:
    """shark_tank.csv - has the founder's stated ask and valuation."""
    df = pd.read_csv(path, low_memory=False)
    if "askedFor" not in df.columns:
        return None
    return pd.DataFrame({
        "name": df["title"], "desc": df["description"],
        "deal": df["deal"].map(_as_deal),
        "ask": pd.to_numeric(df["askedFor"], errors="coerce"),
        "valuation": pd.to_numeric(df["valuation"], errors="coerce"),
        "category": df.get("category"),
        "year": pd.to_numeric(df["season"], errors="coerce").add(US_S1_YEAR),
        # Shark names are the panel, not the funders, so they are dropped
        # rather than written into `investors` where they would read as
        # backers of every pitch in the episode.
        "investors": None,
        "country": "United States",
    })


def _india_export(path) -> pd.DataFrame | None:
    """dataset.csv - Shark Tank India season 1, one row per pitch."""
    df = pd.read_csv(path, low_memory=False)
    if not {"company", "idea", "deal"}.issubset(df.columns):
        return None
    return pd.DataFrame({
        "name": df["company"], "desc": df["idea"],
        # 'deal' here is the terms text ('75 lakhs for 18% equity') or blank.
        "deal": df["deal"].map(
            lambda x: None if pd.isna(x) or str(x).strip() in {"", "nan"}
            else (False if "no deal" in str(x).lower() else True)),
        "ask": None, "valuation": None, "category": None,
        "year": IN_S1_YEAR, "investors": None, "country": "India",
    })


READERS = (_pitches_export, _deals_export, _classic_export, _india_export)


def _read_any(path) -> pd.DataFrame | None:
    for reader in READERS:
        try:
            out = reader(path)
        except (KeyError, ValueError, pd.errors.ParserError):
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
    df["c_desc"] = df["desc"].map(lambda x: clean_text(x, 600))
    df = df[df["c_name"].notna() & df["c_desc"].notna()]

    # The same business appears in several exports. Keep the row with an
    # outcome recorded, then the longest description.
    df["_rank"] = df["deal"].notna().astype(int) * 1000 + df["c_desc"].str.len()
    df = (df.sort_values("_rank", ascending=False)
            .drop_duplicates(subset=["c_name"])
            .reset_index(drop=True))

    cls = batch_classify((df["c_name"] + ". " + df["c_desc"]).tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        deal = r.deal if r.deal in (True, False) else None
        year = None if pd.isna(r.year) else int(r.year)
        ask = None if pd.isna(r.ask) else float(r.ask)
        val = None if pd.isna(r.valuation) else float(r.valuation)
        verdict = ("secured investment from a shark" if deal is True
                   else "was turned down by the investors" if deal is False
                   else "pitched to investors")
        desc = (f"{r.c_desc} Pitched on Shark Tank"
                f"{f' in {year}' if year else ''} and {verdict}"
                f"{f', asking ${ask:,.0f}' if ask else ''}.")
        out.append(StartupRecord(
            startup_name=r.c_name,
            source=SOURCE,
            description=desc,
            # The export's own category is trusted ahead of the keyword
            # classifier here, which is the opposite of every other adapter.
            # The taxonomy is built for software and reads consumer goods
            # badly - it labelled Pluie, a self-sanitizing baby changing
            # table, as Cybersecurity, on the strength of the word
            # 'sanitizing'. Where no category ships, these fall back to a
            # plain consumer-products label rather than a confident wrong one.
            industry=clean_text(r.category, 60) or _CONSUMER_DEFAULT,
            sub_industry=cls["industry"][i],
            country=r.country,
            business_model=cls["business_model"][i],
            evidence_year=year,
            valuation=val,
            # A televised deal is confirmed investment. A rejection is NOT
            # evidence the company never raised elsewhere, so it stays None
            # rather than False.
            funding_signal=True if deal is True else None,
            funding=None,
            pitch_outcome=deal,
            pitch_ask=ask,
            investors=[s.strip(" '\"[]") for s in str(r.investors).split(",")
                       if r.investors and str(r.investors) != "nan"][:6],
            status="Unknown",
            record_type="pitch",
            # Left unset on purpose. Most Shark Tank businesses are physical
            # consumer goods rather than software products, and the text-based
            # product check in etl classifies them more honestly than a blanket
            # rule here would.
            record_id=make_id("st", r.c_name),
            text_blob=build_text_blob(r.c_name, r.c_desc, r.category,
                                      "startup pitch to investors"),
        ))
    return out
