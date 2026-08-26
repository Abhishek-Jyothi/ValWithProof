/**
 * Thin client for any OpenAI-compatible chat-completions endpoint.
 *
 * No SDK dependency on purpose. The surface we use is one POST, and going
 * through fetch means the same code talks to OpenAI, OpenRouter, Groq,
 * Together or a local server by changing LLM_BASE_URL. That matters here
 * because model availability changes on a timescale of weeks and this code
 * should not need editing when it does.
 *
 * The model is never given authority over facts. It sees a capability enum and
 * writes prose about APIs that have already been chosen from the database.
 * Everything it returns is validated before use.
 */
import { config } from '../config.js';
import { logger } from '../lib/logger.js';

export interface ChatOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
}

export function llmAvailable(): boolean {
  return config.llm.enabled && Boolean(config.llm.apiKey);
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
  error?: { message?: string };
}

async function post(options: ChatOptions, attempt: number): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.llm.timeoutMs);

  try {
    const response = await fetch(`${config.llm.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.llm.apiKey}`,
      },
      body: JSON.stringify({
        model: config.llm.model,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: options.system },
          { role: 'user', content: options.user },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      // 4xx other than 429 will not succeed on retry; fail fast.
      const retryable = response.status === 429 || response.status >= 500;
      logger.warn(
        { status: response.status, attempt, retryable, body: body.slice(0, 300) },
        'LLM request failed',
      );
      if (!retryable) return null;
      throw new Error(`LLM ${response.status}`);
    }

    const json = (await response.json()) as ChatCompletionResponse;
    return json.choices?.[0]?.message?.content ?? null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask the model for JSON and return it parsed, or null.
 *
 * Null is a first-class outcome here, not an error path bolted on: every
 * caller has a deterministic fallback ready, so "the model did not answer" is
 * an ordinary thing that happens rather than a failure to propagate.
 */
export async function chatJson<T>(options: ChatOptions): Promise<T | null> {
  if (!llmAvailable()) return null;

  for (let attempt = 0; attempt <= config.llm.maxRetries; attempt += 1) {
    try {
      const content = await post(options, attempt);
      if (!content) return null;
      const parsed = parseJson<T>(content);
      if (parsed) return parsed;
      logger.warn({ attempt, sample: content.slice(0, 200) }, 'LLM returned unparseable JSON');
    } catch (error) {
      if (attempt === config.llm.maxRetries) {
        logger.warn({ error }, 'LLM request exhausted retries');
        return null;
      }
      // Exponential backoff with a small floor.
      await sleep(250 * 2 ** attempt);
    }
  }
  return null;
}

/** Models sometimes wrap JSON in prose or a fenced block despite instructions. */
function parseJson<T>(content: string): T | null {
  const trimmed = content.trim();
  const candidates = [
    trimmed,
    trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```$/, ''),
  ];
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      /* try the next shape */
    }
  }
  return null;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
