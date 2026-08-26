/* Seed a handful of verified mentors so the Experts pages have something to
   be. Not a fixture the product depends on — a way to look at it. */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
const stamp = Date.now().toString(36);

function jar() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const bit = c.split(';')[0];
      if (bit.startsWith('vwp_sess=')) cookie = bit;
    }
    const text = await res.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 160) }; } }
    return { status: res.status, body: data };
  };
}

const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const avail = () => ({ [day(1)]: [4, 5, 9], [day(2)]: [4, 9, 10], [day(3)]: [5, 9], [day(5)]: [4, 10] });

const PEOPLE = [
  { name: 'Priya Raman', occupation: 'ex-VP Growth, Freshworks', company: 'GrowthLens Advisory',
    band: '10-14 yrs', years: 12, stages: ['MVP live', 'Early revenue'],
    domains: ['B2B SaaS', 'Marketplaces'],
    expertise: ['Pricing & packaging', 'Go-to-market strategy', 'ICP & segmentation'],
    priceMode: 'paid', sessionPriceInr: 2500, sessionMins: 45, live: true,
    bio: 'Took Freshworks’ SMB tier from ₹0 to ₹40Cr ARR. I spend most of my time now on pricing pages that are quietly leaving money on the table.' },
  { name: 'Arjun Mehta', occupation: 'Founder, exited to PayU', company: 'Mehta Capital',
    band: '15+ yrs', years: 18, stages: ['Early revenue', 'Scaling'],
    domains: ['Fintech & payments'],
    expertise: ['Fundraising narrative', 'Business model & unit economics', 'Competitive strategy'],
    priceMode: 'paid', sessionPriceInr: 5000, sessionMins: 45,
    bio: 'Built and sold a payments company. I am useful on the two months before a raise and largely useless afterwards.' },
  { name: 'Wei Lin Tan', occupation: 'ex-Head of Ops, Grab', company: 'Tan Operating Partners',
    band: '10-14 yrs', years: 11, stages: ['MVP live', 'Early revenue', 'Scaling'],
    domains: ['Marketplaces', 'Logistics & supply chain'],
    expertise: ['Sales motion & first customers', 'Distribution channels', 'Retention & expansion'],
    priceMode: 'free', sessionMins: 45, live: true,
    bio: 'Ran supply-side operations across six SEA markets. Marketplaces die on the supply side and everybody spends their money on the demand side.' },
  { name: 'Ananya Iyer', occupation: 'ex-CPO, Practo', company: 'Iyer Health Advisory',
    band: '6-9 yrs', years: 8, stages: ['Idea / validating', 'Pre-MVP', 'MVP live'],
    domains: ['Healthtech'],
    expertise: ['Positioning & messaging', 'Market sizing & TAM', 'Partnerships & alliances'],
    priceMode: 'paid', sessionPriceInr: 3000, sessionMins: 30,
    bio: 'Healthcare is a distribution problem wearing a product problem’s clothes. I have made that mistake so you can skip it.' },
  { name: 'Rahul Desai', occupation: 'ex-Director, Unacademy', company: 'Desai & Co',
    band: '6-9 yrs', years: 9, stages: ['MVP live', 'Early revenue'],
    domains: ['Edtech', 'Consumer & D2C'],
    expertise: ['Go-to-market strategy', 'Retention & expansion', 'Pricing & packaging'],
    priceMode: 'free', sessionMins: 45,
    bio: 'Scaled a consumer education business through two very different growth eras. Ask me about retention before you ask me about acquisition.' },
];

const admin = jar();
const a = await admin('POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
if (a.status !== 200) { console.error('admin sign-in failed:', a.status, a.body); process.exit(1); }

for (const person of PEOPLE) {
  const m = jar();
  const reg = await m('POST', '/api/auth/mentor/register', {
    ...person,
    email: `${person.name.split(' ')[0].toLowerCase()}.${stamp}@example.com`,
    password: 'mentor-pass-1',
    langs: ['English', 'Hindi'],
    tz: 'Asia/Kolkata',
    linkedin: `linkedin.com/in/${person.name.toLowerCase().replace(/\s+/g, '-')}`,
    meetLink: 'https://meet.google.com/abc-defg-hij',
    avail: avail(),
  });
  if (reg.status !== 201) { console.error(person.name, '→', reg.status, reg.body); continue; }
  const id = reg.body.mentor.id;

  await admin('PATCH', `/api/mentors/${id}`, {
    status: 'active',
    idVerified: true, linkedinVerified: true, companyVerified: true, revenueVerified: true,
    rating: 4.5 + Math.random() * 0.4,
    reviews: 8 + Math.floor(Math.random() * 40),
    sessions: 20 + Math.floor(Math.random() * 90),
    completion: 92 + Math.floor(Math.random() * 8),
    onTime: 90 + Math.floor(Math.random() * 10),
    replyHrs: 2 + Math.floor(Math.random() * 8),
    years: person.years,
    wins: [
      'Grew a line of business past its first ₹10Cr without adding headcount.',
      'Sat on the other side of the table for four funding rounds.',
    ],
    /* Whoever is marked live is live for the next 40 minutes, which is what
       the rail on the landing page counts down. */
    availableUntil: person.live ? Date.now() + 40 * 60000 : 0,
  });
  console.log(`  seeded ${person.name}${person.live ? '  (free right now)' : ''}`);
}

console.log('\n  done\n');
