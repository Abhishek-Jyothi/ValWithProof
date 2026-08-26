/**
 * Turns data/api_directory_dataset.csv into src/domain/directoryCatalogue.ts.
 *
 *   npm run import:directory
 *
 * The directory is a wide, shallow dataset: 759 rows with a name, a category,
 * a description, a popularity score and not much else. The curated catalogue
 * is narrow and deep — vetted key pages, editorial sub-scores, cost models,
 * capability links. Merging them naively would let inferred data masquerade as
 * reviewed data, so this script is explicit about what it is inventing:
 *
 *   capabilities   derived from category plus keyword rules over name and
 *                  description. Capped at three, with strengths attached, so a
 *                  row cannot win a category simply by claiming to cover it.
 *   sub-scores     deterministic functions of the one score the CSV supplies.
 *                  They are not measurements and are not presented as such.
 *   key URL        derived from the provider's own website, then re-checked
 *                  with the same registrable-domain rule the server enforces.
 *                  Anything that would not pass is dropped to the site root,
 *                  and anything still failing becomes null.
 *
 * Every generated row carries source: 'directory', which the ranker reads as a
 * reason to prefer a hand-reviewed entry in a close call, and which the UI
 * shows on the key button. Regenerating is safe: the file is fully rewritten,
 * and curated rows always win a slug or name collision.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CapabilityId, Difficulty, PricingModel } from '@vwp/shared';

import { CATEGORIES, CURATED_APIS, type SeedApi } from '../domain/catalogue.js';
import { registrableDomain } from '../lib/urls.js';

// Both paths are resolved from the repository root rather than from this
// file's own depth, so the script behaves identically whether it is run from
// src/ through tsx or from dist/ after a compile.
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const csvFile = resolve(repoRoot, 'data/api_directory_dataset.csv');
const outFile = resolve(repoRoot, 'server/src/domain/directoryCatalogue.ts');

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

/** Minimal RFC-4180 reader: quoted fields, doubled quotes, embedded commas. */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;

    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const header = rows.shift();
  if (!header) return [];
  return rows
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/* ------------------------------------------------------------------ */
/* Mapping tables                                                      */
/* ------------------------------------------------------------------ */

/** CSV category name -> catalogue category slug. */
const CATEGORY_SLUG: Record<string, string> = {
  'AI & Machine Learning': 'ai',
  'Payments & Billing': 'payments',
  'Database & Backend': 'backend',
  'Analytics & Monitoring': 'observability',
  'Email & Messaging': 'messaging',
  Authentication: 'auth',
  'Storage & Media': 'storage',
  'Voice & Video': 'media',
  'Search & Vector': 'search',
};

/**
 * The capability a row falls back to when no keyword rule fires.
 *
 * A single capability per category is not good enough for the heterogeneous
 * ones. "Email & Messaging" holds SendGrid and Discord, and defaulting both to
 * transactional email put the Discord API in the alternatives list for email
 * receipts — wrong in a way that is obvious on screen. So each category gets
 * an ordered list, and only the last entry is a true default.
 */
const CATEGORY_FALLBACK: Record<string, [RegExp, CapabilityId][]> = {
  messaging: [
    [/e-?mail|smtp|newsletter|campaign|inbox|deliverabilit/, 'email'],
    [/\bsms\b|whatsapp|text message|\bmms\b|\brcs\b|viber/, 'sms'],
    [/push/, 'push_notifications'],
    [/chat|bot|conversation|community|guild|channel|help ?desk|ticket|engagement|feed/, 'in_app_notifications'],
    [/.^/, 'email'],
  ],
  media: [
    [/live ?stream|\bvod\b|playback|transcod|encoding|video host/, 'video_streaming'],
    [/transcri|speech/, 'speech_to_text'],
    [/.^/, 'video_calling'],
  ],
  observability: [
    [/error|crash|exception|\bapm\b/, 'error_monitoring'],
    [/\blogs?\b|logging|syslog/, 'logging'],
    [/feature flag|toggle/, 'feature_flags'],
    [/.^/, 'analytics'],
  ],
  backend: [
    [/\bcache\b|caching|redis|memcach/, 'caching'],
    [/queue|job|worker|workflow|broker|event bus/, 'background_jobs'],
    [/deploy|hosting|serverless|\bpaas\b/, 'hosting'],
    [/.^/, 'database'],
  ],
  search: [
    [/vector|embedding|semantic|similarity/, 'vector_search'],
    [/.^/, 'search'],
  ],
  ai: [
    [/transcri|speech[- ]to[- ]text/, 'speech_to_text'],
    [/text[- ]to[- ]speech|voice synth/, 'text_to_speech'],
    [/image|diffusion/, 'image_generation'],
    [/\bocr\b|vision|document/, 'vision_ocr'],
    [/.^/, 'llm'],
  ],
  storage: [
    [/\bcdn\b|content delivery|edge/, 'cdn'],
    [/upload/, 'file_upload'],
    [/.^/, 'storage'],
  ],
  payments: [[/.^/, 'payments']],
  auth: [[/.^/, 'auth']],
};

const PRICING: Record<string, PricingModel> = {
  Freemium: 'Freemium',
  'Usage-based': 'Usage Based',
  Paid: 'Subscription',
  'Open Source': 'Open Source',
  Free: 'Free',
};

/**
 * Integration difficulty inferred from the auth scheme, which is the single
 * best predictor of it. Signing a request yourself is a different afternoon
 * from pasting a bearer token.
 */
const AUTH_DIFFICULTY: Record<string, Difficulty> = {
  None: 'Easy',
  'API Key': 'Easy',
  'Bearer Token': 'Easy',
  'Basic Auth': 'Moderate',
  JWT: 'Moderate',
  'OAuth 2.0': 'Moderate',
  'HMAC Signature': 'Advanced',
  'AWS SigV4': 'Advanced',
  mTLS: 'Advanced',
};

/**
 * Keyword rules, most specific first. A row keeps its category capability plus
 * at most two matches from here, because breadth beats focus otherwise: a row
 * claiming six capabilities would look maximally strong at all six.
 */
const CAPABILITY_RULES: [CapabilityId, RegExp][] = [
  ['speech_to_text', /speech[- ]to[- ]text|transcri|\bstt\b|\basr\b|voice recognition/],
  ['text_to_speech', /text[- ]to[- ]speech|\btts\b|voice synthesis|speech synthesis|voice clon/],
  ['image_generation', /image generation|text[- ]to[- ]image|diffusion|generate images|image model/],
  ['vision_ocr', /\bocr\b|document ai|document understanding|vision|image recognition|object detection|extract.*document/],
  ['embeddings', /embedding/],
  ['vector_search', /vector|semantic search|similarity search|\brag\b|retrieval/],
  ['moderation', /moderation|content safety|nsfw|abuse detection|toxicity/],
  ['translation', /translat|localis|localiz|\bi18n\b/],
  ['llm', /\bllm\b|language model|\bgpt\b|chat completion|generative text|\bagents?\b|prompt/],

  ['subscriptions', /subscription|recurring|invoic|billing|dunning|merchant of record/],
  ['kyc_identity', /\bkyc\b|\bkyb\b|identity verification|\baml\b|document verification|age verification/],
  ['currency_fx', /exchange rate|currency|forex|\bfx\b/],
  // "transaction" without the word boundary also matches "transactional email",
  // which put Amazon SES in the payments index. Cheap bug, visible on screen.
  ['payments', /payment|checkout|card processing|payout|\btransactions?\b|wallet|\bupi\b/],

  ['sms', /\bsms\b|text message|whatsapp|rcs\b/],
  ['push_notifications', /push notification|\bapns\b|\bfcm\b/],
  ['in_app_notifications', /in[- ]app notification|notification feed|notification infrastructure|activity feed/],
  ['email', /\bemail\b|\bsmtp\b|transactional mail|newsletter|inbox/],

  ['video_calling', /video call|voice call|webrtc|conferencing|meeting|telephony|\bsip\b/],
  ['video_streaming', /live stream|streaming|\bhls\b|video host|transcod|encoding|\bvod\b|playback/],
  ['realtime', /realtime|real[- ]time|websocket|pub\/?sub|presence|live sync|broadcast channel/],

  ['error_monitoring', /error track|error monitor|crash report|exception|\bapm\b|performance monitor/],
  ['logging', /\blog\b|logging|log management/],
  ['feature_flags', /feature flag|feature toggle/],
  ['ab_testing', /a\/b test|experiment|split test/],
  ['analytics', /analytics|product insight|event tracking|dashboards?|business intelligence|attribution/],

  ['caching', /\bcache\b|caching|redis|memcach|key[- ]value store/],
  ['background_jobs', /queue|background job|worker|workflow|task runner|\bcron\b|message broker|event bus/],
  ['database', /database|postgres|mysql|\bsql\b|nosql|datastore|data warehouse|\borm\b/],

  ['file_upload', /upload/],
  ['cdn', /\bcdn\b|content delivery|edge network/],
  ['storage', /object storage|file storage|\bs3\b|bucket|asset management|media storage/],
  ['pdf_generation', /\bpdf\b|document generation|e[- ]?signature|esign/],

  ['web_scraping', /scrap|crawl|web data extraction/],
  ['hosting', /hosting|deploy|serverless|platform as a service|\bpaas\b/],
  ['maps_location', /\bmaps?\b|routing|navigation|places api|directions/],
  ['geocoding', /geocod|address lookup|ip geolocation|reverse geo/],
  ['weather', /weather|forecast|climate/],
  ['scheduling', /calendar|scheduling|appointment|booking/],
  ['crm', /\bcrm\b|customer data platform|contact management|sales pipeline/],
  ['support_chat', /help ?desk|live chat|support ticket|customer support|knowledge base/],
  ['search', /\bsearch\b|full[- ]text|faceted|autocomplete/],
  ['auth', /\bauth\b|\bsso\b|\boauth\b|single sign|login|passwordless|\bmfa\b|\bsaml\b|identity provider|passkey/],
];

/**
 * Consoles that genuinely live on a subdomain of the provider's own site.
 * Only used when it survives the same registrable-domain check the server
 * applies, so a wrong guess here degrades to the site root rather than
 * shipping a link that fails validation.
 */
const CONSOLE_HOST: Record<string, string> = {
  'openai.com': 'https://platform.openai.com/api-keys',
  'anthropic.com': 'https://console.anthropic.com/settings/keys',
  'google.com': 'https://aistudio.google.com/app/apikey',
  'stripe.com': 'https://dashboard.stripe.com/apikeys',
  'twilio.com': 'https://console.twilio.com',
  'cloudflare.com': 'https://dash.cloudflare.com',
  'supabase.com': 'https://supabase.com/dashboard',
  'mongodb.com': 'https://cloud.mongodb.com',
  'algolia.com': 'https://dashboard.algolia.com/account/api-keys',
  'sentry.io': 'https://sentry.io/settings/account/api/auth-tokens/',
  'mixpanel.com': 'https://mixpanel.com/settings/project',
  'amplitude.com': 'https://analytics.amplitude.com',
  'datadoghq.com': 'https://app.datadoghq.com/organization-settings/api-keys',
  'pinecone.io': 'https://app.pinecone.io',
  'elevenlabs.io': 'https://elevenlabs.io/app/settings/api-keys',
  'deepgram.com': 'https://console.deepgram.com',
  'assemblyai.com': 'https://www.assemblyai.com/app/account',
  'replicate.com': 'https://replicate.com/account/api-tokens',
  'huggingface.co': 'https://huggingface.co/settings/tokens',
  'groq.com': 'https://console.groq.com/keys',
  'mistral.ai': 'https://console.mistral.ai/api-keys',
  'cohere.com': 'https://dashboard.cohere.com/api-keys',
  'openrouter.ai': 'https://openrouter.ai/keys',
  'resend.com': 'https://resend.com/api-keys',
  'sendgrid.com': 'https://app.sendgrid.com/settings/api_keys',
  'postmarkapp.com': 'https://account.postmarkapp.com',
  'mailgun.com': 'https://app.mailgun.com/settings/api_security',
  'auth0.com': 'https://manage.auth0.com',
  'clerk.com': 'https://dashboard.clerk.com',
  'okta.com': 'https://developer.okta.com',
  'razorpay.com': 'https://dashboard.razorpay.com',
  'paypal.com': 'https://developer.paypal.com/dashboard',
  'vercel.com': 'https://vercel.com/account/tokens',
  'netlify.com': 'https://app.netlify.com/user/applications',
  'cloudinary.com': 'https://console.cloudinary.com',
  'mux.com': 'https://dashboard.mux.com',
  'agora.io': 'https://console.agora.io',
  'daily.co': 'https://dashboard.daily.co',
  'getstream.io': 'https://dashboard.getstream.io',
  'posthog.com': 'https://app.posthog.com',
  'redis.io': 'https://app.redislabs.com',
  'upstash.com': 'https://console.upstash.com',
  'neon.tech': 'https://console.neon.tech',
  'planetscale.com': 'https://app.planetscale.com',
  'railway.app': 'https://railway.app/account/tokens',
  'render.com': 'https://dashboard.render.com',
  'fly.io': 'https://fly.io/dashboard',
  'linode.com': 'https://cloud.linode.com/profile/tokens',
  'digitalocean.com': 'https://cloud.digitalocean.com/account/api/tokens',
  'meilisearch.com': 'https://cloud.meilisearch.com',
  'typesense.org': 'https://cloud.typesense.org',
  'qdrant.tech': 'https://cloud.qdrant.io',
  'weaviate.io': 'https://console.weaviate.cloud',
  'stability.ai': 'https://platform.stability.ai/account/keys',
  'segment.com': 'https://app.segment.com',
  'logrocket.com': 'https://app.logrocket.com',
  'bugsnag.com': 'https://app.bugsnag.com',
  'newrelic.com': 'https://one.newrelic.com/api-keys',
};

/* ------------------------------------------------------------------ */
/* Derivation                                                          */
/* ------------------------------------------------------------------ */

const clamp = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const normaliseName = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function safeUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/**
 * A key page on the provider's own registrable domain, or null.
 *
 * The check is the server's own, not an approximation of it: a derived URL
 * that would be refused at render time is worse than no URL, because the user
 * sees a button that cannot be trusted to open.
 */
function deriveKeyUrl(website: string): string | null {
  const site = safeUrl(website);
  if (!site || site.protocol !== 'https:') return null;

  const domain = registrableDomain(site.hostname);
  const candidates = [CONSOLE_HOST[domain], `https://${site.hostname}`].filter(
    (c): c is string => typeof c === 'string',
  );

  for (const candidate of candidates) {
    const parsed = safeUrl(candidate);
    if (!parsed || parsed.protocol !== 'https:') continue;
    if (registrableDomain(parsed.hostname) !== domain) continue;
    return parsed.toString().replace(/\/$/, '');
  }
  return null;
}

/** The category's fallback capability, refined by what the row actually says. */
function categoryCapability(categorySlug: string, haystack: string): CapabilityId {
  const rules = CATEGORY_FALLBACK[categorySlug];
  if (!rules) return 'database';
  for (const [pattern, cap] of rules) {
    if (pattern.test(haystack)) return cap;
  }
  return rules[rules.length - 1]![1];
}

/**
 * At most three capabilities per row, strongest evidence first.
 *
 * A keyword hit on the row's own text beats a capability inherited from its
 * category, so it leads. The category capability is always kept as well, even
 * when keywords disagree, because it is what makes the row findable at all —
 * but it is kept as a secondary, which the strength table scores at 0.55.
 *
 * The cap of three is the point. Nothing stops a description from matching six
 * rules, and a row claiming six capabilities would look maximally strong at
 * all six: breadth would beat focus, which is the exact failure the curated
 * strength table exists to prevent.
 */
function deriveCapabilities(row: Record<string, string>, categorySlug: string): CapabilityId[] {
  const haystack = `${row.name} ${row.description}`.toLowerCase();
  const fallback = categoryCapability(categorySlug, haystack);

  const matched: CapabilityId[] = [];
  for (const [cap, pattern] of CAPABILITY_RULES) {
    if (pattern.test(haystack) && !matched.includes(cap)) matched.push(cap);
    if (matched.length === 2) break;
  }

  // Keyword evidence that agrees with the category is the strongest signal
  // there is, so it leads. Redis Cloud matches both caching and vector search;
  // it is a cache that also does vectors, not the other way round.
  const ordered = matched.includes(fallback)
    ? [fallback, ...matched.filter((cap) => cap !== fallback)]
    : [...matched, fallback];

  return [...new Set(ordered)].slice(0, 3);
}

function bestForLine(row: Record<string, string>, freeTier: string | null): string {
  const base = `Teams already on ${row.provider ?? 'this provider'} or shopping the ${(row.category ?? '').toLowerCase()} category`;
  if (freeTier) return `${base}; there is a free tier (${freeTier}) to try it on.`;
  return `${base}. Paid from the first call, so price it before you build on it.`;
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

const rows = parseCsv(readFileSync(csvFile, 'utf8'));

const curatedSlugs = new Set(CURATED_APIS.map((a) => a.slug));
const curatedNames = new Set(CURATED_APIS.map((a) => normaliseName(a.name)));
const categorySlugs = new Set(CATEGORIES.map((c) => c.slug));

const seen = new Set<string>();
const apis: SeedApi[] = [];
const strengths: Record<string, Partial<Record<CapabilityId, number>>> = {};
const skipped: string[] = [];

for (const row of rows) {
  const categorySlug = CATEGORY_SLUG[row.category ?? ''];
  if (!categorySlug || !categorySlugs.has(categorySlug)) {
    skipped.push(`${row.name}: unmapped category "${row.category}"`);
    continue;
  }

  const slug = slugify(row.name ?? '');
  if (!slug) {
    skipped.push('row with no usable name');
    continue;
  }

  // Curated always wins. The hand-vetted row has a checked key page and real
  // sub-scores; replacing it with an inferred one would be a downgrade.
  if (curatedSlugs.has(slug) || curatedNames.has(normaliseName(row.name ?? ''))) continue;
  if (seen.has(slug)) continue;
  seen.add(slug);

  const website = safeUrl(row.website ?? '');
  const docs = safeUrl(row.docs_url ?? '');
  if (!website || website.protocol !== 'https:' || !docs || docs.protocol !== 'https:') {
    skipped.push(`${row.name}: website or docs url is not https`);
    continue;
  }

  const pop = clamp(Number(row.popularity_score ?? 50));
  const hasFree = (row.has_free_tier ?? '').toLowerCase() === 'yes';
  const freeTier = hasFree ? (row.rate_limit || 'Free tier available') : null;
  const caps = deriveCapabilities(row, categorySlug);

  apis.push({
    slug,
    name: row.name!,
    category: categorySlug,
    website: website.toString().replace(/\/$/, ''),
    docs: docs.toString(),
    keyUrl: (row.auth_type ?? '') === 'None' ? null : deriveKeyUrl(website.toString()),
    pricing: PRICING[row.pricing_model ?? ''] ?? 'Freemium',
    freeTier,
    pricingNotes: `${row.pricing_model} pricing${row.rate_limit ? `; quoted limit: ${row.rate_limit}` : ''}. Imported from the API directory — check the provider's page before budgeting.`,
    cost: null,
    difficulty: AUTH_DIFFICULTY[row.auth_type ?? ''] ?? 'Moderate',
    // All five derive from the one score the CSV carries. Documented as
    // inferred on the record itself so nothing downstream mistakes them for
    // the curated editorial numbers.
    pop,
    docsScore: clamp(pop * 0.9 + 8),
    community: clamp(pop * 0.95),
    reliability: clamp(pop * 0.85 + 12),
    scalability: clamp(pop * 0.8 + 14),
    description: row.description || `${row.name} from ${row.provider}.`,
    bestFor: bestForLine(row, freeTier),
    sdk: (row.sdk_languages ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    install: null,
    caps,
    alts: [],
    regions: [],
    tags: [
      (row.protocol ?? '').toLowerCase().replace(/[^a-z]/g, '') || 'rest',
      slugify(row.auth_type ?? ''),
      hasFree ? 'free-tier' : 'paid',
      'directory',
    ].filter(Boolean),
    source: 'directory',
  });

  // Primary capability at full strength, inferred extras deliberately below
  // it, so a directory row cannot outrank a focused provider in a category it
  // only touches in passing.
  strengths[slug] = Object.fromEntries(
    caps.map((cap, i) => [cap, i === 0 ? 1.0 : 0.55]),
  ) as Partial<Record<CapabilityId, number>>;
}

apis.sort((a, b) => a.slug.localeCompare(b.slug));

/* ------------------------------------------------------------------ */
/* Emit                                                                */
/* ------------------------------------------------------------------ */

const header = `/**
 * GENERATED FILE — do not edit by hand.
 *
 * Produced by \`npm run import:directory\` from data/api_directory_dataset.csv.
 * Every row here is inferred rather than curated: capabilities come from
 * keyword rules, the five sub-scores are functions of the directory's single
 * popularity number, and key pages are derived from the provider's own domain
 * and re-checked against the server's registrable-domain rule.
 *
 * That is why each row carries source: 'directory'. The ranker uses it to
 * prefer a hand-reviewed entry in a close call, and the UI uses it to say
 * where the key link came from. Edit the importer, not this file.
 *
 * ${apis.length} rows across ${new Set(apis.map((a) => a.category)).size} categories.
 */
import type { CapabilityId } from '@vwp/shared';

import type { SeedApi } from './catalogue.js';

export const DIRECTORY_APIS: SeedApi[] = ${JSON.stringify(apis, null, 2)};

export const DIRECTORY_CAPABILITY_STRENGTH: Record<
  string,
  Partial<Record<CapabilityId, number>>
> = ${JSON.stringify(strengths, null, 2)};
`;

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, header, 'utf8');

const withKey = apis.filter((a) => a.keyUrl !== null).length;
const capCounts = new Map<string, number>();
for (const api of apis) for (const cap of api.caps) capCounts.set(cap, (capCounts.get(cap) ?? 0) + 1);

console.log(`Read      ${rows.length} rows from the directory CSV`);
console.log(`Wrote     ${apis.length} rows to ${outFile}`);
console.log(`Skipped   ${rows.length - apis.length} (${skipped.length} rejected, ${rows.length - apis.length - skipped.length} already curated)`);
console.log(`Key pages ${withKey} derived, ${apis.length - withKey} left null`);
console.log(
  `Capabilities covered: ${[...capCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `${c}=${n}`)
    .join(' ')}`,
);
if (skipped.length > 0) {
  console.log(`\nRejected rows:\n  ${skipped.slice(0, 20).join('\n  ')}`);
}
