/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — WhatsApp messages an administrator sends BY HAND.

   Added Sept 2026. The admin portal lists every booked meeting slot with the
   founder and the mentor on it, and a team member can message either of them
   on WhatsApp — a reminder, a reschedule note, anything. "Manually" is the
   design: this file never talks to a WhatsApp API and never sends anything
   itself. It builds a wa.me click-to-chat link (WhatsApp opens with the
   message typed in, and the person presses Send), keeps an address book of
   numbers the team has confirmed, and keeps a log of who was messaged, by
   whom and when, so two team members do not remind the same founder twice.

   Numbers come from, in order: a number the team saved here, the person's
   own profile (a mentor's Phone, a founder's WhatsApp field), and the phone
   number on their sign-in credential. None of them is ever shown outside the
   admin portal.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id as mkid } from './money/store.js';

const FILE = 'whatsapp_desk';
const FALLBACK = { contacts: {}, log: [] };
const LOG_CAP = 2000;

/**
 * A phone number as WhatsApp's click-to-chat wants it: digits only, with
 * the country code. A bare 10-digit Indian mobile gets +91, because that is
 * what every number typed into this product without one has been.
 */
export function normalise(raw) {
  let d = String(raw ?? '').replace(/[^0-9+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  d = d.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 && /^[6-9]/.test(d)) d = `91${d}`;
  return d.length >= 8 && d.length <= 15 ? d : '';
}

export function waLink(phone, text) {
  const n = normalise(phone);
  if (!n) return '';
  return `https://wa.me/${n}?text=${encodeURIComponent(String(text ?? ''))}`;
}

const key = (role, pid) => `${role === 'mentor' ? 'mentor' : 'founder'}:${String(pid ?? '')}`;

export async function contacts() {
  return (await readJson(FILE, FALLBACK)).contacts ?? {};
}

export async function saveContact(role, pid, phone, by = 'admin') {
  const n = phone ? normalise(phone) : '';
  if (phone && !n) {
    throw Object.assign(new Error('that is not a phone number WhatsApp can use — include the country code, e.g. +91 98765 43210'), { status: 400, code: 'bad_phone' });
  }
  return mutate(FILE, FALLBACK, (store) => {
    const c = { ...(store.contacts ?? {}) };
    if (n) c[key(role, pid)] = { phone: n, by: String(by).slice(0, 80), at: Date.now() };
    else delete c[key(role, pid)];
    return { value: { ...store, contacts: c }, out: c[key(role, pid)] ?? null };
  });
}

export async function record({ bookingId, role, personId, name, phone, message, by }) {
  const entry = {
    id: mkid('wa'),
    at: Date.now(),
    bookingId: String(bookingId ?? '').slice(0, 80),
    role: role === 'mentor' ? 'mentor' : 'founder',
    personId: String(personId ?? '').slice(0, 80),
    name: String(name ?? '').slice(0, 120),
    phone: normalise(phone),
    message: String(message ?? '').slice(0, 2000),
    by: String(by ?? 'admin').slice(0, 80),
  };
  await mutate(FILE, FALLBACK, (store) => {
    const log = [entry, ...(store.log ?? [])].slice(0, LOG_CAP);
    return { value: { ...store, log }, out: entry };
  });
  return entry;
}

export async function log({ limit = 300 } = {}) {
  return ((await readJson(FILE, FALLBACK)).log ?? []).slice(0, limit);
}

/** The number to use, and where it came from, so the desk can say so. */
export function pick(saved, profile, cred) {
  if (saved?.phone) return { phone: saved.phone, source: 'saved' };
  const p = normalise(profile);
  if (p) return { phone: p, source: 'profile' };
  const c = normalise(cred);
  if (c) return { phone: c, source: 'sign-in' };
  return { phone: '', source: '' };
}
