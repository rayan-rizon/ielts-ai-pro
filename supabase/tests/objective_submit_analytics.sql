-- Fake identities and test content, always rolled back.
-- A server-graded attempt stores the analytics in its graded result beside the
-- score, and still refuses score fields sent as metadata.
begin;
-- @@MIGRATION@@
insert into auth.users(id,email,aud,role) values('20000000-0000-4000-8000-0000000000a1','fixture-a1@example.invalid','authenticated','authenticated');
insert into public.users(id,auth_id,email,role,subscription_tier)
 values('10000000-0000-4000-8000-0000000000a1','20000000-0000-4000-8000-0000000000a1','fixture-a1@example.invalid','user','free')
 on conflict do nothing;
insert into public.passages(id,title,test_type,test_format,topic,is_active,access_tier,content)
 values('30000000-0000-4000-8000-0000000000a1','TEST FIXTURE','reading','academic','test fixture',true,'free','[]');
insert into public.test_sessions(id,user_id,passage_id,test_type,is_completed,content_data)
 select s.id,u.id,'30000000-0000-4000-8000-0000000000a1','reading',false,'{}'::jsonb
 from public.users u, (values('40000000-0000-4000-8000-0000000000a1'::uuid),('40000000-0000-4000-8000-0000000000a2'::uuid)) s(id)
 where u.auth_id='20000000-0000-4000-8000-0000000000a1';
do $$
declare c jsonb;
begin
 perform public.objective_test_state('20000000-0000-4000-8000-0000000000a1','load','40000000-0000-4000-8000-0000000000a1',
  '{"snapshot":{"testData":{"id":"30000000-0000-4000-8000-0000000000a1"}}}');
 perform public.objective_test_state('20000000-0000-4000-8000-0000000000a1','submit','40000000-0000-4000-8000-0000000000a1',
  '{"answers":{"q":"A"},"expected_revision":0,"metadata":{"answerChangeCounts":{"q":2},"errorPatterns":{"forged":true},"score":9},
    "result":{"bandScore":5,"correctAnswers":16,"totalQuestions":40,"analysisSchemaVersion":2,
     "errorPatterns":{"nearMissCount":1,"unansweredCount":3,"troubleTypes":["matching"]},
     "passageProficiency":{"trend":"stable"},"changedAnswersCount":1,"totalAnswerChanges":2}}');
 select content_data into c from public.test_sessions where id='40000000-0000-4000-8000-0000000000a1';
 if c->'errorPatterns' is distinct from '{"nearMissCount":1,"unansweredCount":3,"troubleTypes":["matching"]}'::jsonb then
  raise exception 'Error patterns not stored from the graded result: %', c->'errorPatterns'; end if;
 if c->'passageProficiency' is distinct from '{"trend":"stable"}'::jsonb or (c->>'analysisSchemaVersion')::int is distinct from 2
  or (c->>'changedAnswersCount')::int is distinct from 1 or (c->>'totalAnswerChanges')::int is distinct from 2 then
  raise exception 'Analytics fields missing: %', c; end if;
 if c ? 'score' then raise exception 'Score sent as metadata was stored'; end if;
 if (c->'answerChangeCounts'->>'q')::int is distinct from 2 then raise exception 'Answer change counts lost'; end if;

 -- A result without analytics (an older client) stores no empty keys.
 perform public.objective_test_state('20000000-0000-4000-8000-0000000000a1','load','40000000-0000-4000-8000-0000000000a2',
  '{"snapshot":{"testData":{"id":"30000000-0000-4000-8000-0000000000a1"}}}');
 perform public.objective_test_state('20000000-0000-4000-8000-0000000000a1','submit','40000000-0000-4000-8000-0000000000a2',
  '{"answers":{"q":"A"},"expected_revision":0,"result":{"bandScore":5,"correctAnswers":16,"totalQuestions":40}}');
 select content_data into c from public.test_sessions where id='40000000-0000-4000-8000-0000000000a2';
 if c ? 'errorPatterns' or c ? 'passageProficiency' then raise exception 'Empty analytics keys stored: %', c; end if;
 if (select score from public.test_sessions where id='40000000-0000-4000-8000-0000000000a2') is distinct from 5 then
  raise exception 'Score not stored'; end if;
 raise notice 'objective_submit_analytics: all checks passed';
end $$;
rollback;
