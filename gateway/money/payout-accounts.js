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
      /* The last thing the provider refused, kept so it can be READ rather
         than only shown once. See `noteFailure`. */
      lastError: null,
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
    /* The provider's own words about the last refusal, so the form can say
       what is actually wrong instead of "check the details". Cleared by the
       next submission that works. */
    lastError: r.lastError ?? null,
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
    legalBusinessName: atLeastFour(mentor.legalName || mentor.name, 'Mentor Account').slice(0, 200),
    businessType: mentor.businessType || 'individual',
    contactName: atLeastFour(mentor.name, 'Mentor Account').slice(0, 120),
    referenceId: `vwp_mentor_${mentor.id}`,
    profile: businessProfile(mentor),
    notes: { platform: 'valwithproof', mentorId: mentor.id },
  });

  return write(mentor.id, {
    linkedAccountId: account?.id ?? null,
    state: mapState({ accountStatus: account?.status }),
    lastError: null,
    detail: `linked account ${account?.id ?? '(none)'}`,
  });
}

/**
 * Razorpay wants at least four characters in a name field.
 *
 * A mentor called Raj is three, and the whole payout account failed on it
 * with a message about "the details". Padding a person's name would be worse
 * than the bug, so a short one falls back to a neutral label rather than
 * becoming "Raj " or "Rajx". The bank account's own `beneficiary_name` — the
 * one actually matched against the account — is a separate field and is never
 * touched by this.
 */
function atLeastFour(value, fallback) {
  const v = String(value ?? '').trim();
  return v.length >= 4 ? v : fallback;
}

/**
 * The `profile` block, which Razorpay requires and validates.
 *
 * Two things were wrong here and both failed the same way — a 400 the mentor
 * saw as "check the details":
 *
 *   - the subcategory. `professional_services` is not one of the education
 *     subcategories, and Razorpay refuses a pair it does not recognise. The
 *     pair is settable per deployment now, because it is a fact about how
 *     this business is registered with Razorpay rather than a fact about the
 *     code, and a wrong guess baked into a build is a deploy to fix.
 *
 *   - the address. `addresses.registered` is an OBJECT of six fields with a
 *     six-digit postal code, and `mentor.address` on this product is a
 *     free-text line somebody typed. Sending the string got the whole request
 *     refused, so an address is sent only when it is genuinely the right
 *     shape, and omitted otherwise -- which Razorpay accepts, and asks for
 *     later through `requirements` if it turns out to need one.
 */
function businessProfile(mentor) {
  const profile = {
    category: process.env.RAZORPAY_LA_CATEGORY || 'education',
    subcategory: process.env.RAZORPAY_LA_SUBCATEGORY || 'coaching',
  };
  const registered = registeredAddress(mentor?.address);
  if (registered) profile.addresses = { registered };
  return profile;
}

function registeredAddress(address) {
  if (!address || typeof address !== 'object' || Array.isArray(address)) return null;
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const out = {
    street1: str(address.street1, 100),
    street2: str(address.street2, 100),
    city: str(address.city, 100),
    state: str(address.state, 100),
    postal_code: str(address.postal_code ?? address.postalCode, 10).replace(/[^0-9]/g, ''),
    country: str(address.country, 2).toUpperCase() || 'IN',
  };
  /* All or nothing. A half-filled address is refused by Razorpay exactly like
     a wrong one, and there is no version of "partly an address" worth
     sending. */
  if (!out.street1 || !out.city || !out.state || out.postal_code.length !== 6) return null;
  return out;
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
    lastError: null,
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
      lastError: null,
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
    lastError: null,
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

/**
 * Remember why the provider said no.
 *
 * A refusal used to exist for exactly as long as the mentor left the tab
 * open. They would close it, come back the next day, see "Not configured"
 * with no explanation, retype the same correct account number and get the
 * same refusal — and support, looking at the same record, saw nothing at all.
 *
 * So the reason is written down: the provider's own sentence, the field it
 * named, and when. It is not a state — a failed attempt does not move an
 * account backwards out of PENDING — it is a note attached to whatever state
 * the account is already in, and the next submission that succeeds clears it.
 *
 * Never throws. This runs inside a catch block, and an error handler that can
 * itself fail is a 500 in place of a useful message.
 */
export async function noteFailure(mentorId, err) {
  if (!mentorId || !err) return null;
  try {
    return await write(mentorId, {
      lastError: {
        at: Date.now(),
        message: String(err.providerDescription || err.message || 'Razorpay refused the request.').slice(0, 300),
        code: err.providerCode ?? err.code ?? null,
        field: err.providerField ?? null,
        provider: Boolean(err.provider),
      },
      detail: `refused · ${String(err.providerCode ?? err.code ?? 'error')}`,
    });
  } catch {
    return null;   // a note that could not be written is not worth an outage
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
