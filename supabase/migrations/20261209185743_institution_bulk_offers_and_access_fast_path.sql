-- Institution bulk offers and a cheaper effective-access read path.
--
-- 1. Bonus seats: a paid order of 50-99 seats carries 5 extra seats of the same plan and
--    duration, 100+ seats carry 10. The database decides the count; the quote snapshot only
--    displays it. Bonus seats are created by the verified-payment settlement, belong to the paid
--    order (so a full refund revokes them with the rest) and never create revenue.
-- 2. Bulk rates: global 10+/50+/100+ seat rates at 10%/15%/20% below each default rate. They are
--    ordinary `bulk` price rules, editable or disableable from Admin -> Institutions -> Pricing.
-- 3. institution_private.access() runs for every learner profile read (the effective profile
--    view used by the AI functions). It used to lock the learner's users row on every call. It
--    now reconciles only when a seat actually needs it: a waiting seat, or an active seat past
--    its end. Learners without an institution seat no longer take a row lock to read a profile.
-- 4. reconcile_all() visits only due seats and runs every 5 minutes instead of every minute.
--    Reads still reconcile on demand, so learners never wait for the job.

-- 1. Bonus seats --------------------------------------------------------------------------------
alter table public.institution_orders
  add column if not exists bonus_quantity integer not null default 0
  check (bonus_quantity between 0 and 1000);
alter table public.institution_seats
  add column if not exists bonus boolean not null default false;

create or replace function institution_private.bonus_seats(p_quantity integer, p_pricing_kind text)
returns integer language sql immutable set search_path = '' as $$
  -- Negotiated package totals are custom deals, so they carry no automatic bonus.
  select case
    when p_pricing_kind = 'package' then 0
    when p_quantity >= 100 then 10
    when p_quantity >= 50 then 5
    else 0
  end
$$;
revoke all on function institution_private.bonus_seats(integer, text) from public, anon, authenticated;
grant execute on function institution_private.bonus_seats(integer, text) to service_role;

create or replace function public.institution_prepare_order(p_actor uuid,p_id uuid,p_institution uuid,p_quote jsonb)
returns public.institution_orders language plpgsql security definer set search_path='' as $$
declare i public.institutions; o public.institution_orders; bonus integer; quantity integer;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into i from public.institutions where id=p_institution for update;
 if i.id is null or not institution_private.can_manage(i.id,p_actor) then raise exception 'Institution access denied' using errcode='42501';end if;
 if i.status<>'active' or not coalesce((select value='true'::jsonb from public.system_settings where key='institution_enabled'),false) then raise exception 'Institution purchases unavailable';end if;
 select * into o from public.institution_orders where id=p_id;
 if found then
 if o.institution_id<>i.id or o.created_by<>p_actor then raise exception 'Order access denied' using errcode='42501';end if;
 if o.status<>'pending' or o.tier<>p_quote->>'tier' or o.months<>(p_quote->>'months')::int or o.quantity<>(p_quote->>'quantity')::int then raise exception 'Use a new request for a different purchase';end if;
 return o;
 end if;
 quantity:=(p_quote->>'quantity')::int;
 bonus:=institution_private.bonus_seats(quantity,p_quote->>'pricing_kind');
 insert into public.institution_orders(id,institution_id,source,status,tier,quantity,bonus_quantity,months,amount_minor,currency,pricing_snapshot,created_by)
 values(p_id,i.id,'paid','pending',p_quote->>'tier',quantity,bonus,(p_quote->>'months')::int,(p_quote->>'amount_minor')::bigint,i.currency,
  p_quote||jsonb_build_object('bonus_seats',bonus,'total_seats',quantity+bonus),p_actor) returning * into o;
 perform institution_private.audit(i.id,p_actor,'quote','Prepaid purchase quote',null,to_jsonb(o));
 return o;
end $$;
revoke all on function public.institution_prepare_order(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.institution_prepare_order(uuid,uuid,uuid,jsonb) to service_role;

create or replace function public.institution_settle_order(p_order uuid,p_session text,p_intent text,p_amount bigint,p_currency text,p_paid_at timestamptz,p_invoice text default null,p_receipt text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare o public.institution_orders; i public.institutions; owner_id uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required'; end if;
 select * into o from public.institution_orders where id=p_order for update;
 if o.id is null or o.source<>'paid' or o.checkout_session_id is distinct from p_session or o.amount_minor<>p_amount or lower(o.currency)<>lower(p_currency) then raise exception 'Order does not match Stripe payment'; end if;
 if o.status in ('paid','refunded','reconciliation') then
 update public.institution_orders set invoice_url=coalesce(p_invoice,invoice_url),receipt_url=coalesce(p_receipt,receipt_url) where id=o.id; return false;
 end if;
 if o.status not in ('pending','failed') then raise exception 'Order cannot be settled'; end if;
 update public.institution_orders set status='paid',payment_intent_id=p_intent,paid_at=p_paid_at,activation_deadline=p_paid_at+interval '90 days',invoice_url=coalesce(p_invoice,invoice_url),receipt_url=coalesce(p_receipt,receipt_url) where id=o.id;
 insert into public.institution_seats(order_id,institution_id) select o.id,o.institution_id from generate_series(1,o.quantity);
 -- Bonus seats ride on the paid order: same plan, duration, deadline and refund outcome.
 insert into public.institution_seats(order_id,institution_id,bonus) select o.id,o.institution_id,true from generate_series(1,o.bonus_quantity);
 select * into i from public.institutions where id=o.institution_id;
 select id into owner_id from public.users where auth_id=o.created_by;
 insert into public.billing_history(user_id,auth_id,amount,currency,payment_method,transaction_id,status,tier,billing_interval,institution_id)
 values(owner_id,o.created_by,(o.pricing_snapshot->>'total')::numeric,o.currency,'stripe',p_session,'paid',o.tier,'institution_prepaid',i.id) on conflict(transaction_id) do nothing;
 perform institution_private.audit(i.id,null,'payment','Verified Stripe payment',null,to_jsonb(o)||jsonb_build_object('session_id',p_session,'bonus_seats',o.bonus_quantity)); return true;
end $$;
revoke all on function public.institution_settle_order(uuid,text,text,bigint,text,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.institution_settle_order(uuid,text,text,bigint,text,timestamptz,text,text) to service_role;

-- 2. Bulk rates ---------------------------------------------------------------------------------
-- Derived from each global default rate, rounded the same way as the default seed. Existing bulk
-- rules for the same plan, term, currency and threshold are kept as they are.
insert into public.institution_pricing(kind,tier,months,currency,quantity,amount)
select 'bulk',d.tier,d.months,d.currency,t.seats,
 round(d.amount*(1-t.discount),
  case when d.currency in ('BDT','BIF','CLP','DJF','GNF','JPY','KMF','KRW','MGA','PYG','RWF','VND','VUV','XAF','XOF','XPF','ISK','UGX') then 0 else 2 end)
from public.institution_pricing d
cross join (values (10,0.10::numeric),(50,0.15::numeric),(100,0.20::numeric)) t(seats,discount)
where d.kind='default' and d.institution_id is null and d.enabled
on conflict do nothing;

-- 3. Effective access reconciles only when a seat needs it ---------------------------------------
do $$
declare definition text; old_call constant text := ' perform institution_private.reconcile_user(p_auth);';
begin
 definition:=pg_get_functiondef('institution_private.access(uuid)'::regprocedure);
 if position(old_call in definition)=0 then
  raise exception 'institution_private.access() changed; update this migration';
 end if;
 definition:=replace(definition,old_call,
 ' -- Only seats that start or end need the locked reconciliation; other reads stay lock-free.
 if exists(select 1 from public.institution_seats where user_auth_id=p_auth and status=''waiting'')
  or exists(select 1 from public.institution_seats where user_auth_id=p_auth and status=''active'' and access_until<=now()) then
  perform institution_private.reconcile_user(p_auth);
 end if;');
 execute definition;
end $$;

-- The owner panel's detail read reconciled every active seat of the institution on each load.
do $$
declare definition text;
 old_call constant text := 'perform institution_private.reconcile_user(user_auth_id) from public.institution_seats where institution_id=i.id and status in (''active'',''waiting'');';
begin
 definition:=pg_get_functiondef('public.institution_action(uuid,text,jsonb)'::regprocedure);
 if position(old_call in definition)=0 then
  raise exception 'institution_action detail reconciliation changed; update this migration';
 end if;
 definition:=replace(definition,old_call,
 'perform institution_private.reconcile_user(user_auth_id) from public.institution_seats where institution_id=i.id and user_auth_id is not null and (status=''waiting'' or (status=''active'' and access_until<=now()));');
 execute definition;
end $$;

-- 4. Scheduled reconciliation visits due seats only ----------------------------------------------
create index if not exists institution_seats_active_until_idx
  on public.institution_seats(access_until) where status='active';
create index if not exists institution_seats_unallocated_order_idx
  on public.institution_seats(order_id) where status in ('available','invited');

create or replace function institution_private.reconcile_all() returns void
language plpgsql security definer set search_path='' as $$
begin
 perform institution_private.reconcile_user(due.user_auth_id) from (
  select user_auth_id from public.institution_seats where status='active' and access_until<=now()
  union
  select user_auth_id from public.institution_seats where status='waiting'
 ) due where due.user_auth_id is not null;
 update public.institution_seats s set status='expired' from public.institution_orders o
 where o.id=s.order_id and s.status in ('available','invited') and o.activation_deadline<=now();
end $$;
revoke all on function institution_private.reconcile_all() from public,anon,authenticated;
grant execute on function institution_private.reconcile_all() to service_role;

do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  -- Same job name, so pg_cron updates the existing schedule instead of adding a second job.
  perform cron.schedule('institution-access-reconcile','*/5 * * * *','select institution_private.reconcile_all()');
 end if;
end $$;
