"""Shared vocabulary + the keyword lexicon the brief parser reasons over.

Kept separate from the scoring code so the vocabulary can grow without
touching the ranking maths.
"""

TOPICS = [
    'Market sizing & TAM', 'ICP & segmentation', 'Go-to-market strategy',
    'Pricing & packaging', 'Positioning & messaging', 'Competitive strategy',
    'Business model & unit economics', 'Sales motion & first customers',
    'Distribution channels', 'Fundraising narrative', 'Retention & expansion',
    'Partnerships & alliances',
]

DOMAINS = [
    'B2B SaaS', 'Fintech & payments', 'Consumer & D2C', 'Marketplaces',
    'Healthtech', 'Edtech', 'Climate & energy', 'Logistics & supply chain',
    'AI applications', 'Deeptech & hardware',
]

STAGES = ['Idea / validating', 'Pre-MVP', 'MVP live', 'Early revenue', 'Scaling']

GEOS = ['India', 'SEA', 'EU', 'US', 'Africa', 'LatAm', 'Global']

# ── keyword lexicons ────────────────────────────────────────────────
# Each entry maps a label to the terms that signal it. Multi-word phrases
# are matched as substrings; single words are matched on token boundaries,
# so "ml" does not fire inside "html".

TOPIC_TERMS = {
    'Market sizing & TAM': ['tam', 'sam', 'som', 'market size', 'market sizing',
                            'addressable market', 'how big is the market'],
    'ICP & segmentation': ['icp', 'ideal customer', 'segment', 'segmentation',
                           'target customer', 'who to sell to', 'persona'],
    'Go-to-market strategy': ['gtm', 'go to market', 'go-to-market', 'launch strategy',
                              'launch plan', 'market entry'],
    'Pricing & packaging': ['pricing', 'price', 'packaging', 'tiers', 'how much to charge',
                            'charge', 'monetise', 'monetize', 'freemium'],
    'Positioning & messaging': ['positioning', 'messaging', 'value prop', 'value proposition',
                                'narrative', 'homepage copy', 'tagline'],
    'Competitive strategy': ['competitor', 'competition', 'competitive', 'differentiat',
                             'moat', 'defensib'],
    'Business model & unit economics': ['unit economics', 'business model', 'margin', 'cac',
                                        'ltv', 'payback', 'burn', 'runway', 'contribution margin'],
    'Sales motion & first customers': ['first customers', 'sales motion', 'outbound', 'pipeline',
                                       'close deals', 'demo', 'first ten', 'first 10'],
    'Distribution channels': ['distribution', 'channel', 'reseller', 'partner channel',
                              'marketplace listing', 'seo', 'paid ads'],
    'Fundraising narrative': ['fundrais', 'raise', 'investor', 'seed round', 'series a',
                              'pitch deck', 'term sheet', 'valuation'],
    'Retention & expansion': ['retention', 'churn', 'expansion', 'upsell', 'renewal',
                              'nps', 'stickiness'],
    'Partnerships & alliances': ['partnership', 'alliance', 'integration partner',
                                 'co-sell', 'joint venture'],
}

DOMAIN_TERMS = {
    'B2B SaaS': ['b2b', 'saas', 'subscription software', 'enterprise software', 'dev tools',
                 'devtools', 'crm', 'workflow tool'],
    'Fintech & payments': ['fintech', 'payment', 'lending', 'ledger', 'banking', 'upi',
                           'wallet', 'insurance', 'insurtech', 'neobank'],
    'Consumer & D2C': ['d2c', 'dtc', 'consumer app', 'ecommerce', 'e-commerce', 'retail brand',
                       'shopper', 'subscription box'],
    'Marketplaces': ['marketplace', 'two-sided', 'two sided', 'supply and demand',
                     'buyers and sellers', 'gig platform'],
    'Healthtech': ['health', 'clinic', 'patient', 'medical', 'telemedicine', 'diagnostic',
                   'wellness', 'pharma'],
    'Edtech': ['edtech', 'education', 'student', 'course', 'learning platform', 'tutor',
               'upskilling'],
    'Climate & energy': ['climate', 'carbon', 'solar', 'renewable', 'energy', 'sustainab',
                         'emissions', 'ev charging'],
    'Logistics & supply chain': ['logistics', 'supply chain', 'freight', 'warehouse',
                                 'last mile', 'shipping', 'fleet'],
    'AI applications': ['ai ', 'artificial intelligence', 'machine learning', 'llm',
                        'model', 'copilot', 'agent', 'ml'],
    'Deeptech & hardware': ['hardware', 'deeptech', 'deep tech', 'robotics', 'semiconductor',
                            'sensor', 'manufacturing line', 'iot'],
}

STAGE_TERMS = {
    'Idea / validating': ['just an idea', 'idea stage', 'validating', 'pre-product',
                          'no product yet', 'concept', 'exploring'],
    'Pre-MVP': ['pre-mvp', 'pre mvp', 'building the mvp', 'prototype', 'not launched',
                'about to launch', 'in development'],
    'MVP live': ['mvp', 'beta', 'just launched', 'live product', 'pilot users',
                 'design partners', 'early users'],
    'Early revenue': ['first customers', 'paying customers', 'early revenue', 'first revenue',
                      'mrr', 'arr', 'first paying'],
    'Scaling': ['scaling', 'scale up', 'growing fast', 'series a', 'series b',
                'hiring fast', 'expanding'],
}

GEO_TERMS = {
    'India': ['india', 'indian', 'bangalore', 'bengaluru', 'mumbai', 'delhi', 'inr', '₹'],
    'SEA': ['sea', 'south east asia', 'southeast asia', 'singapore', 'indonesia',
            'vietnam', 'philippines', 'thailand', 'malaysia'],
    'EU': ['eu', 'europe', 'european', 'germany', 'france', 'netherlands', 'nordics', 'uk'],
    'US': ['us ', 'usa', 'united states', 'america', 'north america', 'san francisco', 'nyc'],
    'Africa': ['africa', 'nigeria', 'kenya', 'ghana', 'south africa', 'lagos'],
    'LatAm': ['latam', 'latin america', 'brazil', 'mexico', 'colombia', 'argentina'],
    'Global': ['global', 'worldwide', 'international', 'multiple markets'],
}
