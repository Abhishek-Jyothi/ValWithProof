"""Brief analysis — turn a founder's free text into structured signals.

No third-party packages: scoring is transparent, weighted term matching over
the lexicons in taxonomy.py. Every inference carries the evidence that
produced it, so the UI can show *why* a field was pre-filled and the founder
can override it.
"""

import re
from taxonomy import (TOPIC_TERMS, DOMAIN_TERMS, STAGE_TERMS, GEO_TERMS,
                      TOPICS, DOMAINS, STAGES, GEOS)

WORD = re.compile(r"[a-z0-9₹&/+.-]+")


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").lower()).strip()


def _hits(text: str, terms):
    """Return the terms present in text.

    Multi-word terms match as substrings. Single tokens must match on a word
    boundary so short terms ('ml', 'us') don't fire inside longer words.
    """
    found = []
    for term in terms:
        t = term.strip()
        if not t:
            continue
        if " " in t or len(t) > 4:
            if t in text:
                found.append(t)
        else:
            if re.search(rf"(?<![a-z0-9]){re.escape(t)}(?![a-z0-9])", text):
                found.append(t)
    return found


def _rank(text: str, lexicon, limit=None):
    """Score every label by how much evidence backs it. Longer, more specific
    phrases are worth more than short generic tokens."""
    scored = []
    for label, terms in lexicon.items():
        found = _hits(text, terms)
        if not found:
            continue
        weight = sum(1.0 + 0.35 * t.count(" ") + min(len(t), 18) / 40 for t in found)
        scored.append({"label": label, "score": round(weight, 3), "evidence": found[:4]})
    scored.sort(key=lambda x: (-x["score"], x["label"]))
    return scored[:limit] if limit else scored


def _numbers(text: str):
    """Pull traction signals a mentor would want before the call."""
    out = {}
    # The suffix must not run into the next word ("₹7,20,000 MRR" is not "…000 m").
    money = re.findall(r"[₹$€£]\s?\d[\d,.]*(?:\s?(?:k|m|bn|cr|lakh|crore))?(?![a-z])", text)
    if money:
        out["amounts"] = [m.strip().rstrip(".,") for m in money[:5]]
    pct = re.findall(r"\d+(?:\.\d+)?\s?%", text)
    if pct:
        out["percentages"] = pct[:5]
    users = re.search(r"(\d[\d,]*)\s?(users|customers|signups|sign-ups|subscribers|founders)", text)
    if users:
        out["users"] = users.group(0)
    # Require a currency symbol or a magnitude suffix, so "MRR, up 12%" is not revenue.
    mrr = re.search(
        r"(mrr|arr)\D{0,12}("
        r"[₹$€£]\s?\d[\d,.]*(?:\s?(?:k|m|cr|lakh))?"
        r"|\d[\d,.]*\s?(?:k|m|cr|lakh)"
        r")", text)
    if mrr:
        out["recurring_revenue"] = mrr.group(0)
    return out


def analyze(brief: dict) -> dict:
    """Infer domain / stage / geo / topics from the free-text idea.

    Anything the founder set explicitly wins — inference only fills blanks and
    offers suggestions alongside. Returns the resolved brief plus an
    `analysis` block explaining every inference.
    """
    raw = brief.get("idea", "") or ""
    text = _normalise(raw)

    topics = _rank(text, TOPIC_TERMS)
    domains = _rank(text, DOMAIN_TERMS)
    stages = _rank(text, STAGE_TERMS)
    geos = _rank(text, GEO_TERMS)

    tokens = WORD.findall(text)
    thin = len(tokens) < 12

    resolved = dict(brief)
    inferred = {}

    def fill(field, ranked, allowed, default):
        explicit = brief.get(field)
        if explicit in allowed and explicit:
            return
        if ranked:
            resolved[field] = ranked[0]["label"]
            inferred[field] = {"value": ranked[0]["label"],
                               "confidence": _confidence(ranked),
                               "evidence": ranked[0]["evidence"]}
        elif not explicit:
            resolved[field] = default

    fill("domain", domains, DOMAINS, DOMAINS[0])
    fill("stage", stages, STAGES, "MVP live")
    fill("geo", geos, GEOS, "India")

    chosen = [t for t in (brief.get("challenges") or []) if t in TOPICS]
    suggested = [t["label"] for t in topics if t["label"] not in chosen][:4]
    if not chosen:
        resolved["challenges"] = suggested[:4] or [TOPICS[2], TOPICS[3]]
        if suggested:
            inferred["challenges"] = {"value": resolved["challenges"],
                                      "confidence": _confidence(topics),
                                      "evidence": topics[0]["evidence"] if topics else []}
    else:
        resolved["challenges"] = chosen[:4]

    quality, notes = _quality(raw, tokens, topics, domains)

    return {
        "brief": resolved,
        "analysis": {
            "inferred": inferred,
            "suggestedTopics": suggested,
            "signals": {
                "topics": topics[:5],
                "domains": domains[:3],
                "stages": stages[:3],
                "geos": geos[:3],
            },
            "traction": _numbers(text),
            "wordCount": len(tokens),
            "thin": thin,
            "briefQuality": quality,
            "notes": notes,
        },
    }


def _confidence(ranked):
    """Top score against the runner-up. A clear winner reads as high confidence."""
    if not ranked:
        return 0.0
    top = ranked[0]["score"]
    second = ranked[1]["score"] if len(ranked) > 1 else 0.0
    margin = (top - second) / top if top else 0
    return round(min(1.0, 0.45 + 0.35 * margin + min(top, 4) / 12), 2)


def _quality(raw, tokens, topics, domains):
    """A 0–100 read on whether this brief gives a mentor enough to work with."""
    score, notes = 0, []

    n = len(tokens)
    score += 30 if n >= 45 else 22 if n >= 28 else 12 if n >= 14 else 4
    if n < 14:
        notes.append("Very short — a mentor cannot prepare from this. Aim for 3–4 sentences.")

    if domains:
        score += 18
    else:
        notes.append("No recognisable domain. Say what category you're in.")

    if topics:
        score += min(22, 8 * len(topics))
    else:
        notes.append("No clear question. State the decision you're stuck on.")

    if re.search(r"\d", raw):
        score += 18
    else:
        notes.append("No numbers. Add traction — users, revenue, conversion, whatever you have.")

    if re.search(r"\?|stuck|decide|decision|choose|whether|should we|help", raw.lower()):
        score += 12
    else:
        notes.append("No explicit ask. End with the question you want answered.")

    return min(100, score), notes
