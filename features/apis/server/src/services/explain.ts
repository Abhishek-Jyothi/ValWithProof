/**
 * Step 4: say why, in a sentence a founder can act on.
 *
 * The model's role here is narrow by design. It is handed a list of APIs that
 * have already been chosen by the deterministic ranker, told the signals that
 * produced each score, and asked to write prose. It cannot add an API, remove
 * one, reorder them or invent a fact about them, because its output is matched
 * back to the input by slug and anything unmatched is dropped.
 *
 * If the model is unavailable, the template writes the same sentence from the
 * same signals. The user gets slightly stiffer English and nothing else
 * changes, which is the point.
 */
import type { CapabilityId, ScoreSignal } from '@vwp/shared';

import { chatJson, llmAvailable } from './llm.js';
import type { RankedApi } from './rank.js';
import { logger } from '../lib/logger.js';

export interface ExplainInput {
  idea: string;
  capability: CapabilityId;
  capabilityLabel: string;
  /**
   * How to refer to the user's product in prose - "food delivery app",
   * "project". Derived from the idea, never invented by the model.
   */
  projectNoun: string;
  /** The phrase in the idea that produced this feature, if it was stated. */
  evidence: string | null;
  winner: RankedApi;
  runnersUp: RankedApi[];
}

export interface ExplainOutput {
  /** Keyed by {@link explanationKey}, not by slug. See the note there. */
  why: Map<string, string>;
  purpose: Map<string, string>;
  source: 'llm' | 'template';
  purposeSource: 'llm' | 'template';
}

/**
 * Explanations are per (capability, API), not per API.
 *
 * The engine deliberately recommends one vendor for several capabilities —
 * Supabase for both the database and auth is a *good* outcome, one bill and
 * one set of credentials. But it means a slug is not a unique key here. Keying
 * by slug alone made the second card silently overwrite the first, so the
 * "Database" card explained why you needed authentication. Live output caught
 * that; no unit test would have, because both strings were non-empty and
 * mentioned the right API.
 */
export function explanationKey(capability: CapabilityId, slug: string): string {
  return `${capability}::${slug}`;
}

const EXPLANATION_SYSTEM_PROMPT = `You write justifications for API recommendations that have already been made.

Absolute rules:
1. You may only write about the APIs given to you, referenced by the exact "ref" string provided. Never mention, suggest or compare against an API that is not in the input. If you name something not in the list, the whole response is discarded.
2. Never invent a fact. Pricing, free tiers, difficulty and scores are given to you; use only those. Do not state a price, a limit or a feature that is not in the input.
3. Write for a technical founder who is deciding what to build with this week. Concrete over enthusiastic. No marketing language, no "powerful", no "seamless", no "cutting-edge".
4. The same API may appear under more than one capability. Write about the capability it is listed under each time, and do not reuse the same wording.
5. British spelling.

For each entry write two separate fields.

"why" - the verdict. Why this one rather than the alternatives, using the signals provided. One or two sentences, maximum 40 words.

"purpose" - the reason it belongs in THIS product. Address the founder as "your". Name the concrete jobs the API would do inside their idea, in the vocabulary of their own domain, and say what that changes for their users. Do not restate the score, do not compare against alternatives, do not repeat "why". Three or four sentences, 55-95 words.

Return JSON: { "explanations": [ { "ref": "<exact ref>", "why": "<sentence>", "purpose": "<paragraph>" } ] }`;

/** The fallback. Same information, assembled rather than written. */
export function templateExplanation(
  input: ExplainInput,
  ranked: RankedApi,
): string {
  const api = ranked.api;
  const weighted = ranked.signals.filter((s) => s.weight > 0);
  const strongest = [...weighted].sort((a, b) => b.value * b.weight - a.value * a.weight)[0];
  const bonus = ranked.signals.find((s) => s.weight === 0);

  const parts: string[] = [];
  parts.push(`${api.name} scores ${ranked.score} for ${speakableCapability(input.capabilityLabel)}`);

  if (strongest) {
    parts.push(`mainly on ${strongest.label.toLowerCase()} (${strongest.value}/100)`);
  }

  const sentence = `${parts.join(', ')}. ${api.bestFor}`;
  const extras: string[] = [];

  if (api.freeTier) extras.push(`Free tier: ${api.freeTier}.`);
  extras.push(`${api.difficulty} to integrate.`);
  if (bonus) extras.push(bonus.detail.replace(/^\+\d+:\s*/, '').replace(/^./, (c) => c.toUpperCase()));

  const runner = input.runnersUp[0];
  if (runner) {
    extras.push(
      `Chosen over ${runner.api.name} (${runner.score}) on the weighted signals above.`,
    );
  }

  return `${sentence} ${extras.join(' ')}`.replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* Purpose                                                             */
/* ------------------------------------------------------------------ */

/**
 * Capability labels are written for headings, and headings are not sentences.
 *
 * Blanket `.toLowerCase()` turns "LLM / AI Chat" into "llm / ai chat" and
 * "PDF Generation" into "pdf generation", which reads as a typo. Tokens that
 * are already all-capitals are acronyms and are left alone.
 */
export function speakableCapability(label: string): string {
  return label
    .split(' ')
    .map((word) => (/^[A-Z0-9/&.]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(' ');
}

/**
 * The handful of capabilities that are countable singular nouns.
 *
 * "your app needs authentication" is right; "your app needs database" is not.
 * This is a list rather than a rule because English does not have a rule here
 * that a regex can express - "needs search" and "needs a database" are both
 * single common nouns, and only one of them takes an article.
 */
const NEEDS_ARTICLE: Partial<Record<CapabilityId, string>> = {
  database: 'a',
  cdn: 'a',
  crm: 'a',
};

function capabilityPhrase(capability: CapabilityId, label: string): string {
  const spoken = speakableCapability(label);
  const article = NEEDS_ARTICLE[capability];
  return article ? `${article} ${spoken}` : spoken;
}

/**
 * Evidence is a text window cut out of the idea, so its edges land wherever
 * the match did - "An AI chatbot for legal documents with". Quoting that back
 * at someone looks like a bug. Trimming function words off both ends turns the
 * window into a phrase; if too little survives, the card falls back to the
 * "inferred" wording rather than quoting a fragment.
 */
const EDGE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'with', 'for', 'to', 'of', 'in', 'on',
  'at', 'that', 'which', 'my', 'our', 'your', 'is', 'are', 'be', 'it', 'this',
  'also', 'plus', 'via', 'using', 'use', 'need', 'needs', 'want', 'wants',
]);

export function tidyEvidence(raw: string | null): string | null {
  if (!raw) return null;
  const words = raw
    .trim()
    .replace(/[^A-Za-z0-9 &/'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean);

  while (words.length > 0 && EDGE_WORDS.has(words[0]!.toLowerCase())) words.shift();
  while (words.length > 0 && EDGE_WORDS.has(words[words.length - 1]!.toLowerCase())) words.pop();

  const phrase = words.join(' ');
  return phrase.length >= 6 ? phrase : null;
}

const EFFORT: Record<string, string> = {
  Easy: 'Integration is straightforward',
  Moderate: 'Integration takes some setup',
  Advanced: 'Integration is the more involved part of this choice',
};

/**
 * The long-form "Why this API?" paragraph, assembled rather than written.
 *
 * This is the fallback, but it is the *load-bearing* fallback: with no LLM key
 * configured it is what every card shows, so it has to read as prose rather
 * than as a field dump. It is built from four things the catalogue already
 * knows - what the API does, what it is best at, what it costs to start, and
 * what integrating it will take - anchored to the phrase in the user's own
 * idea that asked for this capability in the first place.
 */
export function templatePurpose(input: ExplainInput, ranked: RankedApi): string {
  const api = ranked.api;
  const need = capabilityPhrase(input.capability, input.capabilityLabel);
  const subject = input.projectNoun;

  const evidence = tidyEvidence(input.evidence);
  const opening = evidence
    ? `This API is recommended because your ${subject} calls for "${evidence}", which needs ${need}.`
    : `This API is recommended because your ${subject} needs ${need} — you did not ask for it directly, but the features you described cannot ship without it.`;

  const commercial = api.freeTier
    ? `The free tier (${api.freeTier}) covers early usage, so the whole flow can be built and tested before it costs anything.`
    : `Pricing is ${api.pricingModel.replace(/_/g, ' ').toLowerCase()}${api.pricingNotes ? ` — ${lowerFirst(api.pricingNotes)}` : ''}.`;

  const languages = api.sdkLanguages.slice(0, 2);
  const effort =
    `${EFFORT[api.difficulty] ?? 'Integration effort is moderate'}` +
    (languages.length > 0 ? `, with official SDKs for ${listOf(languages)}.` : '.');

  // `description` and `bestFor` are catalogue fragments ("Managed Postgres
  // with auth...", "Any React frontend"). Read out verbatim they are a field
  // dump; given a subject and a verb they become prose.
  const what = sentence(`${api.name} is ${lowerFirst(api.description)}`);
  const suits = api.bestFor.trim() ? sentence(`Best suited to ${lowerFirst(api.bestFor)}`) : '';

  return [opening, what, suits, commercial, effort]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const capitalised = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

function lowerFirst(text: string): string {
  const trimmed = text.trim().replace(/[.]$/, '');
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

interface LlmExplanation {
  ref?: unknown;
  why?: unknown;
  purpose?: unknown;
}

/**
 * One model call for the whole response rather than one per recommendation.
 *
 * A ten-feature idea would otherwise mean ten round trips, ten chances to
 * fail, and a report that takes half a minute to appear.
 */
export async function explainAll(
  idea: string,
  inputs: ExplainInput[],
): Promise<ExplainOutput> {
  const templates = new Map<string, string>();
  const purposes = new Map<string, string>();
  for (const input of inputs) {
    const add = (ranked: RankedApi, as: ExplainInput): void => {
      const key = explanationKey(input.capability, ranked.api.slug);
      templates.set(key, templateExplanation(as, ranked));
      purposes.set(key, templatePurpose(as, ranked));
    };
    add(input.winner, input);
    for (const alt of input.runnersUp) {
      add(alt, { ...input, winner: alt, runnersUp: [] });
    }
  }

  if (!llmAvailable() || inputs.length === 0) {
    return { why: templates, purpose: purposes, source: 'template', purposeSource: 'template' };
  }

  const payload = inputs.map((input) => ({
    capability: input.capabilityLabel,
    whyTheyNeedIt: tidyEvidence(input.evidence)
      ? `their idea says "${tidyEvidence(input.evidence)}"`
      : 'implied by their other features rather than stated',
    theirProduct: input.projectNoun,
    recommended: describe(input.winner, input.capability),
    alternatives: input.runnersUp.map((alt) => describe(alt, input.capability)),
  }));

  try {
    const response = await chatJson<{ explanations?: LlmExplanation[] }>({
      system: EXPLANATION_SYSTEM_PROMPT,
      user: `The founder's idea:\n"""\n${idea.slice(0, 2000)}\n"""\n\nAPIs already selected by the ranking engine. Write a "why" and a "purpose" for each recommended API, and for each alternative — for alternatives, the "why" should say what that option would be better for:\n${JSON.stringify(payload, null, 1)}`,
      temperature: 0.35,
      maxTokens: 4000,
    });

    if (!response || !Array.isArray(response.explanations)) {
      return { why: templates, purpose: purposes, source: 'template', purposeSource: 'template' };
    }

    // Only refs that were in the input are accepted. This is the guard that
    // makes it impossible for the model to introduce an API of its own — and
    // it now covers `purpose` too, which is the longest piece of model-written
    // prose on the page and so the most tempting place to name a vendor.
    const allowed = new Set(templates.keys());
    const merged = new Map(templates);
    const mergedPurpose = new Map(purposes);
    let accepted = 0;
    let acceptedPurpose = 0;

    for (const item of response.explanations) {
      if (typeof item.ref !== 'string') continue;
      if (!allowed.has(item.ref)) {
        logger.warn({ ref: item.ref }, 'Model referenced an API that was not offered; discarded');
        continue;
      }

      if (typeof item.why === 'string') {
        const why = item.why.trim();
        if (why.length >= 12 && why.length <= 400) {
          merged.set(item.ref, why);
          accepted += 1;
        }
      }

      if (typeof item.purpose === 'string') {
        const purpose = item.purpose.trim();
        // Wider bounds than `why`: this field is meant to be a paragraph. Too
        // short means the model collapsed it back into a verdict; too long
        // means it padded, and the card layout assumes a readable block.
        if (purpose.length >= 80 && purpose.length <= 900) {
          mergedPurpose.set(item.ref, purpose);
          acceptedPurpose += 1;
        }
      }
    }

    return {
      why: merged,
      purpose: mergedPurpose,
      source: accepted > 0 ? 'llm' : 'template',
      purposeSource: acceptedPurpose > 0 ? 'llm' : 'template',
    };
  } catch (error) {
    logger.warn({ error }, 'Explanation generation failed, falling back to templates');
    return { why: templates, purpose: purposes, source: 'template', purposeSource: 'template' };
  }
}

function describe(ranked: RankedApi, capability: CapabilityId): Record<string, unknown> {
  return {
    ref: explanationKey(capability, ranked.api.slug),
    name: ranked.api.name,
    score: ranked.score,
    difficulty: ranked.api.difficulty,
    pricingModel: ranked.api.pricingModel,
    freeTier: ranked.api.freeTier,
    bestFor: ranked.api.bestFor,
    topSignals: topSignals(ranked.signals),
  };
}

function topSignals(signals: ScoreSignal[]): { label: string; value: number; detail: string }[] {
  return [...signals]
    .sort((a, b) => b.value * (b.weight || 0.05) - a.value * (a.weight || 0.05))
    .slice(0, 3)
    .map((s) => ({ label: s.label, value: s.value, detail: s.detail }));
}
