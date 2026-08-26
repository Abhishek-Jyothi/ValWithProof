/* ─────────────────────────────────────────────────────────────────────────
   The founder's side of the paywall.

   This app is a framed document. The sheet that takes the payment is drawn by
   the product shell over the whole window, because a modal drawn in here
   would be a modal inside a rectangle inside a product, and because the same
   sheet has to serve two other doors that are not in this app at all.

   So this module is a wire, not a UI: it hands the shell the refusal the
   gateway just gave us, waits for the shell to say what happened, and lets
   the caller retry. Everything about prices, orders and providers is on the
   other side of it.

   ── standalone ───────────────────────────────────────────────────────────

   Opened on its own port there is no shell, no founder account and nothing to
   charge — `requestPayment` resolves false and the caller falls back to
   telling the founder where the product is. That is the same shape every
   other gateway-dependent feature in this app takes, and for the same reason:
   running standalone must keep working, minus the things that need an
   account.
   ───────────────────────────────────────────────────────────────────────── */

/** Are we inside the product shell, where a payment sheet exists? */
export const canPay = () => window.parent && window.parent !== window;

/**
 * Show the shell's payment sheet for a 402 body, and resolve when it closes.
 *
 * Resolves true when the session was paid for and the caller should retry
 * whatever it was doing, false when the founder walked away or there is no
 * shell to ask.
 */
export function requestPayment(detail) {
  if (!detail || !canPay()) return Promise.resolve(false);

  return new Promise((resolve) => {
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      resolve(ok);
    };

    function onMessage(e) {
      /* Same origin only — every feature is proxied through the gateway's
         origin, so anything else is not the shell. */
      if (e.origin !== window.location.origin) return;
      const msg = e.data;
      if (!msg || msg.type !== 'vwp:payment-settled') return;
      /* Two sheets cannot be open at once, but a stale reply from a previous
         one can still arrive. Match on who it was about. */
      if (detail.mentorId && msg.mentorId && msg.mentorId !== detail.mentorId) return;
      finish(Boolean(msg.ok));
    }

    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'vwp:payment-required', detail }, window.location.origin);
  });
}

/**
 * Run something that might be refused for payment, paying if it is.
 *
 * `attempt` is called, and called again exactly once if the first call throws
 * a 402 and the founder pays. One retry, never a loop: a second 402 after a
 * successful payment is a bug on the server and retrying forever would hide
 * it behind an infinite spinner.
 */
export async function withPayment(attempt, { onPaid } = {}) {
  try {
    return await attempt();
  } catch (err) {
    const detail = err?.payment ?? (err?.status === 402 ? err.body : null);
    if (!detail) throw err;
    const paid = await requestPayment(detail);
    if (!paid) return { cancelled: true };
    if (onPaid) await onPaid();
    return attempt();
  }
}
