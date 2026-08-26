/* Central configuration. Everything the server needs to know, in one place. */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

export const ROOT = join(here, '..');
export const PUBLIC_DIR = join(ROOT, 'public');
/* DATA_DIR_OVERRIDE lets the test suite run against a scratch directory
   instead of the real data files. */
export const DATA_DIR = process.env.DATA_DIR_OVERRIDE || join(ROOT, 'data');
export const PIPELINE = join(ROOT, 'pipeline', 'run.py');
export const EXPORT_DIR = join(ROOT, 'export');

export const PORT = Number(process.env.PORT) || 3000;
export const HOST = process.env.HOST || '127.0.0.1';

/* Python executable. Override with PYTHON=python if `python3` is not on PATH. */
export const PYTHON = process.env.PYTHON || 'python3';

/* Business rules — the server is the authority on these, never the client. */
export const RULES = {
  meetingMinutes: 45,
  ideaLineMax: 95,
  maxTimeOptions: 3,
  maxChallenges: 4
};

/**
 * Experience bands.
 *
 * These used to carry a credit price and were the reason pricing had to be
 * resolved server-side — "so nobody can price themselves". Meetings are free
 * now, so the band no longer sets a cost. It stays because it is still the
 * honest thing a founder wants to know before a call: how long this person has
 * actually been doing the work.
 */
/**
 * Colours ride along with the band because the client paints the tier pill
 * from them.
 *
 * The previous ramp ran blue to cyan and got BRIGHTER with seniority, on the
 * reasoning — written in this comment — that a dark fill sinks into a navy
 * card, and that the pill label is dark ink so a pale fill is fine.
 *
 * Neither premise was true of the screen this actually renders on. The founder
 * portal is white, not navy, so a pale fill is the one that disappears. And
 * `.tier` in public/css/app.css paints the label `#fff`, which it always has —
 * so the ramp was white text on cyan, and by the top of it that was
 * 1.33:1 against #BAE6FD. Not "slightly low": the word Principal was very
 * nearly invisible on the badge announcing it.
 *
 * So the ramp deepens with seniority again, the way it did when this app was
 * green, in the mark's teal rather than in a blue that was never the brand's.
 * Measured against the white label it is actually painted with:
 *
 *   Associate     #1B8071   4.80:1
 *   Practitioner  #16776A   5.41:1
 *   Senior        #11685D   6.64:1
 *   Expert        #0C564D   8.56:1
 *   Principal     #08403A  11.64:1
 *
 * Every step clears 4.5:1, and every step is darker than the one below it, so
 * seniority is legible from the colour before the word is read. The word is
 * printed in the pill regardless — the colour reinforces the tier, it is never
 * the only thing carrying it.
 */
export const BANDS = [
  { k: '0–2 yrs',   tier: 'Associate',    color: '#1B8071' },
  { k: '3–5 yrs',   tier: 'Practitioner', color: '#16776A' },
  { k: '6–9 yrs',   tier: 'Senior',       color: '#11685D' },
  { k: '10–14 yrs', tier: 'Expert',       color: '#0C564D' },
  { k: '15+ yrs',   tier: 'Principal',    color: '#08403A' }
];

export const REV_BUMP = ['$10M – $50M', '$50M+'];

export const TAXONOMY = {
  topics: ['Market sizing & TAM','ICP & segmentation','Go-to-market strategy','Pricing & packaging',
    'Positioning & messaging','Competitive strategy','Business model & unit economics',
    'Sales motion & first customers','Distribution channels','Fundraising narrative',
    'Retention & expansion','Partnerships & alliances'],
  domains: ['B2B SaaS','Fintech & payments','Consumer & D2C','Marketplaces','Healthtech','Edtech',
    'Climate & energy','Logistics & supply chain','AI applications','Deeptech & hardware'],
  stages: ['Idea / validating','Pre-MVP','MVP live','Early revenue','Scaling'],
  geos: ['India','SEA','EU','US','Africa','LatAm','Global'],
  langs: ['English','Hindi','Mandarin','Spanish','German','Telugu','Malayalam','Kannada','Italian','Portuguese'],
  revenues: ['Pre-revenue','Under $100k','$100k – $1M','$1M – $10M','$10M – $50M','$50M+']
};

/* Tier resolution stays server-side. It no longer sets a price — it states
   seniority, and a mentor still does not get to declare their own. */
export function tierOf(mentor) {
  let i = BANDS.findIndex(b => b.k === mentor.band);
  if (i < 0) i = 0;
  if (mentor.revenueVerified && REV_BUMP.includes(mentor.revenue) && i < BANDS.length - 1) i++;
  return BANDS[i];
}
export const isBumped = m => {
  const b = BANDS.findIndex(x => x.k === m.band);
  return !!m.revenueVerified && REV_BUMP.includes(m.revenue) && b < BANDS.length - 1;
};
