"""Fit scoring — rank mentors against a brief.

Six weighted dimensions totalling 100. The breakdown is returned alongside the
total so the UI can show the maths rather than an unexplained number.

The heaviest of the six is `skill`, and skill is exactly one question: does
what this founder said they are stuck on appear in what this mentor said they
advise on? Those are two fields on two different screens — "Business areas" in
the founder portal and "Advisory scope" in the mentor portal — and this module
is the only place they ever meet. See `_match_needs` for how they are compared,
and why it is no longer a string equality test.
"""

import re

WEIGHTS = {"skill": 28, "domain": 20, "exp": 18, "quality": 14, "trust": 12, "avail": 8}

BANDS = [
    {"k": "0–2 yrs", "tier": "Associate", "credits": 2},
    {"k": "3–5 yrs", "tier": "Practitioner", "credits": 3},
    {"k": "6–9 yrs", "tier": "Senior", "credits": 4},
    {"k": "10–14 yrs", "tier": "Expert", "credits": 6},
    {"k": "15+ yrs", "tier": "Principal", "credits": 8},
]
REV_BUMP = ["$10M – $50M", "$50M+"]

PENALTY_STAGE = 7
PENALTY_LANG = 5

# ── connecting Business areas to Advisory scope ──────────────────────────────
#
# A founder picks up to four Business areas. A mentor ticks the areas they
# advise on. Both lists are rendered from the same taxonomy, so in the happy
# case they are identical strings and `==` is enough.
#
# The happy case is not the only case, and the two failures below were both
# scoring a real match as a zero — which does not merely lose a point, it ranks
# the one mentor who does precisely the asked-for work below mentors who do
# not.
#
#   1. The strings drift. A mentor's profile was saved before a label was
#      retitled; an imported record spells "&" as "and"; something round-trips
#      through a form and comes back title-cased. `_norm` folds all of that away
#      before comparing, so the comparison is about meaning rather than bytes.
#
#   2. The areas are not independent. A founder stuck on "Distribution
#      channels" is well served by a mentor who advises on "Go-to-market
#      strategy" — that is the same conversation from one step up. Exact
#      matching scored that mentor 0/1 on skill and buried them.
#
# NEIGHBOURS is the second fix: pairs where advising on one is real, partial
# evidence of being able to help with the other. Deliberately shallow — one hop,
# no transitivity — because two hops connects everything to everything and a
# skill score that is always high is a skill score that says nothing. An
# adjacent hit is worth ADJACENT_CREDIT of a direct one; a direct hit is always
# worth more, so a specialist still outranks a generalist on their own subject.
ADJACENT_CREDIT = 0.5

NEIGHBOURS = {
    "Market sizing & TAM": ["ICP & segmentation", "Competitive strategy",
                            "Fundraising narrative"],
    "ICP & segmentation": ["Positioning & messaging", "Market sizing & TAM",
                           "Go-to-market strategy"],
    "Go-to-market strategy": ["Distribution channels", "Sales motion & first customers",
                              "ICP & segmentation"],
    "Pricing & packaging": ["Business model & unit economics", "Positioning & messaging",
                            "Retention & expansion"],
    "Positioning & messaging": ["Competitive strategy", "ICP & segmentation",
                                "Pricing & packaging"],
    "Competitive strategy": ["Positioning & messaging", "Market sizing & TAM"],
    "Business model & unit economics": ["Pricing & packaging", "Retention & expansion",
                                        "Fundraising narrative"],
    "Sales motion & first customers": ["Go-to-market strategy", "Distribution channels",
                                       "ICP & segmentation"],
    "Distribution channels": ["Go-to-market strategy", "Partnerships & alliances",
                              "Sales motion & first customers"],
    "Fundraising narrative": ["Market sizing & TAM", "Business model & unit economics",
                              "Competitive strategy"],
    "Retention & expansion": ["Business model & unit economics", "Pricing & packaging"],
    "Partnerships & alliances": ["Distribution channels", "Go-to-market strategy"],
}


def _norm(label):
    """Fold a topic label to a comparison key.

    Casefolded, "&" spelled out, everything that is not a letter or a digit
    collapsed to a single space. "Go-to-market strategy", "Go To Market
    Strategy" and "go to market  strategy" all arrive at the same key; two
    genuinely different areas never do.
    """
    s = str(label or "").casefold().replace("&", " and ")
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


# Built once, symmetric, and keyed on normalised labels — so a mentor whose
# stored expertise is spelled differently still finds its neighbours.
_ADJACENT = {}
for _a, _bs in NEIGHBOURS.items():
    for _b in _bs:
        _ADJACENT.setdefault(_norm(_a), set()).add(_norm(_b))
        _ADJACENT.setdefault(_norm(_b), set()).add(_norm(_a))


def _match_needs(needs, expertise):
    """Compare what the founder asked for with what the mentor advises on.

    Returns (skill, covered, adjacent, uncovered):

      skill      0..1, the fraction of the founder's areas this mentor covers,
                 counting an adjacent area as ADJACENT_CREDIT of a direct one
      covered    the founder's areas this mentor advises on, verbatim as the
                 founder chose them
      adjacent   [need, the mentor's own area that is next to it], so the UI can
                 say WHY a near-miss counted rather than just that it did
      uncovered  the areas nobody here can help with — the honest half, and the
                 half a founder actually needs before they book

    No needs at all is 0.0 rather than 1.0: a founder who picked nothing has
    told us nothing about fit, and treating silence as a perfect match would
    let every mentor max out the heaviest dimension in the model.
    """
    needs = [n for n in (needs or []) if str(n).strip()]
    if not needs:
        return 0.0, [], [], []

    # normalised mentor area -> the label the MENTOR wrote, for display
    have = {}
    for e in expertise or []:
        if str(e).strip():
            have.setdefault(_norm(e), e)

    covered, adjacent, uncovered, points = [], [], [], 0.0
    for need in needs:
        key = _norm(need)
        if key in have:
            covered.append(need)
            points += 1.0
            continue
        near = sorted(_ADJACENT.get(key, set()) & set(have))
        if near:
            adjacent.append([need, have[near[0]]])
            points += ADJACENT_CREDIT
        else:
            uncovered.append(need)

    return min(1.0, points / len(needs)), covered, adjacent, uncovered


def tier_of(m):
    i = next((n for n, b in enumerate(BANDS) if b["k"] == m.get("band")), 0)
    if m.get("revenueVerified") and m.get("revenue") in REV_BUMP and i < len(BANDS) - 1:
        i += 1
    return BANDS[i]


def _overlap(mentor, window, tz_offset=5.5):
    """How many of the mentor's open slots land inside the founder's hours."""
    lo, hi = window
    n = 0
    for hours in (mentor.get("avail") or {}).values():
        for h in hours:
            local = ((h + tz_offset) % 24 + 24) % 24
            if lo <= local < hi:
                n += 1
    return n


def score_one(mentor, brief, window, tz_offset=5.5):
    needs = brief.get("challenges") or []
    expertise = mentor.get("expertise") or []
    skill, hits, adjacent, uncovered = _match_needs(needs, expertise)

    dom_hit = brief.get("domain") in (mentor.get("domains") or [])
    geo_hit = (brief.get("geo") in (mentor.get("geos") or [])
               or "Global" in (mentor.get("geos") or []))
    domain = (0.72 if dom_hit else 0) + (0.28 if geo_hit else 0)

    exp = min(1.0, (mentor.get("years", 0) / 20) * 0.6
              + (mentor.get("sessions", 0) / 600) * 0.4)
    quality = mentor.get("analysis", 0) / 5

    verified = sum(1 for k in ("idVerified", "linkedinVerified", "companyVerified")
                   if mentor.get(k))
    trust = ((mentor.get("completion", 0) / 100) * 0.45
             + (mentor.get("onTime", 0) / 100) * 0.30
             + max(0.0, 1 - mentor.get("cancels12mo", 0) / 6) * 0.15
             + (verified / 3) * 0.10)

    slots = _overlap(mentor, window, tz_offset)
    avail = min(1.0, slots / 8)

    stage_fit = brief.get("stage") in (mentor.get("stages") or [])
    lang = brief.get("lang")
    lang_fit = (not lang) or lang in (mentor.get("langs") or [])

    total = (WEIGHTS["skill"] * skill + WEIGHTS["domain"] * domain
             + WEIGHTS["exp"] * exp + WEIGHTS["quality"] * quality
             + WEIGHTS["trust"] * trust + WEIGHTS["avail"] * avail)
    if not stage_fit:
        total -= PENALTY_STAGE
    if not lang_fit:
        total -= PENALTY_LANG
    total = max(0, min(100, round(total)))

    tier = tier_of(mentor)
    why = []
    # The first line is the one a founder reads, so it answers the question they
    # actually asked: of the areas I picked, which of them does this person
    # advise on? Direct cover first, then the near ones NAMED — "counts towards
    # Distribution channels" is a claim a founder can judge, where a silently
    # inflated score is not.
    if hits:
        why.append(f"Advises on {len(hits)} of your {len(needs)} "
                   f"business area{'s' if len(needs) > 1 else ''}: {', '.join(hits)}")
    if adjacent:
        why.append("Closely related: "
                   + "; ".join(f"{via} → {need}" for need, via in adjacent))
    if not hits and not adjacent:
        why.append("No overlap with the business areas you selected")
    elif uncovered:
        why.append(f"Does not advise on {', '.join(uncovered)}")
    if dom_hit:
        why.append(f"Has worked in {brief.get('domain')}")
    if geo_hit:
        why.append(f"Knows the {brief.get('geo')} market")
    why.append(f"{mentor.get('years', 0)} yrs · {mentor.get('sessions', 0)} meetings "
               f"on ValwithProof · {tier['tier']} tier")
    why.append(f"{mentor.get('completion', 0)}% completion · {mentor.get('cancels12mo', 0)} "
               f"cancellation{'' if mentor.get('cancels12mo') == 1 else 's'} in 12 months "
               f"· replies in ~{mentor.get('replyHrs', 0)}h")
    why.append(f"{slots} slots this week inside your hours" if slots
               else "No slots inside your hours this week")
    if not stage_fit:
        why.append(f"⚠ Usually works with {' / '.join(mentor.get('stages') or [])} companies")
    if not lang_fit:
        why.append(f"⚠ Does not speak {lang}")

    return {
        "mentorId": mentor.get("id"),
        "total": total,
        "credits": tier["credits"],
        "tier": tier["tier"],
        "why": why,
        "slotsInWindow": slots,
        # The Business-areas-to-Advisory-scope comparison, returned as data
        # rather than only as an English sentence in `why`. The shortlist draws
        # a tick or a cross per area from this, which is the difference between
        # a founder reading a score and a founder seeing what the score is made
        # of. `needs` rides along so the UI does not have to trust that its own
        # copy of the brief is the one that was actually scored.
        "coverage": {
            "needs": needs,
            "covered": hits,
            "adjacent": adjacent,
            "uncovered": uncovered,
        },
        "parts": [
            ["Skill match", round(WEIGHTS["skill"] * skill), WEIGHTS["skill"]],
            ["Domain & market", round(WEIGHTS["domain"] * domain), WEIGHTS["domain"]],
            ["Experience depth", round(WEIGHTS["exp"] * exp), WEIGHTS["exp"]],
            ["Session quality", round(WEIGHTS["quality"] * quality), WEIGHTS["quality"]],
            ["Reliability", round(WEIGHTS["trust"] * trust), WEIGHTS["trust"]],
            ["Schedule overlap", round(WEIGHTS["avail"] * avail), WEIGHTS["avail"]],
        ],
    }


def rank(mentors, brief, window, tz_offset=5.5, limit=4):
    ranked = [score_one(m, brief, window, tz_offset) for m in mentors]
    ranked.sort(key=lambda r: (-r["total"], r["mentorId"] or ""))
    return ranked[:limit] if limit else ranked
