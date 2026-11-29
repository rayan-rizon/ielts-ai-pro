-- Speaking starts and report translations share the allowance. Existing
-- start rows (including grammar transfers) keep their original cost.
create function public.speaking_usage_credits(endpoint text,metadata jsonb)
returns numeric language sql immutable set search_path to '' as $$
  select case
    when endpoint='processSpeakingSession_start' then 1
    when endpoint='speakingReportTranslation' and metadata->>'operation'='report_translation'
      and metadata->'speakingCreditHundredths'='15'::jsonb then 0.15
    else 0
  end
$$;
revoke all on function public.speaking_usage_credits(text,jsonb) from public,anon,authenticated;
grant execute on function public.speaking_usage_credits(text,jsonb) to service_role;

create or replace function public.speaking_credit_status(p_user_id uuid)
returns table(daily_remaining numeric,monthly_remaining numeric,daily_used numeric,monthly_used numeric)
language plpgsql volatile security definer set search_path to '' as $$
declare
  learner record;
  plan_currency text;
  plan_tier text;
  day_limit numeric;
  month_limit numeric;
  day_usage numeric;
  month_usage numeric;
  unlimited constant numeric := 2147483647;
begin
  if not coalesce(public.can_access_user_id(p_user_id),false) then
    raise exception 'access denied' using errcode='42501';
  end if;
  select * into strict learner from public.institution_learner_profiles where id=p_user_id;
  plan_tier := case when learner.role='admin' then 'admin' else
    public.entitled_subscription_tier(learner.subscription_tier,learner.subscription_end_date) end;
  plan_currency := coalesce(upper(learner.subscription_currency),'ALL');
  select t.speaking_daily_limit,t.speaking_monthly_limit into day_limit,month_limit
  from public.tier_rate_limits t
  where t.tier in (plan_tier,'free') and t.currency in (plan_currency,'ALL')
  order by (t.tier=plan_tier) desc,(t.currency=plan_currency) desc limit 1;
  if learner.referral_bonus_expires_at > now() and month_limit <> -1 then
    month_limit := month_limit+coalesce(learner.bonus_speaking_credits,0);
  end if;
  select coalesce(sum(public.speaking_usage_credits(a.endpoint,a.request_metadata)) filter(where a.created_at>=current_date),0),
    coalesce(sum(public.speaking_usage_credits(a.endpoint,a.request_metadata)),0)
  into day_usage,month_usage
  from public.ai_api_usage a
  where a.user_id=p_user_id and (a.endpoint='speakingReportTranslation' or (a.endpoint='processSpeakingSession_start' and a.cached=false))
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
revoke all on function public.speaking_credit_status(uuid) from public,anon;
grant execute on function public.speaking_credit_status(uuid) to authenticated,service_role;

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

  IF p_feature_type = 'speaking' THEN
    RETURN QUERY SELECT least(s.daily_remaining,s.monthly_remaining) >= 1,
      floor(s.daily_remaining)::integer, floor(s.monthly_remaining)::integer,
      ceil(s.daily_used)::integer, ceil(s.monthly_used)::integer
    FROM public.speaking_credit_status(p_user_id) s;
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

  SELECT trl.daily_limit, trl.monthly_limit
  INTO v_daily_limit, v_monthly_limit
  FROM public.tier_rate_limits trl
  WHERE trl.tier = v_effective_tier
    AND (trl.currency = v_currency OR trl.currency = 'ALL')
  ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
  LIMIT 1;

  IF v_daily_limit IS NULL THEN
    SELECT trl.daily_limit, trl.monthly_limit
    INTO v_daily_limit, v_monthly_limit
    FROM public.tier_rate_limits trl
    WHERE trl.tier = 'free'
      AND (trl.currency = v_currency OR trl.currency = 'ALL')
    ORDER BY CASE WHEN trl.currency = v_currency THEN 1 ELSE 2 END
    LIMIT 1;
  END IF;

  v_daily_limit := COALESCE(v_daily_limit, 5);
  v_monthly_limit := COALESCE(v_monthly_limit, 5);

  SELECT bonus_writing_credits, bonus_speaking_credits, referral_bonus_expires_at
  INTO v_bonus_writing, v_bonus_speaking, v_bonus_expiry
  FROM public.institution_learner_profiles
  WHERE id = p_user_id;

  IF v_bonus_expiry IS NOT NULL AND v_bonus_expiry > now() THEN
    v_monthly_limit := v_monthly_limit + COALESCE(v_bonus_writing, 0) + COALESCE(v_bonus_speaking, 0);
  END IF;

  v_daily_used := public.get_user_daily_usage(p_user_id, NULL);
  v_monthly_used := public.get_user_monthly_usage(p_user_id, NULL);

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
  v_translation boolean := p_endpoint = 'speakingReportTranslation';
  v_speaking_cost numeric;
  v_speaking_quota record;
  v_speaking_allowed boolean;
  v_speaking_report_covered boolean := false;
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

  IF v_translation AND NOT coalesce(
    p_feature_type = 'speaking' AND p_metadata->>'operation' = 'report_translation'
    AND p_metadata->'speakingCreditHundredths' IN ('0'::jsonb,'15'::jsonb), false
  ) THEN
    RAISE EXCEPTION 'invalid Speaking credit amount' USING ERRCODE = '22023';
  END IF;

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

  IF v_translation THEN
    v_speaking_cost := public.speaking_usage_credits(p_endpoint,p_metadata);
    SELECT * INTO v_speaking_quota FROM public.speaking_credit_status(v_user.id);
    v_speaking_allowed := v_speaking_cost <= least(v_speaking_quota.daily_remaining,v_speaking_quota.monthly_remaining);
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
        IF p_endpoint = 'generateDetailedSpeakingFeedback' AND p_metadata->'automatic' = 'true'::jsonb THEN
          RETURN QUERY SELECT v_existing.id,true,0,0,0,0,true;
          RETURN;
        END IF;

        IF v_translation AND NOT v_speaking_allowed THEN
          RETURN QUERY SELECT NULL::uuid,false,0,0,0,0,false;
          RETURN;
        END IF;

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
            created_at = CASE WHEN v_translation OR v_writing AND (v_existing.request_metadata->>'reservationStatus' = 'failed' OR v_existing.request_metadata->>'operation' = 'report_translation') THEN now() ELSE v_existing.created_at END,
            request_metadata = COALESCE(v_existing.request_metadata, '{}'::jsonb)
              || jsonb_build_object(
                'reservationStatus', 'reserved',
                'retryStartedAt', now()
              ) || CASE WHEN v_writing OR v_translation THEN COALESCE(p_metadata,'{}'::jsonb) ELSE '{}'::jsonb END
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
  ELSIF v_translation THEN
    SELECT v_speaking_allowed AS allowed,
      floor(v_speaking_quota.daily_remaining)::integer AS daily_remaining,
      floor(v_speaking_quota.monthly_remaining)::integer AS monthly_remaining,
      ceil(v_speaking_quota.daily_used)::integer AS daily_used,
      ceil(v_speaking_quota.monthly_used)::integer AS monthly_used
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

  IF p_feature_type = 'speaking'
     AND p_endpoint IN ('evaluateSpeakingTest', 'generateDetailedSpeakingFeedback') THEN
    v_session_id := p_metadata ->> 'speakingSessionId';
    SELECT EXISTS (
      SELECT 1
      FROM public.ai_api_usage AS start
      JOIN public.test_sessions AS session
        ON session.user_id = start.user_id
        AND session.id::text = start.request_metadata ->> 'speakingSessionId'
      WHERE start.user_id = v_user.id
        AND start.endpoint = 'processSpeakingSession_start'
        AND start.cached = false
        AND start.request_metadata ->> 'speakingSessionId' = v_session_id
        AND start.request_metadata ->> 'idempotencyKey' = 'speaking-session:' || v_session_id
        AND start.request_metadata ->> 'reservationStatus' = 'completed'
        AND session.test_type = 'speaking'
    ) INTO v_speaking_report_covered;
  END IF;

  IF NOT COALESCE(v_quota.allowed, false) AND NOT v_speaking_report_covered THEN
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

  IF v_translation THEN
    RETURN QUERY SELECT v_reservation_id,true,
      floor(v_speaking_quota.daily_remaining-v_speaking_cost)::integer,
      floor(v_speaking_quota.monthly_remaining-v_speaking_cost)::integer,
      ceil(v_speaking_quota.daily_used+v_speaking_cost)::integer,
      ceil(v_speaking_quota.monthly_used+v_speaking_cost)::integer,false;
    RETURN;
  END IF;

  IF v_speaking_report_covered THEN
    RETURN QUERY SELECT v_reservation_id,true,
      v_quota.daily_remaining,v_quota.monthly_remaining,
      v_quota.daily_used,v_quota.monthly_used,false;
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

create table public.speaking_report_languages (
  session_id uuid not null references public.test_sessions(id) on delete cascade,
  report_version text not null check(report_version ~ '^[0-9a-f]{64}$'),
  language text not null check(language in ('en','bn','id','hi','uz','ru','ur','fa')),
  primary key(session_id,report_version)
);
alter table public.speaking_report_languages enable row level security;
revoke all on public.speaking_report_languages from public,anon,authenticated;

create function public.assign_speaking_report_language(p_profile_id uuid,p_session_id uuid,p_version text)
returns text language plpgsql security definer set search_path to '' as $$
declare
  saved_language text;
begin
  select u.settings->>'report_language' into strict saved_language
    from public.test_sessions s join public.users u on u.id=s.user_id
    where s.id=p_session_id and s.user_id=p_profile_id and s.test_type='speaking';
  if saved_language in ('en','bn','id','hi','uz','ru','ur','fa') then
    insert into public.speaking_report_languages(session_id,report_version,language)
      values(p_session_id,p_version,saved_language) on conflict do nothing;
  end if;
  return (select r.language from public.speaking_report_languages r
    where r.session_id=p_session_id and r.report_version=p_version);
end
$$;
revoke all on function public.assign_speaking_report_language(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.assign_speaking_report_language(uuid,uuid,text) to service_role;

create or replace function public.get_report_assist_cost(p_days integer default 7)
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
    select jsonb_build_object(
      'usd', round(coalesce(sum(priced.cost) filter (where priced.created_at >= v_since), 0), 6),
      'prevUsd', round(coalesce(sum(priced.cost) filter (where priced.created_at < v_since), 0), 6),
      'calls', count(*) filter (where priced.created_at >= v_since))
    from (
      select c.created_at,
        case when jsonb_typeof(c.feedback_json->'meta'->'costUsd') = 'number'
          then (c.feedback_json->'meta'->>'costUsd')::numeric
          else 0
        end as cost
      from public.ai_feedback_cache as c
      where (c.input_hash like 'wra:%' or c.input_hash like 'sra:%') and c.created_at >= v_prev
    ) as priced
  );
end;
$function$;


-- Save answer feedback without replacing concurrent report practice or a newer marking.
CREATE FUNCTION public.save_speaking_answer_feedback(
  p_session_id uuid, p_user_id uuid, p_marking text, p_feedback jsonb
)
RETURNS boolean
LANGUAGE sql
SET search_path = public
AS $$
  WITH saved AS (
    UPDATE public.test_sessions
    SET content_data = jsonb_set(content_data, '{detailedFeedback}', p_feedback, true)
    WHERE id = p_session_id AND user_id = p_user_id
      AND test_type = 'speaking' AND is_completed
      AND evaluation_status = 'complete'
      AND content_data -> 'finalEvaluation' ->> 'generatedAt' IS NOT DISTINCT FROM p_marking
    RETURNING id
  )
  SELECT EXISTS(SELECT FROM saved);
$$;
REVOKE ALL ON FUNCTION public.save_speaking_answer_feedback(uuid,uuid,text,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_speaking_answer_feedback(uuid,uuid,text,jsonb) TO service_role;
