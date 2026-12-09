-- Institution owner onboarding and student join links.
--
-- Owner onboarding
-- * Owner invitations stay valid for 30 days instead of 7.
-- * Approving an application grants pilot seats (default 5 Pro seats, 14 days of access, 45 days to
--   hand out) unless the admin sets 0, so a new institution can try the product before paying.
-- * Unaccepted owner invitations get up to two automatic reminders (day 2 and day 5). A reminder is
--   a fresh link with the same expiry; earlier links keep working. The scheduled-emails job sends
--   them while institution access is enabled.
-- * The admin institution list carries the open owner invitation, so admins can see who has not
--   joined and resend.
--
-- Join links
-- * An owner creates a short code for one allocation, with a use limit and an expiry. Students who
--   open /institution/join?code=... claim an available seat from that allocation without an email
--   invitation. Codes are meant to be shared (for example in a class group), so they are stored as
--   plain text, readable only through the service-role institution functions.

-- Owner invitation reminders --------------------------------------------------------------------
alter table public.institution_invitations
  add column if not exists reminder_count smallint not null default 0 check (reminder_count between 0 and 5),
  add column if not exists chain_started_at timestamptz;

-- Owner invitations last 30 days; student invitations still follow their allocation deadline.
do $$
declare definition text; old_line constant text := ' deadline:=now()+interval ''7 days'';';
begin
 definition:=pg_get_functiondef('public.institution_action(uuid,text,jsonb)'::regprocedure);
 if position(old_line in definition)=0 then raise exception 'institution_action owner deadline changed; update this migration'; end if;
 definition:=replace(definition,old_line,' deadline:=now()+interval ''30 days'';');
 execute definition;
end $$;

-- Admins see the open owner invitation for institutions whose owner has not joined.
do $$
declare definition text;
 old_list constant text := '''institutions'',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),''[]'') from public.institutions x where admin or x.owner_auth_id=p_actor),';
begin
 definition:=pg_get_functiondef('public.institution_action(uuid,text,jsonb)'::regprocedure);
 if position(old_list in definition)=0 then raise exception 'institution_action list changed; update this migration'; end if;
 definition:=replace(definition,old_list,
 '''institutions'',(select coalesce(jsonb_agg(to_jsonb(x)||jsonb_build_object(''owner_invitation'',case when admin and x.owner_auth_id is null then
  (select jsonb_build_object(''id'',oi.id,''email'',oi.email,''first_sent_at'',coalesce(oi.chain_started_at,oi.created_at),''sent_at'',oi.sent_at,
   ''expires_at'',oi.expires_at,''reminder_count'',oi.reminder_count,''delivery_error'',oi.delivery_error)
   from public.institution_invitations oi where oi.institution_id=x.id and oi.kind=''owner'' and oi.accepted_at is null and oi.cancelled_at is null
   order by oi.created_at desc limit 1) end) order by x.created_at desc),''[]'') from public.institutions x where admin or x.owner_auth_id=p_actor),');
 execute definition;
end $$;

create or replace function public.institution_owner_reminders_due()
returns table(invitation_id uuid, institution_id uuid, institution_name text, email text, expires_at timestamptz,
              reminder_count smallint, pilot_seats integer)
language sql stable security definer set search_path='' as $$
 -- Only the newest open owner invitation of an institution counts; links to a paused programme
 -- would only lead to an error page, so nothing is due while institution access is disabled.
 select latest.id, i.id, i.name, latest.email, latest.expires_at, latest.reminder_count,
  (select count(*)::integer from public.institution_seats s join public.institution_orders o on o.id=s.order_id
   where s.institution_id=i.id and s.status='available' and o.source='complimentary' and o.activation_deadline>now())
 from public.institutions i
 cross join lateral (
  select inv.* from public.institution_invitations inv
  where inv.institution_id=i.id and inv.kind='owner' and inv.accepted_at is null and inv.cancelled_at is null
  order by inv.created_at desc,inv.reminder_count desc limit 1
 ) latest
 where i.status='active' and i.owner_auth_id is null and lower(i.owner_email)=lower(latest.email)
  and latest.expires_at>now()+interval '1 day'
  and coalesce((select value='true'::jsonb from public.system_settings where key='institution_enabled'),false)
  and ((latest.reminder_count=0 and coalesce(latest.chain_started_at,latest.created_at)<=now()-interval '2 days')
    or (latest.reminder_count=1 and coalesce(latest.chain_started_at,latest.created_at)<=now()-interval '5 days'))
$$;
revoke all on function public.institution_owner_reminders_due() from public,anon,authenticated;
grant execute on function public.institution_owner_reminders_due() to service_role;

-- Issues the reminder link. Returns null when the invitation is no longer due, so a repeated or
-- concurrent run sends nothing twice.
create or replace function public.institution_owner_reminder_reissue(p_invitation uuid,p_token_hash text)
returns public.institution_invitations language plpgsql security definer set search_path='' as $$
declare prior public.institution_invitations; created public.institution_invitations;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if coalesce(p_token_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'Invalid invitation'; end if;
 select * into prior from public.institution_invitations where id=p_invitation for update;
 if not exists(select 1 from public.institution_owner_reminders_due() due where due.invitation_id=p_invitation) then return null; end if;
 insert into public.institution_invitations(institution_id,seat_id,kind,email,token_hash,expires_at,reminder_count,chain_started_at)
 values(prior.institution_id,null,'owner',prior.email,p_token_hash,prior.expires_at,prior.reminder_count+1,coalesce(prior.chain_started_at,prior.created_at))
 returning * into created;
 perform institution_private.audit(prior.institution_id,null,'owner_reminder','Automatic owner invitation reminder',null,
  jsonb_build_object('invitation_id',created.id,'reminder',created.reminder_count,'email',created.email));
 return created;
end $$;
revoke all on function public.institution_owner_reminder_reissue(uuid,text) from public,anon,authenticated;
grant execute on function public.institution_owner_reminder_reissue(uuid,text) to service_role;

-- Pilot seats on approval ----------------------------------------------------------------------
do $$
declare definition text;
 old_declare constant text := 'declare a public.institution_applications;';
 old_invite constant text := '''token_hash'',p_data->>''token_hash'',''reason'',reason));';
 old_return constant text := 'return jsonb_build_object(''application'',to_jsonb(a),''invitation'',inv);';
begin
 definition:=pg_get_functiondef('public.institution_application_admin(uuid,text,jsonb)'::regprocedure);
 if position(old_declare in definition)=0 or position(old_invite in definition)=0 or position(old_return in definition)=0 then
  raise exception 'institution_application_admin changed; update this migration';
 end if;
 definition:=replace(definition,old_declare,'declare pilot integer:=0; a public.institution_applications;');
 definition:=replace(definition,old_invite,old_invite||'
  -- Pilot seats let the institution try the product before buying; admins may set 0.
  pilot:=coalesce(nullif(p_data->>''pilot_seats'','''')::integer,5);
  if pilot not between 0 and 20 then raise exception ''Pilot seats must be between 0 and 20''; end if;
  if pilot>0 then
   perform public.institution_action(p_actor,''grant'',jsonb_build_object(''institution_id'',i->>''id'',''tier'',''pro'',''quantity'',pilot,
    ''access_days'',14,''activation_deadline'',now()+interval ''45 days'',''reason'',''Pilot seats on approval: ''||reason));
  end if;');
 definition:=replace(definition,old_return,'return jsonb_build_object(''application'',to_jsonb(a),''invitation'',inv,''pilot_seats'',pilot);');
 execute definition;
end $$;

-- Join links -----------------------------------------------------------------------------------
create table if not exists public.institution_join_links (
 id uuid primary key default gen_random_uuid(),
 institution_id uuid not null references public.institutions(id),
 order_id uuid not null references public.institution_orders(id),
 code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
 max_uses integer not null check (max_uses between 1 and 1000),
 used_count integer not null default 0,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 check (used_count between 0 and max_uses)
);
create index if not exists institution_join_links_institution_idx on public.institution_join_links(institution_id,created_at desc);
create index if not exists institution_join_links_order_idx on public.institution_join_links(order_id);
create index if not exists institution_join_links_created_by_idx on public.institution_join_links(created_by);
alter table public.institution_join_links enable row level security;
revoke all on public.institution_join_links from public,anon,authenticated;
grant all on public.institution_join_links to service_role;

alter table public.institution_seats add column if not exists join_link_id uuid references public.institution_join_links(id);
create index if not exists institution_seats_join_link_idx on public.institution_seats(join_link_id) where join_link_id is not null;

-- The owner panel lists recent join links with the rest of the institution detail.
do $$
declare definition text;
 old_orders constant text := '''orders'',(select coalesce(jsonb_agg(to_jsonb(x) order by created_at desc),''[]'') from public.institution_orders x where institution_id=i.id),';
begin
 definition:=pg_get_functiondef('public.institution_action(uuid,text,jsonb)'::regprocedure);
 if position(old_orders in definition)=0 then raise exception 'institution_action detail orders changed; update this migration'; end if;
 definition:=replace(definition,old_orders,old_orders||'
 ''join_links'',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),''[]'') from (select * from public.institution_join_links
  where institution_id=i.id and (revoked_at is null or revoked_at>now()-interval ''7 days'') and expires_at>now()-interval ''7 days''
  order by created_at desc limit 20) x),');
 execute definition;
end $$;

-- Owners and admins create and revoke links.
create or replace function public.institution_join_link_manage(p_actor uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.institutions; o public.institution_orders; link public.institution_join_links;
 free_seats integer; uses integer; days integer;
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
  insert into public.institution_join_links(institution_id,order_id,code,max_uses,expires_at,created_by)
  values(i.id,o.id,upper(p_data->>'code'),uses,least(now()+make_interval(days=>days),o.activation_deadline),p_actor) returning * into link;
  perform institution_private.audit(i.id,p_actor,'join_link_create',coalesce(p_data->>'reason','Join link created'),null,
   jsonb_build_object('join_link_id',link.id,'order_id',o.id,'max_uses',uses,'expires_at',link.expires_at));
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
end $$;
revoke all on function public.institution_join_link_manage(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.institution_join_link_manage(uuid,text,jsonb) to service_role;

-- Students preview and claim a seat with a code.
create or replace function public.institution_join(p_actor uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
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
  recipient_name=nullif(btrim(coalesce(u.full_name,'')),''),join_link_id=link.id where id=s.id;
 perform institution_private.reconcile_user(p_actor);
 update public.institution_join_links set used_count=used_count+1 where id=link.id;
 perform institution_private.audit(i.id,p_actor,'join','Joined with a join link',null,jsonb_build_object('seat_id',s.id,'join_link_id',link.id));
 select * into s from public.institution_seats where id=s.id;
 return jsonb_build_object('institution_id',i.id,'name',i.name,'already_joined',false,'status',s.status);
end $$;
revoke all on function public.institution_join(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.institution_join(uuid,text,jsonb) to service_role;
