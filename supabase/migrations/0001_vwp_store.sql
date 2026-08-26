-- ─────────────────────────────────────────────────────────────────────────
-- ValWithProof — the store table.
--
-- One row per collection, each holding one JSON document. That shape is not
-- an accident and it is not laziness: everything above gateway/money/store.js
-- reads and writes "a named JSON document, under a critical section", and
-- modelling each collection properly in SQL would mean rewriting every module
-- that touches one. Worth doing one day; not worth doing as part of a deploy.
--
-- What this table has to provide that a file cannot:
--
--   DURABILITY      a container with an ephemeral filesystem loses the
--                   ledger on every restart. Postgres does not.
--   MUTUAL EXCLUSION across processes. See `version` below.
--
-- Run this once, in the Supabase SQL editor or with the Supabase CLI:
--
--   supabase db push
--   -- or paste this file into the SQL editor and press Run
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.vwp_store (
  collection  text primary key,
  value       jsonb       not null default '{}'::jsonb,

  -- The whole of the concurrency story.
  --
  -- The driver reads a row with its version, computes the next value, and
  -- writes it back with `where version = <the one it read>`. Postgres
  -- evaluates that predicate under the row lock it takes for the UPDATE, so
  -- of two writers racing on the same version exactly one matches a row and
  -- the other updates zero. The loser is told, re-reads, and runs its
  -- mutation again against what the winner actually wrote.
  --
  -- That is a real critical section across any number of processes, without
  -- a transaction being held open across a network round trip — which is not
  -- possible over PostgREST, and is why this column exists.
  version     bigint      not null default 1,

  updated_at  timestamptz not null default now()
);

-- ── who can read this ─────────────────────────────────────────────────────
--
-- Nobody, except the service role.
--
-- RLS on with NO policies is the important part, and it reads like a mistake
-- if you have not seen it before: with row-level security enabled and no
-- policy granting anything, every `anon` and `authenticated` request is
-- refused. The service-role key bypasses RLS entirely, and that key lives
-- only in the gateway process.
--
-- This matters because the anon key is public by design — it ships in every
-- browser that loads the sign-in page. Without this, that key would be enough
-- to read every booking, every payment and every private message on the
-- platform.
alter table public.vwp_store enable row level security;

-- Deliberately no `create policy` statements. Adding one to "make it work"
-- would open this table to the anon key. If a query is failing, the fix is to
-- use the service-role key from the server, not a policy.

-- ── keeping updated_at honest ─────────────────────────────────────────────
-- The driver sets it on every write, so this is a backstop for anything that
-- writes here by hand — a migration, a fix applied in the SQL editor at two
-- in the morning.
create or replace function public.vwp_store_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists vwp_store_touch on public.vwp_store;
create trigger vwp_store_touch
  before update on public.vwp_store
  for each row execute function public.vwp_store_touch();

comment on table public.vwp_store is
  'ValWithProof: one JSON document per collection. Written only by the gateway, with the service-role key. See gateway/money/drivers/supabase.js.';
