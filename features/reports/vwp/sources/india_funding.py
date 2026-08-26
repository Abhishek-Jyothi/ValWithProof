"""Indian startup funding rounds - 17 exports, ~10,600 round-level records.

The single biggest fix available to the corpus's worst number
----------------------------------------------------------------
v1/v2 carried a disclosed funding amount for 317 of 44,902 records - 0.7%.
Every median-raise figure in the report was therefore computed from a handful
of companies, and `stats.py` correctly refused to present it as a benchmark.

These files are round-level: a row is "company X raised $Y from Z on date D",
so the amount is the point of the record rather than an optional extra. That
makes them worth far more per row than another company directory.

Rolling rounds up into companies
--------------------------------
A company that raised five times appears five times. Left alone it would be
five competitors in the retrieval set and five entries in a median. Rounds are
therefore aggregated per company: `funding` becomes the SUM of disclosed
rounds, `evidence_year` the earliest round year, and investors are unioned
across rounds.

Amount parsing is the delicate part
-----------------------------------
These exports are Indian-sourced and mix conventions freely:
  * '20,00,00,000' is lakh/crore grouping for 200,000,000 - a naive
    comma-strip reads it correctly at 200000000, which is why commas are
    simply removed rather than treated as thousands separators.
  * startup_cleaned.csv stores amounts in CRORE ('1650.0' = Rs 1,650 crore),
    not USD. It gets its own converter; treating that column as dollars would
    understate BYJU'S 2020 round by four orders of magnitude.
  * 'N/A', 'undisclosed', 'unknown' and blanks all mean the round happened but
    the amount was not published - so funding_signal is True while funding
    stays None. Writing 0 there would drag every median toward zero.

Caveat carried into the report: this is a geographically concentrated sample.
It improves the corpus's read on raise SIZES generally, but the company mix it
adds is Indian, and country is recorded as such so that bias is visible rather
than silent.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord
from ..parsers import parse_money, parse_year, split_list, canon_country
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob, norm_key

SOURCE = "Indian Startup Funding Rounds"

# Rs per USD. A single rate across a 2015-2025 span is an approximation, and
# it is stated here rather than hidden: rounds are reported as raised, not
# inflation- or FX-adjusted, so amounts are indicative of scale, not exact.
INR_PER_USD = 83.0
CRORE = 1e7          # 1 crore = 10,000,000 rupees

# Upper sanity bound on a single company's total, applied to THIS source only.
#
# The largest verified Indian private round is Flipkart's $2.5B SoftBank round
# in 2017, and these files agree with that figure. They also contain rows that
# cannot be right: 'Alteria Capital $150,000,000,000' (a venture debt fund,
# recorded at roughly the GDP of a small country) and 'Rapido Bike Taxi
# $3.9B' (a rupee figure entered into a column labelled USD - the real round
# was about Rs 390 crore, near $47M).
#
# There is no way to tell from inside the row which of those it is, so an
# amount above the bound is DISCARDED rather than rescaled - guessing a
# currency would silently invent a number. funding_signal stays True, so the
# company still counts as funded; only the untrustworthy figure is dropped,
# which is the same treatment an undisclosed round already gets.
MAX_PLAUSIBLE_TOTAL_USD = 5e9

# Each export names the same fields differently. `unit` declares the native
# scale of the amount column so parse_money is never guessing.
COLUMN_MAPS = [
    # startup_funding.csv (and the 12 monthly 2015 files, same shape)
    {"name": ["Startup Name"], "industry": ["Industry Vertical"],
     "sub": ["SubVertical"], "city": ["City  Location", "City / Location"],
     "investors": ["Investors Name", "Investors’ Name"],
     "round": ["InvestmentnType", "InvestmentType"],
     "amount": ["Amount in USD", "Amount (in USD)"],
     "date": ["Date dd/mm/yyyy", "Date(dd/mm/yyyy)"],
     # 'Remarks' is NOT read as a description. It holds round notes like
     # 'Series B', and feeding that to the industry classifier as though it
     # described the business is how Shuttl, a bus-commuting service, came
     # out labelled Marketing & AdTech.
     "desc": [], "unit": "usd"},
    # startup_cleaned.csv - amounts in CRORE
    {"name": ["startup"], "industry": ["vertical"], "sub": ["subvertical"],
     "city": ["city"], "investors": ["investors"], "round": ["round"],
     "amount": ["amount"], "date": ["date"], "desc": [], "unit": "crore"},
    # Indian Startup.csv - has a real 'what it does' description
    {"name": ["Company/Brand"], "industry": ["Sector"], "sub": [],
     "city": ["Headquarters"], "investors": ["Investor/s"], "round": ["Stage"],
     "amount": ["Amount"], "date": ["Date ", "Founded"],
     "desc": ["What it does"], "unit": "usd"},
    # indian_startup_funding_2020_2025_sample.csv
    {"name": ["Startup"], "industry": ["Industry"], "sub": ["SubVertical"],
     "city": ["City"], "investors": ["Investors"], "round": ["InvestmentType"],
     "amount": ["InvestmentAmount_USD"], "date": ["Date"], "desc": [],
     "unit": "usd"},
    # Listofstartups.csv - incubator-backed, no amounts but real descriptions
    {"name": ["Name of the startup"], "industry": ["Sector"], "sub": [],
     "city": ["Location of company"], "investors": ["Incubation Center"],
     "round": [], "amount": [], "date": [], "desc": ["Company profile"],
     "unit": "usd"},
]


def _pick(df: pd.DataFrame, names: list[str]):
    for n in names:
        if n in df.columns:
            return df[n]
    return pd.Series([None] * len(df), index=df.index, dtype=object)


def _read(path) -> pd.DataFrame | None:
    try:
        df = pd.read_csv(path, low_memory=False, encoding="utf-8",
                         encoding_errors="replace")
    except (FileNotFoundError, pd.errors.EmptyDataError, pd.errors.ParserError):
        return None
    df.columns = [str(c).lstrip("﻿") for c in df.columns]
    for cmap in COLUMN_MAPS:
        if any(n in df.columns for n in cmap["name"]):
            out = pd.DataFrame({
                k: _pick(df, cmap[k]) for k in
                ("name", "industry", "sub", "city", "investors", "round",
                 "amount", "date", "desc")})
            out["unit"] = cmap["unit"]
            return out
    return None


def _amount(raw, unit: str):
    """Returns USD, or None when the round happened but was undisclosed."""
    # Cleaned BEFORE parsing, not after: these cells carry literal '\xc2\xa0'
    # escape text, and a number parser run over that reads the 2 in 'xc2'.
    s = clean_text(raw, 60)
    if s is None or s.strip().lower() in {
            "", "nan", "n/a", "na", "none", "-", "undisclosed", "unknown",
            "undisclosed amount", "unknown amount"}:
        return None
    val = parse_money(s)
    if val is None or val <= 0:
        return None
    return val * CRORE / INR_PER_USD if unit == "crore" else val


def load(paths) -> list[StartupRecord]:
    if not isinstance(paths, (list, tuple)):
        paths = [paths]
    frames = [f for f in (_read(p) for p in paths) if f is not None]
    if not frames:
        return []
    rounds = pd.concat(frames, ignore_index=True)

    rounds["c_name"] = rounds["name"].map(clean_name)
    rounds = rounds[rounds["c_name"].notna()]
    rounds["key"] = rounds["c_name"].map(norm_key)
    rounds = rounds[rounds["key"].str.len() > 1]

    rounds["usd"] = [
        _amount(a, u) for a, u in zip(rounds["amount"], rounds["unit"])]
    rounds["yr"] = rounds["date"].map(parse_year)
    # The same round reported in both a monthly file and the annual roll-up.
    rounds = rounds.drop_duplicates(subset=["key", "yr", "usd", "round"])

    texts, rows = [], []
    for key, g in rounds.groupby("key", sort=False):
        name = g["c_name"].iloc[0]
        amounts = g["usd"].dropna()
        total = float(amounts.sum()) if len(amounts) else None
        if total is not None and total > MAX_PLAUSIBLE_TOTAL_USD:
            total = None       # see MAX_PLAUSIBLE_TOTAL_USD
        years = g["yr"].dropna()
        first_year = int(years.min()) if len(years) else None
        last_year = int(years.max()) if len(years) else None
        n_rounds = int(len(g))

        def first(col, n=90):
            s = g[col].dropna()
            return clean_text(s.iloc[0], n) if len(s) else None

        industry, sub = first("industry", 70), first("sub", 70)
        city, desc = first("city", 60), first("desc", 500)
        stage = first("round", 50)
        investors = []
        for cell in g["investors"].dropna():
            investors.extend(split_list(cell, limit=6))
        investors = list(dict.fromkeys(investors))[:12]

        raised = (f"raised ${total:,.0f} across {n_rounds} disclosed round"
                  f"{'s' if n_rounds > 1 else ''}" if total else
                  "has raised funding on undisclosed terms")
        sent = (desc or f"{name} is a {industry or 'technology'} company"
                        f"{' based in ' + city if city else ''} in India.")
        sent = (f"{sent} It {raised}"
                f"{f' between {first_year} and {last_year}' if first_year and last_year and first_year != last_year else (f' in {first_year}' if first_year else '')}"
                f"{f', most recently at {stage} stage' if stage else ''}"
                f"{f', from investors including {investors[0]}' if investors else ''}.")
        texts.append(sent)
        rows.append(dict(name=name, industry=industry, sub=sub, city=city,
                         total=total, first_year=first_year, stage=stage,
                         investors=investors, sent=sent, desc=desc))

    # Classified on the DESCRIPTION only, never on the sentence assembled
    # above. That sentence is mostly funding boilerplate - 'raised $87M across
    # 8 rounds ... Growth Equity' - and the keyword taxonomy scores it on
    # words like 'growth' and 'equity'. Shuttl, a bus-commuting service whose
    # own row says 'Transportation', came out as Marketing & AdTech that way.
    # Where a source vertical exists it wins outright; the classifier only
    # fills in when the row has a real description and no vertical.
    cls = batch_classify([r["desc"] or "" for r in rows])
    out = []
    for i, row in enumerate(rows):
        out.append(StartupRecord(
            startup_name=row["name"],
            source=SOURCE,
            description=row["sent"],
            industry=row["industry"] or cls["industry"][i],
            sub_industry=row["sub"] or (cls["industry"][i]
                                        if row["industry"] else None),
            city=row["city"],
            country="India",
            funding=row["total"],
            # True even when the amount is undisclosed: the record exists
            # because a round happened.
            funding_signal=True,
            evidence_year=row["first_year"],
            investors=row["investors"],
            business_model=cls["business_model"][i],
            status="Unknown",
            record_type="startup",
            record_id=make_id("inf", row["name"]),
            text_blob=build_text_blob(row["name"], row["desc"], row["sent"],
                                      row["industry"], row["sub"]),
        ))
    return out
