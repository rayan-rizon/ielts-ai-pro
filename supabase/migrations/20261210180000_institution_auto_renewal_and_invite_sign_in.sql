-- 1. Renewal without asking students again. A renewing student already accepted this institution
--    once, so after payment the new seats are assigned to the same accounts directly (as waiting
--    seats that start when the current one ends). The scheduled reconcile job does it within
--    minutes of payment; the owner workspace also asks for it as soon as it sees the paid order.
-- 2. The invite page learns whether the invited email already has an account, so it can open on
--    "create your password" or "sign in" instead of always asking for a password.

create or replace function institution_private.assign_renewal(p_order uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 o public.institution_orders; prior public.institution_seats; fresh public.institution_seats;
 student public.users; assigned integer := 0; skipped integer := 0;
begin
 select * into o from public.institution_orders
 where id = p_order and status in ('paid', 'complimentary')
   and renewal_invited_at is null and cardinality(renewal_seat_ids) > 0
 for update skip locked;
 if not found then return null; end if;
 for prior in
   select * from public.institution_seats
   where id = any(o.renewal_seat_ids) and institution_id = o.institution_id
   order by access_until nulls last, id
 loop
   select * into student from public.users where auth_id = prior.user_auth_id;
   -- Student account gone, or a renewal already waiting for them: nothing to assign.
   if student.id is null or exists (
     select 1 from public.institution_seats
     where user_auth_id = prior.user_auth_id and status = 'waiting'
   ) then
     skipped := skipped + 1;
     continue;
   end if;
   select * into fresh from public.institution_seats
   where order_id = o.id and status = 'available'
   order by bonus, created_at, id
   limit 1 for update skip locked;
   if fresh.id is null then
     skipped := skipped + 1;
     continue;
   end if;
   update public.institution_seats
   set user_auth_id = prior.user_auth_id,
       recipient_email = coalesce(prior.recipient_email, student.email),
       recipient_name = prior.recipient_name,
       accepted_at = now(),
       status = 'waiting'
   where id = fresh.id;
   perform institution_private.reconcile_user(prior.user_auth_id);
   assigned := assigned + 1;
   fresh := null;
 end loop;
 update public.institution_orders set renewal_invited_at = now() where id = o.id;
 perform institution_private.audit(o.institution_id, null, 'renewal',
   format('%s %s renewed', assigned, case when assigned = 1 then 'student' else 'students' end),
   null, jsonb_build_object('order_id', o.id, 'assigned', assigned, 'skipped', skipped));
 return jsonb_build_object('assigned', assigned, 'skipped', skipped);
end $$;

-- Service-role entry for the workspace; scoped to the institution the caller was authorised for.
create or replace function public.institution_renewal_assign(p_institution uuid, p_order uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
 if not exists (select 1 from public.institution_orders where id = p_order and institution_id = p_institution) then
   raise exception 'Order not found';
 end if;
 result := institution_private.assign_renewal(p_order);
 return coalesce(result, jsonb_build_object('assigned', 0, 'skipped', 0, 'already_done', true));
end $$;

-- The every-5-minutes job also finishes paid renewals nobody opened the workspace for.
create or replace function institution_private.reconcile_all()
returns void
language plpgsql security definer set search_path = '' as $$
begin
 perform institution_private.reconcile_user(due.user_auth_id) from (
  select user_auth_id from public.institution_seats where status='active' and access_until<=now()
  union
  select user_auth_id from public.institution_seats where status='waiting'
 ) due where due.user_auth_id is not null;
 update public.institution_seats s set status='expired' from public.institution_orders o
 where o.id=s.order_id and s.status in ('available','invited') and o.activation_deadline<=now();
 perform institution_private.assign_renewal(o.id) from public.institution_orders o
 where o.status in ('paid','complimentary') and o.renewal_invited_at is null and cardinality(o.renewal_seat_ids) > 0;
end $$;

create or replace function public.institution_email_has_account(p_email text)
returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (select 1 from auth.users where lower(email) = lower(btrim(p_email)));
$$;

-- The invitation step for renewals is gone.
drop function if exists public.institution_renewal_claim(uuid, uuid);
drop function if exists public.institution_renewal_release(uuid, uuid);

comment on column public.institution_orders.renewal_invited_at is
  'When the renewing students were assigned their new seats; set once.';

revoke all on function institution_private.assign_renewal(uuid) from public, anon, authenticated;
revoke all on function public.institution_renewal_assign(uuid, uuid) from public, anon, authenticated;
revoke all on function public.institution_email_has_account(text) from public, anon, authenticated;
grant execute on function public.institution_renewal_assign(uuid, uuid) to service_role;
grant execute on function public.institution_email_has_account(text) to service_role;
