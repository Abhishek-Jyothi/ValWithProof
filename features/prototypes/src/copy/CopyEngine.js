import { hash, interpolate } from '../core/utils.js';

/**
 * Deterministic copywriter.
 *
 * Every string in the prototype comes from a sentence bank and the extracted
 * vocabulary. Variation across ideas comes from hashing the build id, so two
 * different startup ideas get different headlines and the *same* idea always
 * gets the same one - which is what makes prototypes reproducible and diffable.
 */

const BANKS = {
  heroTitle: [
    '{{vocab.mainAction}} in a few taps',
    'The fastest way for {{vocab.consumerPlural}} to reach {{vocab.providerPlural}}',
    '{{vocab.catalogue}}, without the back and forth',
    'Find the right {{vocab.provider}}, first time',
    'Everything your {{vocab.entityPlural}} need, in one place'
  ],
  heroSubtitle: [
    '{{product.name}} connects {{vocab.consumerPlural}} with verified {{vocab.providerPlural}} and handles the rest.',
    'Search, compare and confirm in minutes instead of days.',
    'Built for {{vocab.consumerPlural}} who are tired of phone calls, spreadsheets and waiting.',
    'One place to handle {{vocab.entityPlural}} from first request to final confirmation.'
  ],
  ctaTitle: [
    'Ready to {{vocab.mainAction}}?',
    'Start with your first {{vocab.entity}}',
    'Join the {{vocab.consumerPlural}} already using {{product.name}}'
  ],
  supplyCtaTitle: [
    'Are you a {{vocab.provider}}?',
    'Grow your practice on {{product.name}}',
    'Reach more {{vocab.consumerPlural}} without ads'
  ],
  dashboardSubtitle: [
    "Here's what needs you today.",
    'Your {{vocab.entityPlural}} at a glance.',
    'Everything moving right now.'
  ],
  confirmationBody: [
    "You're all set. We've sent the details to your email.",
    'Confirmed. You can track this from your dashboard.',
    'Done. The {{vocab.provider}} has been notified.'
  ],
  emptyState: [
    'Nothing here yet. Your first {{vocab.entity}} will show up on this screen.',
    'No {{vocab.entityPlural}} yet - create one to get started.'
  ]
};

export class CopyEngine {
  /**
   * @param {object} scope { product, vocab, context }
   * @param {string} seed usually context.buildId, so copy is stable per idea
   */
  constructor(scope, seed) {
    this.scope = scope;
    this.seed = String(seed || 'seed');
  }

  #pick(key) {
    const bank = BANKS[key];
    if (!bank || !bank.length) return '';
    const digest = hash(`${this.seed}:${key}`);
    let sum = 0;
    for (let i = 0; i < digest.length; i++) sum += digest.charCodeAt(i);
    return bank[sum % bank.length];
  }

  /** Builds the `copy.*` namespace used by templates and archetypes. */
  build() {
    const raw = {};
    for (const key of Object.keys(BANKS)) raw[key] = this.#pick(key);
    if (this.scope.context?.problem) {
      raw.problemLine = `Today: ${this.scope.context.problem.replace(/\.$/, '')}.`;
    }
    // Two passes: sentence banks contain vocabulary tokens themselves.
    const once = interpolate(raw, this.scope);
    return interpolate(once, { ...this.scope, copy: once });
  }
}
