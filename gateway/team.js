/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the team, and the proof that someone is on it.

   Added Sept 2026. Every team member carries an ID card whose back has a QR
   code. Scanning it opens valwithproof.com/proof/<employee id>, a public page
   that answers one question — "does this person work at ValWithProof right
   now?" — with the photo, name, role and employee id the company holds for
   them, not the ones printed on the card. A forged card that points at a real
   id shows somebody else's face; a card belonging to someone who has left
   shows "no longer active" the moment an administrator switches them off.

   That is why nobody is ever DELETED here. A deleted id would answer "not
   found", which a stranger reads as "maybe a typo"; an inactive one answers
   "this person no longer works here", which is the true and useful answer.

   Stored as DATA_DIR/team.json, written with the same writeFileSync pattern
   as mentors.json and mirrored to Supabase by state-sync (see TRACKED there),
   so a spin-down on the free Render plan does not un-issue every card.

   What the public page may show is decided in publicView() and nowhere else:
   id, name, role, team, location, photo, status and the date they joined.
   Never an email or phone number — the card itself carries those if the
   person wants them there.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DATA_DIR } from './config.js';
import { schedulePush } from './state-sync.js';

const FILE = join(DATA_DIR, 'team.json');
const HQ = 'Hyderabad, Telangana, India';

/* The founding team, as issued on 30 Sept 2026. Seeded once, on the first
   boot that finds no team.json; after that the file (and the admin portal)
   is the source of truth and this list is never read again. */
const SEED = [
  ['Abhishek Jyothi', 'Founder & CEO', 'abhishek-jyothi'],
  ['Sampath Jeshwanth Reddy', 'Research & Development', 'sampath-jeshwanth-reddy'],
  ['Bhanu Prasad Mangalapally', 'COO', 'bhanu-prasad-mangalapally'],
  ['Chandra Reddy Gangasaani', 'Go-to-Market (GTM) & Founder Growth', 'chandra-reddy-gangasaani'],
  ['Harish Arabaka', 'CTO', 'harish-arabaka'],
  ['Lokesh Yadav Boddani', 'CMO', 'lokesh-yadav-boddani'],
  ['Pradeep Reddy Kankanala', 'Data Analyst', 'pradeep-reddy-kankanala'],
  ['Jai Chandra Bobbili', 'Data Analyst', 'jai-chandra-bobbili'],
];

export const ID_RE = /^VWP\d{3,6}$/;
export const normaliseId = (raw) => String(raw ?? '').trim().toUpperCase();
const idFor = (n) => `VWP${String(n).padStart(3, '0')}`;

const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

/* A photo is either one of our own assets or a small JPEG/PNG/WebP the admin
   portal downscaled in the browser. Nothing else — no remote URLs, which would
   let a card's proof page load whatever a compromised admin session pointed
   it at. */
const PHOTO_MAX = 400_000;   // characters of data: URL (≈290 KB of image)
export function cleanPhoto(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^\/assets\/team\/[a-z0-9/_-]+\.(jpe?g|png|webp)$/i.test(s)) return s;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    if (s.length > PHOTO_MAX) {
      throw Object.assign(new Error('That photo is too large — use one under about 250 KB.'), { status: 413, code: 'photo_too_large' });
    }
    return s;
  }
  throw Object.assign(new Error('The photo must be a JPEG, PNG or WebP image.'), { status: 400, code: 'bad_photo' });
}

function seed() {
  const now = Date.now();
  return {
    members: SEED.map(([name, role, slug], i) => ({
      id: idFor(i + 1),
      name,
      role,
      team: 'Founding Team',
      location: HQ,
      photo: `/assets/team/id/${slug}.jpg`,
      since: '2026-09-30',
      active: true,
      createdAt: now,
      updatedAt: now,
      updatedBy: 'seed',
    })),
  };
}

let cache = null;

function load() {
  if (cache) return cache;
  try {
    if (existsSync(FILE)) {
      const parsed = JSON.parse(readFileSync(FILE, 'utf8'));
      if (Array.isArray(parsed?.members)) { cache = parsed; return cache; }
    }
  } catch (err) {
    /* A corrupt file must not take the gateway down, and must not be quietly
       replaced by the seed either — that would re-activate anyone who had
       been switched off. Serve nothing and say so. */
    console.log(`  data/team.json could not be read (${err.message}) — proof pages will answer "unknown" until it is fixed.`);
    cache = { members: [], broken: true };
    return cache;
  }
  cache = seed();
  save();
  return cache;
}

function save() {
  if (cache?.broken) return;
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, `${JSON.stringify(cache, null, 2)}\n`);
    schedulePush('team.json');
  } catch (err) {
    console.log(`  Could not write data/team.json: ${err.message}`);
  }
}

/** Drop the in-memory copy (tests, and after state-sync pulls a newer file). */
export function reload() { cache = null; }

export function list() {
  return load().members.map((m) => ({ ...m }));
}

export function get(id) {
  const key = normaliseId(id);
  const m = load().members.find((x) => x.id === key);
  return m ? { ...m } : null;
}

/** Exactly what a stranger who scanned the card may see. */
export function publicView(m) {
  if (!m) return null;
  return {
    id: m.id,
    name: m.name,
    role: m.role,
    team: m.team || '',
    location: m.location || '',
    photo: m.photo || '',
    since: m.since || '',
    status: m.active ? 'active' : 'inactive',
    inactiveSince: m.active ? null : (m.deactivatedAt || null),
  };
}

function fields(body, { partial }) {
  const out = {};
  const take = (k, n, required) => {
    if (body?.[k] === undefined) {
      if (required && !partial) throw Object.assign(new Error(`${k} is required`), { status: 400, code: `missing_${k}` });
      return;
    }
    const v = clip(body[k], n);
    if (required && !v) throw Object.assign(new Error(`${k} cannot be empty`), { status: 400, code: `missing_${k}` });
    out[k] = v;
  };
  take('name', 80, true);
  take('role', 80, true);
  take('team', 60, false);
  take('location', 80, false);
  if (body?.since !== undefined) {
    const s = clip(body.since, 10);
    if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Object.assign(new Error('since must be a date (YYYY-MM-DD)'), { status: 400, code: 'bad_since' });
    out.since = s;
  }
  if (body?.photo !== undefined) out.photo = cleanPhoto(body.photo);
  return out;
}

export function add(body, by = 'admin') {
  const data = load();
  if (data.broken) throw Object.assign(new Error('team.json is unreadable — fix it before adding anyone'), { status: 503, code: 'team_store_broken' });
  const f = fields(body, { partial: false });
  /* Ids are never reused: the next number after the highest ever issued, so a
     card for someone who left can never start verifying a newcomer. */
  const max = data.members.reduce((n, m) => Math.max(n, Number(m.id.slice(3)) || 0), 0);
  const now = Date.now();
  const m = {
    id: idFor(max + 1),
    team: 'Founding Team',
    location: HQ,
    photo: '',
    since: new Date(now).toISOString().slice(0, 10),
    ...f,
    active: true,
    createdAt: now,
    updatedAt: now,
    updatedBy: clip(by, 80),
  };
  data.members.push(m);
  save();
  return { ...m };
}

export function update(id, body, by = 'admin') {
  const data = load();
  const key = normaliseId(id);
  const m = data.members.find((x) => x.id === key);
  if (!m) throw Object.assign(new Error('no team member with that id'), { status: 404, code: 'not_found' });
  const f = fields(body, { partial: true });
  const before = m.active;
  Object.assign(m, f);
  if (typeof body?.active === 'boolean' && body.active !== m.active) {
    m.active = body.active;
    if (m.active) delete m.deactivatedAt;
    else m.deactivatedAt = Date.now();
  }
  m.updatedAt = Date.now();
  m.updatedBy = clip(by, 80);
  save();
  return { member: { ...m }, statusChanged: before !== m.active };
}
