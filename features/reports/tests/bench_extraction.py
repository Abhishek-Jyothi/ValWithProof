"""Extraction benchmark for IdeaAnalyzer.

    python tests/bench_extraction.py            # summary
    python tests/bench_extraction.py -v         # per-idea detail

Two numbers matter here and they pull in opposite directions:

  COVERAGE  - how often a field resolves to anything at all.
  CORRECTNESS - how often the resolved value is the one a human would pick.

Coverage alone is a trap. Filling `problem` on every idea by loosening the
keyword rules until something always matches would score 100% coverage and
make the report worse, because a wrong industry or customer label silently
poisons the comparables and therefore the score. So the expectations below
pin the fields that feed retrieval (industry, customer) to hand-labelled
values, and a regression in correctness fails the run even if coverage rose.

Fields left as None in EXPECTED are not asserted - they are counted for
coverage only. That is deliberate: for many ideas there is no single
defensible sub-industry or problem framing, and inventing an expectation
would just encode one reviewer's taste as ground truth.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from vwp.idea_analyzer import IdeaAnalyzer  # noqa: E402

# (idea, expected_industry, expected_customer)
# None = not asserted, counted for coverage only.
CASES = [
    # ── food / restaurant ────────────────────────────────────────────────
    ("AI platform that helps small restaurants predict food demand and reduce food waste.",
     "FoodTech", "Restaurants & Food Service"),
    ("Subscription box for artisanal coffee delivered monthly to your door.",
     "FoodTech", "Consumers"),
    ("Software that helps cloud kitchens manage menu pricing across delivery apps.",
     "FoodTech", "Restaurants & Food Service"),
    ("Platform connecting farmers directly to urban consumers, cutting out middlemen.",
     None, "Consumers"),

    # ── fintech ──────────────────────────────────────────────────────────
    ("Payments infrastructure API for online marketplaces.",
     "FinTech", None),
    ("Fintech app offering micro-loans to gig workers with thin credit files.",
     "FinTech", None),
    ("Expense management software that automates receipt capture for finance teams.",
     None, None),
    ("Robo-advisor that builds index portfolios for first-time retail investors.",
     "FinTech", "Consumers"),

    # ── healthcare ───────────────────────────────────────────────────────
    ("A telehealth service connecting rural patients with specialists.",
     "HealthTech", None),
    ("Scheduling software that reduces no-shows at dental clinics.",
     "HealthTech", "Healthcare Providers"),
    ("Wearable that tracks hydration for endurance athletes.",
     None, "Consumers"),
    ("Platform for hospitals to manage procurement of consumables in India.",
     "HealthTech", "Healthcare Providers"),

    # ── devtools / infra ─────────────────────────────────────────────────
    ("Developer tool that turns API docs into runnable test suites.",
     None, "Developers"),
    ("Observability platform that traces latency across microservices.",
     None, "Developers"),
    ("CI service that runs browser tests in parallel for frontend teams.",
     None, "Developers"),

    # ── hr / recruiting ──────────────────────────────────────────────────
    ("A tool for HR teams to run structured interview scorecards.",
     None, "Recruiters & Hiring Teams"),
    ("Platform that screens engineering candidates with take-home assignments.",
     None, "Recruiters & Hiring Teams"),

    # ── education ────────────────────────────────────────────────────────
    ("An app that helps students find roommates near campus.",
     None, "Consumers"),
    ("Adaptive learning platform that personalises maths practice for each student.",
     "EdTech", None),
    ("Software for schools to track attendance and message parents.",
     "EdTech", "Schools & Educators"),

    # ── climate / sustainability ─────────────────────────────────────────
    ("Carbon accounting software for mid-sized manufacturers.",
     None, "Manufacturers & Logistics Operators"),
    ("Marketplace for verified reforestation carbon credits.",
     None, None),

    # ── logistics / industrial ───────────────────────────────────────────
    ("Robotics arm for automated warehouse picking.",
     None, None),
    ("Route optimisation software that cuts fuel costs for delivery fleets.",
     None, "Manufacturers & Logistics Operators"),
    ("Near-infrared sensor that authenticates saffron for spice exporters.",
     None, None),
    ("IoT sensors that predict machine failure on factory production lines.",
     None, "Manufacturers & Logistics Operators"),

    # ── retail / commerce ────────────────────────────────────────────────
    ("A marketplace for renting camera gear between photographers.",
     None, None),
    ("Inventory forecasting tool for independent retail stores.",
     None, "Retailers"),
    ("Returns management software that reduces refund fraud for e-commerce brands.",
     None, None),

    # ── legal / compliance ───────────────────────────────────────────────
    ("Contract review tool that flags risky clauses for in-house legal teams.",
     None, "Legal & Compliance Teams"),
    ("Compliance platform that automates audit evidence collection for SOC 2.",
     None, None),

    # ── real estate ──────────────────────────────────────────────────────
    ("App that lets landlords collect rent and screen tenants online.",
     "PropTech & Real Estate", "Property Managers & Landlords"),

    # ── marketing / sales ────────────────────────────────────────────────
    ("Tool that writes and schedules social posts for small marketing teams.",
     None, "Marketing & Sales Teams"),
    ("CRM that logs sales calls automatically and surfaces at-risk deals.",
     None, "Marketing & Sales Teams"),

    # ── thin / vague inputs (coverage floor, not correctness) ────────────
    ("An app for pets.", None, None),
    ("Uber but for laundry.", None, None),
]

FIELDS = ["industry", "sub_industry", "technology", "customer",
          "business_model", "problem"]


def _empty(v) -> bool:
    return v is None or v == "" or (isinstance(v, list) and not v)


def main() -> int:
    verbose = "-v" in sys.argv
    analyzer = IdeaAnalyzer()

    missing = {f: 0 for f in FIELDS}
    asserted = {"industry": [0, 0], "customer": [0, 0]}   # [correct, total]
    failures = []
    confidences = []

    for idea, exp_industry, exp_customer in CASES:
        p = analyzer.analyze(idea)
        confidences.append(p.confidence)

        for f in FIELDS:
            if _empty(getattr(p, f)):
                missing[f] += 1

        for field, expected in (("industry", exp_industry),
                                ("customer", exp_customer)):
            if expected is None:
                continue
            actual = getattr(p, field)
            asserted[field][1] += 1
            if actual == expected:
                asserted[field][0] += 1
            else:
                failures.append((idea, field, expected, actual))

        if verbose:
            print(f"\n{idea}")
            for f in FIELDS:
                v = getattr(p, f)
                print(f"    {f:<16} {'—' if _empty(v) else v}")
            print(f"    {'confidence':<16} {p.confidence}")

    n = len(CASES)
    print(f"\n{'='*66}\nCOVERAGE  ({n} ideas)\n{'='*66}")
    for f in FIELDS:
        resolved = n - missing[f]
        bar = "█" * round(resolved / n * 30)
        print(f"  {f:<16} {resolved:>2}/{n}  {resolved/n:>4.0%}  {bar}")

    print(f"\n{'='*66}\nCORRECTNESS (hand-labelled fields only)\n{'='*66}")
    for f, (ok, total) in asserted.items():
        if total:
            print(f"  {f:<16} {ok:>2}/{total}  {ok/total:>4.0%}")

    print(f"\n  mean confidence  {sum(confidences)/len(confidences):.2f}")

    if failures:
        print(f"\n{'='*66}\nMISLABELLED ({len(failures)})\n{'='*66}")
        for idea, field, expected, actual in failures:
            print(f"  {idea[:58]}")
            print(f"      {field}: expected {expected!r}, got {actual!r}")

    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
