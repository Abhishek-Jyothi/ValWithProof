/* ─────────────────────────────────────────────────────────────────────────
   Asking somebody to meet right now.

   ONE implementation, and that is the whole point of the file.

   There are two places a founder can start an instant meeting — the mentor's
   profile, and the "at their desk now" row on Browse — and they had two
   different implementations of it. The profile asked `POST /api/instant/request`:
   the handshake, with a payment, a three-minute clock, a card on the mentor's
   screen and a card on the founder's. Browse did something else entirely. It
   posted straight to `/api/meetings`, minted a room, opened it in a new tab,
   and left a toast behind.

   That second one is the behaviour `gateway/instant.js` was written to
   replace. Nobody agreed to anything: the founder walked into a room and sat
   there, the mentor got a notification they might see, and the founder had no
   ring, no clock, no cancel and no refund — because no request existed to
   refund. Two buttons that say the same words and do different things is the
   version of this bug that is hardest to see from inside the product, because
   whichever one you happen to press is the one that seems to work.

   So the flow lives here, once, and both screens call it. Everything it knows
   how to handle is a thing the gateway actually answers with:

     401  not signed in as a founder
     402  the mentor charges — the shell's sheet takes the money and we retry,
          exactly once, with the ticket in hand
     409  they cannot be rung (not at their desk, no room set up, already in
          a meeting with somebody else) — the gateway's own sentence
     503  no room could be created; nothing was charged, and saying so is the
          difference between a founder retrying and a founder wondering where
          their money went
     200 + replayed  these two are already in a meeting: go to it rather than
          waiting for an answer that arrived days ago
     201  it is ringing — put the outgoing card up

   ── what this does NOT do ────────────────────────────────────────────────

   It does not take the call down. bell.js owns the live stream and is what
   knows the answer arrived; this only puts the card up. Keeping it that way
   is what stops two modules both believing they own the layer.
   ───────────────────────────────────────────────────────────────────────── */

import { state } from './store.js';
import { toast } from './ui.js';
import { requestPayment } from './pay.js';
import * as callLayer from './ring.js';

const first = (name) => String(name || 'They').split(' ')[0];

/**
 * Ring a mentor, and show the founder the call.
 *
 * `mentor` is a directory record — id, name, sessionMins. `goal` is what the
 * founder wants to cover; the profile page collects one in a field, Browse
 * falls back to the brief, and either may be empty.
 *
 * Resolves to `{ ok, ringing, joined }` for a caller that wants to know, and
 * reports everything to the person itself, so a caller that does not want to
 * know can ignore it.
 */
export async function ringMentor(mentor, { goal = '' } = {}, retrying = false) {
  if (!mentor?.id) return { ok: false };
  const who = first(mentor.name);

  try {
    const res = await fetch('/api/instant/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        mentorId: mentor.id,
        sessionMins: mentor.sessionMins ?? 45,
        goal: goal || state.brief?.idea || '',
        founderCompany: state.account?.company ?? '',
      }),
    });

    /* ── the paywall ────────────────────────────────────────────────────
       The gateway answers 402 with a server-computed quote. The shell draws
       the sheet and takes the money; this request is then made again — once,
       which `retrying` enforces, because a payment sheet that can reopen
       itself on a loop is a way to charge somebody twice. */
    if (res.status === 402) {
      if (retrying) {
        toast('That session could not be started even though payment went through — support can see it.');
        return { ok: false };
      }
      const detail = await res.json().catch(() => null);
      const paid = detail ? await requestPayment(detail) : false;
      if (!paid) {
        toast(detail
          ? 'Nothing was charged, and nothing was requested.'
          : `${who} charges for sessions — open Experts inside ValWithProof to pay.`);
        return { ok: false };
      }
      return ringMentor(mentor, { goal }, true);
    }

    if (res.status === 401) {
      toast('Sign in as a founder to request a session.');
      return { ok: false };
    }

    const out = await res.json().catch(() => ({}));

    if (res.status === 409) {
      toast(out.detail || `${who} is not available right now.`);
      return { ok: false };
    }
    if (res.status === 503) {
      toast(out.detail || 'Could not start the meeting. Nothing was charged — try again in a moment.');
      return { ok: false };
    }
    if (!res.ok) throw new Error(out.error || `gateway answered ${res.status}`);

    /* Already in one. The URL is the one the gateway returned — this file
       does not build meeting URLs and must not start, because every
       founder–mentor pair has exactly one room and the server knows which. */
    if (out.replayed && out.meeting?.joinUrl) {
      toast(`You are already in a meeting with ${who}`);
      window.open(out.meeting.joinUrl, '_blank', 'noopener');
      return { ok: true, joined: true };
    }

    /* ── the caller's half of the ring ──────────────────────────────────
       A toast saying "waiting for them to accept" scrolls away in four
       seconds, and then a founder who has just paid is looking at an
       ordinary page with no evidence that anything is happening. They are on
       a call: give them the call. */
    const req = out?.request;
    if (req?.id) {
      callLayer.showOutgoing({ ...req, withName: mentor.name }, {
        onCancel: async (r) => {
          try {
            await fetch(`/api/instant/${encodeURIComponent(r.id)}/cancel`, {
              method: 'POST', credentials: 'same-origin',
            });
            toast('Cancelled — nothing was charged.');
          } catch {
            toast('Could not cancel that — it will time out on its own.');
          }
        },
        /* Three minutes with no answer. The gateway has already expired the
           request and released the money by the time anybody looks; this is
           the screen saying so rather than a card that sits there. */
        onExpire: () => toast(`${who} did not answer — nothing was charged.`),
      });
      return { ok: true, ringing: true };
    }

    toast(`Asked ${who} — waiting for them to accept`);
    return { ok: true };
  } catch (err) {
    toast(`Could not send the request: ${err.message}`);
    return { ok: false };
  }
}
