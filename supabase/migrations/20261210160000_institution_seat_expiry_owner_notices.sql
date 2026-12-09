-- Tell institution owners, once per seat end date, which student seats end within 7 days.
-- Students are not emailed here. The scheduled-emails job reads what is due, sends one email per
-- institution, then marks the seats it covered. Extending a seat changes access_until, so the
-- owner is told again about the new end date when it comes close.

alter table public.institution_seats
  add column if not exists expiry_notice_for timestamptz;

comment on column public.institution_seats.expiry_notice_for is
  'The access_until value the owner was last emailed about; a different value means a new notice is due.';

-- Only active seats with an end date inside the window can be due.
create index if not exists institution_seats_expiry_due_idx
  on public.institution_seats(access_until)
  where status = 'active';

create or replace function public.institution_expiry_notices_due()
returns table(institution_id uuid, institution_name text, owner_email text, seats jsonb)
language sql stable security definer set search_path = '' as $$
 select i.id, i.name, coalesce(owner.email, i.owner_email),
  jsonb_agg(jsonb_build_object(
    'seat_id', s.id,
    'email', coalesce(s.recipient_email, student.email),
    'name', s.recipient_name,
    'tier', o.tier,
    'access_until', s.access_until
  ) order by s.access_until, coalesce(s.recipient_email, student.email))
 from public.institution_seats s
 join public.institutions i on i.id = s.institution_id
 join public.institution_orders o on o.id = s.order_id
 left join public.users owner on owner.auth_id = i.owner_auth_id
 left join public.users student on student.auth_id = s.user_auth_id
 where s.status = 'active'
   and s.access_until > now()
   and s.access_until <= now() + interval '7 days'
   and s.expiry_notice_for is distinct from s.access_until
   and i.status = 'active'
   and i.owner_auth_id is not null
   -- A student who already holds a renewal seat keeps access; nothing for the owner to do.
   and not exists (
     select 1 from public.institution_seats renewal
     where renewal.user_auth_id = s.user_auth_id and renewal.status = 'waiting'
   )
 group by i.id, i.name, owner.email, i.owner_email
 having coalesce(owner.email, i.owner_email) is not null
 order by i.name;
$$;

-- Records that the owner was told about these seats' current end dates. Returns how many seats
-- were marked; seats that changed state or end date since the read are left for the next run.
create or replace function public.institution_expiry_notices_mark(p_institution uuid, p_seats jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare marked integer;
begin
 with wanted as (
   select (item->>'seat_id')::uuid id, (item->>'access_until')::timestamptz access_until
   from jsonb_array_elements(coalesce(p_seats, '[]'::jsonb)) item
 )
 update public.institution_seats s set expiry_notice_for = s.access_until
 from wanted
 where s.id = wanted.id and s.institution_id = p_institution
   and s.status = 'active' and s.access_until = wanted.access_until;
 get diagnostics marked = row_count;
 if marked > 0 then
   insert into public.institution_audit(institution_id, actor_auth_id, action, reason, after_value)
   values (p_institution, null, 'expiry_notice',
     format('Owner emailed that %s %s within 7 days', marked, case when marked = 1 then 'seat ends' else 'seats end' end),
     jsonb_build_object('seats', marked));
 end if;
 return marked;
end $$;

revoke all on function public.institution_expiry_notices_due() from public, anon, authenticated;
revoke all on function public.institution_expiry_notices_mark(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.institution_expiry_notices_due() to service_role;
grant execute on function public.institution_expiry_notices_mark(uuid, jsonb) to service_role;
