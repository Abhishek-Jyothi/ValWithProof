/* Client state. A plain object plus a subscribe/notify pair — the server is
   the source of truth, this is a render cache that gets refreshed after
   every mutation. */

import { api } from './api.js';
import { loadThreads } from './gateway.js';

const listeners = new Set();

export const state = {
  ready: false,
  account: null,
  mentors: [],
  bookings: [],
  threads: [],
  pitches: [],
  config: null,
  /* The founder's own Google Meet room — '' until they set one up.

     Kept here rather than fetched by the page that edits it, because two
     other places need the answer and neither of them is that page: the tab
     bar marks Session setup as unfinished, and a mentor cannot ring a founder
     who has no room. Loaded alongside the rest of the world and updated in
     place when it is saved, so nothing has to re-poll to stop nagging. */
  meetLink: '',
  /* ephemeral, not persisted */
  brief: null,
  matchResult: null,
  error: null
};

export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const notify = () => { for (const fn of listeners) fn(state); };

export function set(patch) {
  Object.assign(state, patch);
  notify();
}

/* Pull the whole world. Two requests rather than one, because messages moved
   to the gateway: this app's own `threads` collection is keyed on mentorId
   alone and was written when there was exactly one founder, so it cannot
   represent "my conversation with this mentor" at all. See gateway.js.

   The inbox is fetched alongside rather than in sequence, and a gateway that
   is not there resolves to [] instead of failing the whole boot — running
   this app standalone must not stop being possible because one panel needs a
   service that only exists behind the product. */
export async function refresh() {
  const [s, threads, meetLink] = await Promise.all([
    api.state(),
    loadThreads().catch(() => []),
    loadMeetLink(),
  ]);
  Object.assign(state, s, { threads, meetLink, ready: true, error: null });
  notify();
  return state;
}

/* The founder's room, off their own profile. Resolves to '' rather than
   throwing when the gateway is not there: this app still runs standalone, and
   a missing profile service must not stop the directory from loading. */
async function loadMeetLink() {
  try {
    const r = await fetch('/api/founder/profile', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) return '';
    return (await r.json())?.profile?.meetLink ?? '';
  } catch { return ''; }
}

/** Called by the session-setup page after a save, so the tab badge follows. */
export const setMeetLink = (v) => set({ meetLink: String(v ?? '') });

export const mentorById = id => state.mentors.find(m => m.id === id) ?? null;
export const threadFor = id => state.threads.find(t => t.mentorId === id) ?? null;
export const threadById = id => state.threads.find(t => t.id === id) ?? null;
export const unreadCount = () => state.threads.reduce((n, t) => n + (t.unread ?? 0), 0);
export const liveBookings = () =>
  state.bookings.filter(b => b.status === 'pending' || b.status === 'confirmed');
