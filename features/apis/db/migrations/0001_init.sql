-- ValWithProof API Recommendation Engine
-- Migration 0001: catalogue schema
--
-- Run this in the Supabase SQL editor, or with:
--   psql "$SUPABASE_DB_URL" -f db/migrations/0001_init.sql
--
-- Design notes worth knowing before you change anything here:
--
--   * api_key_url is nullable ON PURPOSE. NULL means "this service genuinely
--     needs no key" (Open-Meteo, Frankfurter), which is different from "we
--     haven't filled it in yet". requires_api_key carries that distinction so
--     the UI can show a "No API Key Required" badge instead of a dead button.
--
--   * capabilities live in a join table rather than a text[] column. One API
--     legitimately serves several capabilities (OpenAI covers seven), and the
--     recommendation engine queries by capability on every request, so it
--     needs an index it can actually use.
--
--   * alternatives are stored as slugs, not foreign keys, so a curator can
--     reference an API that has not been added to the catalogue yet without
--     the insert failing. Resolution happens in the application layer.

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

/* ------------------------------------------------------------------ */
/* categories                                                          */
/* ------------------------------------------------------------------ */

create table if not exists api_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text not null default '',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

/* ------------------------------------------------------------------ */
/* apis                                                                */
/* ------------------------------------------------------------------ */

create table if not exists apis (
  id                  uuid primary key default gen_random_uuid(),
  category_id         uuid not null references api_categories(id) on delete restrict,
  slug                text not null unique,
  name                text not null,

  website             text not null,
  documentation_url   text not null,
  -- NULL = no key needed. See note at the top of this file.
  api_key_url         text,
  requires_api_key    boolean not null default true,

  pricing_model       text not null,
  free_tier           text,
  pricing_notes       text,
  -- Indicative unit economics used by the cost estimator.
  cost_model          jsonb,

  difficulty          text not null default 'Moderate',

  popularity_score    int not null default 50,
  documentation_score int not null default 50,
  community_score     int not null default 50,
  reliability_score   int not null default 50,
  scalability_score   int not null default 50,

  logo_url            text,
  description         text not null,
  best_for            text not null default '',
  sdk_languages       text[] not null default '{}',
  install_command     text,
  alternatives        text[] not null default '{}',
  regions             text[] not null default '{}',
  tags                text[] not null default '{}',

  -- 'curated' = reviewed by hand, key page opened, sub-scores are editorial.
  -- 'directory' = bulk import; capabilities inferred, sub-scores derived from
  -- a single popularity number. Kept on the row because the ranker and the UI
  -- both need to know which kind of evidence they are looking at.
  source              text not null default 'curated',

  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint apis_source_check
    check (source in ('curated', 'directory')),
  constraint apis_difficulty_check
    check (difficulty in ('Easy', 'Moderate', 'Advanced')),
  constraint apis_pricing_model_check
    check (pricing_model in ('Free', 'Free Tier', 'Free + Usage', 'Usage Based',
                             'Subscription', 'Freemium', 'Open Source')),
  constraint apis_score_range_check
    check (popularity_score between 0 and 100
       and documentation_score between 0 and 100
       and community_score between 0 and 100
       and reliability_score between 0 and 100
       and scalability_score between 0 and 100),
  -- Every URL we ever hand to window.open must be https. Enforced here as
  -- well as in the application so a bad row cannot be inserted by hand.
  constraint apis_https_website_check
    check (website ~ '^https://'),
  constraint apis_https_docs_check
    check (documentation_url ~ '^https://'),
  constraint apis_https_key_url_check
    check (api_key_url is null or api_key_url ~ '^https://'),
  -- Keeps requires_api_key honest against api_key_url.
  constraint apis_key_url_consistency_check
    check ((requires_api_key = false and api_key_url is null)
        or (requires_api_key = true))
);

/* ------------------------------------------------------------------ */
/* capabilities join                                                   */
/* ------------------------------------------------------------------ */

create table if not exists api_capabilities (
  api_id     uuid not null references apis(id) on delete cascade,
  capability text not null,
  -- 0-1. How central this capability is to the product. OpenAI is a 1.0 for
  -- llm and a 0.7 for speech_to_text: it does both, but one is the point.
  strength   numeric(3,2) not null default 1.00,
  primary key (api_id, capability),
  constraint api_capabilities_strength_check check (strength between 0 and 1)
);

/* ------------------------------------------------------------------ */
/* recommendation log - what the engine actually returned                */
/* ------------------------------------------------------------------ */

create table if not exists recommendation_requests (
  id                 uuid primary key default gen_random_uuid(),
  idea               text not null,
  stage              text,
  region             text,
  expected_users     int,
  extracted_features text[] not null default '{}',
  recommended_slugs  text[] not null default '{}',
  llm_used           boolean not null default false,
  duration_ms        int,
  created_at         timestamptz not null default now()
);

/* ------------------------------------------------------------------ */
/* indexes                                                             */
/* ------------------------------------------------------------------ */

create index if not exists apis_category_idx        on apis (category_id);
create index if not exists apis_active_idx          on apis (is_active) where is_active;
create index if not exists apis_popularity_idx      on apis (popularity_score desc);
create index if not exists apis_name_trgm_idx       on apis using gin (name gin_trgm_ops);
create index if not exists apis_description_trgm_idx on apis using gin (description gin_trgm_ops);
create index if not exists apis_tags_idx            on apis using gin (tags);
create index if not exists apis_regions_idx         on apis using gin (regions);
create index if not exists api_capabilities_cap_idx on api_capabilities (capability);

/* ------------------------------------------------------------------ */
/* updated_at maintenance                                              */
/* ------------------------------------------------------------------ */

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists apis_set_updated_at on apis;
create trigger apis_set_updated_at
  before update on apis
  for each row execute function set_updated_at();

drop trigger if exists api_categories_set_updated_at on api_categories;
create trigger api_categories_set_updated_at
  before update on api_categories
  for each row execute function set_updated_at();

/* ------------------------------------------------------------------ */
/* row level security                                                  */
/* ------------------------------------------------------------------ */
-- The catalogue is public read: the frontend can browse it with the anon key.
-- Writes require the service role, which only the backend holds. That is why
-- the admin panel calls our Express API rather than Supabase directly.

alter table api_categories           enable row level security;
alter table apis                     enable row level security;
alter table api_capabilities         enable row level security;
alter table recommendation_requests  enable row level security;

drop policy if exists "categories are publicly readable" on api_categories;
create policy "categories are publicly readable"
  on api_categories for select using (true);

drop policy if exists "active apis are publicly readable" on apis;
create policy "active apis are publicly readable"
  on apis for select using (is_active);

drop policy if exists "capabilities are publicly readable" on api_capabilities;
create policy "capabilities are publicly readable"
  on api_capabilities for select using (true);

-- No select policy on recommendation_requests: inserts happen through the
-- service role and nobody reads other people's ideas.

/* ------------------------------------------------------------------ */
/* convenience view                                                    */
/* ------------------------------------------------------------------ */

create or replace view apis_with_capabilities as
select
  a.*,
  c.slug as category_slug,
  c.name as category_name,
  coalesce(
    (select array_agg(ac.capability order by ac.capability)
       from api_capabilities ac where ac.api_id = a.id),
    '{}'
  ) as capabilities
from apis a
join api_categories c on c.id = a.category_id;
