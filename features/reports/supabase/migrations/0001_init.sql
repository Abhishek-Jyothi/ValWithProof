-- ============================================================================
-- ValWithProof — initial schema
-- ============================================================================
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New query).
--
-- Design notes:
--   * auth.users is managed by Supabase Auth; we never write to it. `profiles`
--     hangs off it 1:1 and is created automatically by a trigger, so there is
--     no window where a signed-up user has no profile row.
--   * Row Level Security is ON for every table, with policies written so a
--     user can only ever see their own rows. The service-role key bypasses RLS
--     and is used ONLY by the backend (never shipped to the browser).
--   * Money is stored in paise (integer), never floats. Razorpay works in the
--     smallest currency unit and float arithmetic on money is how rounding
--     bugs get into billing.
-- ============================================================================

-- ─────────────────────────────── profiles ──────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  full_name    text,
  plan         text not null default 'free'
               check (plan in ('free','pro','max')),
  -- Denormalised from subscriptions for fast limit checks on the hot path.
  plan_expires_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on column public.profiles.plan is
  'Current entitlement. Written only by the backend after a verified Razorpay webhook.';

-- ─────────────────────────────── reports ───────────────────────────────────
-- One row per validation. The full report JSON is stored so a user can reopen
-- a past report without re-running retrieval (which is the expensive part).
create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  idea         text not null,
  score        numeric(5,2),
  band         text,
  -- jsonb not json: we query into it (e.g. filtering by industry) and jsonb
  -- is indexable. The payload is the same object the API returns.
  payload      jsonb not null,
  created_at   timestamptz not null default now()
);

create index if not exists reports_user_created_idx
  on public.reports (user_id, created_at desc);

-- ───────────────────────────── subscriptions ───────────────────────────────
-- Append-only record of what Razorpay told us. `profiles.plan` is the derived
-- current state; this table is the audit trail behind it.
create table if not exists public.subscriptions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  plan                 text not null check (plan in ('pro','max')),
  status               text not null default 'created'
                       check (status in ('created','active','cancelled','failed','expired')),
  razorpay_order_id    text unique,
  razorpay_payment_id  text unique,
  razorpay_signature   text,
  amount_paise         integer not null,
  currency             text not null default 'INR',
  current_period_end   timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
create index if not exists subscriptions_order_idx on public.subscriptions (razorpay_order_id);

-- ─────────────────────────── usage tracking ────────────────────────────────
-- One row per user per calendar month. Free plan allows 3 validations/month;
-- the unique constraint plus an atomic upsert makes the counter race-free
-- under concurrent requests.
create table if not exists public.usage_counters (
  user_id      uuid not null references auth.users(id) on delete cascade,
  period       text not null,                    -- 'YYYY-MM'
  validations  integer not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, period)
);

-- ──────────────────────── webhook idempotency ──────────────────────────────
-- Razorpay retries webhooks until it gets a 2xx, so the same event can arrive
-- several times. Recording the event id and rejecting duplicates is what stops
-- one payment granting a plan twice.
create table if not exists public.webhook_events (
  event_id     text primary key,
  event_type   text,
  payload      jsonb,
  received_at  timestamptz not null default now()
);

-- ═══════════════════════════ ROW LEVEL SECURITY ════════════════════════════
alter table public.profiles       enable row level security;
alter table public.reports        enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.usage_counters enable row level security;
alter table public.webhook_events enable row level security;

-- profiles: read and update your own; never insert or delete directly.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update using (auth.uid() = id)
  -- WITH CHECK stops a user updating their own row to plan='max'.
  -- Plan changes come only from the backend, which uses the service role.
  with check (auth.uid() = id and plan = (select plan from public.profiles where id = auth.uid()));

-- reports: full ownership of your own rows.
drop policy if exists "read own reports" on public.reports;
create policy "read own reports" on public.reports
  for select using (auth.uid() = user_id);

drop policy if exists "insert own reports" on public.reports;
create policy "insert own reports" on public.reports
  for insert with check (auth.uid() = user_id);

drop policy if exists "delete own reports" on public.reports;
create policy "delete own reports" on public.reports
  for delete using (auth.uid() = user_id);

-- subscriptions + usage: read-only to the user. Writes are backend-only.
drop policy if exists "read own subscriptions" on public.subscriptions;
create policy "read own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "read own usage" on public.usage_counters;
create policy "read own usage" on public.usage_counters
  for select using (auth.uid() = user_id);

-- webhook_events: no user-facing policy at all, so RLS denies everything.
-- Only the service role (which bypasses RLS) can touch it.

-- ═════════════════════════════ TRIGGERS ════════════════════════════════════
-- Create a profile the moment a user signs up. SECURITY DEFINER so it runs
-- with the function owner's rights rather than the (not yet existing) user's.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- keep updated_at honest
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists subscriptions_touch on public.subscriptions;
create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

-- ═════════════════════════════ RPC HELPERS ═════════════════════════════════
-- Atomic increment. Doing this as read-then-write in Python would let two
-- concurrent requests both read 2 and both write 3, handing out a free
-- validation. The upsert makes it a single statement.
create or replace function public.increment_usage(p_user_id uuid, p_period text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  insert into public.usage_counters (user_id, period, validations)
  values (p_user_id, p_period, 1)
  on conflict (user_id, period)
  do update set validations = public.usage_counters.validations + 1,
                updated_at  = now()
  returning validations into new_count;
  return new_count;
end;
$$;

-- Current entitlement + usage in one round trip, for the limit check that runs
-- on every validation request.
create or replace function public.get_entitlement(p_user_id uuid, p_period text)
returns table (plan text, plan_expires_at timestamptz, used integer)
language sql
security definer
set search_path = public
as $$
  select
    p.plan,
    p.plan_expires_at,
    coalesce(u.validations, 0)
  from public.profiles p
  left join public.usage_counters u
    on u.user_id = p.id and u.period = p_period
  where p.id = p_user_id;
$$;
