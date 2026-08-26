"""Pricing guidance from an industry benchmark table.

PROVENANCE - read this before treating anything here as evidence.

Every other number in this report is arithmetic over companies retrieved from
the 278k-record knowledge base. This module is NOT that. It reads a small
curated reference table (data/pricing_benchmarks.csv) that states, for ten
broad software categories, the price band products in that category typically
charge and the plan names they typically ship.

The source file arrived as 1,000 rows, but it holds exactly ten distinct
facts: each industry has ONE pricing string and ONE plan set, repeated 100
times against placeholder product names ("AI Chatbot 1" ... "AI Chatbot 100").
It is a lookup table someone wrote down, not a survey of 1,000 companies, and
config.py's exclusion list exists precisely because synthetic rows that look
like observations are worse than obviously curated ones. So it is loaded as
ten rows, labelled a benchmark everywhere it surfaces, and carries its own
caveat into the report's Limitations section.

What that means practically: use it to sanity-check that a price point is in
the right order of magnitude. Do not quote it as market research, and never
present it as something measured about the comparable companies.
"""
from __future__ import annotations
import math
import re
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import pandas as pd

import config

BENCHMARK_CSV = config.DATA_DIR / "pricing_benchmarks.csv"

# The knowledge base taxonomy has 20 industries; the benchmark table has 10
# broad software categories, and they are not the same vocabulary. EdTech,
# FoodTech, HealthTech and the rest have no row of their own, so each maps to
# the category whose DELIVERY MODEL is closest - a vertical SaaS product sold
# to institutions prices like Enterprise Software regardless of the vertical.
#
# Mapping to a near neighbour is stated in the output rather than hidden: the
# report says which benchmark row was used and that it is an approximation,
# because "EdTech priced like Enterprise Software" is a claim the reader
# should be able to reject.
INDUSTRY_TO_BENCHMARK: Dict[str, str] = {
    "Artificial Intelligence": "Artificial Intelligence",
    "Developer Tools & Infrastructure": "Developer Tools",
    "Cybersecurity": "Cybersecurity",
    "Enterprise Software": "Enterprise Software",
    "Data & Analytics": "Enterprise Software",
    "Marketing & AdTech": "Marketing",
    "Media & Entertainment": "Media",
    "Consumer Apps": "Productivity",
    "HR & Future of Work": "Sales",
    "E-Commerce & Retail": "Sales",
    "FinTech": "Enterprise Software",
    "HealthTech": "Enterprise Software",
    "EdTech": "Productivity",
    "PropTech & Real Estate": "Enterprise Software",
    "Logistics & Supply Chain": "Enterprise Software",
    "Industrials & Manufacturing": "Enterprise Software",
    "Climate & Sustainability": "Enterprise Software",
    "FoodTech": "Enterprise Software",
    "Mobility & Transport": "Enterprise Software",
    "Travel & Hospitality": "Media",
}

# A consumer product does not price like a seat-based B2B tool no matter what
# industry it sits in, so the business model can override the industry row.
MODEL_TO_BENCHMARK: Dict[str, str] = {
    "B2B SaaS": "Enterprise Software",
    "Freemium": "Productivity",
    "B2C Subscription": "Productivity",
    "Marketplace": "Sales",
    "Advertising": "Media",
}

# Models where a per-seat price is the wrong shape entirely. Stated as a
# caution rather than silently swapping the number, because the benchmark
# table has no marketplace or usage-based row to swap to.
_NON_SEAT_MODELS = {
    "Marketplace": ("Marketplaces earn a take-rate per transaction, not a "
                    "monthly seat price. Treat the band below as the value a "
                    "seller must clear for your cut to be worth paying, not "
                    "as your list price."),
    "Transactional / Take-rate": (
        "This model earns per transaction, so a monthly band is only a rough "
        "equivalent. Convert it to an expected revenue-per-customer-month "
        "before comparing."),
    "Advertising": ("Ad-supported products charge advertisers, not users. The "
                    "band below describes what a paid tier would cost if you "
                    "added one."),
    "Hardware + Software": (
        "Hardware carries a unit cost the software bands ignore, so the "
        "subscription figure below covers only the software layer."),
    "Services / Agency": (
        "Services price by project or retainer, so a per-month product band "
        "is a weak comparison."),
}


# Plan names that are free by convention rather than by price.
_FREE_NAMES = {"free", "starter free", "community", "basic free"}
# Top-tier names that are almost always quoted rather than listed.
_CUSTOM_NAMES = {"enterprise", "business enterprise", "custom"}


def parse_band(raw: str) -> Tuple[Optional[float], Optional[float], str]:
    """'$8-$30/user/month' -> (8.0, 30.0, 'user/month').

    'Free-$50/month' -> (0.0, 50.0, 'month'), because a band that opens at
    Free is telling us the entry tier costs nothing, not that the range is
    unbounded below.
    """
    if not raw:
        return None, None, "month"
    s = str(raw).replace("–", "-").replace("—", "-").strip()

    unit = "month"
    m_unit = re.search(r"/\s*([a-z/ ]+)$", s, re.IGNORECASE)
    if m_unit:
        unit = m_unit.group(1).strip().lower()

    nums = [float(n.replace(",", "")) for n in
            re.findall(r"\$\s*([\d,]+(?:\.\d+)?)", s)]
    starts_free = bool(re.match(r"\s*free", s, re.IGNORECASE))

    if not nums:
        return None, None, unit
    if len(nums) == 1:
        return (0.0 if starts_free else nums[0]), nums[0], unit
    return min(nums), max(nums), unit


def _round_price(v: float) -> int:
    """Round to a price point a human would actually publish.

    Real price lists cluster on round numbers; interpolating a band gives
    values like $18.71, and printing that would imply a precision the
    benchmark does not have."""
    if v < 20:
        return max(1, int(round(v)))
    if v < 100:
        return int(round(v / 5.0) * 5)
    if v < 500:
        return int(round(v / 10.0) * 10)
    return int(round(v / 50.0) * 50)


@dataclass
class PlanTier:
    name: str
    price: Optional[int] = None        # None = quoted, not listed
    price_label: str = ""
    unit: str = "month"
    is_free: bool = False
    is_custom: bool = False
    note: str = ""

    def to_dict(self) -> dict:
        return asdict(self)


def allocate_tiers(band: str, plans: List[str]) -> List[PlanTier]:
    """Spread a price band across named plans, cheapest to most expensive.

    Why geometric rather than evenly spaced: published SaaS tiers step up by a
    multiple, not by a constant. Splitting $8-$30 evenly across three paid
    tiers gives 8 / 19 / 30, which reads like a linear scale nobody sells on;
    stepping it geometrically gives 8 / 15 / 30, where each tier is roughly
    twice the last - the shape actual price pages use.

    The endpoints are anchored to the benchmark, so the cheapest paid tier and
    the most expensive one are exactly the band the table reported. Only the
    tiers in between are interpolated, and every figure is rounded to a
    publishable number.
    """
    low, high, unit = parse_band(band)
    if not plans or high is None:
        return []

    tiers: List[PlanTier] = []
    paid_idx: List[int] = []
    for i, name in enumerate(plans):
        is_free = name.strip().lower() in _FREE_NAMES
        t = PlanTier(name=name, unit=unit, is_free=is_free)
        if is_free:
            t.price = 0
            t.price_label = "Free"
            t.note = "acquisition tier - carries no revenue"
        else:
            paid_idx.append(i)
        tiers.append(t)

    # A band opening at "Free" describes the whole ladder including the free
    # tier, so the paid tiers cannot start at 0 - anchor them above it.
    lo = low if (low and low > 0) else max(1.0, high / 6.0)
    hi = max(high, lo)

    n = len(paid_idx)
    for k, i in enumerate(paid_idx):
        if n == 1:
            price = math.sqrt(lo * hi)          # geometric midpoint
        else:
            # lo * (hi/lo)^(k/(n-1)) - equal multiplicative steps.
            price = lo * ((hi / lo) ** (k / (n - 1)))
        t = tiers[i]
        t.price = _round_price(price)
        t.price_label = f"${t.price}"
        if t.name.strip().lower() in _CUSTOM_NAMES and k == n - 1:
            t.is_custom = True
            t.price_label = f"${t.price}+"
            t.note = "usually quoted, not listed - treat as a floor"
        elif k == 0:
            t.note = "entry paid tier - the first real revenue"
        elif k == n - 1:
            t.note = "top of the benchmark band"

    return tiers


@dataclass
class PricingGuidance:
    benchmark_industry: Optional[str] = None    # row actually used
    source_industry: Optional[str] = None       # idea's own industry label
    is_approximate: bool = False                # mapped to a near neighbour
    matched_on: str = "industry"                # 'industry' | 'business model'
    typical_pricing: Optional[str] = None
    suggested_plans: List[str] = field(default_factory=list)
    # The band split across the named plans, so each tier carries its own
    # amount instead of the reader having to divide a range by eye.
    tiers: List[PlanTier] = field(default_factory=list)
    price_unit: str = "month"
    rationale: str = ""
    cautions: List[str] = field(default_factory=list)
    available: bool = False

    def to_dict(self) -> dict:
        return asdict(self)


_TABLE: Optional[pd.DataFrame] = None


def _load() -> pd.DataFrame:
    """Ten rows, read once. Missing file is not fatal - the section simply
    does not render, which is preferable to inventing a price."""
    global _TABLE
    if _TABLE is None:
        try:
            _TABLE = pd.read_csv(BENCHMARK_CSV)
        except Exception:
            _TABLE = pd.DataFrame(columns=["Industry", "Typical Pricing",
                                           "Suggested Plans"])
    return _TABLE


def recommend(industry: Optional[str], business_model: Optional[str] = None,
              customer: Optional[str] = None) -> PricingGuidance:
    """Pick the closest benchmark row for an idea's industry / model."""
    g = PricingGuidance(source_industry=industry)
    table = _load()
    if table.empty:
        return g

    # The business model wins when it implies a pricing SHAPE the industry
    # would get wrong - a freemium consumer app in FinTech should not inherit
    # the $50-500/user/month enterprise band.
    target = None
    if business_model in MODEL_TO_BENCHMARK and business_model in {
            "Freemium", "B2C Subscription", "Marketplace", "Advertising"}:
        target, g.matched_on = MODEL_TO_BENCHMARK[business_model], "business model"
    elif industry in INDUSTRY_TO_BENCHMARK:
        target, g.matched_on = INDUSTRY_TO_BENCHMARK[industry], "industry"
    elif business_model in MODEL_TO_BENCHMARK:
        target, g.matched_on = MODEL_TO_BENCHMARK[business_model], "business model"

    if target is None:
        return g

    row = table[table["Industry"] == target]
    if row.empty:
        return g
    row = row.iloc[0]

    g.available = True
    g.benchmark_industry = target
    g.typical_pricing = str(row["Typical Pricing"]).replace("–", "-")
    g.suggested_plans = [p.strip() for p in str(row["Suggested Plans"]).split("|")
                         if p.strip()]
    g.tiers = allocate_tiers(g.typical_pricing, g.suggested_plans)
    g.price_unit = (g.tiers[0].unit if g.tiers
                    else parse_band(g.typical_pricing)[2])
    g.is_approximate = (g.matched_on == "industry" and target != industry)

    if g.matched_on == "business model":
        g.rationale = (
            f"Matched on the business model ({business_model}) rather than the "
            f"industry: how a product charges is set more by its model than by "
            f"its vertical.")
    elif g.is_approximate:
        g.rationale = (
            f"{industry} has no benchmark row of its own, so the closest "
            f"comparable category ({target}) is used. Products there sell in a "
            f"similar shape, but treat the figures as an order-of-magnitude "
            f"check rather than a read on {industry} specifically.")
    else:
        g.rationale = (
            f"Benchmark figures for {target} products, the idea's own category.")

    if business_model in _NON_SEAT_MODELS:
        g.cautions.append(_NON_SEAT_MODELS[business_model])
    if customer == "Consumers" and "user/month" in (g.typical_pricing or ""):
        g.cautions.append(
            "The band is quoted per user per month, which is a B2B convention. "
            "For a consumer product read it as the total monthly price.")
    if business_model == "Freemium":
        g.cautions.append(
            "On a freemium plan most users never pay, so the band applies only "
            "to the converting minority. Model the conversion rate before "
            "projecting revenue from it.")
    return g


def limitation_note(g: PricingGuidance) -> Optional[str]:
    """The sentence the report's Limitations section must carry whenever a
    pricing figure was shown. Written here so the caveat can never drift from
    the data that produced it."""
    if not g.available:
        return None
    base = (
        "Pricing guidance comes from a curated industry benchmark table of ten "
        "software categories - NOT from the startup knowledge base and not "
        "from the comparable companies above. It states what products in a "
        "category typically charge; it is not evidence about what your "
        "customers will pay, and no company in this report was surveyed for "
        "it.")
    if g.is_approximate:
        base += (f" The table has no {g.source_industry} row, so the "
                 f"{g.benchmark_industry} row stands in for it.")
    return base
