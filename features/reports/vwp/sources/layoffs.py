"""Layoff trackers - the corpus's first real record of companies CONTRACTING.

Four overlapping exports of the same public layoff trackers, ~10,400 raw
events covering ~3,000 distinct companies between 2020 and mid-2026.

Why this source exists
----------------------
Every other dataset in the knowledge base is a survivor list. Directories list
companies that exist, funding databases list companies that raised, unicorn
lists list companies that won. v1 had exactly 26 records with status 'Dead' out
of 44,902, which meant the "success rate" of any market was computed almost
entirely from companies that had not yet had the chance to fail.

Layoffs are the largest *dated, real, negative* signal available. They are not
a death certificate - plenty of companies cut staff and recover - so they are
recorded as `distress_signal`, kept separate from `status`, and never used to
mark a company dead.

Three cautions carried into the report
--------------------------------------
  * Coverage is tech-and-US-heavy and only starts in 2020, so the absence of a
    layoff record for a 2013 company means nothing at all.
  * These trackers list only companies that HAD layoffs. There is no roster of
    companies that did not, so `distress_signal` is tri-state: absence is
    unknown, never "healthy". A rate computed against the whole corpus would be
    a statement about tracker coverage.
  * Events are per-company-per-date. They are aggregated to one record per
    company here so a company with six rounds of cuts does not appear as six
    separate competitors.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord
from ..parsers import parse_year, canon_country, parse_location
from .base import clean_text, clean_name, make_id, build_text_blob, norm_key

SOURCE = "Layoff Trackers 2020-2026"

# The keyword classifier is deliberately NOT used on these records. The only
# text available is a sentence this adapter writes about a layoff, and that
# sentence necessarily contains 'cut jobs', 'staff' and 'layoffs' - which the
# taxonomy reads as HR & Future of Work. Patreon came out classified as an HR
# company. The trackers ship their own industry label, so it is mapped
# directly instead; where they do not, industry is left unknown, which is
# honest and costs nothing because these records exist for the distress flag.
INDUSTRY_ALIAS = {
    "media": "Media & Entertainment", "retail": "E-Commerce & Retail",
    "finance": "FinTech", "fintech": "FinTech", "crypto": "FinTech",
    "healthcare": "HealthTech", "food": "FoodTech",
    "transportation": "Mobility & Transport", "logistics": "Logistics & Supply Chain",
    "real estate": "PropTech & Real Estate", "construction": "PropTech & Real Estate",
    "education": "EdTech", "consumer": "Consumer Apps",
    "marketing": "Marketing & AdTech", "sales": "Marketing & AdTech",
    "hr": "HR & Future of Work", "recruiting": "HR & Future of Work",
    "travel": "Travel & Hospitality", "security": "Cybersecurity",
    "infrastructure": "Developer Tools & Infrastructure",
    "data": "Data & Analytics", "ai": "Artificial Intelligence",
    "energy": "Climate & Sustainability", "hardware": "Hardware & IoT",
    "aerospace": "Hardware & IoT", "manufacturing": "Industrials & Manufacturing",
    "legal": "LegalTech", "support": "Enterprise Software",
    "product": "Enterprise Software", "other": None, "unknown": None,
}


def _map_industry(raw):
    s = clean_text(raw, 60)
    if not s:
        return None
    return INDUSTRY_ALIAS.get(s.strip().lower(), s)

# Each export names the same six concepts differently. Mapped rather than
# renamed in place so an added export is one dict entry, not a new branch.
COLUMN_MAPS = [
    # layoffs.csv
    {"company": "company", "location": "location", "count": "total_laid_off",
     "date": "date", "pct": "percentage_laid_off", "industry": "industry",
     "stage": "stage", "raised_musd": "funds_raised", "country": "country"},
    # layoffs_data.csv
    {"company": "Company", "location": "Location_HQ", "count": "Laid_Off_Count",
     "date": "Date", "pct": "Percentage", "industry": "Industry",
     "stage": "Stage", "raised_musd": "Funds_Raised", "country": "Country"},
    # Cleaned_tech_layoffs.csv
    {"company": "Company", "location": "Location_HQ", "count": "Laid_Off",
     "date": "Date_layoffs", "pct": "Percentage", "industry": "Industry",
     "stage": "Stage", "raised_musd": "Money_Raised_in__mil",
     "country": "Country"},
    # tech_layoffs.csv
    {"company": "company", "location": "headquarter_location",
     "count": "total_layoffs", "date": "reported_date",
     "pct": "impacted_workforce_percentage", "industry": "industry",
     "stage": None, "raised_musd": None, "country": None},
]

# 'Series C' etc. is a funding-stage label, so its presence is itself evidence
# the company raised. 'Unknown'/'Private'/'Post-IPO' are not.
_RAISED_STAGES = ("seed", "series", "angel", "pre-seed", "growth", "private equity")


def _read(path) -> pd.DataFrame | None:
    """Read one export and rename it into the common column names."""
    try:
        df = pd.read_csv(path, low_memory=False, encoding="utf-8",
                         encoding_errors="replace")
    except (FileNotFoundError, pd.errors.EmptyDataError):
        return None
    for cmap in COLUMN_MAPS:
        if cmap["company"] in df.columns and cmap["count"] in df.columns:
            out = pd.DataFrame()
            for canon, raw in cmap.items():
                out[canon] = df[raw] if raw and raw in df.columns else None
            return out
    return None


def load(paths) -> list[StartupRecord]:
    if not isinstance(paths, (list, tuple)):
        paths = [paths]
    frames = [f for f in (_read(p) for p in paths) if f is not None]
    if not frames:
        return []
    ev = pd.concat(frames, ignore_index=True)

    ev["name"] = ev["company"].map(clean_name)
    ev = ev[ev["name"].notna()]
    ev["key"] = ev["name"].map(norm_key)
    ev = ev[ev["key"].str.len() > 1]

    ev["n"] = pd.to_numeric(ev["count"], errors="coerce")
    ev["yr"] = ev["date"].map(parse_year)
    # Percentages arrive both as 0.2 and as 20.0 for the same idea. Anything
    # at or below 1 is a fraction; above 1 is already a percentage.
    pct = pd.to_numeric(ev["pct"], errors="coerce")
    ev["pct_n"] = pct.where(pct > 1, pct * 100)
    ev["raised"] = pd.to_numeric(ev["raised_musd"], errors="coerce") * 1e6

    # De-duplicate identical events reported by several trackers, then roll up
    # to one record per company.
    ev = ev.drop_duplicates(subset=["key", "yr", "n"])

    texts, rows = [], []
    for key, g in ev.groupby("key", sort=False):
        name = g["name"].iloc[0]
        total = g["n"].sum(skipna=True)
        biggest = g["n"].max(skipna=True)
        last_year = g["yr"].max(skipna=True)
        n_events = int(len(g))
        def modal(col, n=80):
            """Most frequent value, not the first.

            A company with 20 layoff events has 20 rows whose location is
            wherever that particular cut landed. Taking row zero put Amazon
            in Port St. Lucie; the mode recovers the headquarters.
            """
            s = g[col].dropna()
            if s.empty:
                return None
            return clean_text(s.mode().iloc[0], n)

        industry = modal("industry", 60)
        loc = modal("location", 80)
        stage = modal("stage", 40)
        country = canon_country(modal("country", 60))
        raised = g["raised"].max(skipna=True)
        pct_max = g["pct_n"].max(skipna=True)

        city, loc_country = parse_location(loc)
        # Prose, not a field dump: this string is what gets embedded, and a
        # readable sentence retrieves far better than 'Patreon Media 93 2026'.
        cut = (f"cut {int(total):,} jobs" if pd.notna(total) and total > 0
               else "announced layoffs")
        sent = (f"{name} is a {industry or 'technology'} company"
                f"{' based in ' + city if city else ''}. It {cut}"
                f"{f' ({pct_max:.0f}% of staff)' if pd.notna(pct_max) else ''}"
                f"{f' across {n_events} rounds of layoffs' if n_events > 1 else ''}"
                f"{f', most recently in {int(last_year)}' if pd.notna(last_year) else ''}"
                f"{f'. At the time it was at {stage} stage' if stage and stage.lower() not in ('unknown', 'nan') else ''}.")
        texts.append(sent)
        rows.append(dict(
            name=name, industry=industry, city=city,
            country=country or loc_country, stage=stage, raised=raised,
            total=total, biggest=biggest, last_year=last_year, sent=sent))

    out = []
    for i, row in enumerate(rows):
        stage = (row["stage"] or "").lower()
        raised = row["raised"]
        funded = True if (any(s in stage for s in _RAISED_STAGES)
                          or (pd.notna(raised) and raised > 0)) else None
        out.append(StartupRecord(
            startup_name=row["name"],
            source=SOURCE,
            description=row["sent"],
            industry=_map_industry(row["industry"]),
            sub_industry=None,
            city=row["city"],
            country=row["country"],
            # Deliberately NOT 'Dead'. A layoff is contraction, not closure,
            # and marking it Dead would corrupt every survival rate.
            status="Unknown",
            evidence_year=None if pd.isna(row["last_year"]) else int(row["last_year"]),
            funding=None if pd.isna(raised) else float(raised),
            funding_signal=funded,
            distress_signal=True,
            layoff_count=None if pd.isna(row["total"]) else int(row["total"]),
            layoff_year=None if pd.isna(row["last_year"]) else int(row["last_year"]),
            record_type="startup",
            is_tech_product=True,
            record_id=make_id("lay", row["name"]),
            text_blob=build_text_blob(row["name"], row["sent"],
                                      row["industry"], "layoffs downsizing"),
        ))
    return out
