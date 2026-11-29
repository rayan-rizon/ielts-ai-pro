-- Keep cleanup records after a user or session is deleted. Access is service-only.
create table public.speaking_audio_clips (
  id uuid primary key default gen_random_uuid(),
  turn_id uuid not null unique,
  test_session_id uuid not null,
  user_id uuid not null,
  part integer not null check (part between 1 and 3),
  object_key text not null unique,
  content_type text not null check (content_type in ('audio/webm','audio/mp4','audio/wav')),
  byte_size integer not null check (byte_size between 1 and 5242880),
  duration_ms integer not null check (duration_ms between 1 and 120000),
  peaks smallint[] not null default '{}' check (
    cardinality(peaks) in (0,48) and array_position(peaks,null) is null
    and 0 <= all(peaks) and 100 >= all(peaks)
  ),
  status text not null default 'pending' check (status in ('pending','ready')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  deleted_at timestamptz,
  delete_reason text
);
alter table public.speaking_audio_clips enable row level security;
revoke all on public.speaking_audio_clips from public,anon,authenticated;
grant select,update,delete on public.speaking_audio_clips to service_role;
create index speaking_audio_clips_session on public.speaking_audio_clips(test_session_id);
create index speaking_audio_clips_expiry on public.speaking_audio_clips(expires_at) where deleted_at is null;
create index speaking_audio_clips_pending on public.speaking_audio_clips(created_at) where deleted_at is null and status='pending';
create index speaking_audio_clips_owner on public.speaking_audio_clips(user_id) where deleted_at is null;

create function public.register_speaking_audio_clip(
  p_user_id uuid,p_session_id uuid,p_turn_id uuid,p_part integer,
  p_content_type text,p_byte_size integer,p_duration_ms integer,p_peaks smallint[]
)
returns setof public.speaking_audio_clips
language plpgsql security definer set search_path to '' as $$
declare
  suffix text := case p_content_type when 'audio/wav' then 'wav' when 'audio/mp4' then 'm4a' when 'audio/webm' then 'webm' end;
  paid boolean;
begin
  select u.role='admin' or public.entitled_subscription_tier(u.subscription_tier,u.subscription_end_date) in ('pro','premium')
    into strict paid from public.institution_learner_profiles u where u.id=p_user_id;

  -- Hold the parent row until insert commits so a concurrent delete can expire the clip.
  perform 1 from public.test_sessions
    where id=p_session_id and user_id=p_user_id and test_type='speaking' for key share;
  if not found then return; end if;

  return query insert into public.speaking_audio_clips(
    turn_id,test_session_id,user_id,part,object_key,content_type,byte_size,duration_ms,peaks,expires_at
  ) values(
    p_turn_id,p_session_id,p_user_id,p_part,'a/'||gen_random_uuid()::text||'.'||suffix,p_content_type,
    p_byte_size,p_duration_ms,p_peaks,now()+case when paid then interval '7 days' else interval '24 hours' end
  ) on conflict(turn_id) do nothing returning *;
end;
$$;

create function public.extend_speaking_audio(p_session_id uuid default null)
returns void language sql security definer set search_path to '' as $$
  update public.speaking_audio_clips clip
  set expires_at=clip.created_at+interval '7 days'
  from public.test_sessions session,public.institution_learner_profiles learner
  where clip.test_session_id=session.id and clip.user_id=session.user_id and clip.user_id=learner.id
    and (p_session_id is null or clip.test_session_id=p_session_id)
    and clip.deleted_at is null and clip.delete_reason is null and clip.expires_at>now()
    and clip.expires_at<clip.created_at+interval '7 days'
    and (learner.role='admin' or public.entitled_subscription_tier(learner.subscription_tier,learner.subscription_end_date) in ('pro','premium'));
$$;

create function public.expire_speaking_audio(p_user_id uuid)
returns void language sql security definer set search_path to '' as $$
  update public.speaking_audio_clips set expires_at=least(expires_at,now()),delete_reason='support_request'
  where user_id=p_user_id and deleted_at is null;
$$;

create function public.expire_deleted_speaking_session()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if old.test_type='speaking' then
    update public.speaking_audio_clips
    set expires_at=least(expires_at,now()),delete_reason='session_deleted'
    where test_session_id=old.id and deleted_at is null;
  end if;
  return old;
end;
$$;
create trigger expire_deleted_speaking_session before delete on public.test_sessions
for each row execute function public.expire_deleted_speaking_session();

revoke all on function public.register_speaking_audio_clip(uuid,uuid,uuid,integer,text,integer,integer,smallint[]) from public,anon,authenticated;
revoke all on function public.extend_speaking_audio(uuid) from public,anon,authenticated;
revoke all on function public.expire_speaking_audio(uuid) from public,anon,authenticated;
revoke all on function public.expire_deleted_speaking_session() from public,anon,authenticated;
grant execute on function public.register_speaking_audio_clip(uuid,uuid,uuid,integer,text,integer,integer,smallint[]) to service_role;
grant execute on function public.extend_speaking_audio(uuid) to service_role;
grant execute on function public.expire_speaking_audio(uuid) to service_role;

create function public.purge_deleted_speaking_audio_markers()
returns void language sql security definer set search_path to '' as $$
  delete from public.speaking_audio_clips clip
  where clip.id in (
    select orphan.id from public.speaking_audio_clips orphan
    where orphan.deleted_at is not null
      and not exists(select 1 from public.test_sessions session where session.id=orphan.test_session_id)
    limit 200
  );
$$;
revoke all on function public.purge_deleted_speaking_audio_markers() from public,anon,authenticated;
grant execute on function public.purge_deleted_speaking_audio_markers() to service_role;

create table public.speaking_audio_cleanup_health (
  singleton boolean primary key default true check (singleton),
  last_success_at timestamptz not null default now()
);
alter table public.speaking_audio_cleanup_health enable row level security;
revoke all on public.speaking_audio_cleanup_health from public, anon, authenticated;
grant select, insert, update on public.speaking_audio_cleanup_health to service_role;

create function public.get_speaking_audio_health(p_hours integer default 24)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  cutoff timestamptz := now() - make_interval(hours => greatest(1, least(p_hours, 720)));
  late integer;
  failed integer;
  active boolean;
  last_success timestamptz;
begin
  if not exists (select 1 from public.users where auth_id = auth.uid() and role = 'admin') then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select count(*) into late from public.speaking_audio_clips
    where deleted_at is null and expires_at < now() - interval '1 hour';
  select count(*) into failed from public.speaking_audio_clips
    where created_at >= cutoff and delete_reason in ('pending_timeout','save_failed');
  select max(last_success_at) into last_success from public.speaking_audio_cleanup_health;
  select exists(select 1 from public.speaking_audio_clips where deleted_at is null) into active;
  return jsonb_build_object('service', jsonb_build_object(
    'key', 'speaking_audio', 'label', 'Speaking recordings', 'category', 'platform',
    'provider', 'Private Cloudflare R2',
    'source', 'Speaking recording and cleanup ledgers',
    'status', case
      when late > 0 then 'down'
      when failed > 0 or (active and (last_success is null or last_success < now() - interval '1 hour')) then 'degraded'
      when not active and last_success is null then 'idle'
      else 'operational'
    end,
    'metrics', jsonb_build_object('lateClips', late, 'failedSaves', failed, 'lastCleanup', last_success),
    'impact', 'Recordings stop playing at expiry. Late files or unsuccessful cleanup require an operator check.'
  ));
end;
$$;
revoke all on function public.get_speaking_audio_health(integer) from public, anon;
grant execute on function public.get_speaking_audio_health(integer) to authenticated;
