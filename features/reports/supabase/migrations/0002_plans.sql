-- ============================================================================
-- 0002 — plan rename and quota model
-- ============================================================================
-- Run AFTER 0001. Safe to run on a fresh project too (0001 now ships the same
-- constraint, and these statements are idempotent).
--
-- What changed:
--   * 'business' becomes 'max'. The CHECK constraints in 0001 would reject
--     'max' outright, so they have to be dropped and rebuilt.
--   * Pro is now a quota (20 reports/month) rather than an unlimited tier.
--     Nothing in the schema encodes the number — usage_counters already counts
--     per calendar month and api/deps.py PLAN_LIMITS holds the limit — so this
--     migration only has to deal with the plan NAME.
-- ============================================================================

-- ─────────────────── profiles.plan: allow 'max', drop 'business' ───────────
alter table public.profiles
  drop constraint if exists profiles_plan_check;

-- Migrate any existing rows before re-adding the constraint, or the ALTER
-- fails on legacy data.
update public.profiles set plan = 'max' where plan = 'business';

alter table public.profiles
  add constraint profiles_plan_check
  check (plan in ('free', 'pro', 'max'));

-- ─────────────────── subscriptions.plan: same treatment ────────────────────
alter table public.subscriptions
  drop constraint if exists subscriptions_plan_check;

update public.subscriptions set plan = 'max' where plan = 'business';

alter table public.subscriptions
  add constraint subscriptions_plan_check
  check (plan in ('pro', 'max'));

-- ─────────────────── convenience view for support/debugging ────────────────
-- Answers "what is this user allowed to do right now" in one query, including
-- the expiry fallback the API applies. Handy when a user emails asking why
-- they hit a limit.
create or replace view public.v_user_status as
select
  p.id                                   as user_id,
  p.email,
  case
    when p.plan <> 'free'
     and p.plan_expires_at is not null
     and p.plan_expires_at < now()       then 'free'
    else p.plan
  end                                    as effective_plan,
  p.plan                                 as stored_plan,
  p.plan_expires_at,
  to_char(now() at time zone 'utc', 'YYYY-MM') as period,
  coalesce(u.validations, 0)             as reports_used_this_month
from public.profiles p
left join public.usage_counters u
  on u.user_id = p.id
 and u.period  = to_char(now() at time zone 'utc', 'YYYY-MM');

-- The view runs with the querying user's rights, so RLS on the underlying
-- tables still applies: a user selecting from it sees only their own row.
alter view public.v_user_status set (security_invoker = on);
