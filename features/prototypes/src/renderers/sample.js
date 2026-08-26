/* Sample content for generated screens.

   Every card in a generated prototype used to say "Item 1" over a grey
   rectangle, and every row was a bar of the same grey. It reads as a
   wireframe, which is a fair description of what it was — but the thing a
   founder does with a prototype is show it to somebody, and "Item 1 · Item 2 ·
   Item 3" is the moment the person they are showing it to stops looking at the
   product and starts looking at the placeholder.

   So: plausible content, derived from the same industry the rest of the
   pipeline already inferred. Not invented facts — nothing here is a claim
   about the market, and no number is presented as evidence. It is set
   dressing, chosen so a screenshot reads as a product.

   Deterministic, like everything else in this generator: the same spec makes
   the same screens with the same content, every time, with no network call.
   `pick()` indexes rather than randomises, so there is no Math.random here
   and no build that differs from the last one.
*/

/* One bank per industry the classifier can land on, plus a generic fallback.
   Each bank is deliberately small — six or seven entries is enough for a grid
   and short enough to read at a glance while editing. */
const BANKS = {
  'food-delivery': {
    item: ['Margherita Pizza', 'Chicken Biryani', 'Pad Thai', 'Butter Chicken', 'Falafel Wrap', 'Cold Brew'],
    entity: ['Tandoor House', 'Green Bowl', 'Sushi Nine', 'La Panetteria', 'Noodle Bar', 'Corner Cafe'],
    price: ['₹249', '₹320', '₹180', '₹420', '₹150', '₹99'],
    status: ['Preparing', 'Out for delivery', 'Delivered', 'Confirmed'],
    person: ['Ravi Kumar', 'Aisha Khan', 'Daniel Osei', 'Mei Chen'],
    metric: [['Orders today', '128'], ['Avg delivery', '27 min'], ['Repeat rate', '41%'], ['Rating', '4.6']],
  },
  marketplace: {
    item: ['Studio Desk Lamp', 'Walnut Side Table', 'Linen Throw', 'Ceramic Planter', 'Wall Shelf', 'Floor Rug'],
    entity: ['Northside Studio', 'Oak & Iron', 'Terra Goods', 'Making Room', 'Bright Co', 'Field Supply'],
    price: ['₹2,400', '₹8,900', '₹1,650', '₹740', '₹3,200', '₹12,000'],
    status: ['In stock', 'Low stock', 'Shipped', 'Reserved'],
    person: ['Priya Nair', 'Marcus Bell', 'Sofia Marchetti', 'Wei Lin Tan'],
    metric: [['Listings', '2,140'], ['Sold this week', '86'], ['Avg order', '₹3,180'], ['Sellers', '312']],
  },
  healthcare: {
    item: ['General consultation', 'Follow-up review', 'Blood panel', 'Physiotherapy', 'Dermatology', 'Nutrition'],
    entity: ['Dr Anita Rao', 'Dr James Whyte', 'Dr Leena Mathew', 'Dr Omar Faris', 'Dr Sara Lin', 'Dr Tom Reid'],
    price: ['₹600', '₹400', '₹1,200', '₹800', '₹950', '₹550'],
    status: ['Scheduled', 'In progress', 'Completed', 'Awaiting results'],
    person: ['Neha Sharma', 'Peter Adams', 'Fatima Noor', 'Luis Ortega'],
    metric: [['Appointments', '42'], ['Avg wait', '9 min'], ['No-shows', '3%'], ['Rating', '4.8']],
  },
  education: {
    item: ['Intro to Statistics', 'Systems Design', 'Spoken French', 'Data Structures', 'Product Basics', 'Public Speaking'],
    entity: ['Dr Meera Iyer', 'Prof Alan Cross', 'Sana Rahman', 'Diego Alvarez', 'Kim Park', 'Ruth Bennet'],
    price: ['Free', '₹1,999', '₹899', '₹2,499', 'Free', '₹1,200'],
    status: ['Enrolled', 'In progress', 'Completed', 'Not started'],
    person: ['Arjun Das', 'Emily Stone', 'Yusuf Bello', 'Hana Sato'],
    metric: [['Learners', '4,820'], ['Completion', '72%'], ['Avg score', '81%'], ['Courses', '46']],
  },
  finance: {
    item: ['Current account', 'Savings goal', 'Card payment', 'Standing order', 'Invoice #2041', 'Refund'],
    entity: ['Acme Ltd', 'Bluepeak', 'Harbour Co', 'Fieldwork', 'Northgate', 'Rivet & Sons'],
    price: ['₹12,400', '₹3,090', '₹880', '₹45,000', '₹2,150', '₹6,700'],
    status: ['Cleared', 'Pending', 'Failed', 'Scheduled'],
    person: ['Rahul Shetty', 'Grace Miller', 'Ahmed Salah', 'Ingrid Olsen'],
    metric: [['Balance', '₹1,84,200'], ['This month', '+₹22,400'], ['Pending', '4'], ['Cards', '2']],
  },
  booking: {
    item: ['Deep clean', 'Haircut & style', 'Studio session', 'Repair visit', 'Consultation', 'Assessment'],
    entity: ['Studio Nine', 'The Loft', 'Craft Works', 'Homefix', 'Clearview', 'Atelier 12'],
    price: ['₹1,200', '₹650', '₹2,400', '₹900', 'Free', '₹1,800'],
    status: ['Confirmed', 'Pending', 'Completed', 'Cancelled'],
    person: ['Divya Menon', 'Tom Fischer', 'Zara Ahmed', 'Kofi Mensah'],
    metric: [['Bookings', '64'], ['Utilisation', '78%'], ['Avg value', '₹1,340'], ['Repeat', '39%']],
  },
  'saas-dashboard': {
    item: ['Weekly digest', 'Retention cohort', 'Signup funnel', 'Churn alert', 'Usage report', 'Billing summary'],
    entity: ['Acme Corp', 'Bluepeak', 'Lumen Labs', 'Northgate', 'Fieldwork', 'Rivet'],
    price: ['₹4,900/mo', '₹9,900/mo', '₹19,900/mo', 'Free', '₹2,400/mo', 'Custom'],
    status: ['Active', 'Trialling', 'Past due', 'Churned'],
    person: ['Sam Whitfield', 'Nadia Petrova', 'Chen Wei', 'Ellie Fraser'],
    metric: [['MRR', '₹8.4L'], ['Active users', '1,204'], ['Churn', '2.1%'], ['NPS', '46']],
  },
  'social-network': {
    item: ['Weekend build log', 'What I learned shipping', 'Three charts', 'Ask me anything', 'Field notes', 'A short thread'],
    entity: ['@ravik', '@aisha', '@dosei', '@meichen', '@sofiam', '@weilin'],
    price: ['', '', '', '', '', ''],
    status: ['Posted', 'Draft', 'Scheduled', 'Archived'],
    person: ['Ravi Kumar', 'Aisha Khan', 'Daniel Osei', 'Mei Chen'],
    metric: [['Followers', '8,410'], ['Posts', '212'], ['Engagement', '6.2%'], ['Replies', '1,088']],
  },
  'on-demand': {
    item: ['Same-day pickup', 'Two-hour window', 'Bulk collection', 'Return to sender', 'Fragile handling', 'Overnight'],
    entity: ['Dispatch North', 'City Runners', 'Quickline', 'Metro Freight', 'Lastmile Co', 'Cargo Nine'],
    price: ['₹180', '₹340', '₹1,100', '₹260', '₹520', '₹880'],
    status: ['Requested', 'Assigned', 'In transit', 'Delivered'],
    person: ['Vikram Sethi', 'Laura Diaz', 'Idris Bah', 'Anna Kowalski'],
    metric: [['Jobs today', '96'], ['On time', '94%'], ['Avg pickup', '18 min'], ['Partners', '58']],
  },
  generic: {
    item: ['Getting started', 'Weekly summary', 'Team access', 'Billing', 'Integrations', 'Notifications'],
    entity: ['Acme Corp', 'Bluepeak', 'Lumen Labs', 'Northgate', 'Fieldwork', 'Rivet'],
    price: ['Free', '₹999', '₹2,400', '₹4,900', '₹9,900', 'Custom'],
    status: ['Active', 'Pending', 'Complete', 'Draft'],
    person: ['Alex Morgan', 'Priya Nair', 'Daniel Osei', 'Mei Chen'],
    metric: [['Total', '1,204'], ['This week', '86'], ['Active', '312'], ['Rate', '94%']],
  },
};

/* Template and industry ids the pipeline produces, mapped onto a bank. Anything
   unrecognised falls through to generic rather than to "Item 1". */
const ALIASES = {
  ecommerce: 'marketplace',
  'ai-tool': 'saas-dashboard',
  'logistics-delivery': 'on-demand',
  'logistics & delivery': 'on-demand',
  edtech: 'education',
  fintech: 'finance',
  healthtech: 'healthcare',
  'food & beverage': 'food-delivery',
};

/* ── copy for the marketing sections ──────────────────────────────────────
   The item banks above fixed the product screens: a card says "Margherita
   Pizza · ₹249" instead of "Item 1". The LANDING page did not get the same
   treatment, and it is the first screen anybody looks at. "How it works" was
   three numbered cards containing two grey bars each; "Why <product>" was
   three grey bars under an empty circle; the FAQ was "Question 1, Question 2,
   Question 3". A founder showing that to somebody spends the first minute
   explaining that the grey bars are not the product.

   These are written per vertical because the answer to "how does it work" is
   genuinely different for a clinic and a food delivery app, and a generic
   "Step one: sign up" is only marginally better than a grey bar.

   Nothing here asserts anything about a market. It is set dressing chosen so a
   screenshot reads as a product, and it is replaced the moment the founder
   writes their own copy. */
const COPY = {
  healthcare: {
    step: [
      ['Describe the problem', 'A few lines about the symptoms and how long they have been going on.'],
      ['Pick a time that works', 'See real availability for every clinician, not a callback request.'],
      ['Meet and get a plan', 'Notes, prescriptions and follow-ups land in your record straight after.'],
    ],
    benefit: [
      ['Verified clinicians', 'Registration, qualifications and identity are checked before anyone appears here.'],
      ['Real availability', 'The slots you see are the slots that exist. No waiting to be called back.'],
      ['Your record travels', 'Notes and results stay in one place, whoever you saw last time.'],
    ],
    question: ['Do I need a referral?', 'Can I get a prescription after a video call?',
               'What happens if I need to cancel?', 'Is my medical history private?'],
    quote: [['It took four minutes to book and the notes were in my record before I got home.', 'Patient'],
            ['I stopped losing half my day to the phone.', 'Practice manager'],
            ['The intake form means I know what I am walking into.', 'Clinician']],
  },
  'food-delivery': {
    step: [
      ['Find somewhere near you', 'Kitchens that are actually open, with the real wait on every card.'],
      ['Order in a couple of taps', 'Saved addresses, saved cards, no re-typing anything.'],
      ['Watch it come to you', 'Live rider tracking from the kitchen to your door.'],
    ],
    benefit: [
      ['Honest delivery times', 'The estimate on the card is the one the kitchen agreed to.'],
      ['No surprise fees', 'The total at checkout is the total. Fees are itemised before you pay.'],
      ['Reorder in one tap', 'Your last order is always the first thing on the home screen.'],
    ],
    question: ['How long does delivery take?', 'Can I change my order after paying?',
               'What if something is missing?', 'Do you deliver to my area?'],
    quote: [['Twenty-six minutes, and it was still hot.', 'Customer'],
            ['Our repeat rate went up the week we joined.', 'Kitchen owner'],
            ['I can see every order without calling anyone.', 'Rider']],
  },
  marketplace: {
    step: [
      ['List what you have', 'Photos, a price and a description. Two minutes, from your phone.'],
      ['Talk to a real buyer', 'Messages stay in the app until you both agree to meet.'],
      ['Get paid safely', 'Money is held until the item arrives and is what was described.'],
    ],
    benefit: [
      ['Both sides are rated', 'Every buyer and every seller carries their history with them.'],
      ['Payment is held', 'Nobody sends money to a stranger and hopes.'],
      ['Search that narrows', 'Filters on the things that actually matter for what you are buying.'],
    ],
    question: ['How do I know a seller is genuine?', 'When does the seller get paid?',
               'What if the item is not as described?', 'What does it cost to list?'],
    quote: [['Sold in a day, and I never gave out my number.', 'Seller'],
            ['The ratings are the reason I bought here rather than on a forum.', 'Buyer'],
            ['Listing took less time than photographing it.', 'Seller']],
  },
  education: {
    step: [
      ['Pick what you want to learn', 'Short courses with a stated outcome, not a syllabus dump.'],
      ['Learn at your own pace', 'Video, exercises and a checkpoint at the end of every section.'],
      ['Prove you finished', 'A certificate that links to the work you actually submitted.'],
    ],
    benefit: [
      ['Taught by practitioners', 'Every instructor does the thing they are teaching, now.'],
      ['Progress you can see', 'Where you are, what is left, and what you got wrong.'],
      ['Learn on any device', 'Start on a laptop, finish on a phone on the train.'],
    ],
    question: ['Do I get a certificate?', 'How long do I have access?',
               'Can I ask the instructor questions?', 'Is there a free trial?'],
    quote: [['I finished a course for the first time in years.', 'Learner'],
            ['Marking went from a weekend to an evening.', 'Instructor'],
            ['The checkpoints are what made it stick.', 'Learner']],
  },
  finance: {
    step: [
      ['Connect your accounts', 'Read-only, and you can disconnect any of them in a tap.'],
      ['See where it actually goes', 'Categorised automatically, correctable when we get it wrong.'],
      ['Set a target and keep it', 'One number to watch, and a nudge before you miss it.'],
    ],
    benefit: [
      ['Read-only by default', 'Nothing here can move your money without you.'],
      ['Every number is traceable', 'Tap any figure to see the transactions behind it.'],
      ['No hidden fees', 'What it costs is on the pricing page, in full.'],
    ],
    question: ['Is my bank login safe?', 'Can I export my data?',
               'Do you sell my transaction data?', 'What does it cost?'],
    quote: [['I found two subscriptions I had forgotten about in the first ten minutes.', 'Customer'],
            ['Invoicing and tax in one place finally made sense.', 'Freelancer'],
            ['The category rules learn faster than I expected.', 'Customer']],
  },
  booking: {
    step: [
      ['Find someone free', 'Real availability, filtered to the time you can actually make.'],
      ['Book the slot', 'Confirmed immediately, with the details in your calendar.'],
      ['Turn up', 'A reminder the day before and again an hour ahead.'],
    ],
    benefit: [
      ['Instant confirmation', 'No "we will call you back to confirm".'],
      ['Free to reschedule', 'Move it yourself, up to the cut-off on the booking.'],
      ['Everything in one place', 'Past visits, upcoming slots and receipts.'],
    ],
    question: ['Can I reschedule?', 'When am I charged?',
               'What happens if I am late?', 'Can I book for someone else?'],
    quote: [['Booked in under a minute, on a Sunday night.', 'Customer'],
            ['Our no-show rate halved once reminders went out automatically.', 'Owner'],
            ['I stopped answering the phone to take bookings.', 'Owner']],
  },
  'saas-dashboard': {
    step: [
      ['Connect your data', 'A few clicks, or an API key if you would rather.'],
      ['Pick the numbers you care about', 'Build the view once; it updates itself.'],
      ['Share it with the team', 'Roles and permissions, so the right people see the right thing.'],
    ],
    benefit: [
      ['One view, not six tabs', 'Everything the team checks daily, on a single screen.'],
      ['Alerts before it matters', 'A threshold you set, delivered where you already look.'],
      ['Export anything', 'CSV, a scheduled email, or the API. It is your data.'],
    ],
    question: ['Which tools do you integrate with?', 'How often does data refresh?',
               'Can I control who sees what?', 'Is there an API?'],
    quote: [['Our Monday meeting went from an hour to fifteen minutes.', 'Head of Ops'],
            ['I stopped rebuilding the same spreadsheet every week.', 'Analyst'],
            ['Alerts caught a billing bug before a customer did.', 'Engineer']],
  },
  'ai-tool': {
    step: [
      ['Describe what you need', 'Plain language. No prompt engineering required.'],
      ['Review the draft', 'Edit it inline, or ask for a different angle.'],
      ['Use it anywhere', 'Copy it out, export it, or send it straight into your tools.'],
    ],
    benefit: [
      ['A draft in seconds', 'The blank page is the expensive part. This removes it.'],
      ['You stay in control', 'Nothing is published for you. Every output is a draft.'],
      ['Your work stays yours', 'Inputs are not used to train anything.'],
    ],
    question: ['Is my data used for training?', 'How accurate is it?',
               'Can I use the output commercially?', 'What are the usage limits?'],
    quote: [['First drafts went from an afternoon to a coffee.', 'Marketer'],
            ['It is a good junior, not a replacement. That is the right shape.', 'Founder'],
            ['The editing pass is where the value is, and it is fast.', 'Writer']],
  },
  'social-network': {
    step: [
      ['Set up your profile', 'What you do, what you are into, who you want to hear from.'],
      ['Find your people', 'Follow, join a group, or let the feed do the work.'],
      ['Post something', 'Text, photos, or a link. The people who care see it.'],
    ],
    benefit: [
      ['A feed you control', 'Chronological if you want it. No engagement bait.'],
      ['Real moderation', 'Reports get read by people, and the outcome is published.'],
      ['Leave with your data', 'Export everything you posted, any time.'],
    ],
    question: ['Who can see my posts?', 'How is moderation handled?',
               'Can I export my data?', 'Is there an ad-free option?'],
    quote: [['It feels like the internet did before the algorithms.', 'Member'],
            ['Our running club moved here and never went back.', 'Group admin'],
            ['Reports actually get answered.', 'Member']],
  },
  'on-demand': {
    step: [
      ['Say what you need and when', 'A few taps. No quote forms, no callbacks.'],
      ['Get matched to someone nearby', 'Rated, background-checked and actually available.'],
      ['Track it to your door', 'Live status from accepted to finished, and pay in the app.'],
    ],
    benefit: [
      ['Someone today', 'Not a quote in three days.'],
      ['Checked and rated', 'Background checks on every professional, ratings after every job.'],
      ['Fixed price up front', 'The price you accept is the price you pay.'],
    ],
    question: ['How quickly can someone come?', 'Are professionals background-checked?',
               'What if I am not happy with the work?', 'When am I charged?'],
    quote: [['Booked at nine, done by eleven.', 'Customer'],
            ['I fill the gaps in my week without cold calling.', 'Professional'],
            ['Fixed price meant no awkward conversation at the end.', 'Customer']],
  },
  ecommerce: {
    step: [
      ['Browse the range', 'Filters that narrow it down instead of listing everything.'],
      ['Add to your bag', 'Sizes, stock and delivery dates before you commit.'],
      ['Checkout in one page', 'Saved addresses, saved cards, no account required.'],
    ],
    benefit: [
      ['Free returns', 'Thirty days, printed label in the box.'],
      ['Real stock levels', 'If it says two left, there are two left.'],
      ['Delivery dates, not windows', 'The date at checkout is the date it arrives.'],
    ],
    question: ['How long does delivery take?', 'What is the returns policy?',
               'Do you ship internationally?', 'Can I track my order?'],
    quote: [['Ordered Tuesday, wearing it Thursday.', 'Customer'],
            ['Returns took ninety seconds.', 'Customer'],
            ['The size guide was right, which is rarer than it should be.', 'Customer']],
  },
  generic: {
    step: [
      ['Set it up', 'A few minutes to connect what you already use.'],
      ['Do the work', 'Everything in one place, with nothing to re-enter.'],
      ['See what changed', 'The numbers that matter, kept current on their own.'],
    ],
    benefit: [
      ['Set up in minutes', 'No onboarding call, no implementation project.'],
      ['Works with your tools', 'Connects to what you already have.'],
      ['Your data is yours', 'Export it whenever you like.'],
    ],
    question: ['How do I get started?', 'What does it cost?',
               'Can I export my data?', 'Do you offer support?'],
    quote: [['Set it up on a Friday and forgot about it.', 'Customer'],
            ['It replaced three spreadsheets.', 'Operations lead'],
            ['Support answered in ten minutes.', 'Customer']],
  },
};

const norm = (v) => String(v ?? '').toLowerCase().trim().replace(/\s+/g, '-');

/**
 * The content bank for one spec.
 *
 * Looks at the template first because that is the strongest signal about what
 * the screens actually are, then the inferred industry, then gives up
 * gracefully. `bank.pick(kind, i)` is the whole interface.
 */
export function contentFor(spec) {
  const candidates = [
    norm(spec?.template?.id),
    norm(spec?.meta?.templateId),
    ALIASES[norm(spec?.template?.id)],
    ALIASES[norm(spec?.meta?.industry)],
    ALIASES[norm(spec?.theme?.selection?.industry)],
    norm(spec?.meta?.industry),
    norm(spec?.theme?.selection?.industry),
  ].filter(Boolean);

  const key = candidates.find((c) => BANKS[c]) ?? 'generic';
  const bank = BANKS[key];

  /* Indexed, not random. Two builds of the same idea have to be identical —
     that promise is the reason this generator has no model in it. */
  const pick = (kind, i = 0) => {
    const list = bank[kind] ?? BANKS.generic[kind] ?? [];
    if (!list.length) return '';
    return list[Math.abs(i) % list.length];
  };

  /* Copy banks are keyed on the same candidates as the item banks, but fall
     back independently — an industry can have plausible product items and no
     hand-written landing copy, and generic copy beats grey bars either way. */
  const copyKey = candidates.find((c) => COPY[c]) ?? 'generic';
  const copyBank = COPY[copyKey];
  const copy = (kind, i = 0) => {
    const list = copyBank[kind] ?? COPY.generic[kind] ?? [];
    if (!list.length) return null;
    return list[Math.abs(i) % list.length];
  };

  return { key, copyKey, pick, copy, metrics: bank.metric ?? BANKS.generic.metric };
}
