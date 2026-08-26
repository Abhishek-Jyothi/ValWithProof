/**
 * The wire contract between server and web.
 *
 * Both packages compile against this file, so the JSON the engine returns and
 * the JSON the cards render can never silently drift apart. If you add a field
 * to a recommendation, the frontend stops compiling until it handles it.
 */

/* ------------------------------------------------------------------ */
/* Capability taxonomy                                                 */
/* ------------------------------------------------------------------ */

/**
 * The closed set of things software can need.
 *
 * This exists so the language model has somewhere safe to land. The model is
 * asked to map an idea onto these ids and nothing else - it is never asked to
 * name a product. An id that is not in this union is rejected before it
 * reaches the recommendation engine, which is what makes hallucinating an API
 * structurally impossible rather than merely discouraged by a prompt.
 */
export const CAPABILITIES = [
  'auth',
  'payments',
  'subscriptions',
  'database',
  'storage',
  'email',
  'sms',
  'push_notifications',
  'in_app_notifications',
  'llm',
  'embeddings',
  'vector_search',
  'speech_to_text',
  'text_to_speech',
  'image_generation',
  'vision_ocr',
  'video_calling',
  'video_streaming',
  'realtime',
  'search',
  'analytics',
  'error_monitoring',
  'logging',
  'maps_location',
  'background_jobs',
  'caching',
  'scheduling',
  'file_upload',
  'pdf_generation',
  'translation',
  'moderation',
  'web_scraping',
  'hosting',
  'cdn',
  'feature_flags',
  'ab_testing',
  'crm',
  'support_chat',
  'kyc_identity',
  'weather',
  'geocoding',
  'currency_fx',
] as const;

export type CapabilityId = (typeof CAPABILITIES)[number];

export const CAPABILITY_LABELS: Record<CapabilityId, string> = {
  auth: 'Authentication',
  payments: 'Payments',
  subscriptions: 'Subscription Billing',
  database: 'Database',
  storage: 'Cloud Storage',
  email: 'Transactional Email',
  sms: 'SMS',
  push_notifications: 'Push Notifications',
  in_app_notifications: 'In-App Notifications',
  llm: 'LLM / AI Chat',
  embeddings: 'Embeddings',
  vector_search: 'Vector Search',
  speech_to_text: 'Speech to Text',
  text_to_speech: 'Text to Speech',
  image_generation: 'Image Generation',
  vision_ocr: 'Vision / OCR',
  video_calling: 'Video Calling',
  video_streaming: 'Video Streaming',
  realtime: 'Realtime / WebSockets',
  search: 'Search',
  analytics: 'Product Analytics',
  error_monitoring: 'Error Monitoring',
  logging: 'Logging',
  maps_location: 'Maps & Location',
  background_jobs: 'Background Jobs',
  caching: 'Caching',
  scheduling: 'Scheduling & Calendar',
  file_upload: 'File Upload',
  pdf_generation: 'PDF Generation',
  translation: 'Translation',
  moderation: 'Content Moderation',
  web_scraping: 'Web Scraping',
  hosting: 'Hosting & Deployment',
  cdn: 'CDN',
  feature_flags: 'Feature Flags',
  ab_testing: 'A/B Testing',
  crm: 'CRM',
  support_chat: 'Support Chat',
  kyc_identity: 'KYC / Identity Verification',
  weather: 'Weather Data',
  geocoding: 'Geocoding',
  currency_fx: 'Currency & FX Rates',
};

export function isCapabilityId(value: unknown): value is CapabilityId {
  return typeof value === 'string' && (CAPABILITIES as readonly string[]).includes(value);
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export type Difficulty = 'Easy' | 'Moderate' | 'Advanced';

/**
 * Where a catalogue row came from, and therefore how much its numbers are
 * worth.
 *
 * `curated` rows were reviewed by hand: the key page was opened, the cost
 * model was worked out, the sub-scores are editorial judgements. `directory`
 * rows were imported in bulk — their capabilities are inferred from keyword
 * rules and their sub-scores are functions of a single popularity number.
 *
 * Both are useful and both are shown. Conflating them would not be, so this
 * travels on the wire and the UI says which one it is looking at.
 */
export type ApiSource = 'curated' | 'directory';

export type PricingModel =
  | 'Free'
  | 'Free Tier'
  | 'Free + Usage'
  | 'Usage Based'
  | 'Subscription'
  | 'Freemium'
  | 'Open Source';

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface ApiRecord {
  id: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  slug: string;
  website: string;
  documentationUrl: string;
  /**
   * Official page where the user generates their own key.
   * Null means the service genuinely needs no key - that is a real state, not
   * missing data, and the UI says so rather than showing a dead button.
   */
  apiKeyUrl: string | null;
  requiresApiKey: boolean;
  pricingModel: PricingModel;
  freeTier: string | null;
  pricingNotes: string | null;
  /** Indicative unit cost used by the estimator. */
  costModel: CostModel | null;
  difficulty: Difficulty;
  popularityScore: number;
  documentationScore: number;
  communityScore: number;
  reliabilityScore: number;
  scalabilityScore: number;
  logoUrl: string | null;
  description: string;
  bestFor: string;
  sdkLanguages: string[];
  installCommand: string | null;
  capabilities: CapabilityId[];
  alternatives: string[];
  /** ISO-3166 alpha-2 codes where this provider is unusually strong. */
  regions: string[];
  tags: string[];
  source: ApiSource;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CostModel {
  /** Fixed monthly platform fee in USD before any usage. */
  monthlyBase: number;
  /** USD per unit beyond the free allowance. */
  unitPrice: number;
  /** What a unit is: '1k requests', 'MAU', '1M tokens', 'GB stored'. */
  unit: string;
  /** Units included at no cost each month. */
  freeUnits: number;
  /** Estimated units consumed per active user per month. */
  unitsPerUserPerMonth: number;
}

/* ------------------------------------------------------------------ */
/* Requests                                                            */
/* ------------------------------------------------------------------ */

export type ProjectStage = 'prototype' | 'mvp' | 'growth' | 'scale';
export type BudgetPreference = 'free_first' | 'balanced' | 'performance_first';

export interface RecommendationRequest {
  idea: string;
  stage?: ProjectStage;
  budget?: BudgetPreference;
  /** Languages the team actually writes, used for SDK fit. */
  preferredLanguages?: string[];
  /** ISO-3166 alpha-2, used for regional payment and compliance fit. */
  region?: string;
  /** Expected monthly active users, drives the cost estimate. */
  expectedUsers?: number;
  /** Capabilities the user added or removed by hand after seeing the first pass. */
  capabilityOverrides?: { add?: CapabilityId[]; remove?: CapabilityId[] };
}

/* ------------------------------------------------------------------ */
/* Responses                                                           */
/* ------------------------------------------------------------------ */

export interface ExtractedFeature {
  capability: CapabilityId;
  label: string;
  /** The phrase in the idea that produced this feature. */
  evidence: string | null;
  /** 0-1. Below 0.5 the UI marks it as a suggestion rather than a requirement. */
  confidence: number;
  priority: 'core' | 'supporting' | 'optional';
  reason: string;
}

export interface ScoreSignal {
  key: string;
  label: string;
  /** 0-100 for this signal alone. */
  value: number;
  /** Share of the final score this signal contributed. */
  weight: number;
  detail: string;
}

export interface RecommendedApi extends ApiRecord {
  /** 0-100 composite, deterministic given the same catalogue and request. */
  score: number;
  signals: ScoreSignal[];
  why: string;
  /** True when `why` came from the language model rather than the template. */
  whyGenerated: boolean;
  /**
   * The long-form answer to "why this API, for *my* project".
   *
   * `why` is a one-line verdict aimed at someone comparing options. `purpose`
   * is the paragraph a founder reads once, before they have decided anything:
   * what this API does inside their specific product, in their own vocabulary.
   * They are deliberately separate — compressing both into one field produced
   * a sentence that was too long to scan and too short to explain.
   */
  purpose: string;
  /** True when `purpose` came from the language model rather than the template. */
  purposeGenerated: boolean;
}

export interface Recommendation {
  feature: string;
  capability: CapabilityId;
  priority: ExtractedFeature['priority'];
  confidence: number;
  recommended: RecommendedApi;
  alternatives: RecommendedApi[];
  /** Names present in the catalogue but ruled out, with the reason. */
  ruledOut: { name: string; reason: string }[];
}

export interface CostLine {
  apiName: string;
  capability: CapabilityId;
  monthlyBase: number;
  usageCost: number;
  total: number;
  unit: string;
  estimatedUnits: number;
  withinFreeTier: boolean;
}

export interface CostEstimate {
  expectedUsers: number;
  currency: 'USD';
  lines: CostLine[];
  monthlyTotal: number;
  monthlyTotalFreeTierOnly: number;
  note: string;
}

export interface StackChoice {
  layer: string;
  choice: string;
  reason: string;
  apiId: string | null;
  url: string | null;
}

export interface StackRecommendation {
  choices: StackChoice[];
  summary: string;
}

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

export interface RecommendationResponse {
  requestId: string;
  idea: string;
  generatedAt: string;
  /** Plain capability labels, in the shape the original spec asked for. */
  features: string[];
  extracted: ExtractedFeature[];
  recommendations: Recommendation[];
  costEstimate: CostEstimate | null;
  stack: StackRecommendation | null;
  roadmap: RoadmapStep[];
  meta: {
    catalogueSize: number;
    llmUsed: boolean;
    extractionSource: 'llm' | 'deterministic';
    explanationSource: 'llm' | 'template';
    durationMs: number;
    cached: boolean;
    warnings: string[];
  };
}

/* ------------------------------------------------------------------ */
/* Admin + catalogue browsing                                          */
/* ------------------------------------------------------------------ */

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiListQuery {
  q?: string;
  categoryId?: string;
  capability?: CapabilityId;
  difficulty?: Difficulty;
  requiresApiKey?: boolean;
  page?: number;
  pageSize?: number;
  sort?: 'name' | 'popularity' | 'updated';
}

/**
 * `source` is optional on the way in and defaults to 'curated'. A row created
 * by hand in the admin panel is curated by definition — the person filling the
 * form is the review — so making them declare it would be asking a question
 * with only one sensible answer.
 */
export type ApiUpsert = Omit<
  ApiRecord,
  'id' | 'createdAt' | 'updatedAt' | 'categoryName' | 'source'
> &
  Partial<Pick<ApiRecord, 'id' | 'source'>>;

export interface UrlValidationResult {
  ok: boolean;
  url: string;
  normalised: string | null;
  problems: string[];
  /** True when the host is on the provider's own domain rather than a third party. */
  officialDomain: boolean;
  expectedDomains: string[];
}

export interface ApiError {
  error: string;
  message: string;
  details?: unknown;
}
