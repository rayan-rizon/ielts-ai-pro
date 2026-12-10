-- Batches (classes) for institution students, and a student progress view for owners.
--
-- A batch is a named group inside one institution ("Morning batch, January exam"). A student is
-- in at most one batch, recorded on their seat, so moving or renewing a seat keeps the grouping.
-- Join links can carry a batch, so students who join through one land in it.
--
-- institution_progress returns, per student with a claimed seat: their estimated band, target,
-- last activity, tests completed in 7 and 30 days, and the latest two scores per skill.
-- It reads a bounded window of each student's recent completed tests through an index, so its
-- cost grows with the number of students, not with all test history.

create table public.institution_batches (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  exam_date date,
  created_by uuid,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
-- One live batch per name in an institution; also serves "batches of this institution".
create unique index institution_batches_live_name
  on public.institution_batches (institution_id, lower(btrim(name))) where archived_at is null;
create index institution_batches_institution_idx on public.institution_batches (institution_id);
alter table public.institution_batches enable row level security;
revoke all on public.institution_batches from public, anon, authenticated;
grant all on public.institution_batches to service_role;

alter table public.institution_seats
  add column batch_id uuid references public.institution_batches(id) on delete set null;
create index institution_seats_batch_idx on public.institution_seats (batch_id) where batch_id is not null;
-- Progress reads the claimed seats of one institution.
create index institution_seats_claimed_idx on public.institution_seats (institution_id, user_auth_id)
  where user_auth_id is not null;

alter table public.institution_join_links
  add column batch_id uuid references public.institution_batches(id) on delete set null;
create index institution_join_links_batch_idx on public.institution_join_links (batch_id) where batch_id is not null;

-- Latest completed, scored tests per learner, newest first.
create index if not exists idx_test_sessions_progress
  on public.test_sessions (user_id, (coalesce(completed_at, created_at, '-infinity'::timestamptz)) desc)
  include (test_type, score)
  where is_completed = true and score is not null;

create or replace function institution_private.live_batch(p_institution uuid, p_batch uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if p_batch is null then return null; end if;
  if not exists (
    select 1 from public.institution_batches
    where id = p_batch and institution_id = p_institution and archived_at is null
  ) then
    raise exception 'Choose a batch from this institution';
  end if;
  return p_batch;
end $$;
revoke all on function institution_private.live_batch(uuid, uuid) from public, anon, authenticated;

create or replace function public.institution_batch(p_actor uuid, p_action text, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  i public.institutions;
  b public.institution_batches;
  target uuid;
  seat_ids uuid[];
  moved integer;
  clean_name text := nullif(btrim(coalesce(p_data->>'name', '')), '');
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;
  select * into i from public.institutions where id = nullif(p_data->>'institution_id', '')::uuid;
  if i.id is null or not institution_private.can_manage(i.id, p_actor) then
    raise exception 'Institution access denied' using errcode = '42501';
  end if;

  if p_action = 'save' then
    if clean_name is null or length(clean_name) > 60 then raise exception 'Name the batch in 1 to 60 characters'; end if;
    if nullif(p_data->>'batch_id', '') is null then
      if (select count(*) from public.institution_batches where institution_id = i.id and archived_at is null) >= 100 then
        raise exception 'An institution can have up to 100 batches';
      end if;
      insert into public.institution_batches (institution_id, name, exam_date, created_by)
      values (i.id, clean_name, nullif(p_data->>'exam_date', '')::date, p_actor) returning * into b;
    else
      update public.institution_batches
      set name = clean_name, exam_date = nullif(p_data->>'exam_date', '')::date
      where id = (p_data->>'batch_id')::uuid and institution_id = i.id and archived_at is null
      returning * into b;
      if b.id is null then raise exception 'Batch not found'; end if;
    end if;
    perform institution_private.audit(i.id, p_actor, 'batch_save', 'Batch saved', null, to_jsonb(b));
    return to_jsonb(b);
  end if;

  if p_action = 'archive' then
    update public.institution_batches set archived_at = now()
    where id = nullif(p_data->>'batch_id', '')::uuid and institution_id = i.id and archived_at is null
    returning * into b;
    if b.id is null then raise exception 'Batch not found'; end if;
    -- Students stay; they just leave the batch. Join links stop placing new students in it.
    update public.institution_seats set batch_id = null where batch_id = b.id;
    update public.institution_join_links set batch_id = null where batch_id = b.id;
    perform institution_private.audit(i.id, p_actor, 'batch_archive', 'Batch removed', to_jsonb(b), null);
    return to_jsonb(b);
  end if;

  if p_action = 'assign' then
    target := institution_private.live_batch(i.id, nullif(p_data->>'batch_id', '')::uuid);
    select coalesce(array_agg(value::uuid), '{}') into seat_ids
    from jsonb_array_elements_text(coalesce(p_data->'seat_ids', '[]'::jsonb));
    if cardinality(seat_ids) not between 1 and 500 then raise exception 'Choose 1 to 500 students'; end if;
    update public.institution_seats set batch_id = target
    where id = any(seat_ids) and institution_id = i.id and batch_id is distinct from target;
    get diagnostics moved = row_count;
    if moved > 0 then
      perform institution_private.audit(i.id, p_actor, 'batch_assign',
        case when target is null then 'Students removed from batch' else 'Students moved to batch' end,
        null, jsonb_build_object('batch_id', target, 'seats', moved));
    end if;
    return jsonb_build_object('batch_id', target, 'moved', moved);
  end if;

  raise exception 'Unknown batch operation';
end $$;
revoke all on function public.institution_batch(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.institution_batch(uuid, text, jsonb) to service_role;

create or replace function public.institution_progress(p_actor uuid, p_data jsonb default '{}')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare i public.institutions;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;
  select * into i from public.institutions where id = nullif(p_data->>'institution_id', '')::uuid;
  if i.id is null or not institution_private.can_manage(i.id, p_actor) then
    raise exception 'Institution access denied' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'batches', (
      select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'exam_date', b.exam_date, 'created_at', b.created_at)
        order by b.exam_date nulls last, b.created_at), '[]')
      from public.institution_batches b where b.institution_id = i.id and b.archived_at is null),
    'students', (
      with seat as (
        -- One row per learner: the seat that matters most (active, then waiting, then expired).
        select distinct on (x.user_auth_id) x.id, x.user_auth_id, x.batch_id, x.status, x.access_until,
          x.recipient_name, x.recipient_email
        from public.institution_seats x
        where x.institution_id = i.id and x.user_auth_id is not null
          and x.status in ('active', 'waiting', 'expired')
        order by x.user_auth_id,
          case x.status when 'active' then 0 when 'waiting' then 1 else 2 end, x.created_at desc
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'seat_id', s.id, 'batch_id', s.batch_id, 'status', s.status, 'access_until', s.access_until,
        'name', coalesce(nullif(btrim(u.full_name), ''), s.recipient_name), 'email', coalesce(u.email, s.recipient_email),
        'estimated_band', u.current_estimated_band, 'target_band', u.target_band_score, 'last_active', u.last_active,
        'tests_7d', recent.tests_7d, 'tests_30d', recent.tests_30d,
        'skills', recent.skills
      ) order by u.last_active desc nulls last), '[]')
      from seat s
      join public.users u on u.auth_id = s.user_auth_id
      cross join lateral (
        select
          count(*) filter (where t.at > now() - interval '7 days') as tests_7d,
          count(*) filter (where t.at > now() - interval '30 days') as tests_30d,
          coalesce((
            select jsonb_object_agg(k.test_type, jsonb_build_object('latest', k.latest, 'previous', k.previous, 'at', k.at))
            from (
              select r.test_type,
                max(r.score) filter (where r.n = 1) as latest,
                max(r.score) filter (where r.n = 2) as previous,
                max(r.at) filter (where r.n = 1) as at
              from (
                select w.test_type, w.score, w.at,
                  row_number() over (partition by w.test_type order by w.at desc) as n
                from (
                  -- The 60 newest scored tests, read straight from idx_test_sessions_progress.
                  select ts.test_type, ts.score, coalesce(ts.completed_at, ts.created_at, '-infinity'::timestamptz) as at
                  from public.test_sessions ts
                  where ts.user_id = u.id and ts.is_completed = true and ts.score is not null
                  order by coalesce(ts.completed_at, ts.created_at, '-infinity'::timestamptz) desc
                  limit 60
                ) w
              ) r
              where r.n <= 2
              group by r.test_type
            ) k
          ), '{}'::jsonb) as skills
        from (
          select coalesce(ts.completed_at, ts.created_at, '-infinity'::timestamptz) as at
          from public.test_sessions ts
          where ts.user_id = u.id and ts.is_completed = true and ts.score is not null
            and coalesce(ts.completed_at, ts.created_at, '-infinity'::timestamptz) > now() - interval '30 days'
        ) t
      ) recent
    )
  );
end $$;
revoke all on function public.institution_progress(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.institution_progress(uuid, jsonb) to service_role;

-- Join links may name a batch; it must be a live batch of the same institution.
create or replace function public.institution_join_link_manage(p_actor uuid, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare i public.institutions; o public.institution_orders; link public.institution_join_links;
 free_seats integer; uses integer; days integer; batch uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into i from public.institutions where id=nullif(p_data->>'institution_id','')::uuid for update;
 if i.id is null or not institution_private.can_manage(i.id,p_actor) then raise exception 'Institution access denied' using errcode='42501'; end if;
 if not institution_private.is_admin(p_actor) and not coalesce((select value='true'::jsonb from public.system_settings where key='institution_enabled'),false) then
  raise exception 'Institution access is not enabled';
 end if;
 if p_action='create' then
  if i.status<>'active' then raise exception 'Institution is not active'; end if;
  select * into o from public.institution_orders where id=nullif(p_data->>'order_id','')::uuid and institution_id=i.id;
  if o.id is null or o.status not in ('paid','complimentary') or o.activation_deadline<=now() then raise exception 'Choose an allocation that can still be used'; end if;
  select count(*) into free_seats from public.institution_seats where order_id=o.id and status='available';
  uses:=coalesce(nullif(p_data->>'max_uses','')::integer,free_seats);
  if free_seats=0 then raise exception 'This allocation has no free seats'; end if;
  if uses<1 or uses>free_seats then raise exception 'Choose between 1 and % students for this allocation',free_seats; end if;
  days:=coalesce(nullif(p_data->>'expires_in_days','')::integer,14);
  if days not between 1 and 90 then raise exception 'A join link can last 1 to 90 days'; end if;
  batch:=institution_private.live_batch(i.id,nullif(p_data->>'batch_id','')::uuid);
  insert into public.institution_join_links(institution_id,order_id,code,max_uses,expires_at,created_by,batch_id)
  values(i.id,o.id,upper(p_data->>'code'),uses,least(now()+make_interval(days=>days),o.activation_deadline),p_actor,batch) returning * into link;
  perform institution_private.audit(i.id,p_actor,'join_link_create',coalesce(p_data->>'reason','Join link created'),null,
   jsonb_build_object('join_link_id',link.id,'order_id',o.id,'max_uses',uses,'expires_at',link.expires_at,'batch_id',batch));
  return to_jsonb(link);
 end if;
 if p_action='revoke' then
  update public.institution_join_links set revoked_at=coalesce(revoked_at,now())
  where id=nullif(p_data->>'join_link_id','')::uuid and institution_id=i.id returning * into link;
  if link.id is null then raise exception 'Join link not found'; end if;
  perform institution_private.audit(i.id,p_actor,'join_link_revoke',coalesce(p_data->>'reason','Join link revoked'),null,jsonb_build_object('join_link_id',link.id));
  return to_jsonb(link);
 end if;
 raise exception 'Unknown join link operation';
end $function$;

-- Students who join through a link land in the link's batch.
create or replace function public.institution_join(p_actor uuid, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare link public.institution_join_links; i public.institutions; o public.institution_orders; s public.institution_seats; u public.users;
 code_value text:=upper(regexp_replace(coalesce(p_data->>'code',''),'[^A-Za-z0-9]','','g'));
 enabled boolean:=coalesce((select value='true'::jsonb from public.system_settings where key='institution_enabled'),false);
 unavailable text;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if p_action not in ('preview','join') then raise exception 'Unknown join operation'; end if;
 if p_action='join' then
  select * into link from public.institution_join_links where code=code_value for update;
 else
  select * into link from public.institution_join_links where code=code_value;
 end if;
 if link.id is null then raise exception 'This join code is not valid'; end if;
 select * into i from public.institutions where id=link.institution_id;
 select * into o from public.institution_orders where id=link.order_id;
 unavailable:=case
  when not enabled then 'Institution access is paused'
  when link.revoked_at is not null then 'This join link was turned off by the institution'
  when link.expires_at<=now() or o.activation_deadline<=now() then 'This join link has expired'
  when i.status<>'active' or o.status not in ('paid','complimentary') then 'This institution is not accepting students right now'
  when link.used_count>=link.max_uses then 'This join link has no places left'
 end;
 if p_action='preview' then
  return jsonb_build_object('institution_id',i.id,'name',i.name,'logo_url',i.logo_url,'tier',o.tier,'months',o.months,'access_days',o.access_days,
   'expires_at',link.expires_at,'places_left',greatest(link.max_uses-link.used_count,0),'unavailable',unavailable,
   'already_joined',exists(select 1 from public.institution_seats where join_link_id=link.id and user_auth_id=p_actor));
 end if;
 select * into u from public.users where auth_id=p_actor for update;
 if u.id is null then raise exception 'Profile required' using errcode='42501'; end if;
 select * into s from public.institution_seats where join_link_id=link.id and user_auth_id=p_actor limit 1;
 if s.id is not null then return jsonb_build_object('institution_id',i.id,'name',i.name,'already_joined',true,'status',s.status); end if;
 if unavailable is not null then raise exception '%',unavailable; end if;
 perform institution_private.reconcile_user(p_actor);
 if exists(select 1 from public.institution_seats where user_auth_id=p_actor and status='waiting') then
  raise exception 'A seat is already waiting for this account';
 end if;
 select * into s from public.institution_seats where order_id=link.order_id and status='available'
 order by created_at limit 1 for update skip locked;
 if s.id is null then raise exception 'This join link has no places left'; end if;
 update public.institution_seats set status='waiting',user_auth_id=p_actor,accepted_at=now(),recipient_email=lower(u.email),
  recipient_name=nullif(btrim(coalesce(u.full_name,'')),''),join_link_id=link.id,batch_id=link.batch_id where id=s.id;
 perform institution_private.reconcile_user(p_actor);
 update public.institution_join_links set used_count=used_count+1 where id=link.id;
 perform institution_private.audit(i.id,p_actor,'join','Joined with a join link',null,jsonb_build_object('seat_id',s.id,'join_link_id',link.id));
 select * into s from public.institution_seats where id=s.id;
 return jsonb_build_object('institution_id',i.id,'name',i.name,'already_joined',false,'status',s.status);
end $function$;
