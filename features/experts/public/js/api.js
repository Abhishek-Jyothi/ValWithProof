/* Typed-ish fetch client. Every call returns parsed JSON or throws ApiError
   carrying the server's message, so views can surface something real. */

export class ApiError extends Error {
  constructor(status, message, detail, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    /* The whole body, kept. A 402 from the gateway carries a server-computed
       quote in it, and the payment sheet needs the quote rather than the
       sentence — an error that throws away everything except `message` is an
       error that can only ever be shown, never acted on. */
    this.body = body ?? null;
    this.payment = status === 402 && body?.error === 'payment_required' ? body : null;
  }
}

/* Where this app is mounted. Served at its own root on a laptop and under
   /f/experts/ behind the product gateway, and the difference has to come off
   the document rather than out of a constant — a hardcoded leading slash is
   what breaks an app the moment anything puts it behind a path.

   THE HASH AND QUERY COME OFF FIRST, and that is not a tidy-up.
   `document.baseURI` is the whole current URL, fragment included, so on a
   deep link like `/f/experts/#/mentor/abc` the trailing-segment strip left
   `…/f/experts/#/mentor` and every API call went to
   `…/f/experts/#/mentor/api/state`. The browser drops the fragment on the
   wire, so that request quietly fetched index.html, JSON.parse got a page of
   HTML, and the app booted with `state` empty and no error anywhere.

   It only stayed hidden because you normally land on `/f/experts/` and move
   between hash routes without a page load. Open a deep link cold — a
   bookmark, a shared profile URL, or the shell restoring a route — and the
   whole app came up blank. */
const MOUNT = document.baseURI.split('#')[0].split('?')[0].replace(/\/[^/]*$/, '');
const at = (path) => (path.startsWith('/') ? MOUNT + path : path);

async function request(method, path, body, { root = false } = {}) {
  let res;
  try {
    res = await fetch(root ? path : at(path), {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is it running?');
  }

  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { /* non-JSON error page */ } }

  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.detail, data);
  }
  return data;
}

const get = p => request('GET', p);
const post = (p, b) => request('POST', p, b);

/* ── the gateway's own routes ────────────────────────────────────────────
   Everything above is rooted at MOUNT, because it belongs to THIS app and
   this app may be served under /f/experts/. A handful of routes do not:
   they are the product gateway's, they live at the origin root, and putting
   MOUNT in front of one turns /api/founder/... into
   /f/experts/api/founder/... — which 404s, and 404s QUIETLY, because the
   proxy answers an unknown path under this mount with this app's index.html.
   The fetch succeeds, JSON.parse gets a page of HTML, and the call fails as
   something that looks nothing like a routing mistake.

   `rootPost` is the escape hatch, named so it is obvious at the call site
   which of the two servers is being addressed. */
const rootPost = (p, b) => request('POST', p, b, { root: true });
const patch = (p, b) => request('PATCH', p, b);
const del = p => request('DELETE', p);

export const api = {
  health: () => get('/api/health'),
  state: () => get('/api/state'),

  updateAccount: patch.bind(null, '/api/account'),

  mentors: () => get('/api/mentors'),
  mentor: id => get(`/api/mentors/${encodeURIComponent(id)}`),
  addMentor: m => post('/api/mentors', m),
  removeMentor: id => del(`/api/mentors/${encodeURIComponent(id)}`),

  analyze: brief => post('/api/analyze', brief),
  match: (brief, window, limit) => post('/api/match', { brief, window, limit }),

  bookings: () => get('/api/bookings'),
  book: payload => post('/api/bookings', payload),
  /* `confirm` used to be here, and the founder UI called it. It POSTs to this
     app's own confirm route — the mentor's decision — which meant a founder
     could accept their own booking and open the Meet room without the mentor
     ever seeing it. The gateway now refuses that path for anyone who is not
     an administrator, so the call would fail anyway; it is removed rather
     than left to fail, because a client method for a thing you are not
     allowed to do is an invitation to try.

     Accepting belongs to the mentor, at /api/mentor/bookings/:id/confirm.
     `acceptProposed` below is the one booking decision a founder does make,
     and it goes through the gateway with their session on it. */
  acceptProposed: id => rootPost(`/api/founder/bookings/${encodeURIComponent(id)}/accept-proposal`, {}),
  /* The other answer to a proposed time, and the one with money in it. A
     founder who cannot make the hour their mentor countered with was, until
     this existed, stuck: the booking sat in `rescheduled` forever, the slot
     stayed off the mentor's calendar, and the only way to get the payment
     back was to ask a person. The gateway refunds it in full — nobody ever
     agreed to a meeting, so nothing about this is a late cancellation. */
  rejectProposed: (id, reason) => rootPost(`/api/founder/bookings/${encodeURIComponent(id)}/reject-proposal`, { reason: reason ?? '' }),
  /* Taking back a request nobody has answered yet. It used to call this
     app's own /api/bookings/:id/cancel, which the gateway refuses for a
     founder — accepting, completing and declining are the mentor's, and the
     proxy cannot tell "I am taking my request back" apart from "I am
     declining this booking" by the URL. So the founder's Withdraw button
     answered 403 and a founder who had paid could not get out of a request
     the mentor had not looked at. Its own door, on the gateway, with their
     session on it and the refund attached. */
  withdraw: (id, reason) => rootPost(`/api/founder/bookings/${encodeURIComponent(id)}/withdraw`, { reason: reason ?? '' }),
  complete: id => post(`/api/bookings/${id}/complete`),
  cancel: id => post(`/api/bookings/${id}/cancel`),
  rate: (id, r) => post(`/api/bookings/${id}/rate`, r),

  threads: () => get('/api/threads'),
  sendMessage: (mentorId, text) => post(`/api/threads/${mentorId}/messages`, { text }),
  markRead: mentorId => post(`/api/threads/${mentorId}/read`),

  pitches: () => get('/api/pitches'),
  addPitch: p => post('/api/pitches', p),

  /* `escalate` lived here. It POSTed to this app's own /api/tickets, which
     nothing read — no queue, no console, no reply path. Support tickets are
     the gateway's now (gateway/support.js), for the same reason the message
     threads are: the admin console is a document served by the gateway and
     cannot see this app's private store. js/support.js calls it directly. */
};
