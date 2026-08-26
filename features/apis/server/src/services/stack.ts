/**
 * Bonus: the surrounding stack.
 *
 * Frontend and backend framework choices are not in the catalogue and never
 * will be - they are not APIs and they have no key page. They are derived from
 * the same signals the recommendations used, and labelled as opinion rather
 * than dressed up as data. Everything that *is* a catalogue entry links back
 * to a real row, so the card and the stack panel can never disagree.
 */
import { CAPABILITY_LABELS, type StackChoice, type StackRecommendation } from '@vwp/shared';

import type { RankedApi } from './rank.js';

export interface StackInput {
  audience: 'b2b' | 'b2c' | 'mixed';
  isMobile: boolean;
  stage: string;
  region: string | null;
  /** Winner per capability, so the stack agrees with the cards. */
  winners: Map<string, RankedApi>;
}

export function recommendStack(input: StackInput): StackRecommendation {
  const choices: StackChoice[] = [];

  const fromCatalogue = (capability: string, layer: string, reason: string): void => {
    const winner = input.winners.get(capability);
    if (!winner) return;
    choices.push({
      layer,
      choice: winner.api.name,
      reason,
      apiId: winner.api.id,
      url: winner.api.website,
    });
  };

  choices.push({
    layer: 'Frontend',
    choice: input.isMobile ? 'React Native (Expo)' : 'React + TypeScript + Vite',
    reason: input.isMobile
      ? 'The idea describes a mobile app, and Expo shares one TypeScript codebase across iOS and Android without native build tooling.'
      : 'TypeScript catches the class of bug that costs most time in a small team, and Vite keeps the feedback loop under a second.',
    apiId: null,
    url: input.isMobile ? 'https://expo.dev' : 'https://vite.dev',
  });

  choices.push({
    layer: 'Backend',
    choice: 'Node.js + Express + TypeScript',
    reason:
      'One language across frontend and backend means shared types and no context switch. Express is boring, which is the correct property for a layer you will not want to think about.',
    apiId: null,
    url: 'https://expressjs.com',
  });

  fromCatalogue('database', 'Database', 'Chosen by the same ranking that produced the cards, so the stack and the recommendations cannot disagree.');
  fromCatalogue('auth', 'Authentication', 'Ranked highest for authentication given your stage and region.');
  fromCatalogue('storage', 'File storage', 'Ranked highest for storage against this idea.');
  fromCatalogue('hosting', 'Hosting', 'Ranked highest for deployment at your stage.');
  fromCatalogue('error_monitoring', 'Monitoring', 'The first thing to add after the first deploy: without it, users report your bugs.');
  fromCatalogue('analytics', 'Analytics', 'You cannot validate an idea you are not measuring.');
  fromCatalogue('caching', 'Caching', 'Cuts repeated work and gives you rate limiting in the same dependency.');

  choices.push({
    layer: 'CI / Deployment',
    choice: 'GitHub Actions + preview deployments',
    reason:
      'Preview builds per pull request are the cheapest possible way to catch a regression before a user does.',
    apiId: null,
    url: 'https://docs.github.com/actions',
  });

  const named = choices.filter((c) => c.apiId).map((c) => c.choice);
  const summary =
    named.length > 0
      ? `A TypeScript stack end to end, with ${named.slice(0, 3).join(', ')} carrying the infrastructure. ` +
        `Framework choices are editorial; everything with a link to a card was ranked from the catalogue.`
      : 'A TypeScript stack end to end. Framework choices here are editorial rather than data-driven.';

  return { choices, summary };
}

/**
 * Bonus: the order to wire things up in.
 *
 * Ordered by what unblocks the most work rather than by score. Auth first is
 * not a preference, it is a dependency: most other features need a user id
 * before they can store anything meaningful.
 */
export interface RoadmapStep {
  order: number;
  capability: string;
  label: string;
  api: string;
  apiKeyUrl: string | null;
  effort: 'hours' | 'a day' | 'a few days';
  unblocks: string[];
  note: string;
}

const BUILD_ORDER: string[] = [
  'hosting', 'database', 'auth', 'storage', 'file_upload', 'email',
  'payments', 'subscriptions', 'llm', 'embeddings', 'vector_search',
  'speech_to_text', 'text_to_speech', 'video_calling', 'video_streaming',
  'realtime', 'search', 'scheduling', 'sms', 'push_notifications',
  'in_app_notifications', 'background_jobs', 'caching', 'analytics',
  'error_monitoring',
];

const EFFORT: Record<string, RoadmapStep['effort']> = {
  Easy: 'hours',
  Moderate: 'a day',
  Advanced: 'a few days',
};

export function buildRoadmap(winners: Map<string, RankedApi>): RoadmapStep[] {
  const present = [...winners.keys()];
  const ordered = [
    ...BUILD_ORDER.filter((c) => present.includes(c)),
    ...present.filter((c) => !BUILD_ORDER.includes(c)),
  ];

  return ordered.map((capability, index) => {
    const winner = winners.get(capability)!;
    const later = ordered.slice(index + 1);
    const unblocks = later
      .filter((c) => DEPENDS_ON[c]?.includes(capability))
      .map((c) => CAPABILITY_LABELS[c as keyof typeof CAPABILITY_LABELS] ?? c);

    return {
      order: index + 1,
      capability,
      label: CAPABILITY_LABELS[capability as keyof typeof CAPABILITY_LABELS] ?? capability,
      api: winner.api.name,
      apiKeyUrl: winner.api.apiKeyUrl,
      effort: EFFORT[winner.api.difficulty] ?? 'a day',
      unblocks,
      note: winner.api.requiresApiKey
        ? `Get the key first — nothing here works until it is in your .env.`
        : 'No key needed; you can call this immediately.',
    };
  });
}

/** What genuinely cannot be built before something else exists. */
const DEPENDS_ON: Record<string, string[]> = {
  storage: ['auth'],
  file_upload: ['auth', 'storage'],
  payments: ['auth', 'database'],
  subscriptions: ['payments'],
  vector_search: ['embeddings'],
  embeddings: ['llm'],
  speech_to_text: ['storage'],
  video_calling: ['auth'],
  scheduling: ['auth'],
  in_app_notifications: ['auth', 'database'],
  realtime: ['auth'],
  search: ['database'],
  analytics: ['hosting'],
};
