"""The common internal schema every source is normalized into."""
from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import Optional, List

# The 13 fields requested, in order.
CORE_FIELDS = [
    "startup_name", "description", "industry", "sub_industry", "country",
    "city", "founded_year", "funding", "valuation", "investors", "status",
    "business_model", "source",
]

# Additions the pipeline needs downstream. Documented so nothing is magic.
#   record_id     - stable key for the index
#   record_type   - 'startup' | 'agency'  (AI_Companies are service agencies,
#                   not product startups; the report must not count them as
#                   product competitors)
#   evidence_year - best available year signal: founded_year, else YC batch
#                   year, else unicorn date-joined year. Used for trend maths
#                   so we never pretend a date-joined is a founding date.
#   funding_signal- tri-state. True = we know this company raised money (even
#                   if the amount is undisclosed), False = we know it did not,
#                   None = UNKNOWN. In v1 only 317 of ~45k records carried a
#                   disclosed amount (v3: 56,885 of 278,288), so a boolean
#                   would silently turn "unknown" into
#                   "unfunded" and collapse every funding rate toward zero.
#                   Rates are computed over known records only.
#   exit_price    - acquisition price. Kept separate from `valuation` so an
#                   exit multiple is never mistaken for a live company's
#                   valuation when counting $1B+ outcomes.
#   demand_*      - Product Hunt reception: rating, review count, comment
#                   count. This is the CUSTOMER-EVIDENCE layer - the only
#                   signal in the knowledge base about whether anyone
#                   actually reacted to a product, as opposed to whether
#                   investors funded a company.
#   is_tech_product- the 42k directory includes real restaurants and local
#                   shops, not just tech companies. Retrieval returns them for
#                   an industry query, which would inflate competitor counts,
#                   so they are flagged and excluded from competitive maths.
#   --- v3: distress evidence ---------------------------------------------
#   layoff_count  - people laid off in the largest recorded event.
#   layoff_year   - year of the most recent recorded layoff.
#   distress_signal- tri-state, mirroring funding_signal. True = this company
#                   is on record contracting (layoffs) or shut down. False =
#                   we positively know it is not. None = UNKNOWN. Same reason
#                   as funding_signal: layoff datasets only list companies
#                   that HAD layoffs, so a boolean would turn "no record" into
#                   "healthy" for every company in the corpus.
#   failure_reason- free text, only from the curated post-mortem set.
#   --- v3: pitch outcome evidence ----------------------------------------
#   pitch_outcome - tri-state. True = an investor funded this pitch on air,
#                   False = the pitch was rejected, None = not a pitch record.
#                   This is the ONLY field in the knowledge base with real
#                   negative examples: ~1,000 ideas that were pitched and
#                   turned down. Everything else in the corpus is a survivor.
#   pitch_ask     - amount requested, USD.
#   revenue       - annual revenue / ARR where a source states it.
#   text_blob     - the concatenated text that actually gets embedded
EXTRA_FIELDS = ["record_id", "record_type", "evidence_year", "funding_signal",
                "is_tech_product", "exit_price", "demand_rating",
                "demand_reviews", "demand_comments",
                "layoff_count", "layoff_year", "distress_signal",
                "failure_reason", "pitch_outcome", "pitch_ask", "revenue",
                "text_blob"]

ALL_FIELDS = CORE_FIELDS + EXTRA_FIELDS


@dataclass
class StartupRecord:
    startup_name: str
    source: str
    description: Optional[str] = None
    industry: Optional[str] = None
    sub_industry: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    founded_year: Optional[int] = None
    funding: Optional[float] = None          # USD
    valuation: Optional[float] = None        # USD
    investors: List[str] = field(default_factory=list)
    status: Optional[str] = None             # Active|Acquired|Public|Dead|Unknown
    business_model: Optional[str] = None
    record_id: Optional[str] = None
    record_type: str = "startup"
    evidence_year: Optional[int] = None
    funding_signal: Optional[bool] = None
    is_tech_product: Optional[bool] = None
    exit_price: Optional[float] = None
    demand_rating: Optional[float] = None
    demand_reviews: Optional[int] = None
    demand_comments: Optional[int] = None
    layoff_count: Optional[int] = None
    layoff_year: Optional[int] = None
    distress_signal: Optional[bool] = None
    failure_reason: Optional[str] = None
    pitch_outcome: Optional[bool] = None
    pitch_ask: Optional[float] = None
    revenue: Optional[float] = None
    text_blob: Optional[str] = None

    def to_dict(self) -> dict:
        # Deliberately NOT dataclasses.asdict. asdict() recurses with
        # copy.deepcopy over every field of every record, which at 280k
        # records is the single slowest step in the whole build - it made the
        # knowledge-base write take minutes rather than seconds. Nothing here
        # is nested or mutable-shared once `investors` is flattened to a
        # string, so a shallow copy of __dict__ is equivalent and ~10x faster.
        d = dict(self.__dict__)
        d["investors"] = "; ".join(self.investors) if self.investors else None
        return d


STATUS_CANON = {
    "operating": "Active", "active": "Active", "live": "Active",
    "ipo": "Public",
    "acquired": "Acquired", "exited": "Acquired",
    "public": "Public", "ipo": "Public",
    "dead": "Dead", "closed": "Dead", "inactive": "Inactive",
}


def canon_status(raw) -> str:
    if raw is None:
        return "Unknown"
    return STATUS_CANON.get(str(raw).strip().lower(), "Unknown")
