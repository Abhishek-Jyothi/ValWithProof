"""Compute every number in the report from the retrieved records.

Nothing here is generated, estimated or inferred by a language model. Each
field is an arithmetic function of the rows that similarity search returned, and
each carries its own denominator so the report can state what a rate is *of*.

The recurring correctness rule: never divide by the full retrieved set when the
underlying field is mostly unknown. Only 88,296 of 278,288 records have a
known funding status, so a "funding rate" over all retrieved records would be
a statement about data coverage, not about the market.
"""
from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional

import numpy as np
import pandas as pd

from . import parsers


@dataclass
class EvidenceStats:
    # retrieval
    total_retrieved: int = 0
    tech_products: int = 0
    non_product_local: int = 0
    agencies: int = 0
    # similarity
    high_similarity: int = 0
    medium_similarity: int = 0
    low_similarity: int = 0
    top_similarity: float = 0.0
    mean_similarity: float = 0.0
    band_thresholds: Dict[str, float] = field(default_factory=dict)
    # Density measured across the WHOLE corpus, not the retrieved page.
    # high_similarity above can never exceed top_k, so using it to measure how
    # crowded a market is would report the same ceiling for a busy space and a
    # quiet one. These are the real counts.
    corpus_size: int = 0
    corpus_comparables: int = 0     # corpus records >= medium band
    corpus_direct: int = 0          # corpus records >= high band
    # Share of the idea's own words the index has in its vocabulary. Low
    # coverage means the similarity scores below describe the idea's generic
    # category, not the idea. See StartupIndex.lexical_coverage.
    lexical_coverage: float = 1.0
    # funding. NOTE: no "funding rate" is reported. These datasets record
    # ~88,000 confirmed-funded companies against a handful of confirmed-
    # unfunded, because funding databases only list companies that raised. Any
    # rate computed from them is ~100% by construction and says nothing about
    # the market.
    known_funding_status: int = 0
    funded_count: int = 0
    funding_pool_size: int = 0
    disclosed_amount_count: int = 0
    mean_funding: Optional[float] = None
    median_funding: Optional[float] = None
    total_funding: Optional[float] = None
    max_funding: Optional[float] = None
    # outcomes
    known_status: int = 0
    active_count: int = 0
    acquired_count: int = 0
    public_count: int = 0
    dead_count: int = 0
    success_count: int = 0          # acquired + public
    success_rate: Optional[float] = None
    survival_rate: Optional[float] = None
    # demand / customer evidence (Product Hunt reception)
    demand_products: int = 0          # retrieved launches carrying reception data
    demand_mean_rating: Optional[float] = None
    demand_median_reviews: Optional[float] = None
    demand_total_reviews: int = 0
    demand_total_comments: int = 0
    demand_well_received: int = 0     # rating >= 4.0 with >= 10 reviews
    demand_pool_size: int = 0
    # distress (v3). Tri-state like funding: the layoff trackers list only
    # companies that HAD layoffs, so `distressed_count` is a floor, never a
    # rate. There is no roster of companies that did not cut staff, and
    # dividing by the retrieved set would report tracker coverage.
    distressed_count: int = 0
    layoff_total: int = 0
    recent_layoff_count: int = 0        # events in the last 3 years
    failure_reasons: Dict[str, int] = field(default_factory=dict)
    # pitch outcomes (v3). The corpus's only real negative examples.
    pitch_count: int = 0
    pitch_funded: int = 0
    pitch_rejected: int = 0
    pitch_success_rate: Optional[float] = None
    # revenue (v3), where any source states one
    revenue_known: int = 0
    median_revenue: Optional[float] = None
    # exits
    exit_priced_count: int = 0
    median_exit_price: Optional[float] = None
    max_exit_price: Optional[float] = None
    # scale
    unicorn_count: int = 0
    max_valuation: Optional[float] = None
    valuation_known: int = 0
    # geography / time
    top_countries: Dict[str, int] = field(default_factory=dict)
    top_cities: Dict[str, int] = field(default_factory=dict)
    dominant_country: Optional[str] = None
    # How many comparables carry a country at all, and how many sit in the
    # dominant one. Without these the UI cannot tell "12 of 15 are American"
    # from "1 of 1 that happened to record a country".
    country_known: int = 0
    dominant_country_count: int = 0
    year_histogram: Dict[int, int] = field(default_factory=dict)
    years_known: int = 0
    median_year: Optional[float] = None
    recent_5y_share: Optional[float] = None
    activity_trend: Optional[str] = None
    # composition
    top_industries: Dict[str, int] = field(default_factory=dict)
    top_sub_industries: Dict[str, int] = field(default_factory=dict)
    business_models: Dict[str, int] = field(default_factory=dict)
    top_investors: Dict[str, int] = field(default_factory=dict)
    # provenance
    sources_used: Dict[str, int] = field(default_factory=dict)
    caveats: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


# Below this share of recognised words, retrieval is reporting the idea's
# category rather than the idea. Set from observation: well-specified ideas in
# this corpus sit at 0.85-1.0, and the failure cases that produced thousands of
# spurious 0.95+ matches sat below 0.7.
LOW_COVERAGE = 0.7


def _corpus_facts() -> Dict[str, int]:
    """Current corpus totals, read from the build's own quality report.

    These numbers appear verbatim in user-facing caveats. They used to be
    hardcoded ("6,036 confirmed-funded companies against 11 confirmed-
    unfunded", "317 of 44,902 records"), which was accurate for v1 and became
    a lie the moment the knowledge base was rebuilt - the report kept quoting
    44,902 records while running on 278,288. Reading them from the report the
    build actually wrote means they cannot drift again.
    """
    global _FACTS
    if _FACTS is None:
        try:
            import json
            import config as _cfg
            q = json.loads(_cfg.KB_QUALITY.read_text())
            _FACTS = {
                "total": int(q.get("total_records", 0)),
                "funded": int(q.get("with_positive_funding_signal", 0)),
                "known_funding": int(q.get("with_known_funding_status", 0)),
                "amounts": int(q.get("with_funding_amount", 0)),
            }
        except Exception:
            _FACTS = {"total": 0, "funded": 0, "known_funding": 0, "amounts": 0}
    return _FACTS


_FACTS: Optional[Dict[str, int]] = None


def _counts(series: pd.Series, n: int = 6) -> Dict[str, int]:
    s = series.dropna()
    s = s[s.astype(str).str.strip().str.lower().ne("nan")]
    if s.empty:
        return {}
    return {str(k): int(v) for k, v in s.value_counts().head(n).items()}


def _as_bool(series: pd.Series) -> pd.Series:
    """CSV round-trips booleans to the strings 'True'/'False'."""
    return series.map({True: True, False: False, "True": True, "False": False,
                       "true": True, "false": False})


def compute(results: pd.DataFrame, bands: Dict[str, float],
            corpus_sims: Optional[np.ndarray] = None,
            funding_pool: Optional[pd.DataFrame] = None,
            current_year: int = 2026,
            lexical_coverage: float = 1.0) -> EvidenceStats:
    """results = closest comparables (competition, composition, geography).
    funding_pool = wider retrieval set used ONLY for funding/valuation
    aggregates, because disclosed amounts are too sparse in the top 50."""
    st = EvidenceStats()
    st.lexical_coverage = float(lexical_coverage)
    if results.empty:
        st.caveats.append("No comparable companies were retrieved.")
        return st

    r = results.copy()
    st.total_retrieved = int(len(r))
    st.band_thresholds = dict(bands)

    is_product = _as_bool(r.get("is_tech_product", pd.Series(dtype=object)))
    st.tech_products = int((is_product == True).sum())
    st.non_product_local = int((is_product == False).sum())
    st.agencies = int((r.get("record_type") == "agency").sum())

    # ---- similarity -----------------------------------------------------
    sims = r["similarity"].astype(float)
    st.top_similarity = float(sims.max())
    st.mean_similarity = float(sims.mean())
    st.high_similarity = int((sims >= bands["high"]).sum())
    st.medium_similarity = int(((sims >= bands["medium"]) &
                                (sims < bands["high"])).sum())
    st.low_similarity = int((sims < bands["medium"]).sum())
    if corpus_sims is not None and len(corpus_sims):
        st.corpus_size = int(len(corpus_sims))
        st.corpus_comparables = int((corpus_sims >= bands["medium"]).sum())
        st.corpus_direct = int((corpus_sims >= bands["high"]).sum())

    # Competitive analysis considers only actual product companies.
    prod = r[is_product == True]

    # ---- funding --------------------------------------------------------
    # Aggregates come from the wider pool when supplied; the closest 50 rarely
    # contain enough disclosed amounts to average.
    pool = funding_pool if funding_pool is not None and not funding_pool.empty else r
    st.funding_pool_size = int(len(pool))
    fs = _as_bool(pool.get("funding_signal", pd.Series(dtype=object)))
    st.known_funding_status = int(fs.notna().sum())
    st.funded_count = int((fs == True).sum())

    amounts = pd.to_numeric(pool.get("funding"), errors="coerce").dropna()
    amounts = amounts[amounts > 0]
    st.disclosed_amount_count = int(len(amounts))
    if len(amounts):
        st.mean_funding = float(amounts.mean())
        st.median_funding = float(amounts.median())
        st.total_funding = float(amounts.sum())
        st.max_funding = float(amounts.max())

    # ---- outcomes -------------------------------------------------------
    status = r.get("status", pd.Series(dtype=object)).astype(str)
    known_status = status[~status.isin(["Unknown", "nan", "None", ""])]
    st.known_status = int(len(known_status))
    st.active_count = int((known_status == "Active").sum())
    st.acquired_count = int((known_status == "Acquired").sum())
    st.public_count = int((known_status == "Public").sum())
    st.dead_count = int((known_status == "Dead").sum() +
                        (known_status == "Inactive").sum())
    st.success_count = st.acquired_count + st.public_count
    if st.known_status > 0:
        st.success_rate = round(st.success_count / st.known_status, 3)
        st.survival_rate = round(
            (st.known_status - st.dead_count) / st.known_status, 3)

    # ---- demand evidence ------------------------------------------------
    # A different KIND of evidence from everything else: did users react to
    # comparable products, as opposed to did investors fund comparable
    # companies. Computed over the wider pool because launches are a small
    # slice of the corpus and rarely fill the closest 50.
    ph = pool[pool["record_type"] == "product_launch"]
    st.demand_pool_size = int(len(pool))
    st.demand_products = int(len(ph))
    if len(ph):
        ratings = pd.to_numeric(ph["demand_rating"], errors="coerce").dropna()
        ratings = ratings[ratings > 0]
        reviews = pd.to_numeric(ph["demand_reviews"], errors="coerce").fillna(0)
        comments = pd.to_numeric(ph["demand_comments"], errors="coerce").fillna(0)
        if len(ratings):
            st.demand_mean_rating = round(float(ratings.mean()), 2)
        st.demand_median_reviews = float(reviews.median())
        st.demand_total_reviews = int(reviews.sum())
        st.demand_total_comments = int(comments.sum())
        # "Well received" needs BOTH a good rating and enough reviews to mean
        # anything - a lone 5-star review is not evidence of demand.
        # NB: do not name this `r`; that is the results frame in this scope.
        rating_col = pd.to_numeric(ph["demand_rating"], errors="coerce").fillna(0)
        st.demand_well_received = int(
            ((rating_col >= 4.0) & (reviews >= 10)).sum())

    # ---- distress -------------------------------------------------------
    # Computed over the wider pool, like funding: companies on record
    # contracting are a small slice of the corpus and rarely reach the top 50.
    distress = _as_bool(pool.get("distress_signal", pd.Series(dtype=object)))
    st.distressed_count = int((distress == True).sum())
    layoffs = pd.to_numeric(pool.get("layoff_count"), errors="coerce").dropna()
    st.layoff_total = int(layoffs.sum()) if len(layoffs) else 0
    ly = pd.to_numeric(pool.get("layoff_year"), errors="coerce").dropna()
    st.recent_layoff_count = int((ly >= current_year - 3).sum())
    reasons: Dict[str, int] = {}
    for cell in pool.get("failure_reason", pd.Series(dtype=object)).dropna():
        for why in str(cell).split(";"):
            why = why.strip()
            if why and why.lower() not in {"nan", "none"}:
                reasons[why] = reasons.get(why, 0) + 1
    st.failure_reasons = dict(sorted(reasons.items(), key=lambda kv: -kv[1])[:5])

    # ---- pitch outcomes -------------------------------------------------
    # The only place in the corpus with recorded rejections. A rate IS
    # meaningful here, unlike the funding rate, precisely because both
    # outcomes are recorded: ~57% of televised pitches got a deal, so a
    # comparable set well below that is a real negative signal.
    po = _as_bool(pool.get("pitch_outcome", pd.Series(dtype=object)))
    st.pitch_count = int(po.notna().sum())
    st.pitch_funded = int((po == True).sum())
    st.pitch_rejected = int((po == False).sum())
    if st.pitch_count >= 3:
        st.pitch_success_rate = round(st.pitch_funded / st.pitch_count, 3)

    # ---- revenue --------------------------------------------------------
    rev = pd.to_numeric(pool.get("revenue"), errors="coerce").dropna()
    rev = rev[rev > 0]
    st.revenue_known = int(len(rev))
    if len(rev):
        st.median_revenue = float(rev.median())

    # ---- exits ----------------------------------------------------------
    exits = pd.to_numeric(pool.get("exit_price"), errors="coerce").dropna()
    exits = exits[exits > 0]
    st.exit_priced_count = int(len(exits))
    if len(exits):
        st.median_exit_price = float(exits.median())
        st.max_exit_price = float(exits.max())

    # ---- scale ----------------------------------------------------------
    vals = pd.to_numeric(pool.get("valuation"), errors="coerce").dropna()
    st.valuation_known = int(len(vals))
    if len(vals):
        st.max_valuation = float(vals.max())
        st.unicorn_count = int((vals >= 1e9).sum())

    # ---- geography ------------------------------------------------------
    # Normalized at read time, not at build time: several sources store the
    # country as a bare ISO alpha-3 code ('USA', 'GBR') while others store the
    # full name, so without this the same country occupies two or three
    # buckets and `dominant_country` can name a country with a fraction of the
    # records simply because the real leader's vote was split. Doing it here
    # rather than in the ETL means existing indexes get the fix without a
    # multi-minute rebuild.
    countries = r.get("country", pd.Series(dtype=object)).map(
        parsers.normalize_country)
    st.top_countries = _counts(countries)
    st.country_known = int(countries.notna().sum())
    st.top_cities = _counts(r.get("city", pd.Series(dtype=object)))
    if st.top_countries:
        st.dominant_country = next(iter(st.top_countries))
        st.dominant_country_count = int(next(iter(st.top_countries.values())))

    # ---- time -----------------------------------------------------------
    years = pd.to_numeric(r.get("evidence_year"), errors="coerce").dropna()
    years = years[(years >= 1990) & (years <= current_year)]
    st.years_known = int(len(years))
    if len(years):
        st.median_year = float(years.median())
        st.year_histogram = {int(k): int(v) for k, v in
                             sorted(years.value_counts().items())}
        st.recent_5y_share = round(
            float((years >= current_year - 5).mean()), 3)
        # Trend = last 5 known years vs the 5 before, on this evidence only.
        recent = int((years >= current_year - 5).sum())
        prior = int(((years >= current_year - 10) &
                     (years < current_year - 5)).sum())
        if recent + prior >= 5:
            if recent > prior * 1.2:
                st.activity_trend = "accelerating"
            elif prior > recent * 1.2:
                st.activity_trend = "cooling"
            else:
                st.activity_trend = "steady"

    # ---- composition ----------------------------------------------------
    st.top_industries = _counts(prod.get("industry", pd.Series(dtype=object)))
    st.top_sub_industries = _counts(prod.get("sub_industry", pd.Series(dtype=object)))
    st.business_models = _counts(prod.get("business_model", pd.Series(dtype=object)))

    inv: Dict[str, int] = {}
    for cell in r.get("investors", pd.Series(dtype=object)).dropna():
        for name in str(cell).split(";"):
            name = name.strip()
            if name and name.lower() not in {"nan", "none", "undisclosed"}:
                inv[name] = inv.get(name, 0) + 1
    st.top_investors = dict(sorted(inv.items(), key=lambda kv: -kv[1])[:8])

    st.sources_used = _counts(r.get("source", pd.Series(dtype=object)), n=8)

    # ---- caveats: state the limits of this evidence, every time ---------
    # Listed first because it can invalidate everything below it. A query the
    # index only partly recognises still returns high cosines - against the
    # idea's generic category rather than the idea - so this has to be stated
    # before any count derived from those matches.
    if st.lexical_coverage < LOW_COVERAGE:
        st.caveats.append(
            f"Only {st.lexical_coverage*100:.0f}% of the words in this idea "
            f"appear anywhere in the {st.corpus_size:,}-record knowledge base. "
            f"Retrieval therefore matched mostly on the idea's general "
            f"category rather than its specifics, and the comparable counts "
            f"below describe that broader category. Treat the competitive "
            f"read as indicative only; the distinctive parts of this idea are "
            f"not represented in the data.")
    facts = _corpus_facts()
    st.caveats.append(
        f"No funding *rate* is reported: the source datasets list "
        f"{facts['funded']:,} confirmed-funded companies against "
        f"{facts['known_funding'] - facts['funded']:,} confirmed-unfunded, so "
        f"any rate derived from them would be ~100% by construction. Funding "
        f"evidence is therefore expressed as absolute counts.")
    if st.disclosed_amount_count < 5:
        st.caveats.append(
            f"Only {st.disclosed_amount_count} company in the "
            f"{st.funding_pool_size}-record funding pool discloses an amount "
            f"(disclosed amounts exist for {facts['amounts']:,} of "
            f"{facts['total']:,} records overall). Amount statistics are "
            f"indicative only and should not be quoted as market benchmarks.")
    if st.known_status < max(5, 0.2 * st.total_retrieved):
        st.caveats.append(
            f"Outcome status is known for only {st.known_status} of "
            f"{st.total_retrieved} comparables, so success rates are weakly "
            f"evidenced.")
    if st.non_product_local > 0:
        st.caveats.append(
            f"{st.non_product_local} retrieved record(s) look like local "
            f"businesses rather than product companies; they are excluded from "
            f"the competitive counts.")
    if st.demand_products == 0:
        st.caveats.append(
            "No Product Hunt launch appears among the comparables, so there is "
            "no direct user-reception evidence for this idea. Product Hunt "
            "skews toward developer and consumer tools, so its silence on a "
            "vertical B2B idea is weak evidence either way.")
    elif st.demand_products < 5:
        st.caveats.append(
            f"Only {st.demand_products} comparable product launches carry "
            f"reception data, so the demand read is thin.")
    if st.years_known < max(5, 0.2 * st.total_retrieved):
        st.caveats.append(
            f"Founding year is known for only {st.years_known} of "
            f"{st.total_retrieved} comparables, so the trend read is tentative.")
    if st.distressed_count:
        st.caveats.append(
            f"{st.distressed_count} comparable companies have a recorded "
            f"layoff or shutdown. No distress RATE is reported: the layoff "
            f"trackers list only companies that cut staff and start in 2020, "
            f"so silence about a company means no record exists, not that it "
            f"is healthy. Read this as a floor.")
    if st.pitch_count:
        st.caveats.append(
            f"{st.pitch_count} of the comparables are televised investor "
            f"pitches rather than operating companies. They are the only "
            f"records here with a documented rejection, which makes them "
            f"unusually informative, but a shark's verdict is one investor's "
            f"judgement on one day and the format skews to consumer goods.")
    if st.revenue_known:
        st.caveats.append(
            f"Revenue is known for only {st.revenue_known} comparables, all "
            f"from a curated list of the largest SaaS companies, so it is not "
            f"representative of what an early-stage company should expect.")
    return st
