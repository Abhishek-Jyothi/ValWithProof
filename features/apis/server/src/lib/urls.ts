/**
 * URL validation for the Get API Key feature.
 *
 * This is the one place in the product where we hand a user a link and tell
 * them to paste a credential into whatever opens. That makes an unvalidated
 * api_key_url a phishing vector with our name on it, so the rules are strict
 * and enforced on write rather than on render:
 *
 *   - https only, no exceptions
 *   - the host must belong to the provider's own registrable domain, or to an
 *     explicitly recorded related domain (Google's console lives on
 *     google.com while the Gemini docs live on google.dev, and both are
 *     legitimate)
 *   - link shorteners, API marketplaces and affiliate wrappers are refused
 *     outright, because "official provider page" is the entire promise
 *
 * The database has matching CHECK constraints, so a bad row cannot be inserted
 * by going around the API either.
 */
import type { UrlValidationResult } from '@vwp/shared';

/**
 * Suffixes that need two labels to identify an organisation.
 * Small on purpose: this is not a public-suffix list implementation, it is the
 * subset that appears in developer tooling.
 */
const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'co.in', 'net.in', 'org.in',
  'com.au', 'net.au', 'org.au', 'co.jp', 'co.nz', 'com.br', 'com.sg',
  'co.za', 'com.mx', 'com.tr',
]);

/**
 * Hosts that must never appear as an API key page, whatever else is true.
 * A shortener hides the destination; a marketplace is not the provider.
 */
const NEVER_ALLOWED = [
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'buff.ly', 'rebrand.ly',
  'is.gd', 'cutt.ly', 'shorturl.at', 'lnkd.in',
  'rapidapi.com', 'apilayer.com', 'apisetu.gov.in',
  'medium.com', 'github.com', 'gist.github.com', 'youtube.com', 'youtu.be',
  'stackoverflow.com', 'reddit.com', 'notion.site', 'linktr.ee',
];

/**
 * Providers whose console genuinely lives on a different registrable domain
 * from their marketing site. Each entry is a deliberate, reviewed exception.
 */
const RELATED_DOMAINS: Record<string, string[]> = {
  'google.dev': ['google.com'],           // Gemini docs vs AI Studio
  'firebase.google.com': ['google.com'],
  'mapsplatform.google.com': ['google.com'],
  'aws.amazon.com': ['amazon.com'],
  'sendgrid.com': ['twilio.com'],          // SendGrid is part of Twilio
  'cloudflare.com': ['cloudflare.com'],
  'pages.cloudflare.com': ['cloudflare.com'],
  'assemblyai.com': ['assemblyai.com'],
  'getstream.io': ['getstream.io'],
  'withpersona.com': ['withpersona.com'],
  'lemonsqueezy.com': ['lemonsqueezy.com'],
  'paddle.com': ['paddle.com'],
  'openai.com': ['openai.com'],
  'firecrawl.dev': ['firecrawl.dev'],
  'qdrant.tech': ['qdrant.io'],            // docs on .tech, cloud console on .io
  'meilisearch.com': ['meilisearch.com'],
};

/** Approximate eTLD+1. */
export function registrableDomain(hostname: string): string {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  const labels = host.split('.');
  if (labels.length <= 2) return host;

  const lastTwo = labels.slice(-2).join('.');
  if (MULTI_PART_SUFFIXES.has(lastTwo) && labels.length >= 3) {
    return labels.slice(-3).join('.');
  }
  return lastTwo;
}

export interface ValidateOptions {
  /** The provider's canonical website, used to derive the expected domain. */
  website: string;
  /** Allow http for local development URLs. Never true in production. */
  allowInsecure?: boolean;
}

export function validateApiKeyUrl(
  rawUrl: string | null | undefined,
  options: ValidateOptions,
): UrlValidationResult {
  const problems: string[] = [];

  if (rawUrl === null || rawUrl === undefined || rawUrl.trim() === '') {
    return {
      ok: true,
      url: '',
      normalised: null,
      problems: [],
      officialDomain: true,
      expectedDomains: [],
    };
  }

  const url = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      ok: false,
      url,
      normalised: null,
      problems: ['That is not a valid URL.'],
      officialDomain: false,
      expectedDomains: [],
    };
  }

  if (parsed.protocol !== 'https:' && !options.allowInsecure) {
    problems.push('The URL must start with https:// — we will not send a user to an unencrypted page to create a secret.');
  }

  let websiteDomain = '';
  try {
    websiteDomain = registrableDomain(new URL(options.website).hostname);
  } catch {
    problems.push('The provider website is not a valid URL, so the domain cannot be checked.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const domain = registrableDomain(host);

  const blocked = NEVER_ALLOWED.find((bad) => host === bad || host.endsWith(`.${bad}`));
  if (blocked) {
    problems.push(
      `${blocked} is not the provider. This must link to the provider's own dashboard, not a shortener, marketplace or article.`,
    );
  }

  const websiteHost = safeHost(options.website);
  const related = [
    ...(RELATED_DOMAINS[websiteHost] ?? []),
    ...(RELATED_DOMAINS[websiteDomain] ?? []),
  ];
  const expectedDomains = [websiteDomain, ...related].filter(Boolean);
  const officialDomain = expectedDomains.includes(domain);

  if (!officialDomain && expectedDomains.length > 0) {
    problems.push(
      `Host "${host}" is not on the provider's domain. Expected one of: ${expectedDomains.join(', ')}. ` +
        `If this provider's console genuinely lives elsewhere, add the exception to RELATED_DOMAINS rather than loosening the check.`,
    );
  }

  if (parsed.search.includes('ref=') || parsed.search.includes('aff')) {
    problems.push('The URL contains what looks like a referral or affiliate parameter. Link to the clean page.');
  }

  // Normalise away tracking noise without changing where the link goes.
  parsed.hash = '';
  for (const param of ['utm_source', 'utm_medium', 'utm_campaign', 'ref', 'aff']) {
    parsed.searchParams.delete(param);
  }

  return {
    ok: problems.length === 0,
    url,
    normalised: problems.length === 0 ? parsed.toString() : null,
    problems,
    officialDomain,
    expectedDomains,
  };
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Website and documentation links get the same https treatment. */
export function validateHttpsUrl(url: string, label: string): string[] {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return [`${label} must start with https://`];
    return [];
  } catch {
    return [`${label} is not a valid URL.`];
  }
}
