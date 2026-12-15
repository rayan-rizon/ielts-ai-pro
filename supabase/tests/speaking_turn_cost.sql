-- Run on an empty disposable PostgreSQL only: it creates its own minimal tables.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create role service_role;
create table public.users(id uuid primary key, role text);
create table public.ai_api_usage(user_id uuid, endpoint text, cached boolean,
  request_metadata jsonb, created_at timestamptz);
create table public.speaking_turns(user_id uuid, provider_metadata jsonb, created_at timestamptz);
create function public.is_admin() returns boolean language sql stable as
  $$ select coalesce(current_setting('test.admin', true), '') = 'yes' $$;
\ir ../migrations/20261215192313_speaking_turn_cost_in_ai_spend.sql

insert into public.users values
  ('00000000-0000-0000-0000-000000000001', 'admin'),
  ('00000000-0000-0000-0000-000000000002', null);

insert into public.speaking_turns
select ('00000000-0000-0000-0000-00000000000' || who)::uuid, meta::jsonb, now() - age::interval
from (values
  (2, '{"transcriptionProvider":"cohere","transcriptionBilledCostUsd":0.01,"semantic":{"estimatedProviderCostUsd":0.002},"coach":{"estimatedProviderCostUsd":0.003}}', '0'),
  (1, '{"transcriptionProvider":"cohere","transcriptionBilledCostUsd":0.1}', '0'),
  (2, '{"transcriptionProvider":"cloudflare","semantic":{"estimatedProviderCostUsd":0.004}}', '0'),
  (2, '{"transcriptionProvider":"cohere","transcriptionBilledCostUsd":"bad"}', '0'),
  (2, '{}', '0'),
  (2, '{"transcriptionProvider":"cloudflare","semantic":{"estimatedProviderCostUsd":0.005}}', '8 days'),
  (2, '{"transcriptionProvider":"cohere","transcriptionBilledCostUsd":9}', '30 days')
) as fixture(who, meta, age);

insert into public.ai_api_usage
select '00000000-0000-0000-0000-000000000002', endpoint, cached, meta::jsonb, now()
from (values
  ('ai-coach', false, '{"estimatedProviderCostUsd":0.5}'),
  ('ai-coach', false, '{}'),
  ('reading-assistant', true, '{}'),
  ('processSpeakingSession_start', false, '{"reservationStatus":"completed"}'),
  ('generateDetailedFeedback', false, '{"operation":"report_translation"}'),
  ('generateAdaptiveLearningPath', false, '{"deterministicFallback":true}'),
  ('synthesizeSpeech', false, '{"reservationStatus":"failed"}')
) as fixture(endpoint, cached, meta);

do $$
declare
  result jsonb;
  expected jsonb := '{"usd":0.119,"prevUsd":0.005,"customerUsd":0.019,"turns":4,
    "providerCalls":6,"unpricedCalls":3,"prevProviderCalls":1,"prevUnpricedCalls":1}';
begin
  begin
    perform public.get_speaking_turn_cost(7);
    raise exception 'Non-admin was allowed';
  exception when raise_exception then
    if sqlerrm <> 'Access denied' then raise; end if;
  end;
  perform set_config('test.admin', 'yes', true);
  result := public.get_speaking_turn_cost(7);
  if result <> expected then raise exception 'Unexpected result: %', result; end if;
  if has_function_privilege('anon', 'public.get_speaking_turn_cost(integer)', 'execute') then
    raise exception 'anon can execute';
  end if;
  raise notice 'speaking_turn_cost: all checks passed';
end $$;
rollback;
