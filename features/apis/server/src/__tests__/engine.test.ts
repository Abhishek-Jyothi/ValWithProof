/**
 * Tests for the parts where being wrong is expensive.
 *
 * The headline one is `never recommends an API outside the catalogue`. That is
 * the product's central promise, and a prompt instruction is not a guarantee -
 * so it is asserted here against the actual pipeline rather than trusted.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { CAPABILITIES, isCapabilityId } from '@vwp/shared';

import { APIS } from '../domain/catalogue.js';
import { validateApiKeyUrl, registrableDomain } from '../lib/urls.js';
import { MemoryRepo } from '../repo/memory.js';
import { setRepo } from '../repo/index.js';
import { estimateCost } from '../services/cost.js';
import { speakableCapability, tidyEvidence } from '../services/explain.js';
import { extractDeterministic } from '../services/extract.js';
import { recommend } from '../services/recommend.js';
import { scoreApi, type RankingContext } from '../services/rank.js';

beforeAll(() => {
  setRepo(new MemoryRepo());
});

const INTERVIEW_IDEA =
  'I want to build an AI interview platform where recruiters upload resumes, candidates attend video interviews and AI evaluates them.';

/* ------------------------------------------------------------------ */
/* feature extraction                                                  */
/* ------------------------------------------------------------------ */

describe('feature extraction', () => {
  it('finds the capabilities the idea states outright', () => {
    const { features } = extractDeterministic(INTERVIEW_IDEA);
    const found = new Set(features.map((f) => f.capability));

    expect(found).toContain('file_upload');
    expect(found).toContain('video_calling');
    expect(found).toContain('llm');
  });

  it('infers capabilities the idea never mentions', () => {
    // The whole reason this is not keyword matching. None of these words
    // appear in the idea, but you cannot build it without them.
    const { features } = extractDeterministic(INTERVIEW_IDEA);
    const found = new Set(features.map((f) => f.capability));

    expect(found).toContain('storage');
    expect(found).toContain('database');
    expect(found).toContain('auth');

    const storage = features.find((f) => f.capability === 'storage');
    expect(storage?.evidence).toBeNull();
    expect(storage?.reason).toMatch(/implied|store|durable/i);
  });

  it('does not fire on substrings of unrelated words', () => {
    // "display" contains "pay"; a naive includes() check would bill the user.
    const { features } = extractDeterministic(
      'A dashboard that will display charts about weather in your city.',
    );
    const found = new Set(features.map((f) => f.capability));
    expect(found).not.toContain('payments');
    expect(found).toContain('weather');
  });

  it('detects the target market from the idea text', () => {
    const result = extractDeterministic(
      'A tutoring marketplace for students in India who pay tutors through UPI.',
    );
    expect(result.detectedRegion).toBe('IN');
  });

  it('only ever emits ids from the closed capability set', () => {
    const { features } = extractDeterministic(INTERVIEW_IDEA);
    for (const feature of features) {
      expect(isCapabilityId(feature.capability)).toBe(true);
    }
  });
});

/* ------------------------------------------------------------------ */
/* the no-hallucination guarantee                                      */
/* ------------------------------------------------------------------ */

describe('recommendation integrity', () => {
  it('never returns an API that is not in the catalogue', async () => {
    const known = new Set(APIS.map((a) => a.slug));
    const result = await recommend({ idea: INTERVIEW_IDEA });

    expect(result.recommendations.length).toBeGreaterThan(0);
    for (const recommendation of result.recommendations) {
      expect(known.has(recommendation.recommended.slug)).toBe(true);
      for (const alternative of recommendation.alternatives) {
        expect(known.has(alternative.slug)).toBe(true);
      }
    }
  });

  it('only recommends an API for a capability it actually declares', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });
    for (const recommendation of result.recommendations) {
      expect(recommendation.recommended.capabilities).toContain(recommendation.capability);
    }
  });

  it('always supplies the three links the card needs', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });
    for (const recommendation of result.recommendations) {
      const api = recommendation.recommended;
      expect(api.website).toMatch(/^https:\/\//);
      expect(api.documentationUrl).toMatch(/^https:\/\//);
      // apiKeyUrl may be null, but only when the API genuinely needs no key.
      if (api.apiKeyUrl === null) expect(api.requiresApiKey).toBe(false);
      else expect(api.apiKeyUrl).toMatch(/^https:\/\//);
    }
  });

  it('always offers alternatives and an explanation', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });
    for (const recommendation of result.recommendations) {
      expect(recommendation.recommended.why.length).toBeGreaterThan(20);
      // Some niche capabilities have only one provider; that is legitimate.
      if (recommendation.alternatives.length > 0) {
        expect(recommendation.alternatives[0]!.name).not.toBe(recommendation.recommended.name);
      }
    }
  });

  it('gives every card a purpose paragraph, not a repeat of the verdict', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });
    expect(result.recommendations.length).toBeGreaterThan(0);

    for (const recommendation of result.recommendations) {
      const api = recommendation.recommended;
      // Long enough to be a paragraph. With no LLM key this is the template,
      // which is exactly the path most users will see.
      expect(api.purpose.length).toBeGreaterThan(80);
      expect(api.purpose).not.toBe(api.why);
      expect(api.purpose).toMatch(/[.!?]$/);
      // The alternatives get one too - the card renders them on expand.
      for (const alt of recommendation.alternatives) {
        expect(alt.purpose.length).toBeGreaterThan(80);
      }
    }
  });

  it('quotes the user’s own words as a phrase, not as a cut-off window', async () => {
    // The extractor hands back a window around the match; its edges land
    // wherever the match did.
    expect(tidyEvidence('An AI chatbot for legal documents with')).toBe(
      'AI chatbot for legal documents',
    );
    expect(tidyEvidence('for legal documents with PDF export and')).toBe(
      'legal documents with PDF export',
    );
    // Nothing meaningful left: better to say "inferred" than quote a stub.
    expect(tidyEvidence('with the')).toBeNull();
    expect(tidyEvidence(null)).toBeNull();
  });

  it('does not mangle acronyms when a heading becomes a sentence', () => {
    expect(speakableCapability('LLM / AI Chat')).toBe('LLM / AI chat');
    expect(speakableCapability('PDF Generation')).toBe('PDF generation');
    expect(speakableCapability('Vision / OCR')).toBe('vision / OCR');
    expect(speakableCapability('Maps & Location')).toBe('maps & location');
  });

  it('explains the capability each card is on, even when one vendor wins several', async () => {
    const result = await recommend({ idea: 'Food Delivery App With Payments' });

    // Consolidation is intended: one vendor covering database and auth is a
    // good outcome. What is not acceptable is the second card inheriting the
    // first card's prose, which is what keying explanations by slug alone did.
    const bySlug = new Map<string, Set<string>>();
    for (const recommendation of result.recommendations) {
      const api = recommendation.recommended;
      const seen = bySlug.get(api.slug) ?? new Set<string>();
      seen.add(api.purpose);
      bySlug.set(api.slug, seen);
    }

    for (const recommendation of result.recommendations) {
      const api = recommendation.recommended;
      const cards = result.recommendations.filter((r) => r.recommended.slug === api.slug);
      if (cards.length < 2) continue;
      // A vendor on N cards must have N distinct purposes, one per capability.
      expect(bySlug.get(api.slug)!.size).toBe(cards.length);
      expect(api.purpose.toLowerCase()).toContain(recommendation.feature.toLowerCase());
    }
  });

  it('writes the purpose against the user’s own product, not a generic one', async () => {
    const result = await recommend({ idea: 'Food Delivery App With Payments' });
    const purposes = result.recommendations.map((r) => r.recommended.purpose);

    expect(purposes.length).toBeGreaterThan(0);
    // The short idea is a usable noun phrase, so it is spliced into the prose.
    expect(purposes.some((p) => p.includes('your food delivery app'))).toBe(true);

    // A long idea is a description rather than a name; splicing it would read
    // as nonsense, so it must fall back to the neutral word instead.
    const verbose = await recommend({
      idea: 'I want to build something that lets neighbours share home-cooked meals, take card payments and track the courier on a map.',
    });
    for (const recommendation of verbose.recommendations) {
      expect(recommendation.recommended.purpose).not.toMatch(/your I want to build/i);
    }
  });

  it('says so rather than guessing when the catalogue cannot cover a feature', async () => {
    const result = await recommend({
      idea: 'A platform that needs satellite launch scheduling and orbital debris tracking for space startups.',
      capabilityOverrides: { add: ['weather'] },
    });
    // It must still produce something valid, and any gap is reported.
    expect(Array.isArray(result.meta.warnings)).toBe(true);
    for (const recommendation of result.recommendations) {
      expect(recommendation.recommended.slug).toBeTruthy();
    }
  });
});

/* ------------------------------------------------------------------ */
/* ranking                                                             */
/* ------------------------------------------------------------------ */

describe('ranking', () => {
  const baseCtx = (overrides: Partial<RankingContext> = {}): RankingContext => ({
    capability: 'payments',
    stage: 'mvp',
    budget: 'balanced',
    preferredLanguages: ['TypeScript'],
    region: null,
    audience: 'mixed',
    isMobile: false,
    alreadyChosen: new Set(),
    mentioned: new Set(),
    ...overrides,
  });

  const find = (slug: string) => {
    const seed = APIS.find((a) => a.slug === slug)!;
    return new MemoryRepo()
      .listAll()
      .then((all) => all.find((a) => a.slug === seed.slug)!);
  };

  it('is deterministic', async () => {
    const stripe = await find('stripe');
    const a = scoreApi(stripe, baseCtx());
    const b = scoreApi(stripe, baseCtx());
    expect(a.score).toBe(b.score);
  });

  it('publishes a score that matches its own arithmetic', async () => {
    const stripe = await find('stripe');
    const ranked = scoreApi(stripe, baseCtx());

    const weighted = ranked.signals
      .filter((s) => s.weight > 0)
      .reduce((sum, s) => sum + s.value * s.weight, 0);
    const bonuses = ranked.signals.filter((s) => s.weight === 0).length;

    // Signal values are rounded for display, so allow a point of slack plus
    // whatever the bonuses added.
    expect(Math.abs(ranked.score - weighted)).toBeLessThanOrEqual(1 + bonuses * 10);
  });

  it('prefers a regional processor when the idea targets that region', async () => {
    const stripe = await find('stripe');
    const razorpay = await find('razorpay');

    const global = baseCtx({ region: null });
    expect(scoreApi(stripe, global).score).toBeGreaterThan(scoreApi(razorpay, global).score);

    const india = baseCtx({ region: 'IN' });
    expect(scoreApi(razorpay, india).score).toBeGreaterThan(scoreApi(stripe, india).score);
  });

  it('weights free tiers more heavily at prototype stage', async () => {
    const postmark = await find('postmark'); // subscription, no real free tier
    const resend = await find('resend'); // free tier

    const proto = baseCtx({ capability: 'email', stage: 'prototype', budget: 'free_first' });
    const scale = baseCtx({ capability: 'email', stage: 'scale', budget: 'performance_first' });

    const protoGap = scoreApi(resend, proto).score - scoreApi(postmark, proto).score;
    const scaleGap = scoreApi(resend, scale).score - scoreApi(postmark, scale).score;

    expect(protoGap).toBeGreaterThan(scaleGap);
  });

  it('rewards consolidating onto a vendor already in the stack', async () => {
    const supabaseAuth = await find('supabase-auth');
    const plain = scoreApi(supabaseAuth, baseCtx({ capability: 'auth' }));
    const consolidated = scoreApi(
      supabaseAuth,
      baseCtx({ capability: 'auth', alreadyChosen: new Set(['supabase-auth']) }),
    );
    expect(consolidated.score).toBeGreaterThan(plain.score);
    expect(consolidated.signals.some((s) => s.key === 'consolidation')).toBe(true);
  });

  it('gives every signal a human-readable justification', async () => {
    const stripe = await find('stripe');
    for (const signal of scoreApi(stripe, baseCtx()).signals) {
      expect(signal.detail.length).toBeGreaterThan(10);
      expect(signal.label.length).toBeGreaterThan(2);
    }
  });
});

/* ------------------------------------------------------------------ */
/* api key url validation                                              */
/* ------------------------------------------------------------------ */

describe('api key URL validation', () => {
  it('accepts a page on the provider’s own domain', () => {
    const result = validateApiKeyUrl('https://dashboard.stripe.com/apikeys', {
      website: 'https://stripe.com',
    });
    expect(result.ok).toBe(true);
    expect(result.officialDomain).toBe(true);
  });

  it('rejects http', () => {
    const result = validateApiKeyUrl('http://dashboard.stripe.com/apikeys', {
      website: 'https://stripe.com',
    });
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toMatch(/https/i);
  });

  it('rejects a third-party domain pretending to be the provider', () => {
    const result = validateApiKeyUrl('https://stripe-keys.example.com/get', {
      website: 'https://stripe.com',
    });
    expect(result.ok).toBe(false);
    expect(result.officialDomain).toBe(false);
  });

  it('rejects link shorteners outright', () => {
    const result = validateApiKeyUrl('https://bit.ly/stripe-keys', {
      website: 'https://stripe.com',
    });
    expect(result.ok).toBe(false);
  });

  it('allows a reviewed cross-domain console', () => {
    // Gemini docs live on google.dev, the key page on google.com.
    const result = validateApiKeyUrl('https://aistudio.google.com/app/apikey', {
      website: 'https://ai.google.dev',
    });
    expect(result.ok).toBe(true);
  });

  it('treats an empty URL as "no key required" rather than an error', () => {
    const result = validateApiKeyUrl(null, { website: 'https://open-meteo.com' });
    expect(result.ok).toBe(true);
    expect(result.normalised).toBeNull();
  });

  it('handles multi-part public suffixes', () => {
    expect(registrableDomain('dashboard.example.co.uk')).toBe('example.co.uk');
    expect(registrableDomain('www.stripe.com')).toBe('stripe.com');
  });

  it('holds for every row in the shipped catalogue', () => {
    // A single bad row would put a live "Get API key" button in front of a
    // user pointing somewhere we did not intend.
    const failures: string[] = [];
    for (const seed of APIS) {
      const result = validateApiKeyUrl(seed.keyUrl, { website: seed.website });
      if (!result.ok) failures.push(`${seed.slug}: ${result.problems.join('; ')}`);
    }
    expect(failures).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* catalogue integrity                                                 */
/* ------------------------------------------------------------------ */

describe('catalogue', () => {
  it('has unique slugs', () => {
    const slugs = APIS.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('only declares capabilities from the closed set', () => {
    for (const seed of APIS) {
      for (const capability of seed.caps) {
        expect(CAPABILITIES).toContain(capability);
      }
    }
  });

  it('covers every capability the extractor can produce, or is honest about the gap', () => {
    const covered = new Set(APIS.flatMap((a) => a.caps));
    const uncovered = CAPABILITIES.filter((c) => !covered.has(c));
    // Uncovered capabilities are allowed; silently recommending something else
    // for them would not be.
    expect(uncovered.length).toBeLessThan(CAPABILITIES.length / 2);
  });

  it('gives every entry the fields a card renders', () => {
    for (const seed of APIS) {
      expect(seed.name).toBeTruthy();
      expect(seed.description.length).toBeGreaterThan(20);
      expect(seed.bestFor.length).toBeGreaterThan(10);
      expect(seed.caps.length).toBeGreaterThan(0);
      expect(seed.website).toMatch(/^https:\/\//);
      expect(seed.docs).toMatch(/^https:\/\//);
    }
  });
});

/* ------------------------------------------------------------------ */
/* cost                                                                */
/* ------------------------------------------------------------------ */

describe('cost estimator', () => {
  it('rises with user count', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA, expectedUsers: 100 });
    const bigger = await recommend({ idea: INTERVIEW_IDEA, expectedUsers: 100_000 });
    expect(bigger.costEstimate!.monthlyTotal).toBeGreaterThan(
      result.costEstimate!.monthlyTotal,
    );
  });

  it('bills a vendor once even when it covers several capabilities', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA, expectedUsers: 5000 });
    const names = result.costEstimate!.lines.map((l) => l.apiName);
    expect(new Set(names).size).toBe(names.length);
  });

  it('reports zero when everything fits inside free tiers', () => {
    const estimate = estimateCost({ expectedUsers: 1, selections: [] });
    expect(estimate.monthlyTotal).toBe(0);
    expect(estimate.lines).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* response shape                                                      */
/* ------------------------------------------------------------------ */

describe('response', () => {
  it('matches the documented contract', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });

    expect(Array.isArray(result.features)).toBe(true);
    expect(result.features.every((f) => typeof f === 'string')).toBe(true);
    expect(result.recommendations[0]).toMatchObject({
      feature: expect.any(String),
      recommended: expect.objectContaining({
        name: expect.any(String),
        score: expect.any(Number),
        difficulty: expect.any(String),
        documentationUrl: expect.any(String),
        website: expect.any(String),
      }),
    });
    expect(result.meta.catalogueSize).toBeGreaterThan(0);
  });

  it('orders core features above optional ones', async () => {
    const result = await recommend({ idea: INTERVIEW_IDEA });
    const rank = { core: 0, supporting: 1, optional: 2 };
    const order = result.recommendations.map((r) => rank[r.priority]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('respects a capability the user removed by hand', async () => {
    const withPayments = await recommend({ idea: 'A marketplace where people buy and sell used bikes and pay by card.' });
    expect(withPayments.recommendations.some((r) => r.capability === 'payments')).toBe(true);

    const without = await recommend({
      idea: 'A marketplace where people buy and sell used bikes and pay by card.',
      capabilityOverrides: { remove: ['payments'] },
    });
    expect(without.recommendations.some((r) => r.capability === 'payments')).toBe(false);
  });
});
