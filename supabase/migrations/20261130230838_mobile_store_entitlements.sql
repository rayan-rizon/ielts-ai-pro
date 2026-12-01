-- Store purchases are separate from Stripe/manual grants and institution seats.
create schema mobile_store_private;
revoke all on schema mobile_store_private from public, anon, authenticated;

create table mobile_store_private.accounts (
  auth_id uuid primary key references auth.users(id) on delete cascade,
  customer_id uuid not null unique default gen_random_uuid(),
  revision bigint not null default 0,
  applied_revision bigint not null default 0,
  store_covered_until timestamptz,
  purchase_token uuid,
  purchase_until timestamptz
);
create table mobile_store_private.access (
  customer_id uuid not null references mobile_store_private.accounts(customer_id) on delete cascade,
  store text not null check (store in ('app_store', 'play_store')),
  tier text not null check (tier in ('pro', 'premium')),
  expires_at timestamptz not null,
  primary key (customer_id, store, tier)
);
alter table mobile_store_private.accounts enable row level security;
alter table mobile_store_private.access enable row level security;

create function mobile_store_private.best_access(p_auth uuid)
returns mobile_store_private.access
language sql stable set search_path = '' as $$
  select s.* from mobile_store_private.access s
  join mobile_store_private.accounts a using (customer_id)
  where a.auth_id = p_auth and s.expires_at > now()
  order by (s.tier = 'premium') desc, s.expires_at desc, s.store
  limit 1
$$;
revoke all on function mobile_store_private.best_access(uuid) from public, anon, authenticated;

create function public.mobile_store_account(p_auth uuid, p_action text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a mobile_store_private.accounts;
begin
  if not exists (select 1 from public.users where auth_id = p_auth) then
    return jsonb_build_object('error', 'profile_required');
  end if;
  insert into mobile_store_private.accounts(auth_id) values(p_auth) on conflict do nothing;
  select * into a from mobile_store_private.accounts where auth_id = p_auth for update;

  if p_action = 'prepare' then
    if institution_private.access(p_auth)->>'subscription_tier' is distinct from 'free' then
      return jsonb_build_object('error', 'already_active');
    end if;
    if a.purchase_until > clock_timestamp() then
      return jsonb_build_object('error', 'purchase_pending');
    end if;
    update mobile_store_private.accounts
    set purchase_token = gen_random_uuid(), purchase_until = clock_timestamp() + interval '2 minutes'
    where auth_id = p_auth returning * into a;
    return jsonb_build_object('customerId', a.customer_id, 'purchaseToken', a.purchase_token);
  end if;

  if p_action = 'pending' then
    update mobile_store_private.accounts set purchase_until = clock_timestamp() + interval '1 day'
    where auth_id = p_auth and purchase_token = p_token;
  end if;

  if p_action = 'cancel' then
    update mobile_store_private.accounts set purchase_token = null, purchase_until = null
    where auth_id = p_auth and purchase_token = p_token;
  end if;
  return jsonb_build_object('customerId', a.customer_id,
    'storeActive', (mobile_store_private.best_access(p_auth)).expires_at is not null);
end $$;

create function public.mobile_store_begin_sync(p_customer uuid)
returns bigint language sql security definer set search_path = '' as $$
  update mobile_store_private.accounts set revision = revision + 1
  where customer_id = p_customer returning revision
$$;

create function public.mobile_store_apply_snapshot(p_customer uuid, p_revision bigint, p_access jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  a mobile_store_private.accounts;
  access_until timestamptz;
begin
  select * into a from mobile_store_private.accounts where customer_id = p_customer for update;
  if not found or p_revision <= a.applied_revision or p_revision > a.revision then return false; end if;

  delete from mobile_store_private.access where customer_id = p_customer;
  insert into mobile_store_private.access(customer_id, store, tier, expires_at)
  select p_customer, item.store, item.tier, item.expires_at
  from jsonb_to_recordset(p_access) as item(store text, tier text, expires_at timestamptz)
  where item.expires_at > now();

  select max(expires_at) into access_until from mobile_store_private.access where customer_id = p_customer;
  update mobile_store_private.accounts
  set applied_revision = p_revision,
      purchase_token = case when access_until is null then a.purchase_token end,
      purchase_until = case when access_until is null then a.purchase_until end,
      store_covered_until = coalesce(access_until, case when a.store_covered_until is not null
        then least(a.store_covered_until, clock_timestamp()) end)
  where customer_id = p_customer;
  return true;
end $$;

revoke all on function public.mobile_store_account(uuid, text, uuid),
  public.mobile_store_begin_sync(uuid), public.mobile_store_apply_snapshot(uuid, bigint, jsonb)
  from public, anon, authenticated;
grant execute on function public.mobile_store_account(uuid, text, uuid),
  public.mobile_store_begin_sync(uuid), public.mobile_store_apply_snapshot(uuid, bigint, jsonb)
  to service_role;

-- Preserve the existing access RPC, view and legacy billing fields.
create or replace function institution_private.reconcile_user(p_auth uuid) returns void language plpgsql security definer set search_path='' as $$
declare u public.users; s public.institution_seats; o public.institution_orders; start_at timestamptz;
begin
 -- Same lock orders acceptance and protected learner operations, including concurrent requests.
 select * into u from public.users where auth_id=p_auth for update;
 if not found then return; end if;
 select max(access_until) into start_at from public.institution_seats where user_auth_id=p_auth and status='active' and access_until<=now();
 update public.institution_seats set status='expired' where user_auth_id=p_auth and status='active' and access_until<=now();
 if u.subscription_tier in ('pro','premium') and (u.subscription_end_date is null or u.subscription_end_date>now()) then return; end if;
 if (mobile_store_private.best_access(p_auth)).expires_at is not null then return; end if;
 if exists(select 1 from public.institution_seats where user_auth_id=p_auth and status='active') then return; end if;
 select * into s from public.institution_seats where user_auth_id=p_auth and status='waiting' for update;
 if not found then return; end if;
 select * into o from public.institution_orders where id=s.order_id;
 if o.status not in ('paid','complimentary','reconciliation') then return; end if;
 start_at:=greatest(start_at, (select a.store_covered_until from mobile_store_private.accounts a where a.auth_id=p_auth));
 start_at:=greatest(s.accepted_at,coalesce(start_at,s.accepted_at),coalesce(u.subscription_end_date,s.accepted_at));
 update public.institution_seats set activated_at=start_at,access_until=start_at+case when o.months is not null then make_interval(months=>o.months) else make_interval(days=>o.access_days) end,
 status=case when start_at+case when o.months is not null then make_interval(months=>o.months) else make_interval(days=>o.access_days) end<=now() then 'expired' else 'active' end where id=s.id;
end $$;

create or replace function institution_private.access(p_auth uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u public.users; s record; waiting jsonb; tier text; end_at timestamptz; store_access mobile_store_private.access;
begin
 perform institution_private.reconcile_user(p_auth);
 select * into u from public.users where auth_id=p_auth;
 tier:=public.entitled_subscription_tier(u.subscription_tier,u.subscription_end_date); end_at:=u.subscription_end_date;
 store_access := mobile_store_private.best_access(p_auth);
 if store_access.expires_at is not null and (tier='free' or (store_access.tier='premium' and tier='pro')
   or (tier=store_access.tier and end_at is not null and store_access.expires_at>end_at)) then
   tier:=store_access.tier; end_at:=store_access.expires_at;
 end if;
 select seat.*, i.name,i.id institution, o.tier,o.source into s from public.institution_seats seat join public.institutions i on i.id=seat.institution_id join public.institution_orders o on o.id=seat.order_id
 where seat.user_auth_id=p_auth and seat.status='active' and seat.access_until>now();
 select jsonb_build_object('seat_id',seat.id,'institution_id',i.id,'name',i.name,'status','waiting','tier',o.tier)
 into waiting from public.institution_seats seat join public.institutions i on i.id=seat.institution_id join public.institution_orders o on o.id=seat.order_id where seat.user_auth_id=p_auth and seat.status='waiting';
 if s.id is not null and (tier='free' or (s.tier='premium' and tier='pro')) then tier:=s.tier; end_at:=s.access_until; end if;
 return jsonb_build_object('subscription_tier',tier,'subscription_end_date',end_at,'personal_subscription',jsonb_build_object('subscription_tier',u.subscription_tier,'subscription_end_date',u.subscription_end_date),
 'store_subscription',case when store_access.expires_at is not null
   then jsonb_build_object('store',store_access.store,'tier',store_access.tier,'expires_at',store_access.expires_at) end,
 'institution_access',case when s.id is null then waiting else jsonb_build_object('seat_id',s.id,'institution_id',s.institution,'name',s.name,'status','active','tier',s.tier,'source',s.source,'access_until',s.access_until,'waiting',waiting) end,
 'institution_owner_ids',(select coalesce(jsonb_agg(id),'[]') from public.institutions where owner_auth_id=p_auth and status<>'archived'));
end $$;

-- Keep notification/RLS reads stable and free of seat reconciliation writes.
create or replace function public.current_subscription_tier()
returns text language sql stable security definer set search_path = '' as $$
  with tiers as (
    select public.entitled_subscription_tier(u.subscription_tier, u.subscription_end_date) as tier
    from public.users u where u.auth_id = auth.uid()
    union all
    select o.tier from public.institution_seats s
    join public.institution_orders o on o.id = s.order_id
    where s.user_auth_id = auth.uid() and s.status = 'active' and s.access_until > now()
    union all
    select (mobile_store_private.best_access(auth.uid())).tier
  )
  select case when bool_or(tier = 'admin') then 'admin'
              when bool_or(tier = 'premium') then 'premium'
              when bool_or(tier = 'pro') then 'pro'
              else 'free' end from tiers;
$$;
