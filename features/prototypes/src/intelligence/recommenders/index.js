import { aggregate, withRules } from './aggregate.js';

/**
 * Requirements 14-25 — the twelve recommenders.
 *
 * Each is a thin adapter: it says how to read its element type and what payload
 * to emit, then delegates the evidence accounting to `aggregate`. Rule packs
 * below encode requirements that hold by construction rather than by observation,
 * so a bundle stays useful even when the curated corpus is thin.
 *
 * Rules are declarative data, not code branches, so they can be audited and
 * extended without touching the engine.
 */

const has = (features, ...keys) => keys.some((key) => features.has(key));

// Named once so the guard, the evidence trail and the rule pack cannot drift.
const MONEY_FEATURES = ['payments', 'checkout', 'subscription-billing', 'payouts', 'wallet', 'split-payments'];
const AUTH_DRIVERS = ['authentication', 'profile-management', 'team-accounts', 'role-based-access', 'two-factor-auth'];

// ---------------------------------------------------------------- rule packs

/** Rules fire on the features in play and return recommendations with a citation. */
const RULES = {
  entities: (f) => [
    has(f, 'authentication', 'profile-management') && {
      key: 'User', label: 'User', confidence: 0.95, rule: 'auth-requires-user-entity',
      features: ['authentication'],
      payload: { fields: [
        { name: 'id', type: 'uuid', required: true, unique: true },
        { name: 'email', type: 'string', required: true, unique: true, indexed: true, pii: true },
        { name: 'created_at', type: 'datetime', required: true }
      ] }
    },
    has(f, 'payments', 'checkout', 'subscription-billing') && {
      key: 'Payment', label: 'Payment', confidence: 0.9, rule: 'money-requires-payment-ledger',
      features: ['payments'],
      payload: { fields: [
        { name: 'id', type: 'uuid', required: true, unique: true },
        { name: 'amount', type: 'money', required: true },
        { name: 'currency', type: 'string', required: true },
        { name: 'status', type: 'enum', required: true },
        { name: 'external_ref', type: 'string', indexed: true }
      ] }
    },
    has(f, 'notifications', 'reminders', 'sms-alerts') && {
      key: 'NotificationLog', label: 'Notification log', confidence: 0.6,
      rule: 'notifications-need-delivery-audit', features: ['notifications'],
      payload: { fields: [
        { name: 'id', type: 'uuid', required: true, unique: true },
        { name: 'user_id', type: 'ref', ref: 'User', indexed: true },
        { name: 'channel', type: 'enum', required: true },
        { name: 'template_key', type: 'string', required: true },
        { name: 'sent_at', type: 'datetime', required: true }
      ] }
    }
  ].filter(Boolean),

  auth: (f) => [
    {
      key: 'email-password', label: 'Email and password', confidence: 0.8,
      rule: 'every-product-needs-a-way-in', features: []
    },
    has(f, 'team-accounts', 'role-based-access') && {
      key: 'sso-saml', label: 'SAML SSO', confidence: 0.55,
      rule: 'team-accounts-imply-enterprise-sso', features: ['team-accounts']
    },
    has(f, 'payments', 'wallet', 'lending-credit', 'kyc-verification') && {
      key: 'two-factor', label: 'Two-factor authentication', confidence: 0.7,
      rule: 'money-movement-requires-step-up-auth', features: ['payments']
    }
  ].filter(Boolean),

  payments: (f) => [
    has(f, 'payouts', 'split-payments', 'escrow') && {
      key: 'split-payout', label: 'Split payouts to providers', confidence: 0.85,
      rule: 'two-sided-money-requires-connected-accounts', features: ['payouts']
    },
    has(f, 'subscription-billing', 'pricing-plans') && {
      key: 'subscription', label: 'Recurring subscription billing', confidence: 0.85,
      rule: 'plans-imply-recurring-billing', features: ['subscription-billing']
    },
    has(f, 'payments', 'checkout') && {
      key: 'refunds', label: 'Refunds', confidence: 0.75,
      rule: 'taking-money-requires-giving-it-back', features: ['payments']
    }
  ].filter(Boolean),

  apis: (f) => [
    has(f, 'payments') && {
      key: 'POST /api/webhooks/payments', label: 'Payment provider webhook', confidence: 0.8,
      rule: 'async-payment-state-requires-a-webhook', features: ['payments'],
      payload: { method: 'POST', path: '/api/webhooks/payments', auth: 'service' }
    },
    has(f, 'authentication') && {
      key: 'POST /api/auth/session', label: 'Create session', confidence: 0.85,
      rule: 'auth-requires-session-endpoint', features: ['authentication'],
      payload: { method: 'POST', path: '/api/auth/session', auth: 'public' }
    }
  ].filter(Boolean),

  adminPanels: (f) => [
    has(f, 'user-generated-content', 'reviews-ratings', 'comments', 'social-feed') && {
      key: 'moderation-queue', label: 'Moderation queue', confidence: 0.7,
      rule: 'user-content-requires-moderation', features: ['reviews-ratings'],
      payload: { capabilities: ['moderation', 'content-review'] }
    },
    has(f, 'payments', 'payouts') && {
      key: 'finance-admin', label: 'Finance and refunds', confidence: 0.7,
      rule: 'money-requires-an-operator-console', features: ['payments'],
      payload: { capabilities: ['refunds', 'payouts', 'export', 'audit-log'] }
    }
  ].filter(Boolean),

  analytics: (f) => [
    {
      key: 'activation_completed', label: 'Activation completed', confidence: 0.6,
      rule: 'every-product-needs-an-activation-event', features: [],
      payload: { stage: 'activation', isNorthStar: true }
    },
    has(f, 'payments', 'checkout', 'subscription-billing') && {
      key: 'revenue_recorded', label: 'Revenue recorded', confidence: 0.7,
      rule: 'monetised-products-must-instrument-revenue', features: ['payments'],
      payload: { stage: 'revenue' }
    }
  ].filter(Boolean),

  notifications: (f) => [
    has(f, 'booking', 'calendar-scheduling', 'availability-management') && {
      key: 'appointment-reminder', label: 'Appointment reminder', confidence: 0.75,
      rule: 'scheduled-events-need-reminders', features: ['booking'],
      payload: { channel: 'push', trigger: '24h before' }
    },
    has(f, 'payments') && {
      key: 'payment-receipt', label: 'Payment receipt', confidence: 0.8,
      rule: 'charging-a-card-requires-a-receipt', features: ['payments'],
      payload: { channel: 'email', trigger: 'Payment captured' }
    }
  ].filter(Boolean)
};

// ------------------------------------------------------------ recommenders

/** Requirement 14 — pages. */
export function recommendPages(neighbours, features) {
  return aggregate({
    neighbours, features, type: 'page',
    keyOf: (e) => e.key,
    labelOf: (e) => e.label,
    payloadOf: (e) => ({ route: e.route, shape: e.shape, persona: e.persona, public: !!e.public })
  });
}

/** Requirement 15 — dashboards. */
export function recommendDashboards(neighbours, features) {
  return aggregate({
    neighbours, features, type: 'dashboard', requireFeature: false,
    keyOf: (e) => e.key,
    labelOf: (e) => e.label,
    payloadOf: (e) => ({ persona: e.persona, primaryMetric: e.primaryMetric, widgetKeys: e.widgetKeys || [] })
  });
}

/** Requirement 16 — widgets. */
export function recommendWidgets(neighbours, features) {
  return aggregate({
    neighbours, features, type: 'widget',
    keyOf: (e) => e.key,
    labelOf: (e) => e.label || e.key,
    payloadOf: (e) => ({ kind: e.kind, metric: e.metric })
  });
}

/**
 * Requirement 17 — navigation.
 * Navigation is one choice per product, not a set, so this votes on the pattern
 * rather than aggregating items, then fills the groups from recommended pages.
 */
export function recommendNavigation(neighbours, features, pages = []) {
  const votes = new Map();
  let total = 0;
  for (const neighbour of neighbours) {
    for (const nav of neighbour.structure.elements?.nav || []) {
      const pattern = nav.pattern || 'unknown';
      const entry = votes.get(pattern) || { weight: 0, neighbours: [] };
      entry.weight += neighbour.score;
      entry.neighbours.push(neighbour.product);
      votes.set(pattern, entry);
      total += neighbour.score;
    }
  }

  const byPriority = (p) => pages.filter((page) => page.priority === p).map((page) => page.key);
  const primary = [...byPriority('core'), ...byPriority('expected')].slice(0, 5);
  const secondary = byPriority('optional').slice(0, 6);

  return [...votes.entries()]
    .map(([pattern, entry]) => ({
      key: pattern,
      label: `${pattern} navigation`,
      confidence: Number((entry.weight / (total || 1)).toFixed(4)),
      priority: 'core',
      why: { support: entry.neighbours.length, outOf: neighbours.length, neighbours: entry.neighbours, features: [], source: 'evidence' },
      payload: { pattern, primary, secondary, mobileTabs: primary.slice(0, 4) }
    }))
    .sort((a, b) => b.confidence - a.confidence || a.key.localeCompare(b.key));
}

/** Requirement 18 — user flows. */
export function recommendFlows(neighbours, features) {
  return aggregate({
    neighbours, features, type: 'flow',
    keyOf: (e) => e.key,
    labelOf: (e) => e.label,
    payloadOf: (e) => ({ persona: e.persona, trigger: e.trigger, steps: e.steps || [], successState: e.successState })
  });
}

/** Requirement 19 — admin panels. */
export function recommendAdminPanels(neighbours, features) {
  return withRules(
    aggregate({
      neighbours, features, type: 'admin', requireFeature: false,
      keyOf: (e) => e.key,
      labelOf: (e) => e.label,
      payloadOf: (e) => ({ capabilities: e.capabilities || [], entityKeys: e.entityKeys || [] })
    }),
    RULES.adminPanels(features)
  );
}

/** Requirement 20 — database entities. */
export function recommendEntities(neighbours, features) {
  return withRules(
    aggregate({
      neighbours, features, type: 'entity',
      keyOf: (e) => e.key,
      labelOf: (e) => e.label || e.key,
      payloadOf: (e) => ({ fields: e.fields || [], relations: e.relations || [] }),
      // Different neighbours model the same entity with different columns. Union
      // the fields rather than letting whichever neighbour ranked first win.
      merge: (payload, element) => {
        const byName = new Map((payload.fields || []).map((f) => [f.name, f]));
        for (const field of element.fields || []) if (!byName.has(field.name)) byName.set(field.name, field);
        const relations = [...(payload.relations || [])];
        for (const relation of element.relations || []) {
          if (!relations.some((r) => r.to === relation.to && r.kind === relation.kind)) relations.push(relation);
        }
        return { fields: [...byName.values()], relations };
      }
    }),
    RULES.entities(features)
  );
}

/** Requirement 21 — APIs. */
export function recommendApis(neighbours, features) {
  return withRules(
    aggregate({
      neighbours, features, type: 'api',
      keyOf: (e) => `${e.method} ${e.path}`,
      labelOf: (e) => e.purpose || `${e.method} ${e.path}`,
      payloadOf: (e) => ({ method: e.method, path: e.path, auth: e.auth, entityKey: e.entityKey })
    }),
    RULES.apis(features)
  );
}

/** Requirement 22 — authentication. */
export function recommendAuth(neighbours, features) {
  const votes = new Map();
  const total = neighbours.reduce((sum, n) => sum + n.score, 0) || 1;
  const roles = new Set();
  let mfaWeight = 0;
  const orgModels = new Map();

  for (const neighbour of neighbours) {
    for (const auth of neighbour.structure.elements?.auth || []) {
      for (const method of auth.methods || []) {
        const entry = votes.get(method) || { weight: 0, neighbours: [] };
        entry.weight += neighbour.score;
        entry.neighbours.push(neighbour.product);
        votes.set(method, entry);
      }
      for (const role of auth.roles || []) roles.add(role);
      if (auth.mfa) mfaWeight += neighbour.score;
      if (auth.orgModel) orgModels.set(auth.orgModel, (orgModels.get(auth.orgModel) || 0) + neighbour.score);
    }
  }

  const orgModel = [...orgModels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'single-user';

  const evidence = [...votes.entries()].map(([method, entry]) => ({
    key: method,
    label: method,
    confidence: Number((entry.weight / total).toFixed(4)),
    priority: entry.weight / total >= 0.6 ? 'core' : 'expected',
    why: {
      support: entry.neighbours.length, outOf: neighbours.length, neighbours: entry.neighbours,
      features: AUTH_DRIVERS.filter((f) => features.has(f)), source: 'evidence'
    },
    payload: { roles: [...roles].sort(), mfa: mfaWeight / total >= 0.5, orgModel }
  }));

  return withRules(evidence, RULES.auth(features));
}

/** Requirement 23 — payment integrations. */
export function recommendPayments(neighbours, features) {
  const capabilities = new Map();
  const providers = new Map();
  const total = neighbours.reduce((sum, n) => sum + n.score, 0) || 1;
  let payoutModel = 'none';
  let payoutWeight = 0;

  for (const neighbour of neighbours) {
    for (const payments of neighbour.structure.elements?.payment || []) {
      for (const capability of payments.capabilities || []) {
        const entry = capabilities.get(capability) || { weight: 0, neighbours: [] };
        entry.weight += neighbour.score;
        entry.neighbours.push(neighbour.product);
        capabilities.set(capability, entry);
      }
      for (const provider of payments.providers || []) {
        providers.set(provider, (providers.get(provider) || 0) + neighbour.score);
      }
      if (payments.payoutModel && payments.payoutModel !== 'none' && neighbour.score > payoutWeight) {
        payoutModel = payments.payoutModel;
        payoutWeight = neighbour.score;
      }
    }
  }

  // No money features in play means no payment recommendation. Silence is the
  // correct output here, not a default Stripe suggestion.
  if (!has(features, ...MONEY_FEATURES)) {
    return [];
  }

  const ranked = [...providers.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);

  const evidence = [...capabilities.entries()].map(([capability, entry]) => ({
    key: capability,
    label: capability,
    confidence: Number((entry.weight / total).toFixed(4)),
    priority: entry.weight / total >= 0.6 ? 'core' : 'expected',
    why: {
      support: entry.neighbours.length, outOf: neighbours.length, neighbours: entry.neighbours,
      features: MONEY_FEATURES.filter((f) => features.has(f)), source: 'evidence'
    },
    payload: { suggestedProviders: ranked.slice(0, 3), payoutModel }
  }));

  return withRules(evidence, RULES.payments(features));
}

/** Requirement 24 — notifications. */
export function recommendNotifications(neighbours, features) {
  return withRules(
    aggregate({
      neighbours, features, type: 'notification',
      keyOf: (e) => e.key,
      labelOf: (e) => e.key,
      payloadOf: (e) => ({ channel: e.channel, trigger: e.trigger, audience: e.audience })
    }),
    RULES.notifications(features)
  );
}

/** Requirement 25 — analytics. */
export function recommendAnalytics(neighbours, features) {
  return withRules(
    aggregate({
      neighbours, features, type: 'analytics', requireFeature: false,
      keyOf: (e) => e.key,
      labelOf: (e) => e.label || e.key,
      payloadOf: (e) => ({ stage: e.stage, properties: e.properties || [], isNorthStar: !!e.isNorthStar })
    }),
    RULES.analytics(features)
  );
}

export const RULE_PACKS = RULES;
