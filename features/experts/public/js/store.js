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
  const [s, threads] = await Promise.all([
    api.state(),
    loadThreads().catch(() => []),
  ]);
  Object.assign(state, s, { threads, ready: true, error: null });
  notify();
  return state;
}

export const mentorById = id => state.mentors.find(m => m.id === id) ?? null;
export const threadFor = id => state.threads.find(t => t.mentorId === id) ?? null;
export const threadById = id => state.threads.find(t => t.id === id) ?? null;
export const unreadCount = () => state.threads.reduce((n, t) => n + (t.unread ?? 0), 0);
export const liveBookings = () =>
  state.bookings.filter(b => b.status === 'pending' || b.status === 'confirmed');
