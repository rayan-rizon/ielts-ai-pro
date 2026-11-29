-- Run with the isolated Writing quota fixture and production quota routines.
begin;
select set_config('request.jwt.claim.role','service_role',true);
do $$
declare
  learner constant uuid := '10000000-0000-0000-0000-000000000001';
  identity constant uuid := '00000000-0000-0000-0000-000000000001';
  first_attempt constant uuid := '20000000-0000-0000-0000-000000000011';
  last_attempt constant uuid := '20000000-0000-0000-0000-000000000012';
  third_attempt constant uuid := '20000000-0000-0000-0000-000000000013';
  failed_attempt constant uuid := '20000000-0000-0000-0000-000000000014';
  foreign_learner constant uuid := '10000000-0000-0000-0000-000000000002';
  foreign_attempt constant uuid := '20000000-0000-0000-0000-000000000015';
  args jsonb := jsonb_build_object('speakingSessionId', last_attempt);
  result record;
  evaluation_id uuid;
begin
  update public.tier_rate_limits set speaking_daily_limit=2, speaking_monthly_limit=2 where tier='free';
  insert into public.users(id,auth_id,role,subscription_tier)
    values(foreign_learner,'00000000-0000-0000-0000-000000000002','learner','free');
  insert into public.test_sessions values
    (first_attempt, learner, 'speaking'), (last_attempt, learner, 'speaking'),
    (third_attempt, learner, 'speaking'), (failed_attempt, learner, 'speaking'),
    (foreign_attempt, foreign_learner, 'speaking');
  insert into public.ai_api_usage(user_id,endpoint,cached,tokens_used,request_metadata) values
    (learner,'processSpeakingSession_start',false,0,jsonb_build_object(
      'speakingSessionId',failed_attempt,'idempotencyKey','speaking-session:' || failed_attempt,
      'reservationStatus','failed')),
    (foreign_learner,'processSpeakingSession_start',false,0,jsonb_build_object(
      'speakingSessionId',foreign_attempt,'idempotencyKey','speaking-session:' || foreign_attempt,
      'reservationStatus','completed'));

  select * into result from public.reserve_ai_api_usage(identity,'processSpeakingSession_start','speaking',
    'speaking-session:' || first_attempt,jsonb_build_object('speakingSessionId',first_attempt));
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);

  select * into result from public.reserve_ai_api_usage(identity,'processSpeakingSession_start','speaking',
    'speaking-session:' || last_attempt,args);
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);

  select * into result from public.check_user_rate_limit(learner,'free','speaking');
  assert not result.allowed and result.monthly_remaining=0;

  select * into result from public.reserve_ai_api_usage(identity,'evaluateSpeakingTest','speaking',
    'speaking-evaluation:' || last_attempt,args);
  assert result.allowed and result.reservation_id is not null, 'the last credited test can be evaluated';
  evaluation_id := result.reservation_id;
  perform public.finalize_ai_api_usage(evaluation_id);

  select * into result from public.reserve_ai_api_usage(identity,'evaluateSpeakingTest','speaking',
    'speaking-evaluation:' || last_attempt,args);
  assert result.already_reserved and result.reservation_id=evaluation_id;

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedSpeakingFeedback','speaking',
    'speaking-deep-dive:' || last_attempt || ':version',args);
  assert result.allowed and result.reservation_id is not null, 'answer feedback uses the same start';
  perform public.finalize_ai_api_usage(result.reservation_id);

  select * into result from public.reserve_ai_api_usage(identity,'processSpeakingSession_start','speaking',
    'speaking-session:' || third_attempt,jsonb_build_object('speakingSessionId',third_attempt));
  assert not result.allowed, 'a new test still needs a credit';

  select * into result from public.reserve_ai_api_usage(identity,'evaluateSpeakingTest','speaking',
    'speaking-evaluation:' || third_attempt,jsonb_build_object('speakingSessionId',third_attempt));
  assert not result.allowed, 'an unstarted session cannot use the exception';

  select * into result from public.reserve_ai_api_usage(identity,'evaluateSpeakingTest','speaking',
    'speaking-evaluation:' || failed_attempt,jsonb_build_object('speakingSessionId',failed_attempt));
  assert not result.allowed, 'a failed session start cannot be reused';

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedSpeakingFeedback','speaking',
    'speaking-deep-dive:' || foreign_attempt || ':version',jsonb_build_object('speakingSessionId',foreign_attempt));
  assert not result.allowed, 'another learner’s start cannot be reused';

  select * into result from public.check_user_rate_limit(learner,'free','speaking');
  assert result.daily_used=2 and result.monthly_used=2, 'report calls do not charge another credit';
end;
$$;
rollback;
