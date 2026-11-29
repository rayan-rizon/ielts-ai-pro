begin;
select set_config('request.jwt.claim.role','service_role',true);
do $$
declare
  learner constant uuid := '10000000-0000-0000-0000-000000000001';
  attempt constant uuid := '20000000-0000-0000-0000-000000000011';
  turn constant uuid := '30000000-0000-0000-0000-000000000011';
  clip record;
begin
  assert to_regclass('public.speaking_audio_clips') is not null, 'private clip ledger exists';
  insert into public.test_sessions values(attempt,learner,'speaking');
  select * into clip from public.register_speaking_audio_clip(
    learner,attempt,turn,1,'audio/wav',128,1000,'{}');
  assert clip.expires_at=clip.created_at+interval '24 hours';
  assert not has_table_privilege('authenticated','public.speaking_audio_clips','select');
  assert not has_function_privilege('authenticated','public.extend_speaking_audio(uuid)','execute');

  update public.users set subscription_tier='pro' where id=learner;
  perform public.extend_speaking_audio(attempt);
  select * into clip from public.speaking_audio_clips where turn_id=turn;
  assert clip.expires_at=clip.created_at+interval '7 days';
  update public.users set subscription_tier='free' where id=learner;
  perform public.extend_speaking_audio(attempt);
  select * into clip from public.speaking_audio_clips where turn_id=turn;
  assert clip.expires_at=clip.created_at+interval '7 days', 'downgrade never shortens a live recording';

  delete from public.test_sessions where id=attempt;
  select * into clip from public.speaking_audio_clips where turn_id=turn;
  assert clip.expires_at<=now() and clip.deleted_at is null, 'deleting the session preserves its cleanup record';
  update public.users set subscription_tier='pro' where id=learner;
  perform public.extend_speaking_audio(attempt);
  assert (select expires_at<=now() from public.speaking_audio_clips where turn_id=turn);
end;
$$;
rollback;
