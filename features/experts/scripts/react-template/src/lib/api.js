/* Fetch client. Mirrors the node:http routes one-for-one. */

export class ApiError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is it running?');
  }
  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { /* not JSON */ } }
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.detail);
  return data;
}

const get = p => request('GET', p);
const post = (p, b) => request('POST', p, b);

export const api = {
  state: () => get('/api/state'),
  mentor: id => get(`/api/mentors/${encodeURIComponent(id)}`),
  match: (brief, window, limit) => post('/api/match', { brief, window, limit }),
  book: payload => post('/api/bookings', payload),
  confirm: (id, slot) => post(`/api/bookings/${id}/confirm`, { slot }),
  complete: id => post(`/api/bookings/${id}/complete`),
  cancel: id => post(`/api/bookings/${id}/cancel`),
  rate: (id, r) => post(`/api/bookings/${id}/rate`, r),
  sendMessage: (mentorId, text) => post(`/api/threads/${mentorId}/messages`, { text }),
  markRead: mentorId => post(`/api/threads/${mentorId}/read`),
  purchase: packId => post('/api/wallet/purchase', { packId }),
  addPitch: p => post('/api/pitches', p),
  escalate: transcript => post('/api/tickets', { transcript })
};
