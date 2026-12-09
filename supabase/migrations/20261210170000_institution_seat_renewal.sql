-- One-click renewal for students whose seats end soon. The owner picks the ending students,
-- checkout carries their seat ids on the order, and after payment one action invites the same
-- students into the new order. A student who accepts while still active gets a waiting seat that
-- starts when the current one ends (institution_private.reconcile_user), so there is no gap.

alter table public.institution_orders
  add column if not exists renewal_seat_ids uuid[] not null default '{}',
  add column if not exists renewal_invited_at timestamptz;

comment on column public.institution_orders.renewal_seat_ids is
  'Active seats whose students this order renews; set while the order is pending.';
comment on column public.institution_orders.renewal_invited_at is
  'When the renewing students were invited into this order; set once.';

-- Attaches the students to renew to a pending order. Paid orders keep their list.
create or replace function public.institution_renewal_attach(p_institution uuid, p_order uuid, p_seats uuid[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare o public.institution_orders; wanted uuid[]; found_count integer;
begin
 select * into o from public.institution_orders where id = p_order and institution_id = p_institution for update;
 if not found then raise exception 'Order not found'; end if;
 if o.status <> 'pending' then return cardinality(o.renewal_seat_ids); end if;
 wanted := array(select distinct x from unnest(coalesce(p_seats, '{}'::uuid[])) x where x is not null);
 if cardinality(wanted) > o.quantity + o.bonus_quantity then
   raise exception 'Buy at least % seats to renew % students', cardinality(wanted) - o.bonus_quantity, cardinality(wanted);
 end if;
 select count(*) into found_count from public.institution_seats
 where id = any(wanted) and institution_id = p_institution and status = 'active';
 if found_count <> cardinality(wanted) then raise exception 'Some students to renew no longer have active access'; end if;
 update public.institution_orders set renewal_seat_ids = wanted where id = p_order;
 return found_count;
end $$;

-- Claims a paid order's renewal list exactly once and returns who to invite.
create or replace function public.institution_renewal_claim(p_institution uuid, p_order uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.institution_orders;
begin
 update public.institution_orders set renewal_invited_at = now()
 where id = p_order and institution_id = p_institution
   and status in ('paid', 'complimentary') and renewal_invited_at is null
   and cardinality(renewal_seat_ids) > 0
 returning * into o;
 if not found then raise exception 'These students are already invited, or the payment has not arrived yet'; end if;
 return coalesce((
   select jsonb_agg(jsonb_build_object('email', lower(coalesce(s.recipient_email, u.email)), 'name', s.recipient_name)
          order by lower(coalesce(s.recipient_email, u.email)))
   from public.institution_seats s
   left join public.users u on u.auth_id = s.user_auth_id
   where s.id = any(o.renewal_seat_ids) and coalesce(s.recipient_email, u.email) is not null
 ), '[]'::jsonb);
end $$;

-- Gives the claim back when not one invitation could be created, so the owner can retry.
create or replace function public.institution_renewal_release(p_institution uuid, p_order uuid)
returns void
language sql security definer set search_path = '' as $$
 update public.institution_orders set renewal_invited_at = null
 where id = p_order and institution_id = p_institution;
$$;

revoke all on function public.institution_renewal_attach(uuid, uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.institution_renewal_claim(uuid, uuid) from public, anon, authenticated;
revoke all on function public.institution_renewal_release(uuid, uuid) from public, anon, authenticated;
grant execute on function public.institution_renewal_attach(uuid, uuid, uuid[]) to service_role;
grant execute on function public.institution_renewal_claim(uuid, uuid) to service_role;
grant execute on function public.institution_renewal_release(uuid, uuid) to service_role;
