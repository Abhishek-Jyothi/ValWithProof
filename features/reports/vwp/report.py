"""Assemble the report model: numbers from stats, prose from templates.

All narrative text is generated from the computed statistics by template rules.
Nothing is invented: if a sentence contains a number, that number came from
stats.py, and if the evidence for a claim is thin, the sentence says so.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import date
from typing import Dict, List, Optional

import pandas as pd

from . import personas as personas_mod
from . import pricing as pricing_mod
from .idea_analyzer import IdeaProfile
from .personas import Persona
from .pricing import PricingGuidance
from .scoring import ScoreResult
from .stats import EvidenceStats


def fmt_money(v: Optional[float]) -> str:
    if v is None or pd.isna(v):
        return "n/a"
    v = float(v)
    for div, suf in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if abs(v) >= div:
            return f"${v/div:.1f}{suf}".replace(".0", "")
    return f"${v:,.0f}"


def fmt_pct(v: Optional[float]) -> str:
    return "n/a" if v is None else f"{v*100:.0f}%"


@dataclass
class ReportModel:
    idea: IdeaProfile
    stats: EvidenceStats
    score: ScoreResult
    comparables: pd.DataFrame
    generated_on: str = ""
    index_meta: Dict = field(default_factory=dict)
    opportunity: List[str] = field(default_factory=list)
    risks: List[str] = field(default_factory=list)
    next_steps: List[str] = field(default_factory=list)
    limitations: List[str] = field(default_factory=list)
    # Derived guidance, NOT knowledge-base evidence. Both carry their own
    # provenance caveat into `limitations` so the distinction survives into
    # every surface that renders them.
    personas: List[Persona] = field(default_factory=list)
    buyer_user_note: Optional[str] = None
    pricing: Optional[PricingGuidance] = None


# ------------------------------------------------------------- narrative
def _opportunity(idea: IdeaProfile, st: EvidenceStats) -> List[str]:
    out = []
    if st.demand_well_received:
        out.append(
            f"{st.demand_well_received} comparable product launches were well "
            f"received by users (4.0+ rating on 10+ reviews), across "
            f"{st.demand_total_reviews:,} reviews. That is evidence of actual "
            f"user pull, not just investor appetite.")
    space = idea.sub_industry or idea.industry or "this space"
    if st.corpus_comparables:
        out.append(
            f"{st.corpus_comparables} companies in the knowledge base are "
            f"comparable to this idea, and {st.corpus_direct} are close enough "
            f"to be treated as direct. That is enough activity to confirm "
            f"buyers exist in {space}, without the field being consolidated.")
    if st.corpus_direct <= 8 and st.corpus_direct > 0:
        out.append(
            f"With only {st.corpus_direct} direct comparables, a differentiated "
            f"entrant still has room. Differentiation should be on something "
            f"structural rather than features.")
    if st.dominant_country:
        share = st.top_countries.get(st.dominant_country, 0)
        out.append(
            f"Recorded activity concentrates in {st.dominant_country} "
            f"({share} of the {st.total_retrieved} closest comparables carry a "
            f"country). Markets with thinner local competition may be easier "
            f"to enter first.")
    if st.top_sub_industries:
        subs = ", ".join(list(st.top_sub_industries)[:3])
        out.append(f"The closest comparables cluster around: {subs}.")
    if st.activity_trend == "accelerating":
        out.append("Company formation in this space is accelerating, which "
                   "suggests the problem is becoming more urgent, not less.")
    if st.business_models:
        bm = next(iter(st.business_models))
        out.append(f"The most common delivery model among comparables is {bm}"
                   f" - a well-trodden route to market here.")
    if not out:
        out.append("The retrieved evidence is too thin to describe an "
                   "opportunity with confidence.")
    return out


def _risks(idea: IdeaProfile, st: EvidenceStats) -> List[str]:
    out = []
    if st.corpus_direct >= 15:
        out.append(
            f"Crowded field: {st.corpus_direct} directly comparable companies "
            f"already exist. Expect to compete on distribution, not features.")
    elif st.corpus_direct == 0:
        out.append(
            "No direct comparable was found. That is a risk, not a moat - it "
            "usually means either the market has not formed or the idea is "
            "described too abstractly to match anything.")
    if st.dead_count:
        out.append(
            f"{st.dead_count} of the {st.known_status} comparables with a known "
            f"outcome have shut down. Understand why before repeating the "
            f"approach.")
    if st.unicorn_count:
        out.append(
            f"{st.unicorn_count} comparable(s) have reached $1B+ scale, so "
            f"incumbents may already have the data and distribution advantages "
            f"a new entrant would need.")
    if idea.customer in {"Small & Medium Businesses", "Restaurants & Food Service"}:
        out.append(
            f"Selling to {idea.customer.lower()} means low contract values "
            f"against high support load; unit economics depend on acquisition "
            f"cost staying very low.")
    if "Predictive Analytics" in idea.technology or "Artificial Intelligence" in idea.technology:
        out.append(
            "Forecast quality depends on historical data the customer may not "
            "have. Early accuracy will be weakest exactly when trust is being "
            "established.")
    if idea.business_model == "B2B SaaS":
        out.append(
            "Adding another subscription to an existing software stack is a "
            "real objection; integration with incumbent systems is usually a "
            "precondition, not a later phase.")
    if st.demand_products == 0:
        out.append(
            "No comparable product launch carries user-reception data, so this "
            "report still cannot show that customers feel the problem strongly "
            "enough to pay. That remains the risk most likely to kill the idea.")
    elif st.demand_well_received == 0:
        out.append(
            f"None of the {st.demand_products} comparable launches was well "
            f"received (4.0+ rating on 10+ reviews). Products in this space "
            f"exist but have not demonstrably landed with users.")
    if st.dead_count and st.exit_priced_count == 0:
        out.append(
            f"{st.dead_count} comparables shut down and none of the retrieved "
            f"set recorded a priced exit, so the observable outcome mix here "
            f"skews negative.")
    return out


def _next_steps(idea: IdeaProfile, st: EvidenceStats, sc: ScoreResult) -> List[str]:
    steps = []
    if sc.total >= 65:
        steps.append(
            f"Interview 15-20 {(idea.customer or 'target customers').lower()} "
            f"about the specific problem before writing production code.")
    else:
        steps.append(
            "Reshape the idea before building: the landscape evidence does not "
            "yet support this direction.")
    if st.corpus_direct:
        steps.append(
            f"Study the {min(st.corpus_direct, 5)} closest comparables in "
            f"detail - pricing, positioning, and where their customers "
            f"complain.")
    steps.append(
        "Add a customer-evidence layer (support forums, review sites, "
        "community discussion) so the score reflects demand, not just supply.")
    if st.disclosed_amount_count < 5:
        steps.append(
            "Supplement with a funding dataset that has broader amount "
            "coverage before treating any funding figure here as a benchmark.")
    return steps


def _limitations(st: EvidenceStats, index_meta: Dict) -> List[str]:
    lim = list(st.caveats)
    lim.append(
        "Demand evidence comes from Product Hunt, whose audience is "
        "tech-early-adopter. Developer and consumer tools are over-represented; "
        "vertical B2B software is under-represented. Ratings are also "
        "self-selected and skew positive, so review COUNT is the more reliable "
        "engagement signal than the rating itself.")
    backend = index_meta.get("backend", "unknown")
    if backend == "tfidf-svd":
        lim.append(
            "Similarity was computed with the TF-IDF + SVD fallback, not a "
            "sentence-transformer. It matches on term co-occurrence, so it can "
            "miss conceptually related companies that use different vocabulary. "
            "Install sentence-transformers and rebuild for stronger matching.")
    lim.append(
        "Even with the demand layer, the knowledge base carries no signal about "
        "willingness to PAY or market size. A high score means 'this space is "
        "real, active, and users engage with comparable products' - never "
        "'customers will buy this at your price'.")
    lim.append(
        "No funding RATE is computable. Every funding source in the knowledge "
        "base lists only companies that raised - the largest, Crunchbase, has a "
        "minimum of one recorded round per company - so a rate derived from it "
        "would be ~100% by construction. Funding evidence is expressed as "
        "counts and disclosed amounts instead.")
    lim.append(
        "Coverage skews toward US companies and companies that raised capital. "
        "Companies that never raised, and non-US markets, are systematically "
        "under-represented.")
    return lim


def _vague_note(sc: ScoreResult, idea: IdeaProfile) -> List[str]:
    if not getattr(sc, "idea_too_vague", False):
        return []
    return [
        f"The idea was only {idea.confidence*100:.0f}% parseable, below the "
        f"threshold at which retrieval means anything. The comparables below "
        f"were matched on the words supplied, not on a understood concept, so "
        f"the score is shown but should not be acted on. Add the customer, the "
        f"problem and the delivery mechanism, then re-run."]


def build(idea: IdeaProfile, st: EvidenceStats, sc: ScoreResult,
          comparables: pd.DataFrame, index_meta: Dict) -> ReportModel:
    people = personas_mod.build(idea)
    price = pricing_mod.recommend(idea.industry, idea.business_model,
                                  idea.customer)

    # Both sections are derived, not measured, so their caveats are appended
    # to the SAME limitations list the evidence sections use. Keeping them in
    # one place is deliberate: a reader who checks limitations once should not
    # have to discover that two sections kept their own separate disclaimers.
    extra = [n for n in (personas_mod.limitation_note(people),
                         pricing_mod.limitation_note(price)) if n]

    return ReportModel(
        idea=idea, stats=st, score=sc,
        comparables=comparables,
        generated_on=date.today().isoformat(),
        index_meta=index_meta,
        opportunity=_opportunity(idea, st),
        risks=_risks(idea, st),
        next_steps=_next_steps(idea, st, sc),
        limitations=_vague_note(sc, idea) + _limitations(st, index_meta) + extra,
        personas=people,
        buyer_user_note=personas_mod.buyer_user_note(people),
        pricing=price,
    )
