begin;
select set_config('request.jwt.claim.role','service_role',true);
do $$
declare
  learner constant uuid := '10000000-0000-0000-0000-000000000001';
  identity constant uuid := '00000000-0000-0000-0000-000000000001';
  attempt constant uuid := '20000000-0000-0000-0000-000000000011';
  key constant text := 'speaking-session:' || attempt;
  charge constant jsonb := '{"operation":"report_translation","speakingCreditHundredths":15}';
  included constant jsonb := '{"operation":"report_translation","speakingCreditHundredths":0}';
  reserved uuid;
  result record;
begin
  update public.tier_rate_limits set speaking_daily_limit=2,speaking_monthly_limit=2 where tier='free';
  insert into public.test_sessions values(attempt,learner,'speaking');
  select * into result from public.reserve_ai_api_usage(identity,'processSpeakingSession_start','speaking',
    key,jsonb_build_object('speakingSessionId',attempt));
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);
  select * into result from public.reserve_ai_api_usage(identity,'speakingReportTranslation','speaking','extra',charge);
  assert result.allowed;
  reserved := result.reservation_id;
  perform public.finalize_ai_api_usage(reserved);
  select * into result from public.check_user_rate_limit(learner,'free','speaking');
  assert not result.allowed and result.monthly_remaining=0, 'a 0.85 balance cannot start a one-credit test';
  select * into result from public.speaking_credit_status(learner);
  assert result.monthly_used=1.15 and result.monthly_remaining=0.85;

  select * into result from public.reserve_ai_api_usage(identity,'speakingReportTranslation','speaking','extra',charge);
  assert result.already_reserved and result.reservation_id=reserved;
  select * into result from public.reserve_ai_api_usage(identity,'speakingReportTranslation','speaking','included',included);
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);
  select * into result from public.reserve_ai_api_usage(identity,'speakingReportTranslation','speaking','failed',charge);
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id,0,false,'{}','failed');
  select * into result from public.speaking_credit_status(learner);
  assert result.monthly_used=1.15 and result.monthly_remaining=0.85;
  select * into result from public.reserve_ai_api_usage(identity,'evaluateSpeakingTest','speaking',
    'speaking-evaluation:' || attempt,jsonb_build_object('speakingSessionId',attempt));
  assert result.allowed;
  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedSpeakingFeedback','speaking',
    'auto-feedback-failed',jsonb_build_object('speakingSessionId',attempt,'automatic',true));
  assert result.allowed and not result.already_reserved;
  reserved := result.reservation_id;
  perform public.finalize_ai_api_usage(reserved,0,false,'{}','failed');
  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedSpeakingFeedback','speaking',
    'auto-feedback-failed',jsonb_build_object('speakingSessionId',attempt,'automatic',true));
  assert result.already_reserved and result.reservation_id=reserved;
  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedSpeakingFeedback','speaking',
    'auto-feedback-failed',jsonb_build_object('speakingSessionId',attempt,'automatic',false));
  assert result.allowed and not result.already_reserved and result.reservation_id=reserved;

  assert public.assign_speaking_report_language(learner,attempt,repeat('b',64))='bn';
  update public.users set settings='{"report_language":"fa"}' where id=learner;
  assert public.assign_speaking_report_language(learner,attempt,repeat('b',64))='bn';
  assert public.assign_speaking_report_language(learner,attempt,repeat('c',64))='fa';
  assert not has_function_privilege('authenticated','public.assign_speaking_report_language(uuid,uuid,text)','execute');

  select * into result from public.writing_credit_status(learner);
  assert result.monthly_used=0;
end;
$$;
rollback;

BEGIN;
UPDATE public.test_sessions SET
  test_type = 'speaking', is_completed = true, evaluation_status = 'complete',
  content_data = '{"finalEvaluation":{"generatedAt":"new-marking"},"reportPractice":{"kept":true}}'
WHERE id = '20000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  attempt uuid := '20000000-0000-0000-0000-000000000001';
  owner_id uuid := '10000000-0000-0000-0000-000000000001';
BEGIN
  IF public.save_speaking_answer_feedback(attempt, owner_id, 'old-marking', '{}') THEN
    RAISE EXCEPTION 'stale marking must not accept answer feedback';
  END IF;
  IF NOT public.save_speaking_answer_feedback(attempt, owner_id, 'new-marking', '{"questions":[]}') THEN
    RAISE EXCEPTION 'current marking should accept answer feedback';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.test_sessions WHERE id = attempt
    AND content_data @> '{"reportPractice":{"kept":true},"detailedFeedback":{"questions":[]}}') THEN
    RAISE EXCEPTION 'saving feedback must preserve practice';
  END IF;
END;
$$;
ROLLBACK;
