/**
 * Emits db/seed/0002_seed.sql from the TypeScript catalogue.
 *
 *   npm run seed:sql
 *
 * Generating the SQL rather than maintaining it by hand means the offline
 * in-memory repository and the production database can never describe a
 * different world. Edit catalogue.ts, regenerate, apply.
 *
 * The output is idempotent: re-running it updates existing rows by slug
 * instead of failing or duplicating.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { APIS, CATEGORIES, type SeedApi } from '../domain/catalogue.js';
import { CAPABILITY_STRENGTH } from '../domain/capabilityStrength.js';

const here = dirname(fileURLToPath(import.meta.url));
const outFile = resolve(here, '../../../db/seed/0002_seed.sql');

/** Postgres string literal, or NULL. */
const q = (v: string | null | undefined): string =>
  v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`;

/** Postgres text[] literal. */
const arr = (values: string[] | undefined): string => {
  if (!values || values.length === 0) return `'{}'`;
  return `array[${values.map((v) => q(v)).join(', ')}]::text[]`;
};

const jsonb = (value: unknown): string =>
  value === null || value === undefined
    ? 'null'
    : `${q(JSON.stringify(value))}::jsonb`;

function apiInsert(api: SeedApi): string {
  const requiresKey = api.keyUrl !== null;
  return `insert into apis (
  category_id, slug, name, website, documentation_url, api_key_url,
  requires_api_key, pricing_model, free_tier, pricing_notes, cost_model,
  difficulty, popularity_score, documentation_score, community_score,
  reliability_score, scalability_score, logo_url, description, best_for,
  sdk_languages, install_command, alternatives, regions, tags, source, is_active
) values (
  (select id from api_categories where slug = ${q(api.category)}),
  ${q(api.slug)}, ${q(api.name)}, ${q(api.website)}, ${q(api.docs)}, ${q(api.keyUrl)},
  ${requiresKey}, ${q(api.pricing)}, ${q(api.freeTier ?? null)}, ${q(api.pricingNotes ?? null)},
  ${jsonb(api.cost ?? null)},
  ${q(api.difficulty)}, ${api.pop}, ${api.docsScore}, ${api.community},
  ${api.reliability}, ${api.scalability}, null, ${q(api.description)}, ${q(api.bestFor)},
  ${arr(api.sdk)}, ${q(api.install ?? null)}, ${arr(api.alts)}, ${arr(api.regions)},
  ${arr(api.tags)}, ${q(api.source ?? 'curated')}, true
)
on conflict (slug) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  website = excluded.website,
  documentation_url = excluded.documentation_url,
  api_key_url = excluded.api_key_url,
  requires_api_key = excluded.requires_api_key,
  pricing_model = excluded.pricing_model,
  free_tier = excluded.free_tier,
  pricing_notes = excluded.pricing_notes,
  cost_model = excluded.cost_model,
  difficulty = excluded.difficulty,
  popularity_score = excluded.popularity_score,
  documentation_score = excluded.documentation_score,
  community_score = excluded.community_score,
  reliability_score = excluded.reliability_score,
  scalability_score = excluded.scalability_score,
  description = excluded.description,
  best_for = excluded.best_for,
  sdk_languages = excluded.sdk_languages,
  install_command = excluded.install_command,
  alternatives = excluded.alternatives,
  regions = excluded.regions,
  tags = excluded.tags,
  source = excluded.source,
  is_active = true;`;
}

function capabilityInserts(api: SeedApi): string {
  const rows = api.caps.map((cap) => {
    const strength = CAPABILITY_STRENGTH[api.slug]?.[cap] ?? 1.0;
    return `  ((select id from apis where slug = ${q(api.slug)}), ${q(cap)}, ${strength.toFixed(2)})`;
  });
  return `insert into api_capabilities (api_id, capability, strength) values
${rows.join(',\n')}
on conflict (api_id, capability) do update set strength = excluded.strength;`;
}

function build(): string {
  const parts: string[] = [
    '-- GENERATED FILE - do not edit by hand.',
    '-- Source: server/src/domain/catalogue.ts',
    '-- Regenerate with: npm run seed:sql',
    '',
    'begin;',
    '',
    '-- categories -------------------------------------------------------',
  ];

  CATEGORIES.forEach((c, i) => {
    parts.push(
      `insert into api_categories (slug, name, description, sort_order)
values (${q(c.slug)}, ${q(c.name)}, ${q(c.description)}, ${i})
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order;`,
    );
  });

  parts.push('', '-- apis -------------------------------------------------------------');
  for (const api of APIS) parts.push(apiInsert(api), '');

  parts.push('-- capabilities ------------------------------------------------------');
  for (const api of APIS) parts.push(capabilityInserts(api), '');

  parts.push('commit;', '');
  return parts.join('\n');
}

const sql = build();
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, sql, 'utf8');
console.log(
  `wrote ${outFile}\n  ${CATEGORIES.length} categories, ${APIS.length} APIs, ` +
    `${APIS.reduce((n, a) => n + a.caps.length, 0)} capability links`,
);
