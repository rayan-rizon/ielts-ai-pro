-- Writing evaluations and translations share the existing credit allowance.
-- Historic usage rows keep their original half-credit charge.
create or replace function public.writing_usage_credits(metadata jsonb)
returns numeric language sql immutable set search_path to '' as $$
  select case
    when metadata->>'operation'='report_translation' and metadata->'writingCreditHundredths'='0'::jsonb then 0
    when metadata->>'operation'='report_translation' and metadata->'writingCreditHundredths'='15'::jsonb then 0.15
    else 0.50
  end
$$;
revoke all on function public.writing_usage_credits(jsonb) from public,anon,authenticated;
grant execute on function public.writing_usage_credits(jsonb) to service_role;

create or replace function public.writing_credit_status(p_user_id uuid)
returns table(daily_remaining numeric,monthly_remaining numeric,daily_used numeric,monthly_used numeric)
language plpgsql stable security definer set search_path to '' as $$
declare
  learner record;
  plan_currency text;
  plan_tier text;
  day_limit numeric;
  month_limit numeric;
  day_usage numeric;
  month_usage numeric;
  unlimited constant numeric := 1073741823.50;
begin
  if not coalesce(public.can_access_user_id(p_user_id),false) then
    raise exception 'access denied' using errcode='42501';
  end if;
  select * into strict learner from public.institution_learner_profiles where id=p_user_id;
  plan_tier := case when learner.role='admin' then 'admin' else
    public.entitled_subscription_tier(learner.subscription_tier,learner.subscription_end_date) end;
  plan_currency := coalesce(upper(learner.subscription_currency),'ALL');
  select t.writing_daily_limit,t.writing_monthly_limit into day_limit,month_limit
  from public.tier_rate_limits t
  where t.tier in (plan_tier,'free') and t.currency in (plan_currency,'ALL')
  order by (t.tier=plan_tier) desc,(t.currency=plan_currency) desc limit 1;
  if learner.referral_bonus_expires_at > now() and month_limit <> -1 then
    month_limit := month_limit+coalesce(learner.bonus_writing_credits,0);
  end if;
  select coalesce(sum(public.writing_usage_credits(a.request_metadata)) filter(where a.created_at>=current_date),0),
    coalesce(sum(public.writing_usage_credits(a.request_metadata)),0)
  into day_usage,month_usage
  from public.ai_api_usage a
  where a.user_id=p_user_id and a.endpoint='generateDetailedFeedback'
    and a.created_at>=date_trunc('month',current_date)
    and coalesce(a.request_metadata->>'reservationStatus','completed')<>'failed'
    and not (
      coalesce(a.request_metadata->>'operation','')='report_translation'
      and coalesce(a.request_metadata->>'reservationStatus','')='reserved'
      and a.created_at<now()-interval '15 minutes'
    );
  return query select
    case when day_limit=-1 then unlimited-day_usage else greatest(coalesce(day_limit,5)-day_usage,0) end,
    case when month_limit=-1 then unlimited-month_usage else greatest(coalesce(month_limit,5)-month_usage,0) end,
    day_usage,month_usage;
end
$$;
revoke all on function public.writing_credit_status(uuid) from public,anon;
grant execute on function public.writing_credit_status(uuid) to authenticated,service_role;

-- A report version is entitled to one language. The first access assigns the
-- learner's saved preference; a later preference change leaves this row intact.
create table if not exists public.writing_report_languages (
  session_id uuid not null references public.test_sessions(id) on delete cascade,
  task text not null check(task in ('Task 1','Task 2')),
  report_version text not null check(report_version ~ '^[0-9a-f]{64}$'),
  language text not null check(language in ('en','bn','id','hi','uz','ru','ur','fa')),
  primary key(session_id,task,report_version)
);
alter table public.writing_report_languages enable row level security;
revoke all on public.writing_report_languages from public,anon,authenticated;

create or replace function public.assign_writing_report_language(p_profile_id uuid,p_session_id uuid,p_task text,p_version text)
returns text language plpgsql security definer set search_path to '' as $$
declare
  saved_language text;
begin
  select u.settings->>'report_language' into strict saved_language
  from public.test_sessions s
  join public.users u on u.id=s.user_id
  where s.id=p_session_id and s.user_id=p_profile_id and s.test_type='writing';

  if saved_language is null or saved_language not in ('en','bn','id','hi','uz','ru','ur','fa') then
    return null;
  end if;
  insert into public.writing_report_languages(session_id,task,report_version,language)
  values(p_session_id,p_task,p_version,saved_language) on conflict do nothing;
  return (select r.language from public.writing_report_languages r
    where r.session_id=p_session_id and r.task=p_task and r.report_version=p_version);
end
$$;
revoke all on function public.assign_writing_report_language(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.assign_writing_report_language(uuid,uuid,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.check_user_rate_limit(p_user_id uuid, p_tier text, p_feature_type text DEFAULT NULL::text)
 RETURNS TABLE(allowed boolean, daily_remaining integer, monthly_remaining integer, daily_used integer, monthly_used integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_daily_limit integer;
  v_monthly_limit integer;
  v_daily_used integer;
  v_monthly_used integer;
  v_bonus_writing integer;
  v_bonus_speaking integer;
  v_bonus_expiry timestamptz;
  v_endpoint_filter text;
  v_currency text;
  v_effective_tier text;
  v_target_role text;
  v_caller_profile public.users%ROWTYPE;
BEGIN
  IF p_feature_type = 'writing' THEN
    RETURN QUERY
    SELECT least(w.daily_remaining,w.monthly_remaining) >= 0.50,
      floor(w.daily_remaining * 2)::integer, floor(w.monthly_remaining * 2)::integer,
      ceil(w.daily_used * 2)::integer, ceil(w.monthly_used * 2)::integer
    FROM public.writing_credit_status(p_user_id) w;
    RETURN;
  END IF;

  SELECT * INTO v_caller_profile
  FROM public.institution_learner_profiles
  WHERE auth_id = auth.uid();

  IF auth.role() <> 'service_role' THEN
    IF v_caller_profile.id IS NULL THEN
      RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
    END IF;

    IF v_caller_profile.role <> 'admin' AND v_caller_profile.id <> p_user_id THEN
      RAISE EXCEPTION 'access denied' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT
    public.entitled_subscription_tier(subscription_tier, subscription_end_date),
    role,
    COALESCE(upper(subscription_currency), 'ALL')
  INTO v_effective_tier, v_target_role, v_currency
  FROM public.institution_learner_profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_target_role = 'admin' THEN
    v_effective_tier := 'admin';
  END IF;

  IF p_feature_type = 'speaking' THEN
    SELECT trl.speaking_daily_limit, trl.speaking_monthly_limit
    INTO v_daily_limit, v_monthly_limit
    FROM public.tier_rate_limits trl
    WHERE trl.tier = v_effective_tier
      AND (trl.currency = v_currency OR trl.currency = 'ALL')
    ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
    LIMIT 1;
  ELSE
    SELECT trl.daily_limit, trl.monthly_limit
    INTO v_daily_limit, v_monthly_limit
    FROM public.tier_rate_limits trl
    WHERE trl.tier = v_effective_tier
      AND (trl.currency = v_currency OR trl.currency = 'ALL')
    ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
    LIMIT 1;
  END IF;

  IF v_daily_limit IS NULL THEN
    IF p_feature_type = 'speaking' THEN
      SELECT trl.speaking_daily_limit, trl.speaking_monthly_limit
      INTO v_daily_limit, v_monthly_limit
      FROM public.tier_rate_limits trl
      WHERE trl.tier = 'free'
        AND (trl.currency = v_currency OR trl.currency = 'ALL')
      ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
      LIMIT 1;
    ELSE
      SELECT trl.daily_limit, trl.monthly_limit
      INTO v_daily_limit, v_monthly_limit
      FROM public.tier_rate_limits trl
      WHERE trl.tier = 'free'
        AND (trl.currency = v_currency OR trl.currency = 'ALL')
      ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
      LIMIT 1;
    END IF;
  END IF;

  v_daily_limit := COALESCE(v_daily_limit, 5);
  v_monthly_limit := COALESCE(v_monthly_limit, 5);

  SELECT bonus_writing_credits, bonus_speaking_credits, referral_bonus_expires_at
  INTO v_bonus_writing, v_bonus_speaking, v_bonus_expiry
  FROM public.institution_learner_profiles
  WHERE id = p_user_id;

  IF v_bonus_expiry IS NOT NULL AND v_bonus_expiry > now() THEN
    IF p_feature_type = 'speaking' THEN
      v_monthly_limit := v_monthly_limit + COALESCE(v_bonus_speaking, 0);
    ELSE
      v_monthly_limit :=
        v_monthly_limit +
        COALESCE(v_bonus_writing, 0) +
        COALESCE(v_bonus_speaking, 0);
    END IF;
  END IF;

  IF p_feature_type = 'speaking' THEN
    v_endpoint_filter := 'processSpeakingSession_start';
  ELSE
    v_endpoint_filter := NULL;
  END IF;

  v_daily_used := public.get_user_daily_usage(p_user_id, v_endpoint_filter);
  v_monthly_used := public.get_user_monthly_usage(p_user_id, v_endpoint_filter);

  RETURN QUERY SELECT
    (v_daily_used < v_daily_limit AND v_monthly_used < v_monthly_limit),
    greatest(v_daily_limit - v_daily_used, 0),
    greatest(v_monthly_limit - v_monthly_used, 0),
    v_daily_used,
    v_monthly_used;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reserve_ai_api_usage(p_auth_id uuid, p_endpoint text, p_feature_type text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS TABLE(reservation_id uuid, allowed boolean, daily_remaining integer, monthly_remaining integer, daily_used integer, monthly_used integer, already_reserved boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user public.users%ROWTYPE;
  v_tier text;
  v_quota record;
  v_existing public.ai_api_usage%ROWTYPE;
  v_reservation_id uuid;
  v_daily_limit integer;
  v_monthly_limit integer;
  v_daily_used integer;
  v_monthly_used integer;
  v_session_id text;
  v_part integer;
  v_writing_cost numeric := 0.50;
  v_writing_quota record;
  v_writing_allowed boolean;
  v_writing boolean := p_feature_type = 'writing' AND p_endpoint = 'generateDetailedFeedback';
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'service role required' USING ERRCODE = '42501';
  END IF;

  IF p_endpoint IS NULL OR btrim(p_endpoint) = '' THEN
    RAISE EXCEPTION 'endpoint is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_user
  FROM public.institution_learner_profiles
  WHERE auth_id = p_auth_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found' USING ERRCODE = 'P0002';
  END IF;

  v_tier := CASE
    WHEN v_user.role = 'admin' THEN 'admin'
    ELSE public.entitled_subscription_tier(v_user.subscription_tier, v_user.subscription_end_date)
  END;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      p_auth_id::text || ':' || COALESCE(p_feature_type, 'general'),
      0
    )
  );

  IF v_writing THEN
    v_writing_cost := public.writing_usage_credits(p_metadata);
    IF p_metadata ? 'writingCreditHundredths' AND NOT coalesce(
      p_metadata->>'operation' = 'report_translation'
      AND p_metadata->'writingCreditHundredths' IN ('0'::jsonb,'15'::jsonb), false
    ) THEN
      RAISE EXCEPTION 'invalid Writing credit amount' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_writing_quota FROM public.writing_credit_status(v_user.id);
    v_writing_allowed := v_writing_cost <= least(v_writing_quota.daily_remaining,v_writing_quota.monthly_remaining);
  END IF;

  IF p_idempotency_key IS NOT NULL AND btrim(p_idempotency_key) <> '' THEN
    SELECT * INTO v_existing
    FROM public.ai_api_usage
    WHERE user_id = v_user.id
      AND endpoint = p_endpoint
      AND request_metadata ->> 'idempotencyKey' = p_idempotency_key
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
      IF COALESCE(v_existing.request_metadata ->> 'reservationStatus', 'completed') = 'failed'
         OR (
           v_existing.request_metadata ->> 'reservationStatus' = 'reserved'
           AND v_existing.created_at < now() - interval '15 minutes'
         ) THEN
        IF v_writing AND NOT v_writing_allowed AND (
          v_existing.request_metadata->>'reservationStatus' = 'failed'
          OR v_existing.request_metadata->>'operation' = 'report_translation'
        ) THEN
          RETURN QUERY SELECT NULL::uuid,false,0,0,0,0,false;
          RETURN;
        END IF;

        UPDATE public.ai_api_usage
        SET cached = false,
            tokens_used = 0,
            created_at = CASE WHEN v_writing AND (v_existing.request_metadata->>'reservationStatus' = 'failed' OR v_existing.request_metadata->>'operation' = 'report_translation') THEN now() ELSE v_existing.created_at END,
            request_metadata = COALESCE(v_existing.request_metadata, '{}'::jsonb)
              || jsonb_build_object(
                'reservationStatus', 'reserved',
                'retryStartedAt', now()
              ) || CASE WHEN v_writing THEN COALESCE(p_metadata,'{}'::jsonb) ELSE '{}'::jsonb END
        WHERE id = v_existing.id;

        RETURN QUERY SELECT v_existing.id, true, 0, 0, 0, 0, false;
        RETURN;
      END IF;

      RETURN QUERY SELECT v_existing.id, true, 0, 0, 0, 0, true;
      RETURN;
    END IF;
  END IF;

  IF v_writing THEN
    SELECT v_writing_allowed AS allowed,
      floor(v_writing_quota.daily_remaining * 2)::integer AS daily_remaining,
      floor(v_writing_quota.monthly_remaining * 2)::integer AS monthly_remaining,
      ceil(v_writing_quota.daily_used * 2)::integer AS daily_used,
      ceil(v_writing_quota.monthly_used * 2)::integer AS monthly_used
    INTO v_quota;
  ELSIF p_feature_type = 'speaking_turn' THEN
    v_session_id := p_metadata ->> 'speakingSessionId';
    v_part := (p_metadata ->> 'part')::integer;

    IF v_session_id IS NULL OR v_part NOT BETWEEN 1 AND 3 THEN
      RAISE EXCEPTION 'valid speaking session and part are required' USING ERRCODE = '22023';
    END IF;

    v_daily_limit := CASE v_part WHEN 2 THEN 4 ELSE 8 END;
    v_monthly_limit := 20;

    SELECT count(*)::integer INTO v_daily_used
    FROM public.ai_api_usage
    WHERE user_id = v_user.id
      AND endpoint = 'processSpeakingSession'
      AND request_metadata ->> 'speakingSessionId' = v_session_id
      AND (request_metadata ->> 'part')::integer = v_part;

    SELECT count(*)::integer INTO v_monthly_used
    FROM public.ai_api_usage
    WHERE user_id = v_user.id
      AND endpoint = 'processSpeakingSession'
      AND request_metadata ->> 'speakingSessionId' = v_session_id;

    SELECT
      (v_daily_used < v_daily_limit AND v_monthly_used < v_monthly_limit) AS allowed,
      v_daily_limit - v_daily_used AS daily_remaining,
      v_monthly_limit - v_monthly_used AS monthly_remaining,
      v_daily_used AS daily_used,
      v_monthly_used AS monthly_used
    INTO v_quota;
  ELSIF p_feature_type = 'tts' THEN
    SELECT
      CASE v_tier WHEN 'admin' THEN 1000 WHEN 'premium' THEN 200 WHEN 'pro' THEN 100 ELSE 30 END,
      CASE v_tier WHEN 'admin' THEN 30000 WHEN 'premium' THEN 5000 WHEN 'pro' THEN 2000 ELSE 300 END
    INTO v_daily_limit, v_monthly_limit;

    SELECT count(*)::integer INTO v_daily_used
    FROM public.ai_api_usage
    WHERE user_id = v_user.id
      AND endpoint = 'synthesizeSpeech'
      AND created_at >= date_trunc('day', now());

    SELECT count(*)::integer INTO v_monthly_used
    FROM public.ai_api_usage
    WHERE user_id = v_user.id
      AND endpoint = 'synthesizeSpeech'
      AND created_at >= date_trunc('month', now());

    SELECT
      (v_daily_used < v_daily_limit AND v_monthly_used < v_monthly_limit) AS allowed,
      v_daily_limit - v_daily_used AS daily_remaining,
      v_monthly_limit - v_monthly_used AS monthly_remaining,
      v_daily_used AS daily_used,
      v_monthly_used AS monthly_used
    INTO v_quota;
  ELSE
    SELECT * INTO v_quota
    FROM public.check_user_rate_limit(v_user.id, v_tier, p_feature_type);
  END IF;

  IF NOT COALESCE(v_quota.allowed, false) THEN
    RETURN QUERY SELECT
      NULL::uuid,
      false,
      COALESCE(v_quota.daily_remaining, 0),
      COALESCE(v_quota.monthly_remaining, 0),
      COALESCE(v_quota.daily_used, 0),
      COALESCE(v_quota.monthly_used, 0),
      false;
    RETURN;
  END IF;

  INSERT INTO public.ai_api_usage (
    user_id, endpoint, cached, tokens_used, request_metadata
  ) VALUES (
    v_user.id,
    p_endpoint,
    false,
    0,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'reservationStatus', 'reserved',
      'idempotencyKey', p_idempotency_key
    )
  )
  RETURNING id INTO v_reservation_id;

  IF v_writing THEN
    RETURN QUERY SELECT v_reservation_id,true,
      floor((v_writing_quota.daily_remaining-v_writing_cost)*2)::integer,
      floor((v_writing_quota.monthly_remaining-v_writing_cost)*2)::integer,
      ceil((v_writing_quota.daily_used+v_writing_cost)*2)::integer,
      ceil((v_writing_quota.monthly_used+v_writing_cost)*2)::integer,false;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    v_reservation_id,
    true,
    GREATEST(COALESCE(v_quota.daily_remaining, 1) - 1, 0),
    GREATEST(COALESCE(v_quota.monthly_remaining, 1) - 1, 0),
    COALESCE(v_quota.daily_used, 0) + 1,
    COALESCE(v_quota.monthly_used, 0) + 1,
    false;
END;
$function$;
