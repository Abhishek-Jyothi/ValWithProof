/* Dev fixture. Adds ONE clearly-labelled sample mentor so the booking, Meet
   and messaging flows are exercisable locally.

   This is not product data — `data/mentors.json` ships empty on purpose.
   Run with the server up:  npm run seed          (add --clear to remove) */

const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';

const SAMPLE = {
  id: 'sample-mentor',
  name: 'Sample Mentor',
  photo: '',
  face: { skin: 'tan', hair: 'black', hairstyle: 'bun', beard: 'none', glasses: false,
          bg1: '#dff0e6', bg2: '#b9dcc8', cloth: '#0d6a45', cloth2: '#0a4830', collar: 'shirt' },
  occupation: 'ex-VP Growth (sample record)',
  company: 'Example Advisory',
  email: 'sample@example.test', phone: '+91 00000 00000',
  linkedin: 'linkedin.com/in/sample', website: 'example.test',
  band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
  idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
  rating: 4.8, reviews: 24, sessions: 96, analysis: 4.7,
  completion: 98, cancels12mo: 1, replyHrs: 3, onTime: 97,
  tz: 'IST (UTC+5:30)', tzOff: 5.5,
  langs: ['English', 'Hindi'], geos: ['India', 'SEA'],
  domains: ['B2B SaaS', 'Fintech & payments'],
  stages: ['MVP live', 'Early revenue'],
  expertise: ['Pricing & packaging', 'Go-to-market strategy', 'ICP & segmentation',
              'Sales motion & first customers'],
  bio: 'Sample record for local development. Replace with real, verified mentors before going live.',
  wins: ['Rebuilt pricing for a 40-person SaaS; ACV up 2.4x in two quarters',
         'Took a dev-tools startup from 4% to 31% trial→paid by re-segmenting the ICP'],
  career: [['2021 – now', 'Example Advisory', 'Founder & principal advisor'],
           ['2017 – 2021', 'Example Corp', 'VP Growth']],
  quotes: [['The pricing session paid for itself in nine days.', 'Sample Founder']],
  avail: buildAvailability([[4, 5, 10, 11], [4, 9, 10], [5, 6, 11], [4, 5, 10], [9, 10], [5, 6], [10, 11]])
};

function buildAvailability(perDay) {
  const out = {};
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  perDay.forEach((hours, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i + 1);
    out[d.toISOString().slice(0, 10)] = hours;
  });
  return out;
}

const call = async (method, path, body) => {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `${res.status} ${path}`);
  return data;
};

try {
  if (process.argv.includes('--clear')) {
    await call('DELETE', `/api/mentors/${SAMPLE.id}`);
    console.log('✓ removed sample mentor');
  } else {
    await call('DELETE', `/api/mentors/${SAMPLE.id}`).catch(() => {});
    const m = await call('POST', '/api/mentors', SAMPLE);
    console.log(`✓ seeded "${m.name}" — ${m.tier.tier} tier, ${m.band}, meetings free`);
    console.log(`  open ${BASE} and run a brief to see it ranked`);
  }
} catch (err) {
  console.error('✗', err.message);
  console.error('  is the server running?  npm start');
  process.exit(1);
}
