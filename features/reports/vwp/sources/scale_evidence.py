"""Five small, high-density sources of SCALE and OUTCOME evidence.

None of these adds meaningful corpus volume - 2,200 records between them
against 96,000 from the global directory. They are loaded because of what a
single row contains rather than how many rows there are, and because etl's
dedup merges them into companies that are already present, upgrading records
rather than appending to them.

    top_100_saas_companies_2025.csv   100  ARR. The only revenue figures in
                                           the entire knowledge base. Every
                                           other source can say a company
                                           raised; these say what it earns.
    emergingunicorn_companies.csv     392  Post-money valuations for companies
                                           BELOW $1B. The unicorn list is a
                                           survivor cut at exactly $1B, so
                                           the corpus previously had a cliff:
                                           companies were either unicorns or
                                           had no valuation at all.
    Largest US Venture Funding
      Deals Of 2023.csv               171  Disclosed 2023 round sizes, which
                                           is the corpus's thinnest year for
                                           amounts.
    acquisitions_update_2021.csv    1,455  Big-tech acquisition history back
                                           to 1988, with prices where public.
                                           Exit evidence, kept in exit_price.
    Startup Failure (Finance and
      Insurance).csv                   47  Curated post-mortems with a stated
                                           cause of death and a 12-way failure
                                           taxonomy. Tiny, and the only
                                           narrative failure data available.

A note on the failure file: 47 rows cannot support a statistic and are never
used as one. They are loaded so that a fintech idea retrieves the companies
that tried it and died, with the reason attached, which is worth more as one
quoted sentence in a report than as a percentage.
"""
from __future__ import annotations
import pandas as pd

from ..schema import StartupRecord
from ..parsers import (parse_money, parse_year, split_list, canon_country,
                       parse_location)
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

# Placeholders that several of these exports use to mean "not known". Mapped
# to None before anything else touches the value, so a dash never reaches a
# description, an industry facet or a number parser.
_NULLISH = {"-", "--", "n/a", "na", "nan", "none", "", "unknown", "undisclosed"}


def _nz(raw):
    return None if raw is None or str(raw).strip().lower() in _NULLISH else raw


# ------------------------------------------------------------ SaaS top 100
def load_saas_top100(path) -> list[StartupRecord]:
    SOURCE = "Top 100 SaaS Companies 2025"
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Company Name"))
        if not name:
            continue
        city, country = parse_location(r.get("HQ"))
        arr = parse_money(r.get("ARR"))
        val = parse_money(r.get("Valuation"))
        funding = parse_money(r.get("Total Funding"))
        founded = parse_year(r.get("Founded Year"))
        industry = clean_text(r.get("Industry"), 60)
        product = clean_text(r.get("Product"), 200)
        rating = pd.to_numeric(r.get("G2 Rating"), errors="coerce")
        desc = (f"{name} is a {industry or 'software'} company"
                f"{' founded in ' + str(founded) if founded else ''}"
                f"{' based in ' + city if city else ''}."
                f"{' Its products include ' + product + '.' if product else ''}"
                f"{f' It reports approximately ${arr:,.0f} in annual recurring revenue.' if arr else ''}")
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            industry=industry, city=city, country=country,
            founded_year=founded, evidence_year=founded,
            funding=funding, valuation=val, revenue=arr,
            funding_signal=True, status="Active",
            investors=split_list(r.get("Top Investors"), limit=6),
            # G2 is a buyer-review platform, so its rating is the same KIND of
            # evidence as a Product Hunt rating: users reacting to a shipped
            # product. It is written to the demand layer for that reason, with
            # no review count, which keeps it out of the "well received"
            # count that requires 10+ reviews.
            demand_rating=None if pd.isna(rating) else float(rating),
            record_type="startup", is_tech_product=True,
            record_id=make_id("saas", name),
            text_blob=build_text_blob(name, desc, industry, product,
                                      "SaaS software company"),
        ))
    return out


# ------------------------------------------------------ emerging unicorns
def load_emerging_unicorns(path) -> list[StartupRecord]:
    SOURCE = "Emerging Unicorn Watchlist"
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("company_name"))
        if not name:
            continue
        val = parse_money(r.get("post_money_value"))
        eq = parse_money(r.get("total_eq_funding"))
        country = canon_country(r.get("country"))
        desc = (f"{name} is a venture-backed company"
                f"{' based in ' + country if country else ''} approaching "
                f"unicorn status"
                f"{f', valued at ${val:,.0f}' if val else ''}"
                f"{f' having raised ${eq:,.0f} in equity funding' if eq else ''}.")
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            country=country, valuation=val, funding=eq, funding_signal=True,
            status="Active",
            investors=split_list(r.get("lead_investors"), limit=6),
            record_type="startup", is_tech_product=True,
            record_id=make_id("emu", name),
            text_blob=build_text_blob(name, desc, r.get("region"),
                                      "emerging unicorn high growth startup"),
        ))
    return out


# ---------------------------------------------------------- 2023 megadeals
def load_mega_deals_2023(path) -> list[StartupRecord]:
    SOURCE = "Largest US Venture Deals 2023"
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Company"))
        if not name:
            continue
        amount = parse_money(r.get("Amount"))
        val = parse_money(r.get("Valuation"))
        industry = clean_text(r.get("Industry"), 60)
        leads = split_list(r.get("Lead investors"), limit=6)
        desc = (f"{name} is a {industry or 'technology'} company that raised "
                f"{f'${amount:,.0f}' if amount else 'a major round'} in 2023"
                f"{f', led by {leads[0]}' if leads else ''}"
                f"{f', at a ${val:,.0f} valuation' if val else ''}.")
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            industry=industry, country="United States",
            funding=amount, valuation=val, funding_signal=True,
            evidence_year=parse_year(r.get("Date reported")) or 2023,
            investors=leads, status="Active",
            record_type="startup", is_tech_product=True,
            record_id=make_id("mega23", name),
            text_blob=build_text_blob(name, desc, industry,
                                      "large venture funding round"),
        ))
    return out


# ------------------------------------------------------ big-tech M&A history
def load_bigtech_acquisitions(path) -> list[StartupRecord]:
    """One record per ACQUIRED company - the outcome, not the acquirer.

    Rows are keyed on the acquirer (Apple, Google, ...) but the evidence a
    founder needs is about the company that got bought, so the acquired
    company is what becomes the record. Price goes to exit_price, never to
    valuation, so an exit multiple is not later counted as a live company's
    worth in the unicorn tally.
    """
    SOURCE = "Big Tech Acquisitions 1988-2021"
    df = pd.read_csv(path, low_memory=False)
    texts, rows = [], []
    for _, r in df.iterrows():
        name = clean_name(r.get("Acquired Company"))
        parent = clean_name(r.get("Parent Company"))
        if not name or not parent:
            continue
        year = parse_year(r.get("Acquisition Year"))
        price = parse_money(_nz(r.get("Acquisition Price")))
        # This export writes '-' for every unknown, in every column. Left
        # alone it produced descriptions ending 'Its technology became part
        # of -.' and would have put '-' into the industry facet.
        business = clean_text(_nz(r.get("Business")), 80)
        derived = clean_text(_nz(r.get("Derived Products")), 120)
        country = canon_country(_nz(r.get("Country")))
        desc = (f"{name} was a {business or 'technology'} company acquired by "
                f"{parent}{f' in {year}' if year else ''}"
                f"{f' for ${price:,.0f}' if price else ''}."
                f"{f' Its technology became part of {derived}.' if derived else ''}")
        texts.append(desc)
        rows.append((name, parent, year, price, business, derived, country, desc))

    cls = batch_classify(texts)
    out = []
    for i, (name, parent, year, price, business, derived, country, desc) in \
            enumerate(rows):
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            industry=cls["industry"][i] or business,
            sub_industry=business if cls["industry"][i] else None,
            country=country, evidence_year=year,
            exit_price=price,          # NOT valuation - see docstring
            status="Acquired",
            funding_signal=True,
            investors=[parent],
            business_model=cls["business_model"][i],
            record_type="startup", is_tech_product=True,
            record_id=make_id("bta", name, str(year)),
            text_blob=build_text_blob(name, desc, business, derived,
                                      f"acquired by {parent} exit"),
        ))
    return out


# -------------------------------------------------------- unicorn enrichment
def load_unicorn_enrich(path) -> list[StartupRecord]:
    """Unicorn_Companies (1).csv - the same ~1,000 unicorns, better annotated.

    config.py excludes five duplicate unicorn exports, and rightly: re-loading
    the same 1,200 companies inflates every count. This one is loaded anyway
    because it is the only export carrying FOUNDED YEAR and TOTAL RAISED
    alongside the valuation.

    That matters for one specific number. The existing unicorn adapter writes
    `date joined the $1B club` to evidence_year and is careful to say so,
    because a founding date was not available. With founding years, the report
    can say how long these companies took to get there - which is a question
    a founder actually asks - instead of only when they arrived.

    These records dedup onto the existing unicorn records by name, so the net
    effect is enrichment, not 1,037 new companies.
    """
    SOURCE = "Unicorn List (with founding years)"
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Company"))
        if not name:
            continue
        founded = parse_year(r.get("Founded Year"))
        joined = parse_year(r.get("Date Joined"))
        val = parse_money(r.get("Valuation ($B)"), default_unit=1e9)
        raised = parse_money(r.get("Total Raised"))
        industry = clean_text(r.get("Industry"), 60)
        city = clean_text(r.get("City"), 60)
        stage = clean_text(r.get("Financial Stage"), 40)
        exits = pd.to_numeric(r.get("Portfolio Exits"), errors="coerce")
        took = (f" It took {joined - founded} years from founding to reach $1B."
                if founded and joined and joined >= founded else "")
        desc = (f"{name} is a {industry or 'technology'} company"
                f"{' founded in ' + str(founded) if founded else ''}"
                f"{' in ' + city if city else ''}"
                f"{f', now valued at ${val:,.0f}' if val else ''}"
                f"{f' having raised ${raised:,.0f}' if raised else ''}.{took}")
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            industry=industry, city=city,
            country=canon_country(r.get("Country")),
            founded_year=founded,
            # Founding year now available, so this is a real age signal rather
            # than the date-joined stand-in the other unicorn adapter uses.
            evidence_year=founded or joined,
            valuation=val, funding=raised, funding_signal=True,
            status="Public" if str(stage).upper() == "IPO" else "Active",
            investors=split_list(r.get("Select Inverstors"), limit=8),
            record_type="startup", is_tech_product=True,
            record_id=make_id("unie", name),
            text_blob=build_text_blob(
                name, desc, industry, city,
                "unicorn billion dollar valuation",
                f"{int(exits)} portfolio exits" if pd.notna(exits) and exits else None),
        ))
    return out


# --------------------------------------------------------- failure autopsies
# The file's 12 one-hot columns, mapped to readable causes.
FAILURE_FLAGS = {
    "Giants": "outcompeted by incumbents",
    "No Budget": "ran out of money",
    "Competition": "lost to direct competitors",
    "Poor Market Fit": "never found product-market fit",
    "Acquisition Stagnation": "stalled after being acquired",
    "Platform Dependency": "depended on a platform that changed",
    "Monetization Failure": "could not monetise",
    "Niche Limits": "the niche was too small",
    "Execution Flaws": "execution failures",
    "Trend Shifts": "the market moved away",
    "Toxicity/Trust Issues": "lost user trust",
    "Regulatory Pressure": "regulatory pressure",
    "Overhype": "could not live up to its own hype",
}


def load_startup_failures(path) -> list[StartupRecord]:
    SOURCE = "Startup Failure Post-Mortems"
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Name"))
        if not name:
            continue
        did = clean_text(r.get("What They Did"), 300)
        why = clean_text(r.get("Why They Failed"), 300)
        lesson = clean_text(r.get("Takeaway"), 200)
        raised = parse_money(r.get("How Much They Raised"))
        years = str(r.get("Years of Operation") or "")
        start = parse_year(years.split("-")[0])
        end = parse_year(years.split("-")[-1])
        causes = [label for col, label in FAILURE_FLAGS.items()
                  if str(r.get(col)).strip() in {"1", "1.0", "True"}]
        reason = "; ".join(causes) or (why or None)
        desc = (f"{name} ({years}) {did or 'operated in financial services'}. "
                f"It shut down: {why or 'reasons undisclosed'}."
                f"{f' Raised ${raised:,.0f} before closing.' if raised else ''}"
                f"{f' Lesson: {lesson}' if lesson else ''}")
        out.append(StartupRecord(
            startup_name=name, source=SOURCE, description=desc,
            industry=clean_text(r.get("Sector"), 60) or "FinTech",
            founded_year=start, evidence_year=start,
            funding=raised, funding_signal=bool(raised) or None,
            status="Dead",
            distress_signal=True,
            failure_reason=reason,
            layoff_year=end,
            record_type="startup", is_tech_product=True,
            record_id=make_id("fail", name),
            text_blob=build_text_blob(name, did, why, lesson, reason,
                                      "failed startup shut down post-mortem"),
        ))
    return out
