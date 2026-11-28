-- Disposable local Postgres schema for the Writing credit integration test.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
create table public.users (
  id uuid primary key, auth_id uuid unique, role text, subscription_tier text,
  subscription_end_date timestamptz, subscription_currency text, bonus_writing_credits integer,
  bonus_speaking_credits integer, referral_bonus_expires_at timestamptz, settings jsonb
);
create view public.institution_learner_profiles as select * from public.users;
create function public.entitled_subscription_tier(text,timestamptz) returns text language sql as $$select $1$$;
create function public.can_access_user_id(uuid) returns boolean language sql as $$
  select auth.role()='service_role' or exists(select from public.users where id=$1 and auth_id=auth.uid())
$$;
create table public.test_sessions(id uuid primary key, user_id uuid references public.users, test_type text);
create table public.tier_rate_limits(
  tier text, currency text, writing_daily_limit integer, writing_monthly_limit integer,
  speaking_daily_limit integer, speaking_monthly_limit integer, daily_limit integer, monthly_limit integer
);
create table public.ai_api_usage(
  id uuid primary key default gen_random_uuid(), user_id uuid, endpoint text,
  cached boolean, tokens_used integer, request_metadata jsonb, created_at timestamptz default now()
);
insert into public.users(id,auth_id,role,subscription_tier,settings)
values('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','learner','free','{"report_language":"bn"}');
insert into public.test_sessions values('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','writing');
insert into public.tier_rate_limits values('free','ALL',1,1,1,1,5,5);
