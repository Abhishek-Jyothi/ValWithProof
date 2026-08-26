"""The ValWithProof 0-100 scoring engine.

Deliberately a transparent weighted formula, not a learned model. With no
labelled outcome data, a trained model would be fitting noise while making the
result impossible to explain to the founder acting on it. Every sub-score
returns the arithmetic AND the sentence that justifies it, so the report can
show its work and a disagreeing user can point at the exact component.

Two design points worth keeping when these weights get tuned:

1. Competition is scored non-monotonically. Zero comparables is not a green
   field, it is usually an absent market (or a failed retrieval). A handful of
   funded comparables is the best signal; a crowded field is worse but still
   better than silence.
2. Unknown is not zero. Where a field's coverage is thin, the component is
   shrunk toward the neutral midpoint rather than scored 0, so "we don't know"
   never masquerades as "the evidence is bad". The shrink factor is reported.
"""
from __future__ import annotations
from dataclasses import dataclass, asdict
from typing import Dict, List

import config
from .stats import EvidenceStats


@dataclass
class Component:
    key: str
    label: str
    score: float          # 0-100
    weight: float
    rationale: str
    confidence: float = 1.0   # 0-1, how well evidenced this component is

    @property
    def contribution(self) -> float:
        return self.score * self.weight

    def to_dict(self) -> dict:
        d = asdict(self)
        d["contribution"] = round(self.contribution, 2)
        return d


@dataclass
class ScoreResult:
    total: float
    band: str
    recommendation: str
    components: List[Component]
    confidence: float
    weights: Dict[str, float]
    idea_too_vague: bool = False

    def to_dict(self) -> dict:
        return {
            "total": self.total, "band": self.band,
            "recommendation": self.recommendation,
            "confidence": self.confidence,
            "idea_too_vague": self.idea_too_vague,
            "components": [c.to_dict() for c in self.components],
            "weights": self.weights,
        }


def _clamp(x: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, x))


def _per_100k(count: int, corpus_size: int) -> float:
    """Counts normalized to a fixed corpus size.

    Absolute thresholds silently break whenever the knowledge base grows - the
    corpus went from 45k to 204k records and every "how many comparables"
    threshold would otherwise have needed re-tuning. Density survives that.
    """
    if not corpus_size:
        return 0.0
    return count / corpus_size * 100_000


def _shrink(score: float, confidence: float) -> float:
    """Pull a weakly-evidenced score toward 50 (neutral), not toward 0."""
    return 50 + (score - 50) * confidence


# --------------------------------------------------------------- components
def _market_evidence(st: EvidenceStats) -> Component:
    """Does a market visibly exist?

    Volume uses the corpus-wide comparable count, not the retrieved page, so
    the measure is not capped by top_k.
    """
    n_close = st.corpus_comparables or (st.high_similarity + st.medium_similarity)
    # 150 comparables per 100k records earns full volume marks.
    density = _per_100k(n_close, st.corpus_size)
    volume = _clamp(density / 150 * 70)
    closeness = _clamp(
        (st.top_similarity / max(st.band_thresholds.get("high", 0.5), 1e-6)) * 30,
        0, 30)
    score = _clamp(volume + closeness)
    return Component(
        "market_evidence", "Market Evidence", round(score, 1),
        config.SCORE_WEIGHTS["market_evidence"],
        f"{n_close} companies across the {st.corpus_size:,}-record knowledge "
        f"base are a comparable match for this idea (cosine >= "
        f"{st.band_thresholds.get('medium', 0):.2f}); the closest sits at "
        f"{st.top_similarity:.2f}. Of the {st.total_retrieved} closest, "
        f"{st.tech_products} are product companies.")


def _funding_evidence(st: EvidenceStats) -> Component:
    """Has capital actually moved in this space?

    Scored on absolute counts and disclosed sizes, NOT on a funding rate. The
    source datasets contain ~88,000 confirmed-funded companies and a handful
    of confirmed-unfunded ones, so a rate would be ~100% for every idea and
    would carry no information. Counts still discriminate: a space with 97
    confirmed-funded comparables is better evidenced than one with 3. The
    exact figures are read from the build's quality report at runtime; see
    stats._corpus_facts.
    """
    if st.funded_count == 0:
        return Component(
            "funding_evidence", "Funding Evidence", 40.0,
            config.SCORE_WEIGHTS["funding_evidence"],
            f"No company in the {st.funding_pool_size}-record funding pool has "
            f"confirmed investment. Scored below neutral: absence of any funded "
            f"comparable is weak evidence, though it may reflect dataset "
            f"coverage rather than the market.", confidence=0.3)

    # 60 confirmed-funded comparables in the pool -> full marks on volume.
    volume = _clamp(st.funded_count / 60 * 100)

    if st.median_funding:
        import math
        # log-scaled: $100k -> 0, $10M -> ~67, $100M -> 100
        size_score = _clamp((math.log10(st.median_funding) - 5) / 3 * 100)
        # Confidence in the size figure scales with how many amounts we saw.
        size_conf = _clamp(st.disclosed_amount_count / 20, 0, 1)
    else:
        size_score, size_conf = 50.0, 0.0

    raw = 0.7 * volume + 0.3 * size_score
    conf = round(_clamp(0.5 + 0.5 * size_conf, 0, 1), 2)
    score = _shrink(raw, conf)

    amt = (f"median disclosed raise ${st.median_funding:,.0f} across only "
           f"{st.disclosed_amount_count} companies that report an amount"
           if st.median_funding else
           "no comparable discloses an amount, so raise size is unknown")
    return Component(
        "funding_evidence", "Funding Evidence", round(score, 1),
        config.SCORE_WEIGHTS["funding_evidence"],
        f"{st.funded_count} companies in the {st.funding_pool_size}-record "
        f"funding pool have confirmed investment; {amt}.",
        confidence=conf)


def _demand_evidence(st: EvidenceStats) -> Component:
    """Did users actually react to comparable products?

    The one component that speaks to customer pull rather than investor
    appetite. Scored on how many comparable launches were well received
    (rating >= 4.0 AND >= 10 reviews - either alone is noise) and on total
    engagement volume.

    Silence here is treated as unknown, not as bad news: Product Hunt's
    audience is tech-early-adopter, so a vertical B2B idea can be perfectly
    sound and still have no launches nearby.
    """
    if st.demand_products == 0:
        return Component(
            "demand_evidence", "Demand Evidence", 50.0,
            config.SCORE_WEIGHTS["demand_evidence"],
            "No comparable product launch carries user-reception data. Held at "
            "neutral rather than scored: Product Hunt covers developer and "
            "consumer tools well and vertical B2B poorly, so its silence is "
            "not evidence against the idea.", confidence=0.0)

    # 8 well-received comparable launches earns full marks on quality.
    quality = _clamp(st.demand_well_received / 8 * 100)
    # Engagement volume, log-scaled: 100 reviews -> ~50, 10k -> 100.
    if st.demand_total_reviews > 0:
        import math
        volume = _clamp(math.log10(st.demand_total_reviews) / 4 * 100)
    else:
        volume = 0.0
    raw = 0.6 * quality + 0.4 * volume

    conf = _clamp(st.demand_products / 10, 0, 1)
    rating = (f"mean rating {st.demand_mean_rating}/5"
              if st.demand_mean_rating else "no ratings recorded")
    return Component(
        "demand_evidence", "Demand Evidence", round(_shrink(raw, conf), 1),
        config.SCORE_WEIGHTS["demand_evidence"],
        f"{st.demand_products} comparable product launches carry user "
        f"reception; {st.demand_well_received} were well received "
        f"(4.0+ rating on 10+ reviews). {rating}, "
        f"{st.demand_total_reviews:,} reviews and "
        f"{st.demand_total_comments:,} comments in total.",
        confidence=round(conf, 2))


def _startup_activity(st: EvidenceStats) -> Component:
    """Is this space alive right now, or a graveyard?"""
    # Corpus-wide volume, quality-adjusted by what share of the closest
    # matches are real product companies rather than local businesses.
    product_ratio = (st.tech_products / st.total_retrieved
                     if st.total_retrieved else 0)
    base = _clamp(_per_100k(st.corpus_comparables or 0, st.corpus_size)
                  / 150 * 60) * (0.5 + 0.5 * product_ratio)
    recency = (st.recent_5y_share or 0) * 40
    raw = _clamp(base + recency)
    coverage = st.years_known / max(st.total_retrieved, 1)
    conf = _clamp(0.5 + coverage, 0, 1)   # volume alone is decent evidence
    score = _shrink(raw, conf)
    recent_txt = (f"{st.recent_5y_share*100:.0f}% of the {st.years_known} "
                  f"comparables with a known year are from the last 5 years"
                  if st.recent_5y_share is not None else
                  "no founding years available")
    return Component(
        "startup_activity", "Startup Activity", round(score, 1),
        config.SCORE_WEIGHTS["startup_activity"],
        f"{st.corpus_comparables} comparable companies in the knowledge base, "
        f"of which {st.tech_products} of the closest {st.total_retrieved} are "
        f"product companies (the rest read as local businesses); "
        f"{recent_txt}.", confidence=round(conf, 2))


def _industry_growth(st: EvidenceStats) -> Component:
    """Is activity accelerating or cooling?"""
    trend_map = {"accelerating": 85.0, "steady": 60.0, "cooling": 30.0}
    if st.activity_trend is None:
        return Component(
            "industry_growth", "Industry Growth", 50.0,
            config.SCORE_WEIGHTS["industry_growth"],
            f"Only {st.years_known} comparables carry a usable year, too few to "
            f"read a trend, so this component is held at neutral.",
            confidence=0.0)
    raw = trend_map[st.activity_trend]
    conf = _clamp(st.years_known / 15, 0, 1)
    return Component(
        "industry_growth", "Industry Growth", round(_shrink(raw, conf), 1),
        config.SCORE_WEIGHTS["industry_growth"],
        f"Formation activity looks {st.activity_trend}: comparing the last 5 "
        f"years against the 5 before, across {st.years_known} dated "
        f"comparables (median year {st.median_year:.0f}).",
        confidence=round(conf, 2))


def _success_evidence(st: EvidenceStats) -> Component:
    """Has anyone in this space actually won?"""
    if st.known_status == 0:
        return Component(
            "success_evidence", "Success Evidence", 50.0,
            config.SCORE_WEIGHTS["success_evidence"],
            "No comparable has a known outcome, so this component is held at "
            "neutral.", confidence=0.0)
    exit_score = _clamp((st.success_rate or 0) / 0.25 * 70)   # 25% exits -> 70
    unicorn_score = _clamp(st.unicorn_count / 3 * 30, 0, 30)  # 3 unicorns -> 30
    raw = _clamp(exit_score + unicorn_score)

    # Distress evidence, added in v3. Companies on record cutting staff in
    # this space are a direct counterweight to exits, and the knowledge base
    # had no way to see them before the layoff trackers were loaded.
    #
    # Deliberately a bounded penalty, not a rate. The trackers only list
    # companies that HAD layoffs - there is no roster of the healthy ones - so
    # `distressed / retrieved` would measure tracker coverage. A count of
    # recent contractions among comparables is what the data can honestly
    # support, capped at 15 points so it colours the reading without
    # overwhelming the exit evidence.
    distress_penalty = _clamp(st.recent_layoff_count / 8 * 15, 0, 15)
    raw = _clamp(raw - distress_penalty)

    conf = _clamp(st.known_status / max(st.total_retrieved, 1) / 0.4, 0, 1)
    detail = (f"{st.success_count} of {st.known_status} comparables with a "
              f"known outcome exited (acquired or public); {st.dead_count} "
              f"shut down; {st.unicorn_count} reached a $1B+ valuation")
    if st.median_exit_price:
        detail += (f"; {st.exit_priced_count} disclosed an acquisition price, "
                   f"median ${st.median_exit_price:,.0f}")
    if st.distressed_count:
        detail += (f". {st.distressed_count} comparable companies are on "
                   f"record contracting")
        if st.layoff_total:
            detail += f", cutting {st.layoff_total:,} jobs between them"
        if st.recent_layoff_count:
            detail += f" ({st.recent_layoff_count} within the last 3 years)"
    if st.pitch_success_rate is not None:
        detail += (f". Of {st.pitch_count} comparable ideas pitched to "
                   f"investors on record, {st.pitch_funded} secured a deal "
                   f"and {st.pitch_rejected} were turned down "
                   f"({st.pitch_success_rate*100:.0f}%)")
    return Component(
        "success_evidence", "Success Evidence", round(_shrink(raw, conf), 1),
        config.SCORE_WEIGHTS["success_evidence"], detail + ".",
        confidence=round(conf, 2))


def _competitive_gap(st: EvidenceStats) -> Component:
    """Room to enter - scored non-monotonically on purpose.

    An empty field scores LOW, not high: no comparables usually means the
    market is not there, or retrieval failed. The sweet spot is a validated
    space that is not yet consolidated.
    """
    # Corpus-wide count: capping at top_k would make every crowded market
    # look identical to a moderately busy one.
    direct = st.corpus_direct if st.corpus_size else st.high_similarity
    # Banded on density, not raw count, so the reading does not drift as the
    # knowledge base grows.
    d = _per_100k(direct, st.corpus_size)
    if direct == 0:
        raw, why = 35.0, ("No directly comparable company was found. That is as "
                          "likely to mean the market is absent as it is to mean "
                          "the space is open, so this scores below neutral "
                          "rather than high.")
    elif d <= 3:
        raw, why = 85.0, (f"{direct} directly comparable companies - validated "
                          f"but not crowded, the most favourable position.")
    elif d <= 10:
        raw, why = 70.0, (f"{direct} directly comparable companies - a real "
                          f"market with room for a differentiated entrant.")
    elif d <= 25:
        raw, why = 50.0, (f"{direct} directly comparable companies - "
                          f"competitive; a sharp wedge is required.")
    else:
        raw, why = 30.0, (f"{direct} directly comparable companies - crowded. "
                          f"Entry needs a structural advantage, not a feature.")

    # A space with big winners is harder to enter than the raw count implies.
    if st.unicorn_count >= 3:
        raw = _clamp(raw - 10)
        why += (f" {st.unicorn_count} comparables are already at $1B+ scale, "
                f"which raises the bar further.")
    return Component(
        "competitive_gap", "Competitive Gap", round(raw, 1),
        config.SCORE_WEIGHTS["competitive_gap"], why)


# ------------------------------------------------------------------ engine
# Below this extraction confidence the idea has not been understood well
# enough for retrieval to mean anything, and the score is suppressed rather
# than reported. "socks" retrieves 721 apparel companies and would otherwise
# score ~60 - a number about the sock market, not about an idea.
MIN_IDEA_CONFIDENCE = 0.35


# Components whose value comes entirely from WHICH records were retrieved.
# If the query fell out of vocabulary, these are measuring the wrong
# neighbourhood and their confidence has to fall with it. The remaining
# components (funding, demand, success) are aggregates over whatever was
# retrieved and degrade more gracefully, so they are left alone.
RETRIEVAL_DRIVEN = {"market_evidence", "startup_activity", "competitive_gap",
                    "industry_growth"}


def score(st: EvidenceStats, idea_confidence: float | None = None) -> ScoreResult:
    components = [
        _market_evidence(st),
        _demand_evidence(st),
        _funding_evidence(st),
        _startup_activity(st),
        _industry_growth(st),
        _success_evidence(st),
        _competitive_gap(st),
    ]

    # A query the index only partly recognises retrieves the idea's general
    # category at high cosine. Those matches are real companies and the counts
    # are arithmetically correct - they are just answering a broader question
    # than the one asked. Rather than discard them, the retrieval-driven
    # components are pulled toward neutral in proportion to how much of the
    # idea went unrecognised, and say so in their own rationale.
    cov = getattr(st, "lexical_coverage", 1.0)
    if cov < 1.0:
        for c in components:
            if c.key in RETRIEVAL_DRIVEN:
                c.score = round(_shrink(c.score, cov), 1)
                c.confidence = round(c.confidence * cov, 2)
                c.rationale += (
                    f" Adjusted toward neutral: only {cov*100:.0f}% of the "
                    f"idea's wording is present in the knowledge base, so "
                    f"these comparables reflect its category more than its "
                    f"specifics.")

    total = round(sum(c.contribution for c in components), 1)

    band, rec = config.SCORE_BANDS[-1][1], config.SCORE_BANDS[-1][2]
    for threshold, label, recommendation in config.SCORE_BANDS:
        if total >= threshold:
            band, rec = label, recommendation
            break

    # An idea we could not parse produces comparables for whatever words it
    # contained, not for the idea. Report that instead of a confident score.
    too_vague = (idea_confidence is not None
                 and idea_confidence < MIN_IDEA_CONFIDENCE)
    if too_vague:
        band = "Idea Too Vague To Validate"
        rec = "DESCRIBE THE IDEA IN MORE DETAIL, THEN RE-RUN"

    # Overall confidence = weighted mean of component confidences. Reported
    # separately from the score so a high score on thin evidence is visible.
    conf = round(sum(c.confidence * c.weight for c in components), 2)
    if too_vague:
        # Evidence confidence cannot exceed our confidence in the question.
        conf = round(min(conf, idea_confidence), 2)
    return ScoreResult(total=total, band=band, recommendation=rec,
                       components=components, confidence=conf,
                       weights=dict(config.SCORE_WEIGHTS),
                       idea_too_vague=too_vague)
