"""Turn a free-text idea into structured characteristics.

Rules + keyword taxonomy, no LLM call. That is a deliberate v1 choice: it is
deterministic, free, instant, and every label can be traced to the keyword that
produced it - which matters when the output feeds a score a founder will act on.
"""
from __future__ import annotations
import re
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional

from .taxonomy import (classify_industry, detect_technologies, detect_customers,
                       detect_business_model, detect_problem, extract_keywords,
                       _grams, _score_grams, INDUSTRY_RULES, SUB_INDUSTRY_RULES)

# Many ideas arrive pre-structured, e.g.:
#   "Problem: X. Solution: Y. Customers: Z. Business Model: W."
# When a field is labelled explicitly like this, the label IS the ground
# truth for that attribute - matching it against the keyword rules first
# (instead of scanning the whole blob) avoids one field's vocabulary
# stealing a match that belongs to another (e.g. "students" in the customer
# field skewing what counts as the stated business model).
_FIELD_LABELS = {
    "problem": "problem", "solution": "solution",
    "customer": "customers", "customers": "customers",
    "business model": "business_model", "target market": "customers",
}
_LABEL_RE = re.compile(
    r"(?P<label>" + "|".join(re.escape(l) for l in _FIELD_LABELS) + r")\s*:\s*"
    r"(?P<value>.*?)(?=(?:" + "|".join(re.escape(l) for l in _FIELD_LABELS) +
    r")\s*:|$)",
    re.IGNORECASE | re.DOTALL,
)


def _extract_labeled_fields(text: str) -> Dict[str, str]:
    """Pull out explicitly labelled Problem/Solution/Customers/Business Model
    segments, if the idea is written in that structured style. Returns {}
    for free-form ideas with no labels."""
    fields: Dict[str, str] = {}
    for m in _LABEL_RE.finditer(text or ""):
        key = _FIELD_LABELS[m.group("label").strip().lower()]
        value = " ".join(m.group("value").split()).strip(" .")
        if value:
            fields[key] = value
    return fields


def _clean_stated(text: str, limit: int = 90) -> str:
    """Trim a verbatim field value for display, cutting at a word boundary."""
    text = " ".join((text or "").split()).strip(" .")
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",.;:") + "..."

# Customer types that imply the buyer is a business, used to infer B2B SaaS
# when the phrasing does not say so outright.
_BUSINESS_CUSTOMERS = {
    "Small & Medium Businesses", "Enterprises", "Retailers",
    "Restaurants & Food Service", "Healthcare Providers",
    "Manufacturers & Logistics Operators", "Financial Institutions",
    "Schools & Educators", "Developers",
    "Recruiters & Hiring Teams", "Marketing & Sales Teams",
    "Legal & Compliance Teams", "Property Managers & Landlords",
    "Agencies & Freelancers",
}
_SOFTWARE_TECH = {
    "Cloud / SaaS Platform", "Artificial Intelligence", "Predictive Analytics",
    "Generative AI / LLM", "NLP", "Computer Vision", "Data Integration",
}


@dataclass
class IdeaProfile:
    raw_idea: str
    industry: Optional[str] = None
    sub_industry: Optional[str] = None
    industry_candidates: List[str] = field(default_factory=list)
    technology: List[str] = field(default_factory=list)
    customer: Optional[str] = None
    customer_segments: List[str] = field(default_factory=list)
    business_model: Optional[str] = None
    problem: Optional[str] = None
    keywords: List[str] = field(default_factory=list)
    search_text: str = ""
    confidence: float = 0.0
    notes: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


class IdeaAnalyzer:
    """analyze(text) -> IdeaProfile"""

    def analyze(self, idea: str) -> IdeaProfile:
        idea = (idea or "").strip()
        if not idea:
            raise ValueError("Idea text is empty.")

        labeled = _extract_labeled_fields(idea)
        notes = []

        industry, sub_industry, candidates = classify_industry(idea)
        tech = detect_technologies(idea)

        # Prefer the labelled Customers field when the idea states one - it
        # is a stronger signal than scanning the whole blob, where another
        # field's vocabulary (e.g. "students" inside the Problem sentence)
        # can otherwise dominate.
        customer_text = labeled.get("customers") or idea
        segments = detect_customers(customer_text, limit=3)
        if not segments and customer_text is not idea:
            segments = detect_customers(idea, limit=3)

        # Business model: try the labelled field first, then the full text,
        # then fall back to the idea's own words rather than guessing.
        # model_verbatim tracks whether `model` ended up as a raw excerpt
        # (long, idea-specific wording) rather than a short taxonomy label -
        # verbatim text is excluded from search-text enrichment below so it
        # does not double-count terms already present in the raw idea.
        model = detect_business_model(labeled.get("business_model") or idea)
        model_verbatim = False
        if model is None and labeled.get("business_model"):
            model = detect_business_model(idea)
        if model is None and labeled.get("business_model"):
            model = _clean_stated(labeled["business_model"], limit=60)
            model_verbatim = True
            notes.append(f"Business model taken verbatim from the idea's "
                         f"stated field ('{model}') - no taxonomy keyword "
                         f"matched it.")

        # Problem: same pattern - the labelled sentence is ground truth even
        # when no keyword rule fires on its specific wording.
        problem = detect_problem(labeled.get("problem") or idea)
        problem_verbatim = False
        if problem is None and labeled.get("problem"):
            problem = detect_problem(idea)
        if problem is None and labeled.get("problem"):
            problem = _clean_stated(labeled["problem"], limit=110)
            problem_verbatim = True
            notes.append("Problem taken verbatim from the idea's stated "
                         "field - no taxonomy keyword matched its wording.")

        # Infer the model when nothing stated it. A software product sold to
        # a business is B2B SaaS even if nobody said "SaaS".
        if model is None:
            if segments and segments[0] in _BUSINESS_CUSTOMERS and (
                    set(tech) & _SOFTWARE_TECH):
                model = "B2B SaaS"
                notes.append("Business model inferred from customer type + "
                             "software delivery; not stated in the idea.")
            elif segments and segments[0] == "Consumers":
                model = "B2C (model unspecified)"
                notes.append("Consumer-facing, but no revenue model stated.")

        # Search text is intentionally richer than the raw idea: adding the
        # inferred labels pulls the embedding toward the right neighbourhood.
        #
        # The labels are DEDUPED, and that is not cosmetic. industry,
        # sub_industry and business_model routinely restate each other - a
        # marketplace idea produced "... E-Commerce & Retail Marketplace
        # Marketplace", and a hardware one "... Industrials & Manufacturing
        # IoT / Hardware Hardware". Repeated tokens get extra term-frequency
        # weight, and on a niche idea whose own vocabulary is mostly unknown
        # to the index they came to dominate the query vector outright: a
        # near-infrared saffron-authentication sensor retrieved 3,276 generic
        # manufacturing companies at cosine 0.95+, reporting one of the
        # emptiest markets imaginable as one of the most crowded. Deduping
        # keeps the enrichment while capping how far it can pull.
        # model/problem are excluded here when verbatim: a raw excerpt is
        # already inside `idea` (it was extracted from it), so re-adding it
        # would double the term-frequency of those words in the query vector
        # - exactly the distortion the dedup above guards against.
        seen, labels = set(), []
        enrich_model = None if model_verbatim else model
        enrich_problem = None if problem_verbatim else problem
        for part in [industry, sub_industry, *tech, *segments, enrich_model,
                     enrich_problem]:
            for token in str(part or "").split():
                key = token.lower().strip("/,&")
                if key and key not in seen:
                    seen.add(key)
                    labels.append(token)
        search_text = " ".join(filter(None, [idea, " ".join(labels)]))

        profile = IdeaProfile(
            raw_idea=idea,
            industry=industry,
            sub_industry=sub_industry,
            industry_candidates=candidates[:4],
            technology=tech,
            customer=segments[0] if segments else None,
            customer_segments=segments,
            business_model=model,
            problem=problem,
            keywords=extract_keywords(idea, limit=10),
            search_text=search_text,
            notes=notes,
        )
        profile.confidence = self._confidence(idea, profile)
        if profile.confidence < 0.4:
            profile.notes.append(
                "Low extraction confidence - the idea is short or vague, so "
                "retrieved comparables may be loose. Add the customer, the "
                "problem and the delivery mechanism for a sharper match.")
        return profile

    @staticmethod
    def _confidence(idea: str, p: IdeaProfile) -> float:
        """How much of the idea did we actually understand?

        Four equally weighted signals: did we resolve an industry, a customer,
        a technology and a problem - scaled down for very short input.
        """
        got = sum([p.industry is not None, bool(p.customer_segments),
                   bool(p.technology), p.problem is not None])
        base = got / 4
        words = len(idea.split())
        length_factor = min(1.0, words / 12)     # <12 words is thin
        g = _grams(idea)
        ind_strength = _score_grams(g, INDUSTRY_RULES)
        strength = min(1.0, (ind_strength[0][1] / 6) if ind_strength else 0)
        return round(0.5 * base + 0.25 * length_factor + 0.25 * strength, 2)


if __name__ == "__main__":
    import json
    import sys
    text = " ".join(sys.argv[1:]) or (
        "AI platform that helps small restaurants predict food demand "
        "and reduce food waste.")
    print(json.dumps(IdeaAnalyzer().analyze(text).to_dict(), indent=2))
