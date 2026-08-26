"""
Maps the heterogeneous category labels used across the eight source datasets onto
the 20 industry classes the prototype engine actually understands
(`src/normalize/lexicon.json` -> `industries`).

Why map the *label* column and not the description text: the description is the
model's input. Deriving labels from the input would be circular and the reported
accuracy would be meaningless. Every label here comes from the dataset's own
taxonomy column, independent of the text we train on.

Ambiguity policy: a row is kept only when the label resolves to exactly one
specific industry. "Fintech, AI" resolves to fintech (AI is generic). "E-Commerce,
Logistics" resolves to nothing and the row is dropped. Dropping ~40% of rows for
label purity beats training on noise.
"""

# The 20 classes the engine's templates and rules are written against.
ENGINE_INDUSTRIES = [
    'healthcare', 'education', 'ecommerce', 'marketplace', 'fintech', 'food',
    'logistics', 'socialnetwork', 'saas', 'aitool', 'booking', 'ondemand',
    'realestate', 'agriculture', 'sustainability', 'gaming', 'legal',
    'hospitality', 'manufacturing', 'nonprofit'
]

# Specificity tiers. When a label mentions several industries the most specific
# tier wins, because that is the one that selects a useful template: "Fintech, AI"
# is a fintech product, "E-Commerce, Marketplace" is a marketplace.
#
#   1  a real vertical  — the market being served
#   2  a product shape  — how the two sides meet
#   3  generic delivery — true only when nothing more specific is present
#
# A tie *within* a tier ("Fintech, Healthcare") is genuinely ambiguous and dropped.
TIERS = {
    'healthcare': 1, 'education': 1, 'fintech': 1, 'food': 1, 'logistics': 1,
    'realestate': 1, 'agriculture': 1, 'sustainability': 1, 'gaming': 1,
    'legal': 1, 'hospitality': 1, 'manufacturing': 1, 'nonprofit': 1,

    'marketplace': 2, 'ondemand': 2, 'booking': 2, 'socialnetwork': 2,

    'ecommerce': 3, 'saas': 3, 'aitool': 3,
}

# Label phrase -> engine industry. Matched case-insensitively as substrings of the
# label column only. Longer phrases are tried first so "food delivery" beats "food".
LABEL_MAP = {
    # ---------------------------------------------------------- healthcare
    'health care': 'healthcare', 'healthcare': 'healthcare', 'healthtech': 'healthcare',
    'health tech': 'healthcare', 'medical device': 'healthcare', 'medical': 'healthcare',
    'biotech': 'healthcare', 'biotechnology': 'healthcare', 'therapeutic': 'healthcare',
    'diagnostic': 'healthcare', 'drug discovery': 'healthcare', 'pharmaceutical': 'healthcare',
    'hospital': 'healthcare', 'clinic': 'healthcare', 'telemedicine': 'healthcare',
    'telehealth': 'healthcare', 'mental health': 'healthcare', 'wellness': 'healthcare',
    'health, wellness': 'healthcare', 'health_selfcare': 'healthcare', 'life science': 'healthcare',
    'dental': 'healthcare', 'veterinary': 'healthcare', 'health': 'healthcare',

    # ----------------------------------------------------------- education
    'e-learning': 'education', 'elearning': 'education', 'edtech': 'education',
    'ed tech': 'education', 'education': 'education', 'learning': 'education',
    'tutoring': 'education', 'training': 'education', 'university': 'education',
    'school': 'education', 'course': 'education', 'skill development': 'education',

    # ----------------------------------------------------------- ecommerce
    'e-commerce': 'ecommerce', 'ecommerce': 'ecommerce', 'e commerce': 'ecommerce',
    'online shopping': 'ecommerce', 'shopping': 'ecommerce', 'retail': 'ecommerce',
    'consumer goods': 'ecommerce', 'apparel': 'ecommerce', 'fashion': 'ecommerce',
    'clothing': 'ecommerce', 'cosmetic': 'ecommerce', 'beauty': 'ecommerce',
    'personal care': 'ecommerce', 'accessories': 'ecommerce', 'jewelry': 'ecommerce',
    'furniture': 'ecommerce', 'home accessories': 'ecommerce', 'kitchen tools': 'ecommerce',
    'pet product': 'ecommerce', 'petproducts': 'ecommerce', 'toys': 'ecommerce',
    'baby and child': 'ecommerce', 'undergarments': 'ecommerce', 'novelties': 'ecommerce',
    'consumer product': 'ecommerce', 'd2c': 'ecommerce', 'direct to consumer': 'ecommerce',

    # --------------------------------------------------------- marketplace
    'marketplace': 'marketplace', 'marketplaces': 'marketplace', 'classifieds': 'marketplace',
    'two-sided': 'marketplace', 'peer to peer': 'marketplace', 'auction': 'marketplace',

    # ------------------------------------------------------------- fintech
    'fintech': 'fintech', 'fin tech': 'fintech', 'financial service': 'fintech',
    'financial': 'fintech', 'finance': 'fintech', 'banking': 'fintech', 'bank': 'fintech',
    'payment': 'fintech', 'lending': 'fintech', 'credit': 'fintech', 'insurance': 'fintech',
    'insurtech': 'fintech', 'wealth management': 'fintech', 'asset management': 'fintech',
    'investment': 'fintech', 'accounting': 'fintech', 'personal finance': 'fintech',
    'cryptocurrency': 'fintech', 'blockchain': 'fintech', 'trading': 'fintech',

    # ---------------------------------------------------------------- food
    'food delivery': 'food', 'food and beverage': 'food', 'food & beverage': 'food',
    'specialty food': 'food', 'food_beverage': 'food', 'restaurant': 'food',
    'cloud kitchen': 'food', 'catering': 'food', 'brewing': 'food', 'craft beer': 'food',
    'wine and spirits': 'food', 'beverage': 'food', 'foodtech': 'food', 'food': 'food',

    # ----------------------------------------------------------- logistics
    'supply chain': 'logistics', 'logistics': 'logistics', 'shipping': 'logistics',
    'freight': 'logistics', 'courier': 'logistics', 'warehousing': 'logistics',
    'last mile': 'logistics', 'delivery service': 'logistics', 'fleet': 'logistics',
    'transportation': 'logistics', 'trucking': 'logistics',

    # ------------------------------------------------------- socialnetwork
    'social network': 'socialnetwork', 'social media': 'socialnetwork',
    'social': 'socialnetwork', 'messaging': 'socialnetwork', 'community': 'socialnetwork',
    'dating': 'socialnetwork', 'creator econom': 'socialnetwork', 'forum': 'socialnetwork',

    # ----------------------------------------------------------------saas
    'enterprise software': 'saas', 'enterprise': 'saas', 'saas': 'saas',
    'b2b': 'saas', 'software': 'saas', 'productivity': 'saas', 'workflow': 'saas',
    'crm': 'saas', 'erp': 'saas', 'human resource': 'saas', 'recruiting': 'saas',
    'talent': 'saas', 'analytics': 'saas', 'big data': 'saas', 'business intelligence': 'saas',
    'developer tool': 'saas', 'devtools': 'saas', 'infrastructure': 'saas',
    'cloud computing': 'saas', 'information technology': 'saas', 'sales': 'saas',
    'marketing': 'saas', 'customer service': 'saas', 'customer success': 'saas',
    'operations': 'saas', 'collaboration': 'saas', 'project management': 'saas',
    'security': 'saas', 'data engineering': 'saas', 'software_tech': 'saas',
    'professional services': 'saas', 'consulting': 'saas', 'business services': 'saas',

    # -------------------------------------------------------------- aitool
    'artificial intelligence': 'aitool', 'machine learning': 'aitool',
    'generative ai': 'aitool', 'automation': 'aitool', 'computer vision': 'aitool',
    'natural language': 'aitool', 'ai': 'aitool',

    # ------------------------------------------------------------- booking
    'booking': 'booking', 'reservation': 'booking', 'scheduling': 'booking',
    'appointment': 'booking', 'ticketing': 'booking', 'events': 'booking',
    'salon': 'booking', 'spa': 'booking',

    # ------------------------------------------------------------ ondemand
    'on-demand': 'ondemand', 'on demand': 'ondemand', 'home service': 'ondemand',
    'local service': 'ondemand', 'cleaning': 'ondemand', 'handyman': 'ondemand',
    'gig econom': 'ondemand', 'ride sharing': 'ondemand', 'ridesharing': 'ondemand',
    'consumer service': 'ondemand', 'field service': 'ondemand',

    # ---------------------------------------------------------- realestate
    'real estate': 'realestate', 'proptech': 'realestate', 'property': 'realestate',
    'housing': 'realestate', 'construction': 'realestate', 'architecture': 'realestate',
    'co-living': 'realestate', 'rental': 'realestate',

    # --------------------------------------------------------- agriculture
    'agriculture': 'agriculture', 'agritech': 'agriculture', 'agtech': 'agriculture',
    'farming': 'agriculture', 'forestry': 'agriculture', 'livestock': 'agriculture',
    'aquaculture': 'agriculture',

    # ------------------------------------------------------ sustainability
    'clean technology': 'sustainability', 'cleantech': 'sustainability',
    'sustainability': 'sustainability', 'renewable': 'sustainability',
    'solar': 'sustainability', 'climate': 'sustainability', 'carbon': 'sustainability',
    'recycling': 'sustainability', 'waste management': 'sustainability',
    'energy': 'sustainability', 'electric vehicle': 'sustainability',

    # -------------------------------------------------------------- gaming
    'video game': 'gaming', 'gaming': 'gaming', 'esports': 'gaming',
    'games': 'gaming', 'game': 'gaming', 'metaverse': 'gaming',

    # --------------------------------------------------------------- legal
    'legaltech': 'legal', 'legal': 'legal', 'law': 'legal', 'compliance': 'legal',
    'regtech': 'legal', 'governance': 'legal', 'contract management': 'legal',

    # --------------------------------------------------------- hospitality
    'hospitality': 'hospitality', 'travel': 'hospitality', 'tourism': 'hospitality',
    'hotel': 'hospitality', 'resort': 'hospitality', 'vacation': 'hospitality',

    # ------------------------------------------------------- manufacturing
    'manufacturing': 'manufacturing', 'industrial': 'manufacturing',
    'robotics': 'manufacturing', 'hardware': 'manufacturing', '3d printing': 'manufacturing',
    'internet of things': 'manufacturing', 'iot': 'manufacturing',
    'aerospace': 'manufacturing', 'semiconductor': 'manufacturing',

    # ----------------------------------------------------------- nonprofit
    'non-profit': 'nonprofit', 'nonprofit': 'nonprofit', 'charity': 'nonprofit',
    'philanthropy': 'nonprofit', 'government': 'nonprofit', 'govtech': 'nonprofit',
    'civic': 'nonprofit', 'social impact': 'nonprofit', 'volunteer': 'nonprofit',
}

# Longest first so "food delivery" wins over "food", "health care" over "health".
_ORDERED = sorted(LABEL_MAP.items(), key=lambda kv: -len(kv[0]))


from functools import lru_cache


@lru_cache(maxsize=None)
def resolve_label(raw):
    """
    Turn one dataset label cell into a single engine industry, or None.

    Returns None when the label is empty, maps to nothing, or maps to two or more
    competing specific industries — those rows are dropped rather than guessed at.
    """
    if raw is None:
        return None
    text = str(raw).strip().lower()
    if not text or text in {'nan', 'other', 'unspecified', 'none', 'n/a', 'na'}:
        return None

    # Word-ish boundaries stop "ai" matching "email" and "law" matching "flawed".
    padded = ' ' + ''.join(ch if ch.isalnum() else ' ' for ch in text) + ' '

    hits = []
    for phrase, industry in _ORDERED:
        needle = ' ' + ''.join(c if c.isalnum() else ' ' for c in phrase).strip() + ' '
        if needle in padded and industry not in hits:
            hits.append(industry)

    if not hits:
        return None

    best_tier = min(TIERS.get(h, 3) for h in hits)
    winners = [h for h in hits if TIERS.get(h, 3) == best_tier]
    return winners[0] if len(winners) == 1 else None
