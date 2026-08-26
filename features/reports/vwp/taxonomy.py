"""Industry / technology / business-model taxonomy driven by keyword rules.

This is deliberately transparent rather than a learned classifier: for a v1 you
want to be able to explain why an idea was labelled FoodTech, and you want to
fix a mislabel by editing a list instead of retraining.
"""
from __future__ import annotations
import re
from typing import Dict, List, Optional, Tuple

# ------------------------------------------------------- industry rules
# Order matters only for tie-breaking; scoring is by weighted keyword hits.
INDUSTRY_RULES: Dict[str, List[str]] = {
    "FoodTech": ["restaurant", "food", "grocery", "kitchen", "menu", "meal",
                 "dining", "recipe", "beverage", "cafe", "catering", "diner",
                 "chef", "delivery of food", "food waste", "perishable",
                 "produce", "bakery", "brewery", "nutrition", "agriculture",
                 "farm", "farmer", "agritech", "coffee", "tea", "snack",
                 "cloud kitchen", "spice", "dairy", "packaged food",
                 "culinary", "roastery", "artisanal", "fmcg", "crop"],
    "FinTech": ["payment", "lending", "loan", "banking", "bank", "credit",
                "insurance", "invoice", "payroll", "wallet", "remittance",
                "trading", "investment", "crypto", "blockchain", "accounting",
                "tax", "mortgage", "financial", "checkout", "billing",
                "payments infrastructure", "robo advisor", "portfolio",
                "investor", "wealth management", "brokerage", "asset management",
                "mutual fund", "etf", "underwriting", "kyc", "neobank",
                "microfinance", "micro-loan", "expense management",
                "reimbursement", "cash flow", "receivable", "settlement",
                "capital markets", "personal finance"],
    "HealthTech": ["health", "patient", "clinical", "medical", "doctor",
                   "hospital", "therapy", "mental health", "diagnostic",
                   "pharma", "drug", "telemedicine", "wellness", "dental",
                   "care", "biotech", "genomic", "clinic", "nurse",
                   "telehealth", "physician", "healthcare", "medicine",
                   "surgery", "radiology", "ehr", "emr", "medtech",
                   "prescription", "specialist", "consumables for hospitals"],
    "Artificial Intelligence": ["artificial intelligence", " ai ", "machine learning",
                                "deep learning", "neural network", "llm",
                                "computer vision", "nlp", "natural language",
                                "generative", "predictive model"],
    "Enterprise Software": ["enterprise", "b2b", "saas", "workflow", "crm",
                            "erp", "productivity", "collaboration", "hr ",
                            "recruiting", "hiring", "compliance", "procurement",
                            "back office", "operations platform"],
    "Data & Analytics": ["analytics", "dashboard", "business intelligence",
                         "data platform", "data warehouse", "forecasting",
                         "demand forecast", "reporting", "metrics", "insight",
                         "data pipeline", "etl"],
    "E-Commerce & Retail": ["e-commerce", "ecommerce", "retail", "marketplace",
                            "shopping", "storefront", "merchant", "checkout",
                            "dropship", "consumer brand", "d2c", "point of sale",
                            "pos ", "inventory"],
    "Logistics & Supply Chain": ["logistics", "supply chain", "shipping",
                                 "freight", "warehouse", "fulfilment", "fulfil",
                                 "fulfillment", "last mile", "delivery",
                                 "trucking", "distribution"],
    "Climate & Sustainability": ["climate", "carbon", "emission", "sustainable", "sustainability",
                                 "renewable", "solar", "recycling", "recycle", "waste",
                                 "circular economy", "energy efficiency",
                                 "clean energy", "esg"],
    "EdTech": ["education", "student", "learning", "course", "school",
               "teacher", "tutor", "curriculum", "university", "training",
               "upskilling"],
    "PropTech & Real Estate": ["real estate", "property", "rental", "housing",
                               "mortgage broker", "landlord", "tenant",
                               "construction", "coworking"],
    "Mobility & Transport": ["mobility", "ride", "vehicle", "automotive",
                             "fleet", "ev ", "charging", "transport",
                             "autonomous driving", "parking", "aviation"],
    "Developer Tools & Infrastructure": ["developer", "api", "sdk", "devops",
                                         "cloud infrastructure", "kubernetes",
                                         "database", "observability",
                                         "open source", "ci/cd", "hosting",
                                         "microservice", "latency", "tracing",
                                         "frontend", "backend", "test suite",
                                         "deployment", "container", "docker",
                                         "runtime", "compiler", "version control",
                                         "git", "staging", "browser test",
                                         "api docs", "telemetry"],
    "Cybersecurity": ["security", "cyber", "authentication", "identity",
                      "fraud", "encryption", "privacy", "threat", "zero trust"],
    "Marketing & AdTech": ["marketing", "advertising", "advertisement", "seo", "campaign", "brand",
                           "growth", "attribution", "influencer", "email marketing"],
    "Media & Entertainment": ["media", "entertainment", "video", "music",
                              "streaming", "gaming", "game", "content creator",
                              "podcast", "publishing", "social network"],
    "HR & Future of Work": ["recruit", "talent", "hiring", "employee",
                            "workforce", "freelance", "staffing", "benefits",
                            "onboarding", "payroll", "candidate", "applicant",
                            "interview", "resume", "scorecard", "job posting",
                            "take-home", "shortlist", "gig worker",
                            "performance review", "headcount"],
    "Travel & Hospitality": ["travel", "hotel", "booking", "tourism", "flight",
                             "hospitality", "vacation", "airbnb"],
    "Industrials & Manufacturing": ["manufacturing", "manufacturer", "factory", "industrial",
                                    "robotics", "hardware", "iot", "sensor",
                                    "3d printing", "machinery"],
    "Consumer Apps": ["consumer app", "social", "dating", "community",
                      "lifestyle", "fitness", "photo", "messaging"],
}

# Sub-industry rules are checked only for extra colour in the report.
SUB_INDUSTRY_RULES: Dict[str, List[str]] = {
    "Restaurant Technology": ["restaurant", "menu", "kitchen", "dining",
                              "cafe", "diner", "food service", "pos for food"],
    "Food Waste & Surplus": ["food waste", "surplus food", "expiry",
                             "perishable", "spoilage", "leftover"],
    "Demand Forecasting": ["demand forecast", "forecasting", "predict demand",
                           "sales prediction", "demand planning"],
    "Inventory Management": ["inventory", "stock level", "reorder",
                             "stock management", "supply planning"],
    "Grocery & Delivery": ["grocery", "supermarket", "food delivery",
                           "meal delivery", "instacart"],
    "Payments": ["payment", "checkout", "card", "wallet"],
    "Lending & Credit": ["lending", "loan", "credit score", "underwriting"],
    "Telehealth": ["telemedicine", "telehealth", "virtual care"],
    "Recruiting": ["recruit", "applicant tracking", "sourcing candidates"],
    "Business Intelligence": ["dashboard", "business intelligence", "reporting"],
    "Vertical SaaS": ["software for", "platform for", "saas for"],
    "Marketplace": ["marketplace", "two-sided", "connects buyers"],
    "Sustainability Reporting": ["carbon accounting", "esg reporting",
                                 "emissions tracking", "carbon credit",
                                 "carbon footprint", "offset"],
    # ── added to lift sub-industry coverage. Each label still needs a literal
    #    term from the idea to fire; none of these are inferred.
    "Observability & Monitoring": ["observability", "monitoring", "latency",
                                   "tracing", "uptime", "alerting", "logs"],
    "CI/CD & Testing": ["continuous integration", "ci", "test suite",
                        "browser test", "automated testing", "qa", "staging"],
    "Contract & Legal Automation": ["contract review", "clause", "legal team",
                                    "e-signature", "redline", "nda"],
    "Compliance & Audit": ["audit", "soc 2", "iso 27001", "gdpr", "hipaa",
                           "evidence collection", "regulatory"],
    "Expense & Spend Management": ["expense", "receipt", "reimbursement",
                                   "spend management", "corporate card"],
    "Wealth & Investing": ["robo advisor", "portfolio", "brokerage",
                           "wealth management", "index fund", "etf"],
    "Fleet & Route Optimisation": ["route optimisation", "route optimization",
                                   "fleet", "dispatch", "last mile", "fuel cost"],
    "Predictive Maintenance": ["predictive maintenance", "machine failure",
                               "downtime", "equipment failure", "breakdown"],
    "Returns & Fraud Prevention": ["returns management", "refund", "chargeback",
                                   "refund fraud", "return rate"],
    "Rental & Leasing": ["rent", "rental", "leasing", "borrow", "lend gear"],
    "Scheduling & Booking": ["scheduling", "appointment", "booking",
                             "no-show", "calendar", "reservation"],
    "CRM & Sales Enablement": ["crm", "sales call", "pipeline", "deal",
                               "lead generation", "prospect", "quota"],
    "Social & Community": ["social network", "community", "roommate",
                           "matchmaking", "dating", "forum"],
    "Fitness & Wellness": ["fitness", "workout", "hydration", "athlete",
                           "training plan", "wearable", "sleep"],
    "Agriculture & Farm Tech": ["farm", "farmer", "crop", "harvest",
                                "agritech", "irrigation", "soil"],
    "Procurement": ["procurement", "purchasing", "supplier", "sourcing",
                    "vendor management", "rfq"],
    "School Operations": ["attendance", "gradebook", "parent communication",
                          "school admin", "timetable"],
    "Tutoring & Test Prep": ["tutoring", "test prep", "practice questions",
                             "adaptive learning", "homework"],
    "Specialty Food & Beverage": ["coffee", "artisanal", "roastery", "brewery",
                                  "specialty food", "subscription box"],
    "Content & Creator Tools": ["social post", "content calendar", "creator",
                                "influencer", "scheduling posts"],
}

TECHNOLOGY_RULES: Dict[str, List[str]] = {
    "Artificial Intelligence": ["ai", "artificial intelligence",
                                "machine learning", "ml", "deep learning",
                                "neural"],
    "Predictive Analytics": ["predict", "forecast", "projection", "anomaly",
                             "optimisation", "optimization", "risk scoring",
                             "recommendation", "churn", "propensity"],
    "Generative AI / LLM": ["llm", "gpt", "generative ai", "chatbot",
                            "copilot", "large language model"],
    "Computer Vision": ["computer vision", "image recognition", "ocr",
                        "camera detect"],
    "NLP": ["nlp", "natural language", "sentiment analysis",
            "text classification"],
    "Mobile App": ["mobile app", "ios", "android", "smartphone"],
    # "platform" and "portal" are deliberately here. This field answers "what
    # is this built as", and an idea that calls itself a platform has said so
    # in its own words - the label still traces to a literal term, which is the
    # only promise this taxonomy makes.
    "Cloud / SaaS Platform": ["cloud", "saas", "web platform", "dashboard",
                              "platform", "portal", "web-based", "browser",
                              "multi-tenant", "online service"],
    "IoT / Hardware": ["iot", "sensor", "device", "hardware", "scanner",
                       "wearable", "near-infrared", "spectroscopy", "rfid",
                       "embedded", "tracker", "gateway", "arm", "kiosk"],
    "Blockchain": ["blockchain", "smart contract", "web3", "token"],
    "Robotics / Automation": ["robot", "automation", "autonomous", "automated",
                              "robotic arm", "drone", "cobot", "pick and place"],
    "Data Integration": ["integration", "api", "sync", "connector", "etl",
                         "webhook", "sdk", "pipeline", "telemetry", "tracing"],
}

CUSTOMER_RULES: Dict[str, List[str]] = {
    "Restaurants & Food Service": ["restaurant", "cafe", "kitchen", "diner",
                                   "food service", "chef", "caterer", "bakery"],
    "Small & Medium Businesses": ["small business", "smb", "sme", "local business",
                                  "shop owner", "small restaurant",
                                  "independent business", "small merchants"],
    "Enterprises": ["enterprise", "large company", "corporation", "fortune 500"],
    "Retailers": ["retailer", "store", "supermarket", "grocer", "merchant"],
    "Consumers": ["consumer", "individual", "user", "people", "shopper",
                  "student", "patient", "traveller", "traveler", "athlete",
                  "runner", "retail investor", "hobbyist", "enthusiast",
                  "photographer", "homeowner", "parent", "commuter",
                  "subscriber", "to your door", "d2c", "everyday people",
                  "first-time investor", "household", "fan"],
    "Developers": ["developer", "engineer", "technical team", "devops",
                   "microservice", "frontend", "backend", "full-stack",
                   "engineering team", "programmer", "coder", "sre",
                   "platform team", "software team"],
    "Healthcare Providers": ["clinic", "hospital", "doctor", "physician",
                             "provider", "nurse"],
    "Schools & Educators": ["school", "teacher", "university", "educator",
                            "institution", "educational institution", "college",
                            "academic institution"],
    "Manufacturers & Logistics Operators": ["manufacturer", "factory",
                                            "warehouse", "carrier", "fleet"],
    "Financial Institutions": ["bank", "insurer", "lender", "fund", "broker"],
    "Recruiters & Hiring Teams": ["recruiter", "recruiters", "hiring manager",
                                  "hiring team", "hr team", "talent team",
                                  "talent acquisition", "hiring managers",
                                  "candidate", "applicant", "screens candidates",
                                  "take-home", "interview scorecard",
                                  "shortlist", "job posting", "sourcing"],
    "Marketing & Sales Teams": ["marketer", "marketers", "sales team",
                                "sales rep", "marketing team", "growth team",
                                "salesperson", "crm", "sales call", "deal",
                                "prospect", "lead generation", "quota",
                                "account executive", "sales pipeline",
                                "social post", "campaign"],
    "Legal & Compliance Teams": ["lawyer", "attorney", "law firm",
                                 "compliance team", "legal team", "paralegal"],
    "Property Managers & Landlords": ["landlord", "property manager",
                                      "real estate agent", "leasing agent"],
    "Agencies & Freelancers": ["freelancer", "freelancers", "freelance",
                              "agency", "consultant", "contractor",
                              "independent contractor", "gig worker",
                              "solopreneur", "self-employed"],
}

BUSINESS_MODEL_RULES: Dict[str, List[str]] = {
    "B2B SaaS": ["b2b", "saas", "subscription for business", "software for",
                 "platform for", "software that helps", "tool for",
                 "dashboard for", "enterprise software", "per seat",
                 "helps restaurants", "helps businesses", "helps small",
                 "helps companies", "helps teams", "helps stores",
                 "helps retailers", "for restaurants", "for small businesses",
                 "for businesses", "for merchants", "for operators"],
    "Marketplace": ["marketplace", "connects buyers and sellers", "two-sided",
                    "matches supply", "on-demand network"],
    "Freemium": ["freemium", "free tier", "free plan", "free version",
                 "free and premium", "premium subscription", "premium tier",
                 "premium plan", "premium upgrade", "upgrade to premium",
                 "paid upgrade", "free with premium"],
    "B2C Subscription": ["consumer subscription", "monthly plan for users",
                         "membership", "subscription plan", "monthly subscription",
                         "annual subscription", "subscription", "subscription box",
                         "delivered monthly", "monthly box", "to your door"],
    "Transactional / Take-rate": ["commission", "take rate", "per transaction",
                                  "payment processing", "booking fee"],
    "Services / Agency": ["consulting", "agency", "custom development",
                          "professional services", "outsourc"],
    "Hardware + Software": ["device", "hardware", "sensor", "kiosk", "terminal",
                            "wearable", "robotic arm", "scanner"],
    "Advertising": ["ad-supported", "advertising revenue", "sponsored"],
    "Licensing": ["license fee", "licensing", "white label", "white-label"],
    # No bare "credits" here: it matched "thin credit files" and labelled a
    # micro-lending idea as metered billing. Every keyword in this label has to
    # be unambiguously about how the thing is charged for.
    "Usage-based / Metered": ["usage-based", "pay as you go", "metered",
                              "per api call", "per request",
                              "per seat per month", "pay per use"],
}

# Problem framings, used to phrase the 'problem' field in plain language.
#
# A Dict, not a list of tuples, so this shares _score_grams with every other
# rule set. It used to be matched with a raw `keyword in text.lower()` scan,
# which was both looser and tighter than the rest of the taxonomy in ways
# nobody could predict: "access" fired inside "accessible" and "accessory",
# while "hiring" missed "hire" because there was no stemming. Nine framings
# matched by a different algorithm produced a resolved problem on 8% of ideas.
#
# Insertion order is preserved and still acts as the tie-break, so the more
# specific framings are listed first.
PROBLEM_RULES: Dict[str, List[str]] = {
    "Waste and spoilage of perishable stock":
        ["food waste", "spoilage", "expiry", "wastage", "surplus",
         "perishable", "leftover", "shelf life"],
    "Inaccurate demand or sales forecasting":
        ["demand forecast", "forecast", "predict demand", "over-order",
         "overstock", "stockout", "demand planning", "sales prediction"],
    "Inventory that is over- or under-stocked":
        ["inventory", "stock level", "reorder", "understocked", "overstocked",
         "out of stock", "shrinkage"],
    "Manual, time-consuming operational work":
        ["manual", "spreadsheet", "paperwork", "time-consuming", "repetitive",
         "data entry", "by hand", "copy paste", "tedious", "admin work"],
    "Fragmented data across disconnected tools":
        ["fragmented", "siloed", "disconnected", "multiple systems",
         "integration", "scattered", "switching between tools"],
    "Poor visibility into what is actually happening":
        ["visibility", "observability", "monitoring", "blind spot", "tracking",
         "no insight", "hard to measure", "black box", "traces"],
    "High cost of an existing service or process":
        ["expensive", "high cost", "reduce cost", "cheaper", "save money",
         "cost cutting", "fuel cost", "cuts cost", "affordable"],
    "Poor access or discovery for underserved users":
        ["underserved", "hard to find", "discovery", "unbanked", "rural",
         "remote area", "thin credit", "no access", "excluded"],
    "Difficulty finding or matching the right counterparty":
        ["find a", "match", "matching", "connects", "roommate", "counterparty",
         "search for", "shortlist", "discover the right"],
    "Compliance and regulatory burden":
        ["compliance", "regulation", "audit", "reporting requirement",
         "soc 2", "gdpr", "hipaa", "regulatory", "evidence collection"],
    "Talent shortage or hiring inefficiency":
        ["hiring", "recruit", "talent shortage", "screening", "candidate",
         "interview", "applicant", "staffing", "vacancy"],
    "One-size-fits-all content or service that ignores individual differences":
        ["personalized", "personalization", "personalised", "personalisation",
         "one size fits all", "one-size-fits-all", "identical",
         "generic content", "not tailored", "learn differently",
         "different needs", "individual needs", "customized to each",
         "tailored to each", "same for everyone", "adaptive"],
    "Errors, fraud or loss from unverified information":
        ["fraud", "counterfeit", "authenticate", "adulteration", "verify",
         "quality control", "chargeback", "refund fraud", "fake", "risky"],
    "Downtime or failure of physical equipment":
        ["downtime", "machine failure", "breakdown", "predictive maintenance",
         "equipment failure", "outage", "unplanned stoppage"],
    "Missed appointments or unreliable scheduling":
        ["no-show", "missed appointment", "cancellation", "double booking",
         "scheduling conflict", "waitlist"],
    "Slow or expensive engineering feedback loops":
        ["flaky test", "slow build", "test suite", "deployment", "debugging",
         "latency", "continuous integration", "regression"],
    "Getting paid slowly or unreliably":
        ["late payment", "cash flow", "collection", "receivable",
         "invoice chasing", "payment delay", "settlement"],
    "Too many intermediaries between supply and demand":
        ["middlemen", "middleman", "intermediary", "cutting out", "broker",
         "directly to", "margin squeeze"],
    "Environmental impact that is unmeasured or unmanaged":
        ["carbon", "emission", "footprint", "esg", "sustainability",
         "offset", "recycling"],
}

_WORD_STOP = {
    "the","a","an","and","or","for","to","of","in","on","with","that","this",
    "is","are","be","by","as","at","it","its","from","their","them","we","our",
    "you","your","using","use","uses","used","help","helps","helping","platform",
    "software","app","application","solution","system","tool","tools","service",
    "services","company","startup","business","businesses","new","based","via",
    "can","will","more","less","also","which","who","they","how","what","when",
    "into","out","up","down","over","than","then","so","not","no","all","any",
}


# Naive substring checks cost ~500 scans per record, which is far too slow at
# 40k+ records. Instead each rule set is compiled once into a single union
# regex; one pass per text yields every keyword hit.
# ---------------------------------------------------------------- matching
# Matching is done on sets of stemmed n-grams rather than regex scans.
#
# Why: a union regex with an open suffix (`restaurant[a-z]*`) costs ~20s over
# 38k descriptions, and a single union across all labels lets a long keyword
# consume text that a shorter keyword in another label needed - so the more
# specific label silently never fires. Tokenizing once and intersecting sets
# is ~10x faster AND gives exact distinct-keyword counts, so the per-row and
# batch paths can share one implementation with no accuracy tradeoff.

_TOKEN = re.compile(r"[a-z][a-z']+|[a-z]{2}")

# Note: "-er"/"-ers" are deliberately NOT stripped. Doing so would stem
# "career" -> "care" and make career-advice text look like healthcare.
_SUFFIXES = ("ings", "ing", "ies", "ied", "ions", "ion", "ive", "es", "ed", "s")


def _stem(tok: str) -> str:
    """Primary stem. Single-valued, because bigrams and trigrams are built from
    a token SEQUENCE and so need one stem per position.

    The "-es" case is the awkward one and it used to be wrong. Stripping both
    letters is right for a true "-es" plural ("boxes" -> "box") but wrong for
    the far more common word whose singular already ends in a silent "e":
    "stores" became "stor" while the taxonomy keyword "store" stemmed to
    "store", so the two could never match. Same for "services"/"service" and
    "nurses"/"nurse" - three of the most load-bearing words in these rules.
    Strip only the "s" here; _variants() below covers the "boxes" reading.
    """
    for suf in _SUFFIXES:
        if len(tok) > len(suf) + 3 and tok.endswith(suf):
            if suf == "es":
                return tok[:-1]
            return tok[: -len(suf)]
    return tok


def _variants(tok: str) -> set:
    """Every stem a token could plausibly reduce to.

    Used for SINGLE-word matching only, where an extra variant costs a little
    precision but a missing one loses the match outright. Both readings of an
    "-es" plural are emitted, so a rule may spell its keyword either way and
    still fire: "boxes" -> {boxes, boxe, box}, "stores" -> {stores, store}.
    """
    s = _stem(tok)
    out = {tok, s}
    if len(s) > 4 and s.endswith("e"):
        out.add(s[:-1])
    return out


def _grams(text: str) -> set:
    """Stemmed unigrams + bigrams + trigrams for one text."""
    if not text:
        return set()
    raw = _TOKEN.findall(text.lower())
    toks = [_stem(t) for t in raw]
    g = set()
    for t in raw:
        g |= _variants(t)
    g.update(f"{a} {b}" for a, b in zip(toks, toks[1:]))
    g.update(f"{a} {b} {c}" for a, b, c in zip(toks, toks[1:], toks[2:]))
    return g


_COMPILED: Dict[int, Dict[str, Tuple[set, set]]] = {}


def _compile(rules: Dict[str, List[str]]):
    """Per label: (multi-word keyword set, single-word keyword set), stemmed."""
    key = id(rules)
    if key in _COMPILED:
        return _COMPILED[key]
    compiled = {}
    for label, kws in rules.items():
        multi, single = set(), set()
        for kw in kws:
            toks = [_stem(t) for t in _TOKEN.findall(kw.lower())]
            if not toks:
                continue
            (multi if len(toks) > 1 else single).add(" ".join(toks))
        compiled[label] = (multi, single)
    _COMPILED[key] = compiled
    return compiled


def _score_grams(grams: set, rules: Dict[str, List[str]]) -> List[Tuple[str, int]]:
    """Rank labels by weighted DISTINCT keyword hits.

    Distinct hits, not raw counts: a description that says "food" nine times is
    not nine times more FoodTech than one that says it once. Multi-word
    keywords score double - "food waste" is far stronger evidence than "food".
    """
    scores = {}
    for label, (multi, single) in _compile(rules).items():
        hits = 2 * len(grams & multi) + len(grams & single)
        if hits:
            scores[label] = hits
    return sorted(scores.items(), key=lambda t: (-t[1], t[0]))


def _score_rules(text: str, rules: Dict[str, List[str]]) -> List[Tuple[str, int]]:
    if not text:
        return []
    return _score_grams(_grams(text), rules)


# Four of these labels describe HOW a thing is built or sold; the rest name a
# MARKET it serves. On a tie the market is the more useful answer, and ties are
# common because a one-sentence idea rarely trips more than one keyword per
# label. Without this, "Software for schools to track attendance and message
# parents" scored EdTech 1 / Consumer Apps 1 and resolved alphabetically to
# Consumer Apps, and "Platform for hospitals to manage procurement" landed on
# Enterprise Software instead of HealthTech. Alphabetical order is not a
# tie-break anyone can defend to a founder reading the report.
_HORIZONTAL_INDUSTRIES = {
    "Artificial Intelligence", "Enterprise Software",
    "Data & Analytics", "Consumer Apps",
}


def _industry_weight(label: str) -> int:
    return 1 if label in _HORIZONTAL_INDUSTRIES else 2


def rank_industries(grams: set) -> List[Tuple[str, int]]:
    """Industries ranked by keyword hits, verticals favoured on near-ties.

    Shared by the single-idea path and the batch corpus path so the two cannot
    drift apart - an idea and the records it is compared against have to be
    labelled by identical rules or the comparison means nothing.
    """
    scored = _score_grams(grams, INDUSTRY_RULES)
    return sorted(scored,
                  key=lambda t: (-(t[1] * _industry_weight(t[0])), t[0]))


def classify_industry(text: str) -> Tuple[Optional[str], Optional[str], List[str]]:
    """Return (industry, sub_industry, all_ranked_industries)."""
    if not text:
        return None, None, []
    g = _grams(text)
    ind = rank_industries(g)
    sub = _score_grams(g, SUB_INDUSTRY_RULES)
    return (ind[0][0] if ind else None,
            sub[0][0] if sub else None,
            [l for l, _ in ind])


def detect_technologies(text: str, limit: int = 4) -> List[str]:
    return [l for l, _ in _score_rules(text or "", TECHNOLOGY_RULES)][:limit]


# Vertical segments are more informative than size descriptors, so they win
# near-ties. Higher = more specific.
CUSTOMER_SPECIFICITY = {
    "Restaurants & Food Service": 3,
    "Healthcare Providers": 3,
    "Schools & Educators": 3,
    "Financial Institutions": 3,
    "Manufacturers & Logistics Operators": 3,
    "Retailers": 3,
    "Recruiters & Hiring Teams": 3,
    "Marketing & Sales Teams": 3,
    "Legal & Compliance Teams": 3,
    "Property Managers & Landlords": 3,
    "Agencies & Freelancers": 3,
    "Developers": 2,
    "Small & Medium Businesses": 1,
    "Enterprises": 1,
    "Consumers": 1,
}


def detect_customers(text: str, limit: int = 2) -> List[str]:
    """Ranked customer segments, specificity-weighted."""
    r = _score_rules(text or "", CUSTOMER_RULES)
    if not r:
        return []
    ranked = sorted(r, key=lambda t: (-(t[1] * CUSTOMER_SPECIFICITY.get(t[0], 1)), t[0]))
    return [l for l, _ in ranked][:limit]


def detect_customer(text: str) -> Optional[str]:
    c = detect_customers(text, limit=1)
    return c[0] if c else None


def detect_business_model(text: str) -> Optional[str]:
    r = _score_rules(text or "", BUSINESS_MODEL_RULES)
    return r[0][0] if r else None


def detect_problem(text: str) -> Optional[str]:
    r = _score_rules(text or "", PROBLEM_RULES)
    return r[0][0] if r else None


def extract_keywords(text: str, limit: int = 10) -> List[str]:
    """Cheap but effective: bigrams that survive the stoplist, then unigrams."""
    if not text:
        return []
    toks = re.findall(r"[a-z][a-z\-']+", text.lower())
    keep = [t for t in toks if t not in _WORD_STOP and len(t) > 2]
    bigrams = [f"{a} {b}" for a, b in zip(keep, keep[1:])]
    out, seen = [], set()
    for cand in bigrams + keep:
        if cand not in seen:
            seen.add(cand)
            out.append(cand)
        if len(out) >= limit:
            break
    return out


# ----------------------------------------------------------- batch helpers
# Tokenizing is the only real cost, so batch mode tokenizes once per text and
# reuses the gram set across every rule set. Results are identical to the
# per-row path - this is purely an efficiency win, not an approximation.

def batch_classify(texts) -> Dict[str, list]:
    """-> dict of parallel lists: industry, sub_industry, business_model."""
    industry, sub_industry, model = [], [], []
    for txt in texts:
        g = _grams(txt or "")
        ind = rank_industries(g)
        sub = _score_grams(g, SUB_INDUSTRY_RULES)
        biz = _score_grams(g, BUSINESS_MODEL_RULES)
        industry.append(ind[0][0] if ind else None)
        sub_industry.append(sub[0][0] if sub else None)
        model.append(biz[0][0] if biz else None)
    return {"industry": industry, "sub_industry": sub_industry,
            "business_model": model}


# --------------------------------------------------- product vs local business
# The 42k startup directory contains real restaurants, salons and single-site
# shops alongside actual technology companies. Retrieval happily returns
# "Capitaine Pizza" for a restaurant-software query, which would inflate every
# competitor count. This flag separates "builds a product" from "is a local
# business that happens to be in this industry".
PRODUCT_SIGNALS = [
    "platform", "software", "app", "application", "saas", "marketplace",
    "technology", "api", "dashboard", "algorithm", "ai", "machine learning",
    "analytics", "data", "automate", "automation", "digital", "cloud",
    "mobile", "website", "web", "online", "system", "tool", "network",
    "engine", "plugin", "integration", "solution", "startup", "device",
    "sensor", "subscription", "b2b", "saas platform", "predictive",
    "artificial intelligence", "service that", "portal", "crm", "erp",
]


def has_product_signal(text: str) -> bool:
    """True if the text reads like a product/technology company."""
    if not text:
        return False
    return bool(_grams(text) & _PRODUCT_SET)


_PRODUCT_SET = {" ".join(_stem(t) for t in _TOKEN.findall(k.lower()))
                for k in PRODUCT_SIGNALS}


def batch_product_signal(texts) -> List[bool]:
    return [bool(_grams(t or "") & _PRODUCT_SET) for t in texts]
