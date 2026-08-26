/**
 * Environment configuration.
 *
 * Every external dependency is optional. Missing Supabase credentials fall
 * back to the in-memory catalogue; a missing LLM key falls back to the
 * deterministic extractor and templated explanations. The app boots either
 * way and reports which mode it is in, because a demo that dies on a missing
 * environment variable is worse than one that degrades.
 */
import 'dotenv/config';

const str = (key: string, fallback = ''): string => process.env[key]?.trim() || fallback;
const num = (key: string, fallback: number): number => {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const bool = (key: string, fallback: boolean): boolean => {
  const raw = process.env[key]?.toLowerCase();
  if (raw === undefined || raw === '') return fallback;
  return raw === 'true' || raw === '1' || raw === 'yes';
};

const supabaseUrl = str('SUPABASE_URL');
const supabaseServiceKey = str('SUPABASE_SERVICE_ROLE_KEY');
const llmApiKey = str('LLM_API_KEY') || str('OPENAI_API_KEY');

export const config = {
  env: str('NODE_ENV', 'development'),
  port: num('PORT', 4000),
  isProduction: str('NODE_ENV', 'development') === 'production',

  /** Comma-separated list, or '*' in development. */
  corsOrigins: str('CORS_ORIGINS', '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  supabase: {
    url: supabaseUrl,
    serviceRoleKey: supabaseServiceKey,
    /** Only true when both halves are present. One without the other is a misconfiguration. */
    enabled: Boolean(supabaseUrl && supabaseServiceKey),
  },

  llm: {
    apiKey: llmApiKey,
    /**
     * Base URL and model are both configurable because model names change far
     * faster than this code will. Anything speaking the OpenAI chat-completions
     * shape works here: OpenAI, OpenRouter, Groq, Together, a local server.
     */
    baseUrl: str('LLM_BASE_URL', 'https://api.openai.com/v1'),
    model: str('LLM_MODEL', 'gpt-4o-mini'),
    enabled: Boolean(llmApiKey) && bool('LLM_ENABLED', true),
    timeoutMs: num('LLM_TIMEOUT_MS', 25_000),
    maxRetries: num('LLM_MAX_RETRIES', 2),
  },

  cache: {
    ttlMs: num('CACHE_TTL_MS', 10 * 60 * 1000),
    maxEntries: num('CACHE_MAX_ENTRIES', 500),
  },

  rateLimit: {
    windowMs: num('RATE_LIMIT_WINDOW_MS', 60_000),
    maxRequests: num('RATE_LIMIT_MAX', 30),
  },

  admin: {
    /** Required for every write route. Unset means writes are refused outright. */
    token: str('ADMIN_TOKEN'),
    enabled: Boolean(str('ADMIN_TOKEN')),
  },

  /** Persist each recommendation request for later analysis. */
  logRequests: bool('LOG_RECOMMENDATION_REQUESTS', true),
} as const;

export type AppConfig = typeof config;

export function describeMode(): string {
  const store = config.supabase.enabled ? 'Supabase' : 'in-memory catalogue';
  const brain = config.llm.enabled ? `LLM (${config.llm.model})` : 'deterministic rules';
  const admin = config.admin.enabled ? 'enabled' : 'disabled (no ADMIN_TOKEN)';
  return `storage: ${store} | extraction: ${brain} | admin writes: ${admin}`;
}
