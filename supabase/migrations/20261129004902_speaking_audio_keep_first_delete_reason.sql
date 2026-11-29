-- The first recorded reason for removing a clip is kept. A support expiry or a
-- deleted session no longer overwrites a reason that was already set.
create or replace function public.expire_speaking_audio(p_user_id uuid)
returns void language sql security definer set search_path to '' as $$
  update public.speaking_audio_clips
  set expires_at=least(expires_at,now()),delete_reason=coalesce(delete_reason,'support_request')
  where user_id=p_user_id and deleted_at is null;
$$;

create or replace function public.expire_deleted_speaking_session()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if old.test_type='speaking' then
    update public.speaking_audio_clips
    set expires_at=least(expires_at,now()),delete_reason=coalesce(delete_reason,'session_deleted')
    where test_session_id=old.id and deleted_at is null;
  end if;
  return old;
end;
$$;
