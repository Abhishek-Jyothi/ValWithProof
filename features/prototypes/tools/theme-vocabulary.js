/**
 * The dictionary that turns the theme CSV's English into design tokens.
 *
 * The CSV says "Navy", "DM Sans", "Glass Cards", "Data-dense". None of that is
 * renderable. This file is the single place where each of those words is given
 * a concrete meaning, and the compiler (`build-theme-pack.js`) does nothing but
 * look words up here and derive the rest.
 *
 * Keeping it separate from the compiler matters: changing what "Bold" means is
 * a data edit, not a code edit, and it re-tunes all 100 themes that use it.
 *
 * Every key below is a value that actually occurs in the CSV. The compiler
 * throws on an unknown word rather than falling back, because a silent default
 * would quietly flatten a theme into looking like every other theme.
 */

/* ------------------------------------------------------------- primaries */
// The brand anchor. Everything structural — text, borders, surface tint, and
// the whole dark-mode background ramp — is derived from this one hex.

export const PRIMARY = {
  Navy: '#132a54',
  Indigo: '#3730a3',
  Teal: '#0f766e',
  Purple: '#6b21a8',
  Forest: '#14532d',
  Charcoal: '#252a32',
  Blue: '#1d4ed8',
  Black: '#0b0d12',
  Slate: '#334155',
  Cobalt: '#1e40af'
};

/* ----------------------------------------------------------- secondaries */
// The paper. In light themes this is the page background; in dark themes it
// survives as the tint mixed into surfaces and text so the dark palette does
// not collapse to neutral grey.

export const SECONDARY = {
  White: '#ffffff',
  Cloud: '#f4f7fb',
  Cream: '#fdfaf3',
  Mist: '#f1f5f7',
  Ivory: '#fbfaf6',
  Graphite: '#eaecf0',
  Ice: '#eef6fc',
  Sand: '#f8f3ea',
  Grey: '#f1f2f5',
  'Off-white': '#faf9f7'
};

/* --------------------------------------------------------------- accents */
// The interactive colour: buttons, links, active nav, chart fills. The compiler
// will darken or lighten these per background to hold a contrast floor, so the
// values here are the *intent*, not the final token.

export const ACCENT = {
  Blue: '#2f6df6',
  Green: '#16a34a',
  Cyan: '#0891b2',
  Violet: '#7c3aed',
  Lime: '#5f9b0a',
  Orange: '#ea580c',
  Coral: '#ef5350',
  Gold: '#c08a10',
  Pink: '#db2777',
  Yellow: '#d9a406'
};

/* ------------------------------------------------------------ typography */
// Real families with real fallbacks. `display` is the headline face, `body` the
// reading face. Where a family has a tighter display sibling (Inter Tight) the
// pair is used; otherwise one family does both, which is what these geometric
// sans faces are designed for anyway.

export const TYPOGRAPHY = {
  Inter: {
    display: "'Inter Tight', 'Inter', system-ui, sans-serif",
    body: "'Inter', system-ui, -apple-system, sans-serif",
    google: ['Inter:wght@400;500;600;700', 'Inter+Tight:wght@600;700'],
    displayWeight: 700,
    tracking: '-0.02em'
  },
  'DM Sans': {
    display: "'DM Sans', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
    google: ['DM+Sans:wght@400;500;700'],
    displayWeight: 700,
    tracking: '-0.02em'
  },
  Poppins: {
    display: "'Poppins', system-ui, sans-serif",
    body: "'Poppins', system-ui, sans-serif",
    google: ['Poppins:wght@400;500;600;700'],
    displayWeight: 600,
    tracking: '-0.01em'
  },
  'Nunito Sans': {
    display: "'Nunito Sans', system-ui, sans-serif",
    body: "'Nunito Sans', system-ui, sans-serif",
    google: ['Nunito+Sans:wght@400;600;700;800'],
    displayWeight: 800,
    tracking: '-0.01em'
  },
  'IBM Plex Sans': {
    display: "'IBM Plex Sans', system-ui, sans-serif",
    body: "'IBM Plex Sans', system-ui, sans-serif",
    google: ['IBM+Plex+Sans:wght@400;500;600;700'],
    displayWeight: 600,
    tracking: '-0.01em'
  },
  Manrope: {
    display: "'Manrope', system-ui, sans-serif",
    body: "'Manrope', system-ui, sans-serif",
    google: ['Manrope:wght@400;500;700;800'],
    displayWeight: 800,
    tracking: '-0.03em'
  },
  'Plus Jakarta Sans': {
    display: "'Plus Jakarta Sans', system-ui, sans-serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
    google: ['Plus+Jakarta+Sans:wght@400;500;600;800'],
    displayWeight: 800,
    tracking: '-0.03em'
  },
  Roboto: {
    display: "'Roboto', system-ui, sans-serif",
    body: "'Roboto', system-ui, sans-serif",
    google: ['Roboto:wght@400;500;700;900'],
    displayWeight: 700,
    tracking: '-0.01em'
  },
  Outfit: {
    display: "'Outfit', system-ui, sans-serif",
    body: "'Outfit', system-ui, sans-serif",
    google: ['Outfit:wght@400;500;600;700'],
    displayWeight: 600,
    tracking: '-0.02em'
  },
  'Space Grotesk': {
    display: "'Space Grotesk', system-ui, sans-serif",
    body: "'Space Grotesk', system-ui, sans-serif",
    google: ['Space+Grotesk:wght@400;500;700'],
    displayWeight: 700,
    tracking: '-0.02em'
  }
};

export const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

/* ------------------------------------------------------------- style     */
// The overall temperament. Sets the shape language, the vertical rhythm, the
// type scale and — the one bit that is not cosmetic — whether the theme is a
// dark theme at all.

export const DESIGN_STYLE = {
  Minimal: {
    mode: 'light', radius: 10, radiusLarge: 16, borderWidth: 1,
    scale: 1, density: 'regular', sectionSpace: 64, gutter: 22,
    shadowStrength: 0.05, surfaceLift: 0.5, description: 'Restrained, high whitespace, thin borders.'
  },
  Editorial: {
    mode: 'light', radius: 4, radiusLarge: 8, borderWidth: 1,
    scale: 1.06, density: 'relaxed', sectionSpace: 80, gutter: 26,
    shadowStrength: 0.03, surfaceLift: 0.35, description: 'Print-derived: sharp corners, large type, generous measure.'
  },
  Professional: {
    mode: 'light', radius: 8, radiusLarge: 12, borderWidth: 1,
    scale: 0.98, density: 'regular', sectionSpace: 56, gutter: 20,
    shadowStrength: 0.07, surfaceLift: 0.55, description: 'Conservative, trust-first, tight and predictable.'
  },
  Futuristic: {
    mode: 'dark', radius: 14, radiusLarge: 22, borderWidth: 1,
    scale: 1.02, density: 'regular', sectionSpace: 68, gutter: 22,
    shadowStrength: 0.28, surfaceLift: 0.08, description: 'Dark ground, luminous accent, soft glow.'
  },
  Spacious: {
    mode: 'light', radius: 16, radiusLarge: 26, borderWidth: 1,
    scale: 1.04, density: 'relaxed', sectionSpace: 88, gutter: 30,
    shadowStrength: 0.04, surfaceLift: 0.45, description: 'Calm, airy, wide gutters, low contrast furniture.'
  },
  Bold: {
    mode: 'light', radius: 6, radiusLarge: 10, borderWidth: 2,
    scale: 1.12, density: 'regular', sectionSpace: 60, gutter: 20,
    shadowStrength: 0.12, surfaceLift: 0.6, description: 'Heavy weights, thick borders, high-contrast blocks.'
  },
  Friendly: {
    mode: 'light', radius: 18, radiusLarge: 28, borderWidth: 1,
    scale: 1.02, density: 'regular', sectionSpace: 64, gutter: 22,
    shadowStrength: 0.08, surfaceLift: 0.65, description: 'Rounded, warm, soft shadows, approachable copy.'
  },
  Dark: {
    mode: 'dark', radius: 10, radiusLarge: 16, borderWidth: 1,
    scale: 1, density: 'regular', sectionSpace: 60, gutter: 20,
    shadowStrength: 0.34, surfaceLift: 0.06, description: 'Dark-first product UI, low glare, accent carries hierarchy.'
  },
  'Data-dense': {
    mode: 'light', radius: 6, radiusLarge: 10, borderWidth: 1,
    scale: 0.92, density: 'compact', sectionSpace: 40, gutter: 14,
    shadowStrength: 0.05, surfaceLift: 0.5, description: 'Tables, small type, tight rows, minimal chrome.'
  },
  'Mobile-first': {
    mode: 'light', radius: 14, radiusLarge: 22, borderWidth: 1,
    scale: 1, density: 'regular', sectionSpace: 48, gutter: 16,
    shadowStrength: 0.1, surfaceLift: 0.6, description: 'Thumb-reach layout, stacked sections, sticky primary action.'
  }
};

/* ------------------------------------------------------------- layout    */
// How the screen is organised. `device` is the preview device the theme wants;
// `shell` is the navigation chrome; `columns` is the card-grid default.

export const LAYOUT = {
  Dashboard: { shell: 'sidebar', columns: 3, device: 'desktop', contentMax: 1180, rhythm: 'regular' },
  'Card Grid': { shell: 'top', columns: 3, device: 'desktop', contentMax: 1140, rhythm: 'regular' },
  Editorial: { shell: 'top', columns: 2, device: 'desktop', contentMax: 900, rhythm: 'relaxed' },
  'Command Center': { shell: 'sidebar', columns: 4, device: 'desktop', contentMax: 1320, rhythm: 'compact' },
  Spacious: { shell: 'top', columns: 2, device: 'desktop', contentMax: 1040, rhythm: 'relaxed' },
  'Conversion-led': { shell: 'top', columns: 3, device: 'desktop', contentMax: 1100, rhythm: 'regular' },
  Community: { shell: 'sidebar', columns: 2, device: 'desktop', contentMax: 1080, rhythm: 'regular' },
  Analytics: { shell: 'sidebar', columns: 4, device: 'desktop', contentMax: 1280, rhythm: 'compact' },
  'Table-led': { shell: 'sidebar', columns: 1, device: 'desktop', contentMax: 1280, rhythm: 'compact' },
  'Mobile-first': { shell: 'bottom-tabs', columns: 2, device: 'mobile', contentMax: 390, rhythm: 'regular' }
};

export const NAVIGATION = {
  'Sidebar Navigation': 'sidebar',
  'Top Navigation': 'top'
};

/* ------------------------------------------------------------- hero      */
// Consumed by the renderer as `data-hero`, which selects a hero treatment in
// the stylesheet. `emphasis` tells the copy layer how loud the headline is.

export const HERO = {
  'Minimal Hero': { key: 'minimal', emphasis: 'quiet', media: 'none', align: 'left' },
  'Image Hero': { key: 'image', emphasis: 'regular', media: 'image', align: 'left' },
  'Trust Hero': { key: 'trust', emphasis: 'regular', media: 'proof', align: 'left' },
  'Gradient Hero': { key: 'gradient', emphasis: 'loud', media: 'none', align: 'left' },
  'Split Hero': { key: 'split', emphasis: 'regular', media: 'panel', align: 'left' },
  'Bold Statement': { key: 'statement', emphasis: 'loud', media: 'none', align: 'left' },
  'Illustrated Hero': { key: 'illustrated', emphasis: 'regular', media: 'illustration', align: 'left' },
  'Dark Hero': { key: 'dark', emphasis: 'loud', media: 'none', align: 'left' },
  'Metric Hero': { key: 'metric', emphasis: 'regular', media: 'stats', align: 'left' },
  'Compact Hero': { key: 'compact', emphasis: 'quiet', media: 'none', align: 'left' }
};

/* ------------------------------------------------------------- cards     */
// `fill`, `border` and `shadow` are recipes the compiler resolves against the
// palette; `key` is what the stylesheet switches on.

export const CARD = {
  'Soft Cards': { key: 'soft', fill: 'surface', border: 'hairline', shadow: 'soft', radiusBias: 0 },
  'Premium Cards': { key: 'premium', fill: 'surface', border: 'hairline', shadow: 'lifted', radiusBias: -2 },
  'Trust Cards': { key: 'trust', fill: 'surface', border: 'solid', shadow: 'none', radiusBias: -2 },
  'Glow Cards': { key: 'glow', fill: 'surfaceAlt', border: 'accent', shadow: 'glow', radiusBias: 2 },
  'Clean Cards': { key: 'clean', fill: 'bg', border: 'hairline', shadow: 'none', radiusBias: 0 },
  'Bold Cards': { key: 'bold', fill: 'surface', border: 'heavy', shadow: 'hard', radiusBias: -2 },
  'Rounded Cards': { key: 'rounded', fill: 'surface', border: 'hairline', shadow: 'soft', radiusBias: 6 },
  'Glass Cards': { key: 'glass', fill: 'glass', border: 'translucent', shadow: 'lifted', radiusBias: 2 },
  'Metric Cards': { key: 'metric', fill: 'surface', border: 'hairline', shadow: 'none', radiusBias: -2 },
  'Compact Cards': { key: 'compact', fill: 'surface', border: 'hairline', shadow: 'none', radiusBias: -2 }
};

/* ------------------------------------------------------------- CTA       */
// `radius: 'pill'` means 999px; a number is an offset from the theme radius.

export const CTA = {
  Solid: { key: 'solid', fill: 'accent', radius: 0, weight: 600, shadow: 'none', sticky: false },
  Outline: { key: 'outline', fill: 'outline', radius: 0, weight: 600, shadow: 'none', sticky: false },
  'Primary Filled': { key: 'filled', fill: 'accent', radius: -2, weight: 700, shadow: 'soft', sticky: false },
  Gradient: { key: 'gradient', fill: 'gradient', radius: 2, weight: 700, shadow: 'soft', sticky: false },
  Pill: { key: 'pill', fill: 'accent', radius: 'pill', weight: 600, shadow: 'none', sticky: false },
  Bold: { key: 'bold', fill: 'accent', radius: -4, weight: 800, shadow: 'hard', sticky: false },
  Rounded: { key: 'rounded', fill: 'accent', radius: 6, weight: 600, shadow: 'soft', sticky: false },
  Glow: { key: 'glow', fill: 'accent', radius: 2, weight: 700, shadow: 'glow', sticky: false },
  Metric: { key: 'metric', fill: 'accent', radius: -2, weight: 700, shadow: 'none', sticky: false },
  Sticky: { key: 'sticky', fill: 'accent', radius: 'pill', weight: 700, shadow: 'lifted', sticky: true }
};

/* ---------------------------------------------------- industry alignment */
/**
 * The CSV names 100 industries. The engine classifies into 20. This maps the
 * former onto the latter so a generated prototype can be handed the right ten
 * themes without anyone re-labelling the CSV.
 *
 * The mapping is deliberately many-to-one and lossy in one direction only: an
 * engine industry gains theme sets, it never loses its own identity. Where a
 * CSV industry has no engine equivalent ("Semiconductors") it attaches to the
 * nearest engine bucket rather than being dropped, because a founder writing
 * about chip fabrication should still get an industrial-looking prototype.
 */
export const INDUSTRY_ALIGNMENT = {
  healthcare: ['Healthcare', 'Biotechnology', 'Pharmaceuticals', 'Medical Devices', 'Mental Wellness', 'Telemedicine', 'Dental Care', 'Veterinary', 'Nutrition', 'Fitness & Wellness', 'Fitness'],
  education: ['EdTech', 'Education Services', 'Online Courses', 'Professional Training', 'Language Learning', 'Test Preparation', 'Research & Science'],
  ecommerce: ['E-commerce', 'Retail', 'Fashion', 'Beauty & Cosmetics', 'Furniture', 'Home Decor', 'Electronics'],
  marketplace: ['Creator Economy', 'Event Management', 'Wedding Services', 'Publishing'],
  fintech: ['FinTech', 'InsurTech', 'Accounting', 'Tax Services', 'Payments', 'Banking', 'Lending', 'Wealth Management', 'Investment', 'Cryptocurrency', 'Blockchain', 'Web3'],
  food: ['Food & Restaurant', 'Food Delivery', 'Grocery Delivery', 'Restaurants'],
  logistics: ['Logistics & Delivery', 'Transportation', 'Ride Sharing', 'Automotive'],
  socialnetwork: ['Social Media', 'Communication', 'Media & Entertainment', 'MusicTech'],
  saas: ['SaaS / B2B', 'Productivity', 'Project Management', 'Developer Tools', 'Cloud Computing', 'Data & Analytics', 'Enterprise Software', 'HRTech', 'MarTech', 'AdTech', 'Cybersecurity', 'Cybersecurity Services', 'IT Services', 'Consulting'],
  aitool: ['AI / Technology', 'Robotics'],
  booking: ['Travel Booking', 'Hotels', 'Airlines', 'Beauty Services', 'Personal Care'],
  ondemand: ['Home Services', 'Smart Home'],
  realestate: ['Real Estate', 'PropTech', 'Real Estate Investment', 'Construction', 'Architecture', 'Interior Design'],
  agriculture: ['Agriculture', 'Water Management'],
  sustainability: ['Climate & CleanTech', 'Energy', 'Renewable Energy', 'Oil & Gas', 'Utilities', 'Waste Management', 'Environmental Services'],
  gaming: ['Gaming', 'SportsTech'],
  legal: ['LegalTech'],
  hospitality: ['Travel & Hospitality', 'Hospitality Services'],
  manufacturing: ['Manufacturing', 'Industrial Automation', 'Semiconductors'],
  // No CSV industry is a nonprofit. Rather than leave the bucket empty, it
  // borrows the two closest temperaments — cause-led storytelling and
  // professional trust — and the pack records that these are borrowed.
  nonprofit: ['News', 'Consulting']
};

/** Engine industries whose theme sets are borrowed, not native to the CSV. */
export const BORROWED = new Set(['nonprofit']);

/* ------------------------------------------------------- industry search */
/**
 * Extra search terms per CSV industry, for picking *which* of an engine
 * bucket's industries an idea is really about.
 *
 * The engine classifies "expense tracking for small teams" as `fintech`. That
 * bucket holds twelve CSV industries and 120 themes — Banking, Lending, Crypto,
 * Accounting — and they do not look alike. Matching the idea text against these
 * terms narrows 120 candidates to the right 10 before any styling is scored.
 *
 * Only the non-obvious cases are listed. The compiler already derives terms from
 * the industry name itself, so "Food Delivery" needs no entry; "PropTech" does,
 * because nobody writes "proptech" in a pitch.
 */
export const INDUSTRY_KEYWORDS = {
  FinTech: ['fintech', 'finance', 'financial', 'money', 'expense', 'budget'],
  InsurTech: ['insurance', 'insurer', 'policy', 'claims', 'premium', 'underwriting'],
  Accounting: ['accounting', 'bookkeeping', 'ledger', 'invoice', 'invoicing', 'receipt', 'reimbursement', 'expense report'],
  'Tax Services': ['tax', 'taxes', 'filing', 'gst', 'vat', 'returns'],
  Payments: ['payment', 'payments', 'checkout', 'payout', 'billing', 'upi', 'card processing'],
  Banking: ['bank', 'banking', 'savings', 'current account', 'neobank', 'deposit'],
  Lending: ['loan', 'loans', 'lending', 'credit', 'borrow', 'emi', 'mortgage'],
  'Wealth Management': ['wealth', 'portfolio', 'advisory', 'financial planning', 'retirement'],
  Investment: ['invest', 'investing', 'investment', 'stocks', 'equity', 'mutual fund', 'trading'],
  Cryptocurrency: ['crypto', 'cryptocurrency', 'bitcoin', 'token', 'exchange', 'wallet'],
  Blockchain: ['blockchain', 'ledger', 'smart contract', 'on-chain'],
  Web3: ['web3', 'dao', 'nft', 'decentralised', 'decentralized'],

  Healthcare: ['health', 'healthcare', 'clinic', 'hospital', 'patient', 'doctor', 'medical'],
  Biotechnology: ['biotech', 'genomic', 'genome', 'lab', 'assay', 'sequencing'],
  Pharmaceuticals: ['pharma', 'pharmacy', 'medicine', 'drug', 'prescription'],
  'Medical Devices': ['device', 'implant', 'diagnostic', 'monitor', 'wearable'],
  'Mental Wellness': ['mental', 'therapy', 'therapist', 'counselling', 'counseling', 'mindfulness', 'meditation', 'anxiety'],
  Telemedicine: ['telemedicine', 'telehealth', 'video consultation', 'remote consultation', 'e-consult'],
  'Dental Care': ['dental', 'dentist', 'orthodont'],
  Veterinary: ['vet', 'veterinarian', 'veterinary', 'pet', 'animal'],
  Nutrition: ['nutrition', 'diet', 'meal plan', 'calorie', 'dietitian'],
  'Fitness & Wellness': ['wellness', 'gym', 'workout', 'trainer', 'yoga'],
  Fitness: ['fitness', 'exercise', 'training plan', 'reps'],

  EdTech: ['edtech', 'student', 'learning', 'classroom', 'school'],
  'Education Services': ['tutor', 'tutoring', 'coaching', 'admission', 'college', 'university'],
  'Online Courses': ['course', 'courses', 'curriculum', 'lesson', 'mooc', 'cohort'],
  'Professional Training': ['upskilling', 'certification', 'bootcamp', 'corporate training'],
  'Language Learning': ['language', 'vocabulary', 'fluency', 'speaking practice'],
  'Test Preparation': ['exam', 'test prep', 'practice test', 'mock test', 'quiz', 'jee', 'neet', 'sat'],
  'Research & Science': ['research', 'paper', 'papers', 'citation', 'scientist', 'literature', 'preprint'],

  'E-commerce': ['ecommerce', 'e-commerce', 'store', 'shop', 'cart', 'catalogue', 'catalog', 'checkout'],
  Retail: ['retail', 'inventory', 'pos', 'store front', 'merchandising'],
  Fashion: ['fashion', 'clothing', 'apparel', 'outfit', 'boutique'],
  'Beauty & Cosmetics': ['cosmetic', 'skincare', 'makeup', 'beauty product'],
  Furniture: ['furniture', 'sofa', 'chair', 'woodwork'],
  'Home Decor': ['decor', 'handmade', 'craft', 'artisan', 'homeware'],
  Electronics: ['electronics', 'gadget', 'hardware', 'appliance'],

  'Creator Economy': ['creator', 'influencer', 'newsletter', 'patron', 'subscriber', 'fan'],
  'Event Management': ['event', 'events', 'conference', 'ticket', 'venue', 'rsvp'],
  'Wedding Services': ['wedding', 'bride', 'groom', 'marriage'],
  Publishing: ['publishing', 'author', 'manuscript', 'book', 'magazine'],

  'Food & Restaurant': ['food', 'restaurant', 'menu', 'kitchen', 'chef', 'dish', 'tiffin'],
  'Food Delivery': ['food delivery', 'takeaway', 'order food', 'meal delivery'],
  'Grocery Delivery': ['grocery', 'groceries', 'supermarket', 'produce'],
  Restaurants: ['dine', 'dining', 'table booking', 'reservation', 'cafe'],

  'Logistics & Delivery': ['logistics', 'delivery', 'shipment', 'courier', 'warehouse', 'fleet', 'route'],
  Transportation: ['transport', 'trucking', 'freight', 'haulage'],
  'Ride Sharing': ['ride', 'cab', 'taxi', 'driver', 'carpool'],
  Automotive: ['car', 'vehicle', 'automotive', 'garage', 'service centre', 'service center'],

  'Social Media': ['social', 'feed', 'follow', 'post', 'community', 'profile'],
  Communication: ['chat', 'messaging', 'inbox', 'call', 'conversation'],
  'Media & Entertainment': ['media', 'streaming', 'video', 'film', 'show', 'podcast'],
  MusicTech: ['music', 'audio', 'song', 'artist', 'playlist'],

  'SaaS / B2B': ['saas', 'b2b', 'subscription software', 'workspace', 'team plan'],
  Productivity: ['productivity', 'notes', 'task', 'todo', 'calendar', 'focus'],
  'Project Management': ['project', 'sprint', 'kanban', 'backlog', 'milestone', 'roadmap'],
  'Developer Tools': ['developer', 'api', 'sdk', 'code', 'repository', 'ci', 'deploy', 'debug'],
  'Cloud Computing': ['cloud', 'server', 'infrastructure', 'kubernetes', 'hosting'],
  'Data & Analytics': ['analytics', 'dashboard', 'metrics', 'reporting', 'data warehouse', 'bi'],
  'Enterprise Software': ['enterprise', 'erp', 'workflow', 'procurement', 'back office'],
  Cybersecurity: ['security', 'cyber', 'threat', 'vulnerability', 'phishing', 'soc'],
  'Cybersecurity Services': ['pentest', 'audit', 'incident response', 'compliance', 'soc2', 'iso 27001'],
  'IT Services': ['it service', 'helpdesk', 'ticketing', 'managed service', 'support desk'],
  Consulting: ['consulting', 'consultant', 'advisory', 'engagement', 'client project'],
  HRTech: ['hr', 'hiring', 'recruit', 'candidate', 'payroll', 'onboarding', 'employee'],
  MarTech: ['marketing', 'campaign', 'crm', 'lead', 'email marketing', 'funnel'],
  AdTech: ['ads', 'advertising', 'programmatic', 'impression', 'ad spend'],

  'AI / Technology': ['ai', 'artificial intelligence', 'machine learning', 'model', 'llm', 'copilot', 'agent', 'prompt'],
  Robotics: ['robot', 'robotics', 'autonomous', 'drone'],

  'Travel Booking': ['travel', 'trip', 'itinerary', 'destination', 'tour'],
  Hotels: ['hotel', 'stay', 'room booking', 'resort', 'homestay'],
  Airlines: ['flight', 'airline', 'airport', 'boarding'],
  'Beauty Services': ['salon', 'spa', 'stylist', 'haircut', 'grooming'],
  'Personal Care': ['personal care', 'wellbeing routine', 'self care'],

  'Home Services': ['home service', 'cleaning', 'plumber', 'electrician', 'repair', 'handyman', 'maid'],
  'Smart Home': ['smart home', 'iot', 'sensor', 'thermostat', 'automation'],

  'Real Estate': ['property', 'real estate', 'listing', 'rent', 'tenant', 'landlord', 'apartment'],
  PropTech: ['proptech', 'property management', 'lease', 'facility'],
  'Real Estate Investment': ['reit', 'property investment', 'yield', 'rental income'],
  Construction: ['construction', 'contractor', 'site', 'builder', 'bom'],
  Architecture: ['architect', 'blueprint', 'floor plan', 'drawing'],
  'Interior Design': ['interior', 'design studio', 'moodboard', 'furnishing'],

  Agriculture: ['farm', 'farmer', 'crop', 'agriculture', 'harvest', 'soil', 'irrigation'],
  'Water Management': ['water', 'irrigation system', 'groundwater', 'pipeline'],

  'Climate & CleanTech': ['climate', 'carbon', 'emission', 'offset', 'sustainability', 'cleantech'],
  Energy: ['energy', 'power', 'grid', 'electricity'],
  'Renewable Energy': ['solar', 'wind', 'renewable', 'battery storage'],
  'Oil & Gas': ['oil', 'gas', 'refinery', 'drilling'],
  Utilities: ['utility', 'meter', 'billing cycle', 'consumption'],
  'Waste Management': ['waste', 'recycle', 'recycling', 'landfill', 'garbage'],
  'Environmental Services': ['environment', 'pollution', 'conservation', 'ecology'],

  Gaming: ['game', 'gaming', 'player', 'level', 'leaderboard', 'esports'],
  SportsTech: ['sport', 'sports', 'match', 'team', 'league', 'fixture', 'coach'],

  LegalTech: ['legal', 'law', 'lawyer', 'contract', 'litigation', 'case file', 'compliance'],

  'Travel & Hospitality': ['hospitality', 'guest', 'concierge', 'front desk'],
  'Hospitality Services': ['housekeeping', 'banquet', 'catering'],

  Manufacturing: ['manufacturing', 'factory', 'production line', 'assembly', 'bom', 'shop floor'],
  'Industrial Automation': ['plc', 'scada', 'industrial', 'machinery', 'predictive maintenance'],
  Semiconductors: ['semiconductor', 'chip', 'wafer', 'fab', 'silicon'],

  News: ['news', 'journalism', 'article', 'editorial', 'reporter', 'headline']
};
