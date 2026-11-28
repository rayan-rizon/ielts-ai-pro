-- Run against the isolated Writing fixture with the active quota routines loaded.
begin;
select set_config('request.jwt.claim.role','service_role',true);
do $$
declare
  learner constant uuid := '10000000-0000-0000-0000-000000000001';
  identity constant uuid := '00000000-0000-0000-0000-000000000001';
  attempt constant uuid := '20000000-0000-0000-0000-000000000001';
  result record;
  translation uuid;
  pending uuid;
  args constant jsonb := '{"operation":"report_translation","writingCreditHundredths":15}';
begin
  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','translate-1',args);
  assert result.allowed;
  translation := result.reservation_id;
  perform public.finalize_ai_api_usage(translation);

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','grade-1');
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','translate-2',args);
  assert result.allowed, '0.35 credit remainder must allow a 0.15 translation';
  pending := result.reservation_id;
  perform public.finalize_ai_api_usage(pending,0,false,'{}','failed');

  select * into result from public.writing_credit_status(learner);
  assert result.daily_used = 0.65 and result.monthly_remaining = 0.35;

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','translate-1',args);
  assert result.already_reserved and result.reservation_id=translation;

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','grade-2');
  assert not result.allowed;

  select * into result from public.reserve_ai_api_usage(identity,'generateDetailedFeedback','writing','free-translation',jsonb_set(args,'{writingCreditHundredths}','0'));
  assert result.allowed;
  perform public.finalize_ai_api_usage(result.reservation_id);
  select * into result from public.writing_credit_status(learner);
  assert result.daily_used = 0.65;

  assert public.assign_writing_report_language(learner,attempt,'Task 1',repeat('a',64)) = 'bn';
  update public.users set settings='{"report_language":"hi"}' where id=learner;
  assert public.assign_writing_report_language(learner,attempt,'Task 1',repeat('a',64)) = 'bn';
  assert public.assign_writing_report_language(learner,attempt,'Task 2',repeat('b',64)) = 'hi';
  assert not has_function_privilege('authenticated','public.assign_writing_report_language(uuid,uuid,text,text)','execute');
end;
$$;
rollback;
