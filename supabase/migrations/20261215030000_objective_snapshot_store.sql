-- Every attempt kept its own copy of the paper (about 49 KB compressed), the
-- same for every learner on a test version. Attempts now share one stored
-- copy per version, keyed by its hash; replies still carry the full paper, so
-- objective-tests, the web and the mobile app are unchanged.
set lock_timeout='2s';
set statement_timeout='60s';

create table if not exists objective_private.snapshots(
  hash text primary key,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
alter table objective_private.snapshots enable row level security;
revoke all on objective_private.snapshots from public,anon,authenticated;

alter table objective_private.attempts
  add column if not exists snapshot_hash text references objective_private.snapshots(hash),
  alter column snapshot drop not null;
alter table objective_private.attempts drop constraint if exists attempts_snapshot_present;
alter table objective_private.attempts
  add constraint attempts_snapshot_present check (snapshot is not null or snapshot_hash is not null);
create index if not exists attempts_snapshot_hash_idx on objective_private.attempts(snapshot_hash);

-- Existing attempts move their copy into the shared store.
insert into objective_private.snapshots(hash,snapshot)
  select distinct on (md5(snapshot::text)) md5(snapshot::text), snapshot
  from objective_private.attempts where snapshot is not null
  on conflict(hash) do nothing;
update objective_private.attempts set snapshot_hash=md5(snapshot::text), snapshot=null
  where snapshot is not null;

-- An attempt as the API returns it: the paper in place of its storage key.
-- An empty record (no attempt) keeps the shape it always had.
create or replace function objective_private.attempt_json(a objective_private.attempts)
returns jsonb language sql stable security definer set search_path='' as $$
  select (to_jsonb(a)-'snapshot_hash')||jsonb_build_object('snapshot',coalesce(a.snapshot,
    (select s.snapshot from objective_private.snapshots s where s.hash=a.snapshot_hash)))
$$;
revoke all on function objective_private.attempt_json(objective_private.attempts) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.objective_test_state(p_auth uuid, p_action text, p_session uuid DEFAULT NULL::uuid, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid; t public.test_sessions; a objective_private.attempts; p public.passages; tier text;
 r jsonb; meta jsonb; finished_now boolean:=false; elapsed integer;
begin
 select id into strict u from public.institution_learner_profiles where auth_id=p_auth;
 if p_session is not null then
  select * into strict t from public.test_sessions where id=p_session and user_id=u for update;
  if t.paired_room_id is not null or t.test_type not in ('reading','listening') then
   raise exception 'Use the original test interface' using errcode='42501'; end if;
  select * into a from objective_private.attempts where session_id=t.id;
 end if;
 select * into strict p from public.passages where id=coalesce(t.passage_id,(p_data->>'passage_id')::uuid);
 tier:=skill_lab_private.tier(u);
 if p.test_type not in ('reading','listening') or (t.id is null and (
  not p.is_active or not objective_private.can_start_passage(p.id, p.access_tier, tier, u))) then
  raise exception 'Test unavailable with your current plan' using errcode='42501'; end if;
 if p_action='authorize' then return jsonb_build_object('passage_id',p.id,'session',to_jsonb(t),'attempt',objective_private.attempt_json(a)); end if;
 if p_session is null then raise exception 'A test session is required'; end if;
 if p_action='load' then
  if a.session_id is null then
   if t.is_completed then raise exception 'Use the original saved result for this previous test'; end if;
   if p_data->'snapshot' is null or p_data#>>'{snapshot,testData,id}' is distinct from p.id::text then raise exception 'Invalid test snapshot'; end if;
   insert into objective_private.snapshots(hash,snapshot) values(md5((p_data->'snapshot')::text),p_data->'snapshot')
    on conflict(hash) do update set created_at=now();
   insert into objective_private.attempts(session_id,user_id,snapshot_hash,answers)
    values(t.id,u,md5((p_data->'snapshot')::text),case when jsonb_typeof(t.user_responses)='object' then t.user_responses else '{}' end) returning * into a;
  end if;
 elsif p_action in('save','submit') then
  if a.session_id is null then raise exception 'Load this test before saving'; end if;
  if a.completed_at is not null then return objective_private.attempt_json(a)||jsonb_build_object('completed_now',false); end if;
  if p_action='save' and a.last_save_request is not null and a.last_save_request=(p_data->>'request_id')::uuid then return objective_private.attempt_json(a); end if;
  if nullif(p_data->>'expected_revision','')::bigint is distinct from a.revision then
   raise exception 'This test changed in another tab. Reload the saved test before continuing'; end if;
  if jsonb_typeof(p_data->'answers') is distinct from 'object' or octet_length((p_data->'answers')::text)>25000 then raise exception 'Invalid answers'; end if;
  select coalesce(jsonb_object_agg(key,value),'{}') into meta from jsonb_each(coalesce(p_data->'metadata','{}'))
   where key in('time_remaining','audio_current_time','highlights','notes','passageTimes','answerChangeCounts');
  if octet_length(meta::text)>40000 then raise exception 'Saved notes are too large'; end if;
  if p_action='save' then
   if nullif(p_data->>'request_id','') is null then raise exception 'A save request identifier is required'; end if;
   update objective_private.attempts set answers=p_data->'answers',revision=revision+1,last_save_request=(p_data->>'request_id')::uuid where session_id=t.id returning * into a;
   update public.test_sessions set user_responses=a.answers,updated_at=now(),
    content_data=coalesce(content_data,'{}')||meta||jsonb_build_object('last_saved_at',now(),'savedAnswers',a.answers) where id=t.id;
  else
   r:=p_data->'result';if jsonb_typeof(r) is distinct from 'object' then raise exception 'Invalid result'; end if;
   elapsed:=greatest(1,least(14400,coalesce(t.duration_minutes,case t.test_type when 'reading' then 60 else 40 end)*60-greatest(0,least(14400,coalesce((meta->>'time_remaining')::integer,0)))));
   update objective_private.attempts set result=r,answers=p_data->'answers',completed_at=now(),revision=revision+1 where session_id=t.id returning * into a;
   update public.test_sessions set score=(r->>'bandScore')::numeric,is_completed=true,completed_at=now(),updated_at=now(),
    actual_duration_seconds=elapsed,duration_minutes=greatest(1,elapsed/60),user_responses=a.answers,
    content_data=coalesce(content_data,'{}')||meta||jsonb_build_object('serverScored',true,'serverResult',r,'savedAnswers',a.answers,
     'correctAnswersMap',coalesce(r->'correctAnswersMap',r->'answersMap'),'responseDetails',r->'responseDetails',
     'totalQuestions',r->'totalQuestions','correctAnswers',r->'correctAnswers','percentage',r->'percentage',
     'sectionStats',r->'sectionStats','typeStats',r->'typeStats','timeMetrics',jsonb_build_object('totalTimeSpent',elapsed))
     ||jsonb_strip_nulls(jsonb_build_object('analysisSchemaVersion',r->'analysisSchemaVersion','errorPatterns',r->'errorPatterns',
     'passageProficiency',r->'passageProficiency','changedAnswersCount',r->'changedAnswersCount','totalAnswerChanges',r->'totalAnswerChanges')) where id=t.id;
   finished_now:=true;
  end if;
 else raise exception 'Unknown test action'; end if;
 return objective_private.attempt_json(a)||jsonb_build_object('completed_now',finished_now);
end $function$;
revoke all on function public.objective_test_state(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.objective_test_state(uuid,text,uuid,jsonb) to service_role;

-- Copies no attempt uses any more (attempts removed by retention) go after a day.
create or replace function objective_private.prune_snapshots() returns bigint
language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
  delete from objective_private.snapshots s
   where s.created_at < now()-interval '1 day'
     and not exists(select 1 from objective_private.attempts a where a.snapshot_hash=s.hash);
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function objective_private.prune_snapshots() from public,anon,authenticated;
select cron.schedule('objective-snapshot-prune','47 3 * * *','select objective_private.prune_snapshots()');

reset lock_timeout;
reset statement_timeout;
