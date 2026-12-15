-- Live Speaking turns (transcription, relevance check, coach reply) are priced
-- on speaking_turns, not in ai_api_usage, so the admin AI spend tile missed them.
-- Also counts the provider calls that really ran without a recorded cost, which
-- "rows without a cost" does not: cached answers, session starts and translation
-- credit rows never had one of their own.
-- Admin-only and read-only; the existing overview function is not changed.
create or replace function public.get_speaking_turn_cost(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_days integer;
  v_since timestamptz;
  v_prev timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Access denied';
  end if;

  -- The same Dhaka-day window as get_admin_overview.
  v_days := least(greatest(coalesce(p_days, 7), 1), 90);
  v_since := (date_trunc('day', now() at time zone 'Asia/Dhaka')
      - make_interval(days => v_days - 1)) at time zone 'Asia/Dhaka';
  v_prev := v_since - make_interval(days => v_days);

  return (
    with turns as (
      select t.created_at >= v_since as is_current,
        u.role is distinct from 'admin' as is_customer,
        jsonb_typeof(t.provider_metadata->'transcriptionBilledCostUsd')
          is not distinct from 'number' as is_priced,
        (
          select coalesce(sum((part.value #>> '{}')::numeric), 0)
          from (values
            (t.provider_metadata->'transcriptionBilledCostUsd'),
            (t.provider_metadata->'semantic'->'estimatedProviderCostUsd'),
            (t.provider_metadata->'coach'->'estimatedProviderCostUsd')
          ) as part(value)
          where jsonb_typeof(part.value) = 'number'
        ) as cost
      from public.speaking_turns as t
      join public.users as u on u.id = t.user_id
      where t.created_at >= v_prev
        -- Failed turns carry no provider details.
        and t.provider_metadata->>'transcriptionProvider' is not null
    ),
    usage_rows as (
      select a.created_at >= v_since as is_current,
        jsonb_typeof(a.request_metadata->'estimatedProviderCostUsd')
          is not distinct from 'number' as is_priced,
        not coalesce(a.cached, false)
          and a.endpoint <> 'processSpeakingSession_start'
          and a.request_metadata->>'operation' is distinct from 'report_translation'
          and a.request_metadata->>'deterministicFallback' is distinct from 'true'
          and coalesce(a.request_metadata->>'reservationStatus', 'completed') = 'completed'
          as used_provider
      from public.ai_api_usage as a
      where a.created_at >= v_prev
    ),
    calls as (
      select is_current, is_priced from turns
      union all
      select is_current, is_priced from usage_rows where is_priced or used_provider
    )
    select jsonb_build_object(
      'usd', (select round(coalesce(sum(cost) filter (where is_current), 0), 6) from turns),
      'prevUsd', (select round(coalesce(sum(cost) filter (where not is_current), 0), 6) from turns),
      'customerUsd', (
        select round(coalesce(sum(cost) filter (where is_current and is_customer), 0), 6) from turns),
      'turns', (select count(*) filter (where is_current) from turns),
      'providerCalls', count(*) filter (where is_current),
      'unpricedCalls', count(*) filter (where is_current and not is_priced),
      'prevProviderCalls', count(*) filter (where not is_current),
      'prevUnpricedCalls', count(*) filter (where not is_current and not is_priced))
    from calls
  );
end;
$function$;

revoke all on function public.get_speaking_turn_cost(integer) from public, anon;
grant execute on function public.get_speaking_turn_cost(integer) to authenticated, service_role;
