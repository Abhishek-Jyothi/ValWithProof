/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the payment provider.

   Razorpay, because the product prices in rupees. node:crypto and fetch only,
   no SDK — the two things actually needed here are an HMAC and one POST, and
   a dependency that does both would be the largest thing in a codebase whose
   gateway currently has zero.

   Three rules this file exists to enforce:

     1. THE AMOUNT COMES FROM THE SERVER. An order is created from a booking
        record the server computed. The browser never sends an amount, so
        there is nothing to tamper with.

     2. A CALLBACK IS NOT A PAYMENT. The browser's "payment succeeded" is a
        hint; the webhook, signed with a secret only Razorpay and this process
        hold, is the fact. Nothing becomes paid on the browser's word.

     3. A DUPLICATE EVENT DOES NOTHING. Providers retry — that is correct
        behaviour on their side and a double-booking on ours if we let it be.
        Every event id is recorded, and a second delivery of the same id
        returns the first outcome.

   With no keys configured the module runs in SIMULATED mode: orders are
   minted locally and the lifecycle is fully exercisable, clearly labelled as
   simulated everywhere it surfaces. Going live is two values in .env; no code
   changes.
   ───────────────────────────────────────────────────────────────────────── */

import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { mutate, readJson } from './store.js';

const EVENTS = 'payment_events';
const FALLBACK = { seen: {} };

/* ── the secrets ─────────────────────────────────────────────────────────
   Read once, here, into module scope, and never re-exported. `KEY_ID` is
   public by design — the browser needs it to open Checkout, and
   `providerInfo()` hands out that one field alone. `KEY_SECRET` and
   `WEBHOOK_SECRET` have no accessor at all: nothing outside this file can
   read them, no route can return them, and the redaction rules in
   gateway/log.js mean neither can reach a log line by accident either.

   This is the whole of "keep the secret keys on the backend". It is not a
   convention anybody has to follow; there is no expression anywhere in this
   codebase that could send them to a browser. */
const KEY_ID     = process.env.RAZORPAY_KEY_ID || '';
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

/** Live only when there is a real key to be live with. */
export const isLive = () => Boolean(KEY_ID && KEY_SECRET);

/** Whether webhooks can be trusted at all. */
export const hasWebhookSecret = () => Boolean(WEBHOOK_SECRET);

/**
 * One line for the boot banner, and the one warning that has to be loud.
 *
 * A live deployment with no webhook secret is the dangerous middle state:
 * Checkout works, money moves, and every webhook Razorpay sends is rejected
 * as unsigned — so a payment the browser never got to confirm (the tab
 * closed, the network dropped, UPI took ninety seconds) is captured at the
 * provider and invisible here. It looks like it is working right up until
 * somebody has paid for a session the product does not know about.
 *
 * Said at boot rather than discovered later.
 */
export function paymentsMode() {
  if (!isLive()) return 'simulated (no RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET — no money moves)';
  if (!WEBHOOK_SECRET) return 'LIVE, but RAZORPAY_WEBHOOK_SECRET is not set — webhooks will be refused';
  return `live · ${KEY_ID.startsWith('rzp_test_') ? 'test keys' : 'production keys'}`;
}

/**
 * One line for the boot banner about the OTHER direction.
 *
 * Payments and payouts fail separately and the second failure is silent: a
 * deployment can take money all day with Route switched off and nobody finds
 * out until a mentor asks where theirs is. So it is stated at boot, next to
 * the payments line, rather than discovered from a support ticket.
 */
export function payoutsMode() {
  /* How mentors are actually paid, first — because under manual payouts
     nothing below this line is true of a single rupee. Reading "simulated"
     on a deployment that pays real people by UPI every day is the kind of
     boot line that teaches somebody to ignore boot lines. */
  if (process.env.VWP_PAYOUT_MODE !== 'route') {
    const hours = Number(process.env.VWP_PAYOUT_DUE_HOURS) || 48;
    return `by hand over UPI, within ${hours}h of a delivered session `
      + '— see the payout queue in the admin console';
  }
  if (!isLive()) return 'simulated — the whole payout lifecycle runs, no money moves';
  if (process.env.RAZORPAY_ROUTE === 'off') {
    return 'RAZORPAY_ROUTE=off — mentors\' shares stay in the platform balance and are recorded as owed';
  }
  return `razorpay route · ${KEY_ID.startsWith('rzp_test_') ? 'test mode' : 'live'} — subject to Route being activated on the account`;
}

export function providerInfo() {
  return {
    provider: 'razorpay',
    mode: isLive() ? 'live' : 'simulated',
    keyId: isLive() ? KEY_ID : null,
    /* Said out loud so a simulated payment can never be mistaken for a real
       one by whoever is looking at the screen. */
    note: isLive() ? null : 'Simulated payments — set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env to take real money.',
  };
}

/* ──────────────────────────────────────────────────────────────── orders ── */

/**
 * Create an order for an amount the SERVER decided.
 *
 * `amountPaise` comes from a booking record, never from a request body. The
 * receipt is the booking id, which is how a webhook finds its way back to the
 * right row without trusting anything in the payload's own notes.
 */
export async function createOrder({ amountPaise, receipt, notes = {} }) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('amountPaise must be a positive integer');

  if (!isLive()) {
    return {
      id: `order_sim_${randomBytes(8).toString('hex')}`,
      amount: amountPaise,
      currency: 'INR',
      receipt,
      status: 'created',
      simulated: true,
    };
  }

  const order = await api('POST', '/orders', { amount: amountPaise, currency: 'INR', receipt, notes, payment_capture: 1 });
  return { ...order, simulated: false };
}

/* ─────────────────────────────────────────────────────────── the API ──── */

/**
 * One authenticated call to Razorpay.
 *
 * The Basic credential is assembled here and nowhere else, so there is a
 * single line in the product where the secret is put into a header. Errors
 * carry the provider's status but NOT the request that produced it — the
 * request contains the authorization header, and an error message is the
 * easiest way for a credential to reach a log.
 */
async function api(method, path, body = null) {
  /* Razorpay's payment APIs are under /v1 and the account-onboarding APIs
     that Route's linked accounts use are under /v2. A path that names its own
     version is used as given; everything else is /v1, which is what every
     call in this file said before /v2 existed. */
  const url = /^\/v\d+\//.test(path)
    ? `https://api.razorpay.com${path}`
    : `https://api.razorpay.com/v1${path}`;

  const res = await fetch(url, {
    method,
    headers: {
      'content-type': 'application/json',
      authorization: `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')}`,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const raw = await res.text().catch(() => '');
    /* Razorpay answers a refusal with
         { error: { code, description, field, reason, source, step } }
       and `description` is a sentence written for a human. Throwing away that
       sentence and showing "Razorpay refused it, check the details" instead
       is how a mentor ends up retyping a correct account number six times
       while the actual answer — a missing phone number, an email already used
       by another linked account, Route not enabled on the platform — sits
       unread in a response body. So it is parsed and carried.

       The RAW BODY IS NOT CARRIED. Only the four named fields below, each
       capped: a body is provider-controlled text, and passing it through to a
       browser or a log wholesale is how a response becomes an injection. And
       still nothing about the request — that is where the authorization
       header lives. */
    let parsed = null;
    try { parsed = JSON.parse(raw)?.error ?? null; } catch { /* not JSON */ }

    const description = String(parsed?.description ?? '').slice(0, 300);
    const err = new Error(description || `Razorpay answered ${res.status}.`);
    err.status = res.status;
    err.provider = true;
    err.providerCode = String(parsed?.code ?? '').slice(0, 60) || null;
    err.providerField = String(parsed?.field ?? '').slice(0, 80) || null;
    err.providerReason = String(parsed?.reason ?? '').slice(0, 80) || null;
    err.providerDescription = description || null;
    throw err;
  }
  return res.json();
}

/**
 * Ask Razorpay what actually happened to an order.
 *
 * This is the function that makes the difference between "the browser said
 * it paid" and "it is paid". The browser's handler signature proves the
 * browser talked to Razorpay about this order; it does not prove the money
 * was captured, and the two come apart for every asynchronous method — a UPI
 * collect the payer approves ninety seconds later, a netbanking redirect that
 * lands after the tab is gone.
 *
 * Returns a normalised verdict rather than the raw payload, so the caller
 * never has to know which of `order.status`, `payment.status` and
 * `amount_paid` disagree with each other:
 *
 *     { state: 'paid' | 'pending' | 'failed' | 'unpaid',
 *       paymentId, amountPaise, method, reason }
 *
 * `pending` is a real answer and not an error. It is what an honest product
 * shows a founder who has authorised a UPI payment that has not settled: the
 * booking is not paid for yet, nothing has gone wrong, and both of those are
 * true at once.
 */
export async function orderVerdict(orderId) {
  if (!orderId) return { state: 'unpaid', reason: 'no order id' };

  if (!isLive()) {
    /* Simulated: there is no upstream to ask, and inventing a 'paid' here
       would make the reconciliation route a way to settle any order for
       free. Unknown is the truthful answer. */
    return { state: 'unpaid', simulated: true, reason: 'simulated mode — nothing to reconcile' };
  }

  const [order, list] = await Promise.all([
    api('GET', `/orders/${encodeURIComponent(orderId)}`),
    api('GET', `/orders/${encodeURIComponent(orderId)}/payments`).catch(() => ({ items: [] })),
  ]);

  const payments = Array.isArray(list?.items) ? list.items : [];
  /* Captured first — that is money in the account. Then authorized, which for
     an auto-capture order is a step that has not completed yet. */
  const captured = payments.find((p) => p.status === 'captured');
  if (captured) {
    return {
      state: 'paid',
      paymentId: captured.id,
      amountPaise: Number(captured.amount),
      method: captured.method ?? null,
      orderStatus: order?.status ?? null,
    };
  }

  const authorized = payments.find((p) => p.status === 'authorized');
  if (authorized) {
    return {
      state: 'pending',
      paymentId: authorized.id,
      amountPaise: Number(authorized.amount),
      method: authorized.method ?? null,
      reason: 'authorised, awaiting capture',
      orderStatus: order?.status ?? null,
    };
  }

  const created = payments.find((p) => p.status === 'created' || p.status === 'pending');
  if (created) {
    return {
      state: 'pending',
      paymentId: created.id,
      amountPaise: Number(created.amount),
      method: created.method ?? null,
      reason: 'awaiting confirmation from the payer',
      orderStatus: order?.status ?? null,
    };
  }

  const failed = payments.find((p) => p.status === 'failed');
  if (failed) {
    return {
      state: 'failed',
      paymentId: failed.id,
      amountPaise: Number(failed.amount),
      method: failed.method ?? null,
      reason: failed.error_description || failed.error_reason || 'the payment was declined',
      orderStatus: order?.status ?? null,
    };
  }

  return { state: 'unpaid', reason: 'no payment has been attempted on this order', orderStatus: order?.status ?? null };
}

/** A single payment, straight from the provider. */
export async function fetchPayment(paymentId) {
  if (!paymentId || !isLive()) return null;
  return api('GET', `/payments/${encodeURIComponent(paymentId)}`).catch(() => null);
}

/**
 * Send money back.
 *
 * Called when a booking is cancelled and the policy says something is owed.
 * Before this existed, `cancelBooking` wrote a refund into the ledger and
 * nothing left Razorpay — the product's own records said a founder had been
 * refunded and the founder's bank disagreed, which is the worst shape a money
 * bug can take because both sides are internally consistent.
 *
 * Returns null in simulated mode, where there is nothing to return.
 */
export async function createRefund({ paymentId, amountPaise, notes = {}, reverseTransfers = false }) {
  if (!paymentId || !isLive()) return null;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) return null;
  return api('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, {
    amount: amountPaise,
    speed: 'normal',
    notes,
    /* Route only. `reverse_all` tells Razorpay to claw the money back out of
       every transfer made from this payment before refunding the payer —
       which is the whole mechanism behind "the mentor gets nothing and the
       founder gets everything". Sent only when there IS a transfer to
       reverse, because on a payment with none it is noise. */
    ...(reverseTransfers ? { reverse_all: true } : {}),
  });
}

/** One refund, straight from the provider. For reconciling a stuck row. */
export async function fetchRefund(refundId) {
  if (!refundId || !isLive()) return null;
  return api('GET', `/refunds/${encodeURIComponent(refundId)}`).catch(() => null);
}

/* ═══════════════════════════════════════════════════════════════ Route ══
   Where the mentor's share actually goes.

   Razorpay Route is the marketplace product: the platform takes ONE payment
   from the founder, and Razorpay splits it — the mentor's share to the
   mentor's own Linked Account, the platform's fee left in the platform's
   balance. The founder never pays a mentor and the platform never touches a
   mentor's bank account.

   Two things this file deliberately does NOT do:

     • hold a mentor's bank details. `configureSettlement` posts an account
       number and IFSC straight through to Razorpay and keeps nothing; what
       is stored on our side is the linked-account id and the last four
       digits, which is enough for a mentor to recognise the account and
       useless to anybody who steals the database.

     • decide anything. Every function here is one HTTP call. Whether a
       transfer should happen at all is settlement.js's business.

   ── the hold ────────────────────────────────────────────────────────────

   A transfer is created with `on_hold: true` at the moment the payment is
   captured. The money is then out of the founder's hands, allocated to the
   mentor, and NOT settled to them — Razorpay holds it. Two things can
   happen next:

     the session was delivered   PATCH /transfers/:id { on_hold: false }
                                 and it settles to the mentor on the normal
                                 schedule.

     the mentor did not attend   POST /payments/:id/refund { reverse_all }
                                 which reverses the transfer and returns the
                                 whole amount to the founder.

   Both are ordinary Razorpay operations on an ordinary Razorpay payment.
   Nothing here is described as escrow, because it is not one: it is a
   marketplace split with a settlement hold on it.

   All of it is subject to Route being enabled on the account and to the
   linked account clearing Razorpay's own KYC. `routeReady()` is how the
   rest of the product asks whether any of this is available yet.
   ══════════════════════════════════════════════════════════════════════ */

/** Whether Route calls are worth attempting at all. */
export const routeEnabled = () => isLive() && process.env.RAZORPAY_ROUTE !== 'off';

/**
 * Create a Linked Account for a mentor.
 *
 * `POST /v2/accounts`. The account is created under the platform's own
 * Razorpay account and is the thing money is later transferred TO.
 *
 * Returns the provider's account entity. The caller stores `id` and nothing
 * else that matters.
 */
export async function createLinkedAccount({ email, phone, legalBusinessName, businessType = 'individual', contactName, referenceId = null, profile = {}, notes = {} }) {
  if (!routeEnabled()) return null;

  /* `phone` is mandatory on this endpoint and used to be sent as `undefined`
     when a mentor had not given one — which is the same as not sending it, so
     Razorpay answered 400 and the product reported "check the details" about
     a field the form does not even show. Refused here instead, by name, so
     the mentor is told what is actually missing.

     Razorpay wants 8–15 characters. An Indian mobile with the country code
     stripped is 10; a number pasted as +91 98765 43210 is 12 with the code
     kept, and both are inside the range, so the digits are passed as given
     rather than trimmed to a guess about which. */
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    throw Object.assign(
      new Error('Razorpay needs a phone number on your profile before it can create a payout account. Add one under Profile & credentials.'),
      { code: 'NO_PHONE' });
  }

  return api('POST', '/v2/accounts', {
    email,
    phone: digits,
    type: 'route',
    legal_business_name: legalBusinessName,
    business_type: businessType,
    contact_name: contactName || legalBusinessName,
    ...(referenceId ? { reference_id: referenceId } : {}),
    profile,
    notes,
  });
}

/** `GET /v2/accounts/:id` — what Razorpay currently thinks of this account. */
export async function fetchLinkedAccount(accountId) {
  if (!routeEnabled() || !accountId) return null;
  return api('GET', `/v2/accounts/${encodeURIComponent(accountId)}`);
}

/**
 * Add the person behind the account.
 *
 * `POST /v2/accounts/:id/stakeholders`. Required by Razorpay for most
 * business types before Route can be activated; harmless when it is not.
 */
export async function createStakeholder(accountId, { name, email, phone = null, kyc = null, notes = {} }) {
  if (!routeEnabled() || !accountId) return null;
  return api('POST', `/v2/accounts/${encodeURIComponent(accountId)}/stakeholders`, {
    name,
    email,
    ...(phone ? { phone: { primary: String(phone).replace(/\D/g, '') } } : {}),
    ...(kyc ? { kyc } : {}),
    notes,
  });
}

/**
 * Ask for Route on this linked account.
 *
 * `POST /v2/accounts/:id/products` with `product_name: 'route'`. The response
 * carries the product configuration id — needed to send settlement details —
 * and an `activation_status` which is the thing the mentor's dashboard shows.
 */
export async function requestRouteProduct(accountId, { tncAccepted = true } = {}) {
  if (!routeEnabled() || !accountId) return null;
  return api('POST', `/v2/accounts/${encodeURIComponent(accountId)}/products`, {
    product_name: 'route',
    tnc_accepted: Boolean(tncAccepted),
  });
}

/**
 * Send the mentor's settlement bank account to Razorpay.
 *
 * `PATCH /v2/accounts/:accountId/products/:productId`. The account number and
 * IFSC pass through this process and are not written anywhere on our side —
 * see the note at the top of this section.
 */
export async function configureSettlement(accountId, productId, { accountNumber, ifsc, beneficiaryName, tncAccepted = true }) {
  if (!routeEnabled() || !accountId || !productId) return null;
  return api('PATCH', `/v2/accounts/${encodeURIComponent(accountId)}/products/${encodeURIComponent(productId)}`, {
    settlements: {
      account_number: String(accountNumber),
      ifsc_code: String(ifsc).toUpperCase(),
      beneficiary_name: String(beneficiaryName),
    },
    tnc_accepted: Boolean(tncAccepted),
  });
}

/** `GET /v2/accounts/:accountId/products/:productId`. */
export async function fetchRouteProduct(accountId, productId) {
  if (!routeEnabled() || !accountId || !productId) return null;
  return api('GET', `/v2/accounts/${encodeURIComponent(accountId)}/products/${encodeURIComponent(productId)}`);
}

/* ── transfers ──────────────────────────────────────────────────────────── */

/**
 * Allocate part of a captured payment to a linked account, held.
 *
 * `POST /v1/payments/:id/transfers`. One transfer, one linked account, the
 * mentor's share only — the platform's fee is simply not transferred, which
 * is how it stays with the platform without a second movement of money.
 *
 * `onHold` defaults to true and every caller in this product leaves it there:
 * a payment being captured is not a session being delivered.
 */
export async function createTransferFromPayment({ paymentId, accountId, amountPaise, onHold = true, onHoldUntil = null, notes = {} }) {
  if (!routeEnabled()) return null;
  if (!paymentId || !accountId) throw new Error('a payment id and a linked account are both required');
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('amountPaise must be a positive integer');

  const out = await api('POST', `/payments/${encodeURIComponent(paymentId)}/transfers`, {
    transfers: [{
      account: accountId,
      amount: amountPaise,
      currency: 'INR',
      on_hold: Boolean(onHold),
      ...(onHoldUntil ? { on_hold_until: Math.floor(onHoldUntil / 1000) } : {}),
      notes,
    }],
  });
  /* Razorpay answers with a collection even for one transfer. */
  return Array.isArray(out?.items) ? out.items[0] ?? null : out;
}

/** `GET /v1/payments/:id/transfers` — what has already been allocated. */
export async function transfersForPayment(paymentId) {
  if (!routeEnabled() || !paymentId) return [];
  const out = await api('GET', `/payments/${encodeURIComponent(paymentId)}/transfers`).catch(() => null);
  return Array.isArray(out?.items) ? out.items : [];
}

/** `GET /v1/transfers/:id`. */
export async function fetchTransfer(transferId) {
  if (!routeEnabled() || !transferId) return null;
  return api('GET', `/transfers/${encodeURIComponent(transferId)}`).catch(() => null);
}

/**
 * Let a held transfer settle.
 *
 * `PATCH /v1/transfers/:id { on_hold: false }`. This is the moment a
 * mentor's money becomes theirs, and it happens only after the meeting has
 * passed the completion rules.
 */
export async function releaseTransfer(transferId) {
  if (!routeEnabled() || !transferId) return null;
  return api('PATCH', `/transfers/${encodeURIComponent(transferId)}`, { on_hold: false });
}

/**
 * Take a transfer back.
 *
 * `POST /v1/transfers/:id/reversals`. Used when a mentor's share has been
 * allocated and the meeting then did not happen, in the cases where the
 * founder is NOT being refunded through `reverse_all` at the same time.
 */
export async function reverseTransfer(transferId, { amountPaise = null, notes = {} } = {}) {
  if (!routeEnabled() || !transferId) return null;
  return api('POST', `/transfers/${encodeURIComponent(transferId)}/reversals`, {
    ...(Number.isInteger(amountPaise) && amountPaise > 0 ? { amount: amountPaise } : {}),
    notes,
  });
}

/**
 * Pay a linked account out of the platform's own balance.
 *
 * `POST /v1/transfers`. The fallback for a payment that has already settled
 * to the platform's bank account by the time the session is delivered —
 * Razorpay cannot split a payment that is no longer sitting with it, and the
 * mentor is still owed. Not the normal path; recorded distinctly when used.
 */
export async function createDirectTransfer({ accountId, amountPaise, notes = {} }) {
  if (!routeEnabled()) return null;
  if (!accountId) throw new Error('a linked account is required');
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('amountPaise must be a positive integer');
  return api('POST', '/transfers', {
    account: accountId,
    amount: amountPaise,
    currency: 'INR',
    notes,
  });
}

/* ───────────────────────────────────────────────────────────── signatures ── */

/** Constant-time compare of two hex digests of possibly different lengths. */
function sameDigest(a, b) {
  const x = Buffer.from(String(a), 'utf8');
  const y = Buffer.from(String(b), 'utf8');
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

/**
 * Verify a webhook body against `x-razorpay-signature`.
 *
 * Runs on the RAW body, before parsing. A payload that fails here is never
 * turned into an object, so a malicious one gets no further than a string.
 */
export function verifyWebhook(rawBody, signature) {
  if (!WEBHOOK_SECRET) {
    /* No secret configured. In simulated mode that is expected and the
       lifecycle stays testable; live, it is a misconfiguration that must not
       be silently accepted. */
    return { ok: !isLive(), reason: isLive() ? 'RAZORPAY_WEBHOOK_SECRET is not set' : 'simulated' };
  }
  if (!signature) return { ok: false, reason: 'no signature header' };
  const expected = createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
  return sameDigest(expected, signature)
    ? { ok: true }
    : { ok: false, reason: 'signature mismatch' };
}

/**
 * Verify the checkout handler's own signature — order_id|payment_id, signed
 * with the API secret. Used for the browser's optimistic confirmation, which
 * is treated as a hint that lets the UI move on, never as proof of payment.
 */
export function verifyCheckout({ orderId, paymentId, signature }) {
  if (!isLive()) return { ok: true, simulated: true };
  if (!signature) return { ok: false, reason: 'no signature' };
  const expected = createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  return sameDigest(expected, signature) ? { ok: true } : { ok: false, reason: 'signature mismatch' };
}

/* ─────────────────────────────────────────────── event de-duplication ──── */

/**
 * Record an event id and report whether it is new.
 *
 * The check and the record happen in ONE critical section, so two copies of
 * the same webhook arriving together cannot both see "new". This is the whole
 * of the duplicate-payment defence, and it is why it lives in a serialized
 * mutate rather than in a Set somebody reads and then writes.
 */
export async function claimEvent(eventId, outcome = null) {
  if (!eventId) return { fresh: true, previous: null };
  return mutate(EVENTS, FALLBACK, (store) => {
    const seen = store.seen[eventId];
    if (seen) return { value: undefined, out: { fresh: false, previous: seen } };
    const record = { at: Date.now(), outcome };
    return {
      value: { ...store, seen: { ...store.seen, [eventId]: record } },
      out: { fresh: true, previous: null },
    };
  });
}

/**
 * Un-claim an event that was claimed and then could not be processed.
 *
 * The claim is taken BEFORE the work, which is what makes two simultaneous
 * deliveries safe. The cost of that ordering is this function: if the work
 * then fails for a reason that is not the event's fault — Razorpay
 * unreachable while we were verifying an order — the claim would otherwise
 * stand forever and every retry of a payment that really did succeed would
 * be answered "duplicate, nothing to do".
 *
 * Narrow on purpose. It removes a claim; it cannot alter an outcome that was
 * already recorded, so a genuinely processed event can never be reopened.
 */
export async function releaseEvent(eventId) {
  if (!eventId) return;
  return mutate(EVENTS, FALLBACK, (store) => {
    const seen = store.seen[eventId];
    if (!seen || seen.outcome) return { value: undefined, out: false };   // processed — leave it claimed
    const { [eventId]: _gone, ...rest } = store.seen;
    return { value: { ...store, seen: rest }, out: true };
  });
}

/** Attach the result of processing to an already-claimed event. */
export async function recordOutcome(eventId, outcome) {
  if (!eventId) return;
  return mutate(EVENTS, FALLBACK, (store) => ({
    ...store,
    seen: { ...store.seen, [eventId]: { ...(store.seen[eventId] ?? { at: Date.now() }), outcome } },
  }));
}

export async function seenEvents() {
  return Object.keys((await readJson(EVENTS, FALLBACK)).seen).length;
}
