-- Fake identities and test content, always rolled back.
-- Attempts on the same test version share one stored copy of the paper, and
-- every reply still carries the full paper as before.
begin;
-- @@MIGRATION@@
insert into auth.users(id,email,aud,role) values('20000000-0000-4000-8000-0000000000b1','fixture-b1@example.invalid','authenticated','authenticated');
insert into public.users(id,auth_id,email,role,subscription_tier)
 values('10000000-0000-4000-8000-0000000000b1','20000000-0000-4000-8000-0000000000b1','fixture-b1@example.invalid','user','free')
 on conflict do nothing;
insert into public.passages(id,title,test_type,test_format,topic,is_active,access_tier,content)
 values('30000000-0000-4000-8000-0000000000b1','TEST FIXTURE','reading','academic','test fixture',true,'free','[]');
insert into public.test_sessions(id,user_id,passage_id,test_type,is_completed,content_data,user_responses)
 select s.id,u.id,'30000000-0000-4000-8000-0000000000b1','reading',false,'{}'::jsonb,'{"q":"A"}'::jsonb
 from public.users u, (values('40000000-0000-4000-8000-0000000000b1'::uuid),('40000000-0000-4000-8000-0000000000b2'::uuid)) s(id)
 where u.auth_id='20000000-0000-4000-8000-0000000000b1';
do $$
declare paper jsonb:='{"testData":{"id":"30000000-0000-4000-8000-0000000000b1","title":"Fixture"},"questions":[{"id":"q","correct_answer":"A"}]}';
 a jsonb; b jsonb; auth jsonb; done jsonb;
begin
 a:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','load','40000000-0000-4000-8000-0000000000b1',jsonb_build_object('snapshot',paper));
 b:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','load','40000000-0000-4000-8000-0000000000b2',jsonb_build_object('snapshot',paper));
 if a->'snapshot' is distinct from paper or b->'snapshot' is distinct from paper then raise exception 'Load reply lost the paper: %', a; end if;
 if a ? 'snapshot_hash' then raise exception 'Reply exposes the storage key'; end if;
 if a->'answers' is distinct from '{"q":"A"}'::jsonb then raise exception 'Saved answers not carried into the attempt'; end if;
 if (select count(*) from objective_private.snapshots where snapshot=paper) <> 1 then raise exception 'Paper stored more than once'; end if;
 if exists(select 1 from objective_private.attempts where session_id in ('40000000-0000-4000-8000-0000000000b1','40000000-0000-4000-8000-0000000000b2') and snapshot is not null) then
  raise exception 'Attempt still keeps its own copy'; end if;

 -- A save, and the same save sent again, both reply with the full paper.
 a:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','save','40000000-0000-4000-8000-0000000000b2',
  '{"answers":{"q":"B"},"expected_revision":0,"request_id":"50000000-0000-4000-8000-0000000000b1"}');
 b:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','save','40000000-0000-4000-8000-0000000000b2',
  '{"answers":{"q":"B"},"expected_revision":0,"request_id":"50000000-0000-4000-8000-0000000000b1"}');
 if a->'snapshot' is distinct from paper or b->'snapshot' is distinct from paper then raise exception 'Save reply lost the paper'; end if;
 if (a->>'revision')::int is distinct from 1 or a-'completed_now' is distinct from b-'completed_now' then raise exception 'Save replay changed the attempt'; end if;

 auth:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','authorize','40000000-0000-4000-8000-0000000000b1');
 if auth#>'{attempt,snapshot}' is distinct from paper then raise exception 'Authorize reply lost the paper'; end if;
 done:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','submit','40000000-0000-4000-8000-0000000000b1',
  '{"answers":{"q":"A"},"expected_revision":0,"result":{"bandScore":6,"correctAnswers":1,"totalQuestions":1}}');
 if done->'snapshot' is distinct from paper or (done->>'completed_now')::boolean is distinct from true then raise exception 'Submit reply wrong: %', done; end if;

 -- A session with no attempt still answers authorize the way it did before.
 auth:=public.objective_test_state('20000000-0000-4000-8000-0000000000b1','authorize',null,'{"passage_id":"30000000-0000-4000-8000-0000000000b1"}');
 if auth->'attempt'->>'session_id' is not null or auth->'attempt' ? 'snapshot_hash' then raise exception 'Empty attempt shape changed: %', auth->'attempt'; end if;
end $$;
rollback;
