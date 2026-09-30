/* ═══════════════════════════════════════════════════════════════════════════
   ValWithProof — the payment sheet.

   The gateway has answered 402 with a server-computed quote since the money
   layer was written. Nothing showed it. A founder pressing "Request instant
   meeting" on a mentor who charges got a toast reading "Payment cancelled —
   nothing was requested", which was true and useless: nothing had been
   cancelled, because nothing had ever been offered. This is the offer.

   ── where it lives, and why here ─────────────────────────────────────────

   In the shell, not in Experts. There are three doors onto the same paywall —
   booking a slot, starting an instant meeting, opening the conversation — and
   two of them are inside a framed document on another port. Putting the sheet
   in the frame means writing it twice and getting a modal inside a rectangle
   inside the product. Putting it here means one sheet, drawn over the whole
   window, and the frame's only job is to say "I was refused, here is the
   refusal".

   ── the protocol ─────────────────────────────────────────────────────────

   frame → shell   { type: 'vwp:payment-required', detail: <the 402 body> }
   shell → frame   { type: 'vwp:payment-settled', ok, mentorId, unlocks }

   The frame does not retry by itself and the shell does not know what the
   frame was doing. The frame decides what "settled" means for the request it
   was making, which is the only place that knows.

   ── what is trusted ──────────────────────────────────────────────────────

   No amount is read from the message. The 402's quote is used for DISPLAY,
   and the order is created by POST /api/expert/book from the mentor id alone
   — the server re-quotes and charges its own number. A tampered postMessage
   can therefore change what this sheet says, and cannot change what anybody
   is charged. Only same-origin messages are accepted anyway.
   ═══════════════════════════════════════════════════════════════════════════ */

const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';

let sheet = null;      // the open scrim, or null
let busy = false;

/* ── helpers ─────────────────────────────────────────────────────────────── */

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const initials = (name) => String(name ?? 'M')
  .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'M';

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    cache: method === 'GET' ? 'no-store' : 'default',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { /* not JSON */ } }
  if (!res.ok) {
    const err = new Error(data?.detail || data?.error || `The server answered ${res.status}.`);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data ?? {};
}

const postJson = (path, body) => call('POST', path, body ?? {});
const getJson = (path) => call('GET', path);

/* One key per unpaid attempt, remembered across an abandoned sheet.
   Closing the sheet halfway and opening it again resumes the SAME draft
   booking and the same provider order rather than leaving a trail of
   half-finished rows — and a successful payment clears it, so the next
   session with the same mentor is a new purchase rather than a replay of
   the old one. */
function idempotencyKey(mentorId) {
  const k = `vwp.pay.${mentorId}`;
  try {
    const held = sessionStorage.getItem(k);
    if (held) return held;
    const fresh = `pay-${mentorId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(k, fresh);
    return fresh;
  } catch {
    /* Storage closed. A fresh key every time still works — it just means an
       abandoned attempt leaves a draft behind. */
    return `pay-${mentorId}-${Date.now().toString(36)}`;
  }
}

function clearKey(mentorId) {
  try { sessionStorage.removeItem(`vwp.pay.${mentorId}`); } catch { /* nothing to clear */ }
}

/**
 * Who the shell thinks is signed in, for Checkout's prefill.
 *
 * Read from the same `vwp.session` marker shell.js paints the account button
 * from — one source, so the name on the receipt and the name on the disc in
 * the corner cannot disagree.
 *
 * Every field is optional and Checkout ignores the ones that are missing, so
 * a marker that is absent or stale costs a founder one field of typing and
 * nothing else. Deliberately NOT used for anything but display: the payer's
 * identity as far as this product is concerned is the session cookie the
 * server reads, never this.
 */
function whoIsPaying() {
  let s = null;
  try { s = JSON.parse(sessionStorage.getItem('vwp.session') ?? 'null'); }
  catch { /* storage closed, or somebody else's JSON in there */ }
  if (!s || typeof s !== 'object') return {};

  const out = {};
  if (typeof s.name === 'string' && s.name.trim()) out.name = s.name.trim().slice(0, 100);
  if (typeof s.email === 'string' && s.email.includes('@')) out.email = s.email.trim().slice(0, 120);
  if (typeof s.phone === 'string' && /\d{6,}/.test(s.phone)) out.contact = s.phone.trim().slice(0, 20);
  return out;
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = CHECKOUT_JS;
    s.onload = () => resolve(Boolean(window.Razorpay));
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

/* ── what a payment buys, in words ───────────────────────────────────────── */

function whatYouGet(detail) {
  const mins = detail?.quote?.sessionMins ?? 45;
  const first = {
    chat: 'A direct conversation with them — ask before you book, follow up after',
    instant: `A room with them right now — ${mins} minutes on video`,
    session: `${mins} minutes with them on video, at a time you both pick`,
  }[detail?.unlocks ?? 'session'];

  return [
    first,
    /* Said on every one of the three, because the point of charging once is
       that the founder stops having to work out what is included. */
    detail?.unlocks === 'chat'
      ? `A ${mins}-minute video session with them, booked whenever suits you`
      : 'Direct messages with them, before and after — no extra charge',
    'They read your brief before you meet',
    /* The promise that costs the platform money, and therefore the one worth
       making out loud: a mentor who does not turn up is not a support ticket,
       it is an automatic full refund. */
    'If your mentor does not attend, you are refunded in full — platform fee included',
    'Cancel before it starts and you are refunded',
  ];
}

/* ── the sheet ───────────────────────────────────────────────────────────── */

function close() {
  if (!sheet) return;
  sheet.remove();
  sheet = null;
  busy = false;
  document.removeEventListener('keydown', onKey);
}

function onKey(e) {
  if (e.key === 'Escape' && !busy) close();
}

/**
 * Show the sheet for a 402 body.
 *
 * `onSettled` is called with true when the payment went through, false when
 * the founder walked away. Everything the caller wants to do afterwards it
 * does itself — this sheet takes money and says so, and knows nothing about
 * bookings, rooms or inboxes.
 */
export function openPaymentSheet(detail, onSettled = () => {}) {
  close();

  /* A sheet with no mentor has nothing to sell — it could only fail at
     "unknown mentor" after the founder had ticked the terms. Settle it as
     not paid, straight away. */
  if (!detail?.mentorId) {
    onSettled(false);
    return;
  }

  const q = detail?.quote ?? {};
  const mentorId = String(detail?.mentorId ?? '');
  const mentorName = q.mentorName || 'this mentor';
  const unlocks = detail?.unlocks ?? (detail?.instant ? 'instant' : 'session');

  const title = {
    chat: 'Message ' + mentorName.split(' ')[0],
    instant: 'Start now with ' + mentorName.split(' ')[0],
    session: 'Book ' + mentorName.split(' ')[0],
  }[unlocks];

  sheet = document.createElement('div');
  sheet.className = 'pay-scrim';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);

  sheet.innerHTML = `
    <div class="pay-sheet">
      <div class="pay-head">
        <button class="pay-x" type="button" aria-label="Close">✕</button>
        <span class="pay-eyebrow">◆ Expert session</span>
        <h2>${esc(title)}</h2>
        <p>${esc(detail?.detail || 'This mentor sets their own price.')}</p>
      </div>

      <div class="pay-who">
        <span class="pay-av" aria-hidden="true">${esc(initials(mentorName))}</span>
        <div>
          <span class="pay-who-name">${esc(mentorName)}</span>
          <span class="pay-who-sub">${esc(q.sessionMins ?? 45)} minutes · UPI, credit card, debit card or net banking</span>
        </div>
      </div>

      <!-- The rows come from the server, already worded for the fee model in
           force. Laying them out here would mean this file deciding whether
           the platform fee is part of the price or on top of it, and getting
           that wrong is a number on a payment sheet that is not what gets
           charged. The fallback below is for a 402 body from an older build. -->
      <div class="pay-lines">
        ${Array.isArray(q.lines) && q.lines.length
    ? q.lines.map((l) => `<div class="pay-line${l.total ? ' total' : ''}"${l.muted ? ' style="opacity:.72"' : ''}>`
        + `<span>${esc(l.label)}</span><b>${esc(l.value)}</b></div>`).join('')
    : `<div class="pay-line"><span>Expert fee</span><b>${esc(q.display?.expertFee ?? '—')}</b></div>
           <div class="pay-line"><span>Platform service fee</span><b>${esc(q.display?.platformFee ?? '—')}</b></div>
           <div class="pay-line total"><span>Total</span><b>${esc(q.display?.total ?? '—')}</b></div>`}
      </div>
      <p class="pay-fine">${esc(q.display?.feeNote
    || 'You pay ValWithProof, never the mentor directly. Your mentor is paid after the meeting has taken place; if they do not attend, you get all of it back.')}</p>

      <div class="pay-gets">
        <h3>What this pays for</h3>
        <ul>${whatYouGet(detail).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>

      <!-- The terms. Filled in by loadTerms() and hidden until it answers, so
           a slow fetch does not leave an empty bordered box on the sheet. -->
      <div class="pay-terms" hidden></div>

      <div class="pay-slot"></div>

      <div class="pay-foot">
        <button class="pay-btn" type="button" data-act="cancel">Not now</button>
        <button class="pay-btn primary" type="button" data-act="pay">
          Pay Now · ${esc(q.display?.total ?? '')}
        </button>
      </div>
    </div>`;

  const slot = sheet.querySelector('.pay-slot');
  const payBtn = sheet.querySelector('[data-act="pay"]');
  const cancelBtn = sheet.querySelector('[data-act="cancel"]');
  const payLabel = `Pay Now · ${q.display?.total ?? ''}`;

  const notice = (kind, head, body) => {
    slot.innerHTML = `<div class="pay-note ${kind}"><b>${esc(head)}</b>${esc(body)}</div>`;
  };

  const walkAway = () => { if (busy) return; close(); onSettled(false); };
  cancelBtn.addEventListener('click', walkAway);
  sheet.querySelector('.pay-x').addEventListener('click', walkAway);
  sheet.addEventListener('mousedown', (e) => { if (e.target === sheet) walkAway(); });
  document.addEventListener('keydown', onKey);

  const ctx = {
    mentorId, mentorName, unlocks, q, slot, payBtn, cancelBtn, payLabel, notice, onSettled,
    /* Set when the sheet was opened to finish an existing booking rather than
       to start a new one. `pay()` branches on it, and on nothing else. */
    bookingId: detail?.bookingId ?? null,
    terms: sheet.querySelector('.pay-terms'),
    /* The version the founder is looking at. Sent with the acceptance so the
       server can refuse it if the document changed underneath them. */
    termsVersion: null,
  };
  payBtn.addEventListener('click', () => pay(ctx));

  document.body.appendChild(sheet);
  payBtn.focus();

  /* Pay Now is held until the terms have loaded and been ticked. Disabled
     from the first paint rather than after the fetch returns, because a
     button that is live for four hundred milliseconds and then dies is worse
     than one that was never live: somebody will have clicked it. */
  payBtn.disabled = true;
  loadTerms(ctx);

  /* A booking that was already mid-payment when the sheet opened. Say so
     before anything is pressed: offering "Pay Now" for a UPI collect the
     founder approved thirty seconds ago is how a person pays twice. */
  if (detail?.awaiting) {
    notice('wait', 'This payment is already going through',
      detail.pendingReason || 'Your bank has not confirmed it yet. Checking…');
    payBtn.innerHTML = '<span class="pay-spin"></span>Checking…';
    watchPending(ctx);
  }

  return sheet;
}

/* ── the terms ───────────────────────────────────────────────────────────
   Read before paying, and ticked before Pay Now works.

   Three decisions worth stating, because each of them is the difference
   between a consent screen and a consent-shaped screen:

     THE TEXT IS ON THE SHEET, not behind a link. Terms a person has to
     navigate away to read are terms nobody reads, and clause 1 — 50% of the
     money back on a cancellation, not 100% — is exactly the one somebody
     will be surprised by later. It is scrollable rather than collapsed, so
     the shape of it is visible even before it is read.

     THE CHECKBOX IS THE ONLY WAY TO ENABLE PAY NOW. Not a "by paying you
     agree" line under the button — that is a notice, and a notice is not
     agreement.

     AND IT IS NOT THE CONTROL. The server refuses to create an order for a
     founder who has no acceptance on file (428), so this checkbox is the
     courteous half of a rule that is enforced somewhere a browser cannot
     reach. If the fetch here fails entirely, the founder can still press
     Pay Now — and the server will still stop them, and the sheet will show
     the terms then. Failing open in the UI and closed on the server is the
     right way round.
   ─────────────────────────────────────────────────────────────────────── */

async function loadTerms(ctx) {
  const { terms: box, payBtn, payLabel } = ctx;
  if (!box) { payBtn.disabled = false; return; }

  let data;
  try {
    data = await getJson('/api/terms?role=founder');
  } catch {
    /* No terms endpoint on this deployment, or offline. Let the button work;
       the server is the thing that actually enforces this. */
    payBtn.disabled = false;
    return;
  }

  const doc = data?.terms;
  if (!doc) { payBtn.disabled = false; return; }
  ctx.termsVersion = doc.version;

  /* Already agreed to this exact version. Say so — quietly, and without a
     checkbox to tick a second time — and open the button. */
  if (data.accepted) {
    box.hidden = false;
    box.innerHTML = `
      <details class="pay-terms-box">
        <summary>
          <span class="pay-terms-ok" aria-hidden="true">✓</span>
          You have accepted the ${esc(doc.title)}
          <span class="pay-terms-ver">v${esc(doc.version)}</span>
        </summary>
        ${clausesHtml(doc)}
      </details>`;
    payBtn.disabled = false;
    payBtn.innerHTML = payLabel;
    return;
  }

  box.hidden = false;
  box.innerHTML = `
    <div class="pay-terms-box open">
      <h3>${esc(doc.title)}</h3>
      <p class="pay-terms-lede">${esc(doc.lede)}</p>
      <div class="pay-terms-scroll" tabindex="0">${clausesHtml(doc, { bare: true })}</div>
      <label class="pay-terms-agree">
        <input type="checkbox" data-act="agree">
        <span>I have read and agree to the ${esc(doc.title)}, including the
          <b>50% cancellation refund</b> in clause 1.</span>
      </label>
    </div>`;

  const tick = box.querySelector('[data-act="agree"]');
  tick.addEventListener('change', () => {
    payBtn.disabled = !tick.checked;
    ctx.agreed = tick.checked;
    if (tick.checked) payBtn.innerHTML = payLabel;
  });
}

function clausesHtml(doc, { bare = false } = {}) {
  const list = doc.clauses.map((c, i) => `
    <li>
      <b>${i + 1}. ${esc(c.heading)}:</b> ${esc(c.body)}
    </li>`).join('');
  return bare
    ? `<ol class="pay-terms-list">${list}</ol>`
    : `<div class="pay-terms-body"><p class="pay-terms-lede">${esc(doc.lede)}</p>
         <ol class="pay-terms-list">${list}</ol></div>`;
}

/**
 * Record the acceptance, and only then let the payment start.
 *
 * Called from `pay()` before the order is created, so the server has the
 * acceptance on file by the time it checks for one. Returns true when it is
 * safe to go on.
 */
async function recordAcceptance(ctx) {
  if (!ctx.termsVersion) return true;         // no terms on this deployment
  try {
    await postJson('/api/terms/accept', { version: ctx.termsVersion });
    return true;
  } catch (err) {
    if (err.status === 409) {
      /* The terms changed while this sheet was open. Show the new ones
         rather than binding them to something they have not seen. */
      ctx.notice('bad', 'These terms were just updated', 'Please read the new version below before paying.');
      ctx.terms.hidden = true;
      ctx.termsVersion = null;
      ctx.payBtn.disabled = true;
      await loadTerms(ctx);
      return false;
    }
    ctx.notice('bad', 'Could not record your agreement', err.message);
    return false;
  }
}

/* ── taking the money ────────────────────────────────────────────────────── */

async function pay(ctx) {
  const { mentorId, q, payBtn, cancelBtn, notice, payLabel } = ctx;
  if (busy) return;
  busy = true;
  payBtn.disabled = true;
  cancelBtn.disabled = true;
  payBtn.innerHTML = '<span class="pay-spin"></span>Creating your order…';

  try {
    /* Agreement first, order second. The other order — create the order,
       then record the agreement — leaves a live Razorpay order attached to a
       booking made under terms nobody accepted, if the second call fails. */
    if (!(await recordAcceptance(ctx))) {
      busy = false;
      cancelBtn.disabled = false;
      payBtn.innerHTML = payLabel;
      return;
    }

    /* Two ways in, one shape out.

       Resuming an existing booking asks that booking for its order, which
       gives back the SAME order id every time. Starting fresh asks the
       server to quote the mentor and create one. Neither body carries an
       amount — the server re-quotes from the mentor record and charges its
       own number, so there is nothing here that a tampered request could
       make cheaper. */
    const out = ctx.bookingId
      ? await postJson(`/api/expert/${encodeURIComponent(ctx.bookingId)}/pay`, {})
      : await postJson('/api/expert/book', {
        mentorId,
        sessionMins: q.sessionMins,
        source: 'experts',
        topic: ctx.unlocks === 'chat' ? 'Conversation' : 'Session',
        idempotencyKey: idempotencyKey(mentorId),
      });

    /* Already settled — a free mentor, or a booking paid for in another tab
       while this sheet was open. Nothing to charge. */
    if (!out.payment) {
      clearKey(mentorId);
      return done(ctx, out.booking);
    }

    /* Remember which booking this sheet is now about, so a retry after a
       failure resumes it rather than opening a second one. */
    ctx.bookingId = out.payment.bookingId ?? out.booking?.id ?? ctx.bookingId;

    /* The server already knows a payment is in flight for this order. Do not
       open Checkout on top of it. */
    if (out.payment.awaiting) {
      notice('wait', 'This payment is already going through',
        out.payment.pendingReason || 'Your bank has not confirmed it yet. Checking…');
      payBtn.innerHTML = '<span class="pay-spin"></span>Checking…';
      return watchPending(ctx);
    }

    const live = out.provider?.mode === 'live' && !out.payment.simulated;

    if (!live) {
      notice('sim', 'Simulated payment',
        'No payment keys are configured on this deployment, so this completes the '
        + 'booking without moving money. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to take real payments.');
      payBtn.innerHTML = '<span class="pay-spin"></span>Confirming…';
      await postJson('/api/payments/confirm', { orderId: out.payment.orderId });
      clearKey(mentorId);
      return done(ctx, out.booking);
    }

    const ready = await loadCheckout();
    if (!ready) {
      throw new Error('Could not load the payment window. Check your connection and try again — nothing has been charged.');
    }

    payBtn.innerHTML = 'Complete the payment…';

    /* What Checkout hands back, resolved out of the promise so the code after
       it can tell "captured" from "your bank is thinking about it". */
    const settlement = await new Promise((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: out.provider?.keyId,
        order_id: out.payment.orderId,
        amount: out.payment.amountPaise,
        currency: 'INR',
        name: 'ValWithProof',
        description: `Session with ${q.mentorName ?? 'your mentor'}`,
        /* UPI, cards, netbanking, wallets — the full set Razorpay offers on
           the account, in the order Indian founders actually reach for.
           Stated rather than left to the default so the first thing on the
           screen is a UPI field and not a card form. */
        config: {
          display: {
            blocks: {
              upi: { name: 'Pay by UPI', instruments: [{ method: 'upi' }] },
              /* One block, because Razorpay's `card` method is credit AND
                 debit — there is no separate instrument for the two and
                 naming one would hide the other. The label says both. */
              cards: { name: 'Credit or debit card', instruments: [{ method: 'card' }] },
              netbanking: { name: 'Net banking', instruments: [{ method: 'netbanking' }] },
              other: { name: 'Wallets', instruments: [{ method: 'wallet' }] },
            },
            sequence: ['block.upi', 'block.cards', 'block.netbanking', 'block.other'],
            preferences: { show_default_blocks: true },
          },
        },
        /* Prefilled from what the product already knows, because a founder
           retyping their own email into a payment form is a step that exists
           for no reason and a place for a typo to land on a receipt. */
        prefill: whoIsPaying(),
        notes: { bookingId: ctx.bookingId ?? '' },
        retry: { enabled: false },        // this sheet owns the retry, not Checkout
        handler: async (r) => {
          try {
            /* The server verifies this with Razorpay before believing it.
               A 202 back means "accepted, not captured yet" — which is the
               normal answer for a UPI collect and is not a failure. */
            const conf = await postJson('/api/payments/confirm', {
              orderId: r.razorpay_order_id,
              paymentId: r.razorpay_payment_id,
              signature: r.razorpay_signature,
            });
            resolve(conf);
          } catch (err) { reject(err); }
        },
        modal: {
          escape: false,
          ondismiss: () => reject(Object.assign(new Error('walked away'), { walkedAway: true })),
        },
        theme: { color: '#000000' },
      });

      rzp.on('payment.failed', (e) => reject(Object.assign(
        new Error(e?.error?.description || 'The payment was declined. Nothing has been charged.'),
        { declined: true, reason: e?.error?.reason ?? null },
      )));
      rzp.open();
    });

    /* Captured. */
    if (settlement?.paymentStatus === 'paid' || settlement?.ok === true && !settlement?.pending) {
      clearKey(mentorId);
      return done(ctx, out.booking);
    }

    /* Authorised, or waiting on a UPI approval. Not paid, not failed. */
    if (settlement?.pending || settlement?.paymentStatus === 'payment_pending') {
      notice('wait', 'Almost there',
        settlement.detail || 'Your bank has not confirmed the payment yet. This usually takes a few seconds.');
      payBtn.innerHTML = '<span class="pay-spin"></span>Confirming…';
      return watchPending(ctx);
    }

    /* The server verified and did not like the answer. */
    throw new Error(settlement?.detail || settlement?.reason || 'The payment could not be confirmed.');
  } catch (err) {
    busy = false;
    payBtn.disabled = false;
    cancelBtn.disabled = false;

    /* ── walked away ───────────────────────────────────────────────────
       Not an error, and not a cancellation either. The order is still open
       and the idempotency key is still held, so pressing Pay Now again
       resumes THIS attempt rather than starting a second one that could be
       paid for separately. */
    if (err.walkedAway) {
      payBtn.innerHTML = payLabel;
      offerDiscard(ctx);
      notice('sim', 'Payment window closed',
        'Nothing has been charged. Your booking is still here — press Pay Now to finish it, or discard it below.');
      return;
    }

    /* ── declined ──────────────────────────────────────────────────────
       The bank said no. Explicitly says nothing was charged, because the
       thing a person most wants to know at this moment is whether their
       money has gone. */
    if (err.declined) {
      payBtn.innerHTML = 'Try another method';
      offerDiscard(ctx);
      notice('bad', 'That payment was declined', `${err.message} You have not been charged — try a different card or UPI app.`);
      return;
    }

    payBtn.innerHTML = 'Try again';

    if (err.status === 401) {
      notice('bad', 'Sign in first', 'Booking a paid session needs a founder account. Sign in and try again.');
      return;
    }
    /* The server's terms gate. Reached when the acceptance did not stick, or
       when this sheet's terms panel failed to load and the founder pressed
       Pay Now anyway — which is exactly the case the server-side check
       exists for. Show them, and hold the button until they are ticked. */
    if (err.status === 428 || err.body?.error === 'terms_not_accepted') {
      payBtn.disabled = true;
      payBtn.innerHTML = payLabel;
      notice('bad', 'One step first', 'Please read and accept the Founder Terms & Conditions below.');
      ctx.termsVersion = null;
      await loadTerms(ctx);
      ctx.terms?.querySelector('.pay-terms-scroll')?.focus();
      return;
    }
    if (err.status === 409 && err.body?.error === 'payment_closed') {
      payBtn.disabled = true;
      notice('bad', 'This attempt was closed', 'Book the session again from the mentor’s profile to pay for it.');
      return;
    }
    /* Anything from here down happened between the browser and this product's
       own server, so the money may or may not have moved. Never claim it did
       not: offer to check instead. */
    offerCheck(ctx);
    notice('bad', 'That did not go through', `${err.message} If money left your account, press “Check payment status” — nothing is charged twice.`);
  }
}

/* ── waiting for a payment that has not landed ───────────────────────────
   UPI collect and netbanking are asynchronous: the founder approves in
   another app and the capture arrives seconds to minutes later. The webhook
   settles it server-side whenever it does; this is only the browser finding
   out, by asking the reconciliation route — which is a read that takes no
   amount and no status from us, so polling it can only ever discover the
   truth, never assert one.

   Backs off rather than hammering, and stops. A payment still unconfirmed
   after a minute and a half is one to leave to the webhook and the Pay Now
   surface, not to spin on. */
async function watchPending(ctx) {
  const { notice, payBtn, cancelBtn, payLabel, mentorId } = ctx;
  const DELAYS = [2000, 3000, 4000, 5000, 8000, 12000, 15000, 20000, 25000];
  busy = true;
  cancelBtn.disabled = false;
  cancelBtn.textContent = 'Close';

  for (const wait of DELAYS) {
    await new Promise((r) => setTimeout(r, wait));
    if (!sheet) return;                       // the founder closed it; the webhook still settles it

    let out;
    try {
      out = await postJson('/api/payments/reconcile', { bookingId: ctx.bookingId });
    } catch {
      continue;                               // a blip; the next tick asks again
    }

    if (out.state === 'paid') { clearKey(mentorId); return done(ctx, out.booking); }
    if (out.state === 'failed') {
      busy = false;
      payBtn.disabled = false;
      payBtn.innerHTML = 'Try another method';
      offerDiscard(ctx);
      notice('bad', 'That payment did not complete', `${out.detail || 'Your bank did not confirm it.'} You have not been charged.`);
      return;
    }
  }

  busy = false;
  payBtn.disabled = false;
  payBtn.innerHTML = payLabel;
  offerCheck(ctx);
  notice('wait', 'Still waiting on your bank',
    'This can take a few minutes. You can close this — the booking updates itself the moment the payment lands, '
    + 'and it will be waiting under “Pay Now” if it does not.');
}

/* ── the two things that belong under a failed attempt ───────────────────
   "Check payment status" for the case where money may have left and the
   product does not know, and "Discard" for the case where the founder is
   done with this attempt. Added under the notice rather than into the
   footer, so the primary button stays the primary action. */

function actionRow(ctx) {
  let row = ctx.slot.querySelector('.pay-actions');
  if (!row) {
    row = document.createElement('div');
    row.className = 'pay-actions';
    ctx.slot.appendChild(row);
  }
  return row;
}

function offerCheck(ctx) {
  if (!ctx.bookingId) return;
  const row = actionRow(ctx);
  if (row.querySelector('[data-act="check"]')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pay-link';
  b.dataset.act = 'check';
  b.textContent = 'Check payment status';
  b.addEventListener('click', async () => {
    b.disabled = true;
    b.textContent = 'Checking…';
    try {
      const out = await postJson('/api/payments/reconcile', { bookingId: ctx.bookingId });
      if (out.state === 'paid') return done(ctx, out.booking);
      if (out.state === 'pending') {
        ctx.notice('wait', 'Your payment is still being confirmed', out.detail || 'Your bank has not finished with it yet.');
        return watchPending(ctx);
      }
      ctx.notice('bad', 'No payment has completed on this booking',
        out.detail || 'Nothing has been charged. Press Pay Now to try again.');
    } catch (err) {
      ctx.notice('bad', 'Could not check just now', err.message);
    } finally {
      b.disabled = false;
      b.textContent = 'Check payment status';
    }
  });
  row.appendChild(b);
}

function offerDiscard(ctx) {
  if (!ctx.bookingId) return;
  const row = actionRow(ctx);
  if (row.querySelector('[data-act="discard"]')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pay-link quiet';
  b.dataset.act = 'discard';
  b.textContent = 'Discard this booking';
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      await postJson(`/api/expert/${encodeURIComponent(ctx.bookingId)}/abandon`, { reason: 'discarded from the payment sheet' });
      clearKey(ctx.mentorId);
      close();
      ctx.onSettled(false);
      refreshPayNow();
    } catch (err) {
      b.disabled = false;
      ctx.notice('bad', 'Could not discard it', err.message);
    }
  });
  row.appendChild(b);
}

function done(ctx, booking) {
  const { unlocks, mentorName, onSettled } = ctx;
  busy = false;
  if (!sheet) { onSettled(true, booking); return; }

  const line = {
    chat: `Your conversation with ${mentorName.split(' ')[0]} is open. Their session is booked too — pick a time whenever you like.`,
    instant: `Asking ${mentorName.split(' ')[0]} now. They have three minutes to accept, and you are refunded in full if they do not.`,
    session: `Your session with ${mentorName.split(' ')[0]} is paid for. Pick a time and send the request.`,
  }[unlocks];

  sheet.querySelector('.pay-sheet').innerHTML = `
    <div class="pay-done">
      <div class="pay-tick" aria-hidden="true">✓</div>
      <h2>Paid</h2>
      <p>${esc(line)}</p>
    </div>`;

  /* Long enough to read, short enough not to be a step. */
  setTimeout(() => { close(); onSettled(true, booking); refreshPayNow(); }, 1700);
}

/* ═══════════════════════════════════════════════════════════════════════════
   The Pay Now bar.

   The gap this closes: everything above only exists while a sheet is open.
   Close the tab mid-payment, lose the network, dismiss Checkout and navigate
   away — and the booking stayed in `payment_pending` with a live order
   against it and NO WAY BACK TO IT. The founder's only route was to find the
   same mentor again and hope the idempotency key in sessionStorage had
   survived; when it had not, they booked a second session or gave up.

   So: a bar the shell shows whenever the server says this founder has
   something unfinished, with the button the whole flow is named after on it.
   It reads /api/payments/pending — which answers from the session's own
   founder id and cannot be asked about anybody else — and it resumes the
   EXISTING booking rather than starting a new one.

   Deliberately not a modal. An unfinished payment is a thing to be told
   about, not a thing to be trapped by, and a founder who wants to read their
   report first is entitled to.
   ═══════════════════════════════════════════════════════════════════════════ */

let bar = null;
let barTimer = null;

function dismissedKey(bookingId) { return `vwp.paynow.hid.${bookingId}`; }

function isHidden(bookingId) {
  try { return sessionStorage.getItem(dismissedKey(bookingId)) === '1'; }
  catch { return false; }
}

function hide(bookingId) {
  try { sessionStorage.setItem(dismissedKey(bookingId), '1'); } catch { /* nothing to remember with */ }
}

function removeBar() {
  if (!bar) return;
  bar.remove();
  bar = null;
}

/**
 * Ask what is outstanding and draw (or remove) the bar.
 *
 * Silent about failure on purpose. Signed out, offline, or on a deployment
 * with no money layer at all, this route 401s or 404s — and none of those is
 * something to put on a founder's screen. The bar is an affordance; its
 * absence is the correct fallback.
 */
export async function refreshPayNow() {
  let out;
  try { out = await getJson('/api/payments/pending'); }
  catch { removeBar(); return; }

  const rows = (out?.pending ?? []).filter((p) => !isHidden(p.bookingId));
  if (!rows.length) { removeBar(); return; }

  /* One at a time, newest first — that is the one they came back for. */
  const p = rows[0];
  const first = String(p.mentorName ?? 'your mentor').split(' ')[0];

  const headline = p.awaiting
    ? `Your payment to ${first} is being confirmed`
    : p.paymentStatus === 'payment_failed'
      ? `That payment to ${first} did not go through`
      : `You have an unfinished booking with ${first}`;

  const sub = p.awaiting
    ? (p.pendingReason || 'Your bank has not confirmed it yet.')
    : p.paymentStatus === 'payment_failed'
      ? `Nothing was charged. ${p.display.total} — try again whenever you like.`
      : `${p.display.total} · ${p.sessionMins} minutes. Nothing has been charged yet.`;

  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'pay-now';
    bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
  }

  bar.innerHTML = `
    <div class="pay-now-inner">
      <span class="pay-now-dot ${p.awaiting ? 'wait' : p.paymentStatus === 'payment_failed' ? 'bad' : ''}" aria-hidden="true"></span>
      <div class="pay-now-text">
        <b>${esc(headline)}</b>
        <span>${esc(sub)}</span>
      </div>
      <button class="pay-now-btn" type="button" data-act="resume">
        ${p.awaiting ? 'Check status' : 'Pay Now'}
      </button>
      <button class="pay-now-x" type="button" data-act="hide" aria-label="Dismiss">✕</button>
    </div>`;

  bar.querySelector('[data-act="hide"]').addEventListener('click', () => {
    hide(p.bookingId);
    removeBar();
  });

  bar.querySelector('[data-act="resume"]').addEventListener('click', () => {
    removeBar();
    /* The same sheet as every other door onto the paywall, opened against an
       existing booking. The quote is reconstructed from what /pending
       already returned rather than re-fetched, because the amount that
       matters is the one snapshotted on the booking — and the server will
       charge that one whatever this sheet displays. */
    openPaymentSheet({
      bookingId: p.bookingId,
      mentorId: p.mentorId,
      awaiting: p.awaiting,
      pendingReason: p.pendingReason,
      unlocks: 'session',
      detail: p.awaiting
        ? 'This payment has been started and is waiting on your bank.'
        : 'Finish paying for the session you started.',
      quote: {
        mentorName: p.mentorName,
        sessionMins: p.sessionMins,
        display: p.display,
      },
    }, () => refreshPayNow());
  });
}

/**
 * Keep it current without polling hard.
 *
 * Once on load, once whenever the tab comes back to the foreground (which is
 * exactly when a founder returns from a UPI app), and a slow background tick
 * for the case where the webhook settles it while they are looking at
 * something else.
 */
function startPayNow() {
  const tick = () => { if (document.visibilityState === 'visible') refreshPayNow(); };
  tick();
  mountPaymentSetup();
  document.addEventListener('visibilitychange', tick);
  clearInterval(barTimer);
  barTimer = setInterval(tick, 60000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPayNow);
else startPayNow();

/* ═══════════════════════════════════════════════════════════════════════════
   Payment setup — the founder's side.

   Reached from under Edit profile in the account menu, and it is a HISTORY
   rather than a settings page. That is not a shortcut; it is what there
   honestly is to show. Razorpay Checkout holds the card or the UPI handle
   and this product never sees either, so a "saved payment methods" screen
   over an API that stores nothing would be a page that pretends to manage
   something it cannot touch.

   What a founder actually wants from this menu item is the other thing:
   what have I paid for, what did it cost, what came back, and can I get a
   receipt. All of which the bookings already know.
   ═══════════════════════════════════════════════════════════════════════════ */

let setupSheet = null;

function closeSetup() {
  if (!setupSheet) return;
  setupSheet.remove();
  setupSheet = null;
  document.removeEventListener('keydown', onSetupKey);
}

function onSetupKey(e) { if (e.key === 'Escape') closeSetup(); }

const when = (ms) => {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return ''; }
};

/* One row's status, in the words a person would use. Derived from the two
   status fields together rather than from `paymentStatus` alone, because
   "paid" and "the session was cancelled and you were refunded" are both
   things that happened to the same booking and only the pair says which
   state it is in now. */
function paymentState(p) {
  if (p.paymentStatus === 'refunded') return { cls: 'bad', label: 'Refunded' };
  if (p.paymentStatus === 'partially_refunded') return { cls: 'warn', label: `Partly refunded · ${p.display.refunded}` };
  if (p.paymentStatus === 'paid') return { cls: 'ok', label: p.sessionStatus === 'completed' ? 'Paid · session done' : 'Paid' };
  if (p.awaiting) return { cls: 'warn', label: 'Confirming with your bank' };
  if (p.paymentStatus === 'payment_pending') return { cls: 'warn', label: 'Not finished' };
  if (p.paymentStatus === 'payment_failed') return { cls: 'bad', label: 'Payment failed' };
  if (p.paymentStatus === 'payment_cancelled') return { cls: '', label: 'Cancelled' };
  return { cls: '', label: 'Not paid' };
}

/**
 * Why money came back, in the founder's own words.
 *
 * A refunded row with no reason on it is the shape that generates a support
 * ticket: the founder can see that ₹1,000 returned and has to guess whether
 * the meeting is still happening. This is the sentence that answers it.
 */
function outcomeLine(p) {
  const refunded = Number(p.refundedPaise) > 0;
  const said = {
    mentor_no_show: `Your mentor did not attend the meeting. Your full payment of ${p.display.total} has been refunded.`,
    mentor_cancelled: `Your mentor cancelled. Your full payment of ${p.display.total} has been refunded.`,
    both_no_show: `Neither side made it into the meeting. Your full payment of ${p.display.total} has been refunded.`,
    technical_failure: `The meeting could not take place. Your full payment of ${p.display.total} has been refunded.`,
    founder_no_show: 'You did not join this meeting.',
    completed: '',
  }[p.outcome];

  if (!said) {
    return refunded ? `<span class="pay-row-note">${esc(p.display.refunded)} refunded.</span>` : '';
  }

  /* A refund Razorpay has accepted but not yet settled is said as what it is.
     "Refunded" about money that has not arrived is the sentence a founder
     quotes back at you three days later. */
  const settling = refunded && p.refundStatus !== 'full' && p.refundStatus !== 'none';
  const pending = (p.refunds ?? []).some((r) => r.status !== 'processed');
  return `<span class="pay-row-note">${esc(said)}${
    pending || settling ? ' It usually reaches your account in 5–7 working days.' : ''}</span>`;
}

export async function openPaymentSetup() {
  closeSetup();

  setupSheet = document.createElement('div');
  setupSheet.className = 'pay-scrim';
  setupSheet.setAttribute('role', 'dialog');
  setupSheet.setAttribute('aria-modal', 'true');
  setupSheet.setAttribute('aria-label', 'Payment setup');
  setupSheet.innerHTML = `
    <div class="pay-sheet pay-setup">
      <div class="pay-head">
        <button class="pay-x" type="button" aria-label="Close">✕</button>
        <span class="pay-eyebrow">◆ Payments</span>
        <h2>Payment setup</h2>
        <p>Everything you have paid for, what it cost, and anything that came back.</p>
      </div>
      <div class="pay-setup-body"><p class="pay-fine">Loading…</p></div>
    </div>`;

  setupSheet.querySelector('.pay-x').addEventListener('click', closeSetup);
  setupSheet.addEventListener('mousedown', (e) => { if (e.target === setupSheet) closeSetup(); });
  document.addEventListener('keydown', onSetupKey);
  document.body.appendChild(setupSheet);

  const body = setupSheet.querySelector('.pay-setup-body');
  let data;
  try {
    data = await getJson('/api/payments/setup');
  } catch (err) {
    body.innerHTML = `<div class="pay-note bad"><b>Could not load your payments</b>${esc(err.message)}</div>`;
    return;
  }
  if (!setupSheet) return;                    // closed while we were fetching

  const rows = data.payments ?? [];
  const t = data.totals ?? {};

  body.innerHTML = `
    <div class="pay-sum">
      <div><b>${esc(t.display?.spent ?? '₹0')}</b><span>Paid across ${t.sessions ?? 0} session${t.sessions === 1 ? '' : 's'}</span></div>
      <div><b>${esc(t.display?.refunded ?? '₹0')}</b><span>Refunded to you</span></div>
    </div>

    <div class="pay-note ${data.provider?.mode === 'live' ? 'good' : 'sim'}">
      <b>How you pay</b>${data.provider?.mode === 'live'
    ? 'Card, UPI, net banking or a wallet, through Razorpay. Your card details are '
      + 'entered on Razorpay’s own window and are never stored by ValWithProof — which is why '
      + 'there is nothing to manage here.'
    : 'This deployment has no payment keys configured, so sessions are booked without money moving.'}
    </div>

    ${rows.length ? `<div class="pay-rows">${rows.map((p) => {
    const st = paymentState(p);
    const resumable = ['payment_pending', 'payment_failed', 'draft'].includes(p.paymentStatus) && !p.awaiting;
    return `
        <div class="pay-row">
          <div class="pay-row-main">
            <b>${esc(p.mentorName || 'Mentor')}</b>
            <span>${esc(when(p.paidAt || p.createdAt))} · ${esc(p.sessionMins ?? 45)} min
              · includes ${esc(p.display.platformFee)} platform fee</span>
            ${outcomeLine(p)}
            ${p.terms ? `<span class="pay-row-terms">Terms v${esc(p.terms.termsVersion)} accepted</span>` : ''}
          </div>
          <div class="pay-row-side">
            <b>${esc(p.display.total)}</b>
            <span class="pay-chip ${st.cls}">${esc(st.label)}</span>
            ${resumable ? `<button class="pay-link" data-pay="${esc(p.bookingId)}">Pay Now</button>` : ''}
          </div>
        </div>`;
  }).join('')}</div>`
    : '<div class="pay-empty">You have not paid for a session yet.</div>'}

    <p class="pay-fine">Cancelling a booked session refunds 50% under clause 1 of the Founder Terms
      &amp; Conditions. A session your mentor cannot take — cancelled, or simply not attended — is
      refunded in full, platform fee included.</p>`;

  /* Resume straight from the list — the same sheet as everywhere else. */
  body.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = rows.find((p) => p.bookingId === btn.dataset.pay);
      if (!row) return;
      closeSetup();
      openPaymentSheet({
        bookingId: row.bookingId,
        mentorId: row.mentorId ?? null,
        unlocks: 'session',
        detail: 'Finish paying for the session you started.',
        quote: { mentorName: row.mentorName, sessionMins: row.sessionMins, display: row.display },
      }, () => refreshPayNow());
    });
  });
}

/**
 * Turn the account-menu item on, once we know there is a founder behind it.
 *
 * The endpoint answers 401 for anybody who is not a founder, which is exactly
 * the test — so the item appears for the people who have payments and stays
 * hidden for the mentor or administrator looking at the same shell.
 */
async function mountPaymentSetup() {
  const item = document.getElementById('acctPayments');
  if (!item) return;

  let data;
  try { data = await getJson('/api/payments/setup'); }
  catch { return; }                            // not a founder, or no money layer

  item.hidden = false;
  const hint = document.getElementById('acctPaymentsHint');
  if (hint) {
    const n = data?.totals?.sessions ?? 0;
    hint.textContent = n
      ? `${n} session${n === 1 ? '' : 's'} · ${data.totals.display.spent} paid`
      : 'Your sessions, receipts and refunds';
  }
  item.addEventListener('click', () => {
    const menu = document.getElementById('whoami');
    if (menu) menu.open = false;
    openPaymentSetup();
  });
}

/* ── the frame's side of the wire ────────────────────────────────────────── */

window.addEventListener('message', (e) => {
  /* Same origin only. Every feature is proxied through this origin, so a
     message from anywhere else is not a feature. */
  if (e.origin !== window.location.origin) return;
  const msg = e.data;
  if (!msg || msg.type !== 'vwp:payment-required' || !msg.detail) return;

  const source = e.source;
  const detail = msg.detail;
  openPaymentSheet(detail, (ok) => {
    try {
      source?.postMessage({
        type: 'vwp:payment-settled',
        ok,
        mentorId: detail.mentorId ?? null,
        unlocks: detail.unlocks ?? null,
      }, window.location.origin);
    } catch { /* the frame navigated away; nothing to tell */ }
  });
});

/* A frame that just finished something payment-shaped can tell the shell to
   re-check, so the bar disappears the moment a booking is settled elsewhere
   rather than at the next 60-second tick. */
window.addEventListener('message', (e) => {
  if (e.origin !== window.location.origin) return;
  if (e.data?.type === 'vwp:payments-changed') refreshPayNow();
});

/* Reachable from the shell's own code as well as over the wire. */
window.VWPPay = { open: openPaymentSheet, close, refresh: refreshPayNow, setup: openPaymentSetup };
