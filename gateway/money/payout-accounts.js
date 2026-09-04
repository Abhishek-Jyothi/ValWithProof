/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — where a mentor's money is allowed to go.

   A mentor cannot be paid until Razorpay knows who they are and has cleared
   them. That is not a policy this product invented; it is what Route
   requires, and it is the right requirement — the alternative is a database
   full of strangers' bank accounts and somebody making transfers by hand on a
   Friday afternoon.

   ── what is stored, and what is not ─────────────────────────────────────

   STORED    the Razorpay linked-account id, the Route product id, the
             onboarding state, whatever Razorpay says is still outstanding,
             the last four digits of the settlement account and the name on
             it.

   NOT STORED   the account number, and nothing that could be used to move
             money. `submitSettlement` takes an account number as an argument,
             posts it to Razorpay, and lets it fall out of scope. There is no
             field on any record below that holds one.

   The old `mentor_payouts` store DID hold full account numbers, because
   before Route the platform paid out by hand and had to. Those records are
   read for display and migration and are never added to; `legacy` on the
   returned object is how a mentor's console knows to ask them to redo it.

   ── the five states ─────────────────────────────────────────────────────

     NOT_STARTED  no linked account exists
     PENDING      created, and Razorpay has been asked for Route
     VERIFIED     Razorpay has everything and is reviewing it
     RESTRICTED   Razorpay wants something else, or has suspended the account
     ACTIVE       cleared — and the ONLY state in which money may be sent

   They are ours, not Razorpay's. `mapState` below is the single place the
   provider's vocabulary is translated into them, so a new provider status
   changes one function rather than every screen.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './store.js';
import * as rzp from './razorpay.js';
import log from '../log.js';

const ACCOUNTS = 'payout_accounts';
const FALLBACK = { mentors: {} };

export const STATES = ['NOT_STARTED', 'PENDING', 'VERIFIED', 'RESTRICTED', 'ACTIVE'];

/**
 * Razorpay's word for it, into ours.
 *
 * `activation_status` on the Route product configuration is the field that
 * decides. The account's own `status` only matters when it says the account
 * is suspended, which outranks everything.
 */
export function mapState({ accountStatus = null, activationStatus = null } = {}) {
  if (accountStatus === 'suspended') return 'RESTRICTED';
  switch (activationStatus) {
    case 'activated':           return 'ACTIVE';
    case 'under_review':        return 'VERIFIED';
    case 'needs_clarification': return 'RESTRICTED';
    case 'suspended':           return 'RESTRICTED';
    case 'requested':           return 'PENDING';
    default:                    return accountStatus ? 'PENDING' : 'NOT_STARTED';
  }
}

/** The only state in which a transfer may be created for this mentor. */
export const canReceive = (record) => record?.state === 'ACTIVE';

const last4 = (s) => {
  const v = String(s ?? '').replace(/\s+/g, '');
  return v.length >= 4 ? v.slice(-4) : '';
};

async function write(mentorId, patch) {
  return mutate(ACCOUNTS, FALLBACK, (store) => {
    const prev = store.mentors[mentorId] ?? {};
    const next = {
      mentorId,
      linkedAccountId: null,
      productId: null,
      state: 'NOT_STARTED',
      requirements: [],
      holderName: '',
      bankName: '',
      ifsc: '',
      accountLast4: '',
      /* Deliberately no `accountNumber`. See the header. */
      createdAt: prev.createdAt ?? Date.now(),
      ...prev,
      ...patch,
      updatedAt: Date.now(),
      events: [...(prev.events ?? []), { at: Date.now(), what: patch.state ?? 'updated', detail: String(patch.detail ?? '').slice(0, 200) }].slice(-40),
    };
    delete next.detail;
    return { value: { ...store, mentors: { ...store.mentors, [mentorId]: next } }, out: next };
  });
}

/** What this mentor's payout account looks like. Never throws. */
export async function accountFor(mentorId) {
  if (!mentorId) return null;
  const store = await readJson(ACCOUNTS, FALLBACK);
  return store.mentors?.[mentorId] ?? null;
}

export async function allAccounts() {
  return Object.values((await readJson(ACCOUNTS, FALLBACK)).mentors ?? {});
}

/**
 * The mentor's own view. Safe to send to a browser.
 *
 * Carries the state, what is outstanding, and enough of the bank account for
 * the mentor to recognise which one they used. Nothing here identifies the
 * account to anybody who does not already have it.
 */
export async function publicView(mentorId) {
  const r = await accountFor(mentorId);
  if (!r) {
    return {
      state: 'NOT_STARTED',
      configured: false,
      canReceive: false,
      linkedAccountId: null,
      requirements: [],
      routeAvailable: rzp.routeEnabled(),
      simulated: !rzp.isLive(),
    };
  }
  return {
    state: r.state,
    configured: r.state !== 'NOT_STARTED',
    canReceive: canReceive(r),
    /* The id is shown because it is what a mentor quotes to support, and it
       is not a credential — holding it grants nothing. */
    linkedAccountId: r.linkedAccountId ?? null,
    requirements: r.requirements ?? [],
    holderName: r.holderName ?? '',
    bankName: r.bankName ?? '',
    ifsc: r.ifsc ?? '',
    accountMasked: r.accountLast4 ? `••••${r.accountLast4}` : '',
    updatedAt: r.updatedAt ?? null,
    routeAvailable: rzp.routeEnabled(),
    simulated: !rzp.isLive(),
    legacy: Boolean(r.legacy),
  };
}

/* ═════════════════════════════════════════════════════════ onboarding ══ */

/**
 * Step one: the mentor exists at Razorpay.
 *
 * Idempotent on the mentor id — a second call returns the account already
 * created rather than making another one, which matters because a linked
 * account is a real thing at the provider and duplicates cannot be tidied
 * away from here.
 */
export async function ensureLinkedAccount(mentor) {
  if (!mentor?.id) throw Object.assign(new Error('no mentor'), { code: 'NO_MENTOR' });
  const existing = await accountFor(mentor.id);
  if (existing?.linkedAccountId) return existing;

  if (!rzp.routeEnabled()) {
    /* Simulated: the whole lifecycle is exercisable without keys, and every
       id says so out loud so a simulated account can never be mistaken for
       one Razorpay actually cleared. */
    return write(mentor.id, {
      linkedAccountId: `acc_sim_${String(mentor.id).slice(-10)}`,
      state: 'PENDING',
      simulated: true,
      detail: 'simulated linked account — no Razorpay keys configured',
    });
  }

  const email = String(mentor.email ?? '').trim();
  if (!email) throw Object.assign(new Error('An email address is needed before a payout account can be created.'), { code: 'NO_EMAIL' });

  const account = await rzp.createLinkedAccount({
    email,
    phone: mentor.phone ?? '',
    legalBusinessName: String(mentor.legalName || mentor.name || 'Mentor').slice(0, 200),
    businessType: mentor.businessType || 'individual',
    contactName: String(mentor.name || 'Mentor').slice(0, 120),
    referenceId: `vwp_mentor_${mentor.id}`,
    profile: {
      category: 'education',
      subcategory: 'professional_services',
      addresses: mentor.address ? { registered: mentor.address } : undefined,
    },
    notes: { platform: 'valwithproof', mentorId: mentor.id },
  });

  return write(mentor.id, {
    linkedAccountId: account?.id ?? null,
    state: mapState({ accountStatus: account?.status }),
    detail: `linked account ${account?.id ?? '(none)'}`,
  });
}

/** Step two: ask Razorpay to enable Route on it. */
export async function ensureRouteProduct(mentorId, { tncAccepted = true } = {}) {
  const record = await accountFor(mentorId);
  if (!record?.linkedAccountId) throw Object.assign(new Error('no linked account yet'), { code: 'NO_ACCOUNT' });
  if (record.productId) return record;

  if (!rzp.routeEnabled()) {
    return write(mentorId, { productId: `acc_prd_sim_${String(mentorId).slice(-8)}`, state: 'PENDING', detail: 'simulated route product' });
  }

  const product = await rzp.requestRouteProduct(record.linkedAccountId, { tncAccepted });
  return write(mentorId, {
    productId: product?.id ?? null,
    state: mapState({ accountStatus: 'created', activationStatus: product?.activation_status }),
    requirements: normaliseRequirements(product?.requirements),
    detail: `route requested · ${product?.activation_status ?? 'requested'}`,
  });
}

/**
 * Step three: the bank account the mentor wants settling to.
 *
 * The number goes to Razorpay and nowhere else. What comes back into the
 * store is the last four digits and whatever Razorpay now says about the
 * account's activation.
 */
export async function submitSettlement(mentorId, { accountNumber, ifsc, beneficiaryName, bankName = '' }) {
  const acc = String(accountNumber ?? '').replace(/\s+/g, '');
  const code = String(ifsc ?? '').trim().toUpperCase().replace(/\s+/g, '');
  const name = String(beneficiaryName ?? '').trim().slice(0, 120);

  if (!/^\d{5,20}$/.test(acc)) throw Object.assign(new Error('An account number is 5 to 20 digits.'), { code: 'BAD_ACCOUNT' });
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) throw Object.assign(new Error('That IFSC does not look right — four letters, a zero, then six characters.'), { code: 'BAD_IFSC' });
  if (name.length < 2) throw Object.assign(new Error('The name on the account is needed.'), { code: 'NO_HOLDER' });

  const record = await accountFor(mentorId);
  if (!record?.linkedAccountId || !record?.productId) {
    throw Object.assign(new Error('The payout account has not been created yet.'), { code: 'NO_ACCOUNT' });
  }

  if (!rzp.routeEnabled()) {
    return write(mentorId, {
      state: 'ACTIVE',
      holderName: name, bankName: String(bankName).slice(0, 120), ifsc: code, accountLast4: last4(acc),
      requirements: [],
      simulated: true,
      legacy: false,
      detail: 'simulated activation — no Razorpay keys configured',
    });
  }

  const product = await rzp.configureSettlement(record.linkedAccountId, record.productId, {
    accountNumber: acc, ifsc: code, beneficiaryName: name,
  });

  return write(mentorId, {
    state: mapState({ activationStatus: product?.activation_status }),
    holderName: name,
    bankName: String(bankName).slice(0, 120),
    ifsc: code,
    accountLast4: last4(acc),
    requirements: normaliseRequirements(product?.requirements),
    legacy: false,
    detail: `settlement submitted · ${product?.activation_status ?? 'requested'}`,
  });
}

/**
 * Ask Razorpay what it thinks now.
 *
 * Called from the mentor's own dashboard, from the admin console, and by the
 * `product.route.*` webhooks. Cheap, safe to repeat, and the only thing that
 * moves an account from PENDING to ACTIVE — a state this product never
 * assigns on its own authority.
 */
export async function refresh(mentorId) {
  const record = await accountFor(mentorId);
  if (!record?.linkedAccountId) return record;
  if (!rzp.routeEnabled()) return record;

  try {
    const [account, product] = await Promise.all([
      rzp.fetchLinkedAccount(record.linkedAccountId).catch(() => null),
      record.productId ? rzp.fetchRouteProduct(record.linkedAccountId, record.productId).catch(() => null) : null,
    ]);
    const state = mapState({ accountStatus: account?.status, activationStatus: product?.activation_status });
    if (state === record.state && !product?.requirements) return record;
    return write(mentorId, {
      state,
      requirements: normaliseRequirements(product?.requirements),
      detail: `refreshed · ${product?.activation_status ?? account?.status ?? 'unknown'}`,
    });
  } catch (err) {
    log.warn(`  [PAYOUT] could not refresh the payout account for ${mentorId} — ${err.message}`);
    return record;
  }
}

/** Set the state from a webhook, without a round trip. */
export async function applyProviderState(mentorId, { activationStatus, accountStatus = null, requirements = null, detail = '' }) {
  if (!mentorId) return null;
  return write(mentorId, {
    state: mapState({ accountStatus, activationStatus }),
    ...(requirements ? { requirements: normaliseRequirements(requirements) } : {}),
    detail: detail || `provider says ${activationStatus ?? accountStatus}`,
  });
}

/** The mentor a linked account belongs to, for a webhook that names only it. */
export async function mentorForAccount(linkedAccountId) {
  if (!linkedAccountId) return null;
  const store = await readJson(ACCOUNTS, FALLBACK);
  return Object.values(store.mentors ?? {}).find((m) => m.linkedAccountId === linkedAccountId)?.mentorId ?? null;
}

/**
 * Razorpay's `requirements` array, flattened into sentences a mentor can act
 * on. Shape-tolerant on purpose: this is display, and a provider adding a
 * field to it must not throw on somebody's earnings page.
 */
function normaliseRequirements(requirements) {
  if (!Array.isArray(requirements)) return [];
  return requirements.slice(0, 12).map((r) => ({
    field: String(r?.field_reference ?? r?.field ?? '').slice(0, 120),
    reason: String(r?.reason_code ?? r?.reason ?? '').slice(0, 120),
    status: String(r?.status ?? '').slice(0, 40),
    resolutionUrl: typeof r?.resolution_url === 'string' ? r.resolution_url.slice(0, 300) : null,
  })).filter((r) => r.field || r.reason);
}
