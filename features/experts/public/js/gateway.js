/* ─────────────────────────────────────────────────────────────────────────
   The founder's inbox, as served by the product gateway.

   This app used to keep its own `threads` collection, and it could not be
   made to work once founders became real accounts. Two reasons:

     • Its rows are keyed on mentorId alone — written when there was exactly
       one founder — so every founder read and wrote the same conversation.
     • The mentor console is a document served by the gateway and cannot see
       this app's private store, so the person who needed to reply had no way
       to.

   Both are fixed by the gateway owning the thread. This module is the client
   for that API; the rest of the app is unchanged except that `state.threads`
   is now filled from here.

   ── the two ways this app runs ────────────────────────────────────────────

   Framed inside the product, this document is served from the gateway's own
   origin under /f/experts/, so the gateway's routes are one absolute path
   away. Opened standalone on its own port there is no gateway, no founder
   session, and therefore no inbox — which is honest rather than broken: the
   conversation belongs to an account, and standalone there is no account.

   `available` records which of the two we are in. It is decided by the first
   call rather than by sniffing the URL, because the question that actually
   matters is "did the gateway answer", and only asking answers it.
   ───────────────────────────────────────────────────────────────────────── */

let available = null;          // null = not asked yet, then true/false

/** Whether the gateway inbox answered when we last asked. */
export const inboxAvailable = () => available;

async function call(method, path, body) {
  /* Rooted at the ORIGIN, deliberately — not at this app's mount point. The
     gateway's routes are not this app's routes, and `api.js`'s MOUNT prefix
     would turn /api/threads into /f/experts/api/threads, which is the old
     single-tenant store this module exists to stop using. */
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: method === 'GET' ? 'no-store' : 'default',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    available = false;
    throw new Error('Cannot reach the messaging service.');
  }

  /* 404 means we are not behind the gateway at all. 401 means we are, but
     nobody is signed in — a different thing, and not a reason to decide the
     inbox does not exist. */
  if (res.status === 404 && method === 'GET') { available = false; return null; }
  if (res.status === 401) { available = false; return null; }
  available = true;

  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { /* not JSON */ } }
  if (!res.ok) {
    const err = new Error(data?.detail || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.body = data;
    /* A paid mentor's inbox. The body carries the same server-computed quote
       the booking paywall answers with, and the caller hands it to the
       shell's payment sheet — so meeting somebody and messaging them cost the
       same thing and are bought in the same place. */
    if (res.status === 402 && data?.error === 'payment_required') err.payment = data;
    throw err;
  }
  return data;
}

/**
 * Every conversation this founder is in.
 *
 * Returns [] rather than throwing when there is no gateway, so `refresh()`
 * does not have to special-case a deployment shape. An empty inbox and an
 * absent inbox look the same to the caller on purpose; `inboxAvailable()`
 * tells the view which it is, and only the view needs to care.
 */
export async function loadThreads() {
  const d = await call('GET', '/api/threads');
  return d?.threads ?? [];
}

export async function openThread(mentorId) {
  const d = await call('POST', '/api/threads', { mentorId });
  return d?.thread ?? null;
}

/** Say something, with or without attachments.
 *
 *  `files` are references the caller has already uploaded through
 *  POST /api/files — only the ids travel here. The server re-reads name, type
 *  and size from its own index rather than trusting this body, so a client
 *  cannot show one filename beside somebody else's bytes. */
export async function sendMessage(threadId, text, files) {
  const d = await call('POST', `/api/threads/${encodeURIComponent(threadId)}/messages`, {
    text,
    files: (files ?? []).map(f => ({ id: f.id })),
  });
  return d?.thread ?? null;
}

export async function markRead(threadId) {
  try { await call('POST', `/api/threads/${encodeURIComponent(threadId)}/read`); } catch { /* a read receipt is not worth an error */ }
}

/**
 * Live updates over the gateway's SSE stream, with the caller's callback
 * fired on anything that touches a thread.
 *
 * Returns a close function. Never throws: a browser or a deploy without
 * EventSource falls back to whatever polling the caller already does, which
 * is the right degradation for a feature whose failure mode is "you find out
 * a few seconds later".
 */
export function subscribeLive(onChange) {
  let es = null;
  try {
    es = new EventSource('/api/live');
    es.addEventListener('thread-message', onChange);
    es.addEventListener('thread-open', onChange);
  } catch { /* polling covers it */ }
  return () => { try { es && es.close(); } catch { /* already gone */ } };
}
