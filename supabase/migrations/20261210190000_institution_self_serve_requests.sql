-- Self-serve institution requests.
-- * A request now comes with an account. Once the applicant's email is verified (signed in), the
--   institution is created at once with them as owner: they can open the panel, prepare students
--   and buy seats without waiting. Admin review only decides the free pilot seats.
-- * Pilot seats scale with the request: 10% of the expected seats, at least 1, 5 by default and
--   never more than 20. A 5-seat request no longer gets 5 free seats.
-- * Requests reviewed the old way (no account yet) still create the institution and send an owner
--   invitation on approval.

alter table public.institutions
  add column if not exists pilot_review text check (pilot_review in ('pending', 'approved', 'declined'));
comment on column public.institutions.pilot_review is
  'Free pilot seat review for self-serve requests: pending until an admin approves or declines.';

alter table public.institution_applications
  add column if not exists applicant_auth_id uuid references auth.users(id) on delete set null;
create index if not exists institution_applications_applicant_idx
  on public.institution_applications(applicant_auth_id);

-- A self-serve request has its institution while still pending, and keeps it when declined.
alter table public.institution_applications drop constraint if exists institution_applications_check;
alter table public.institution_applications add constraint institution_applications_check check (
  (status = 'pending' and reviewed_at is null)
  or (status = 'approved' and reviewed_at is not null and institution_id is not null)
  or (status = 'declined' and reviewed_at is not null)
);

-- Pilot seat rule: the most an admin may grant for a request, and the suggested default.
create or replace function institution_private.pilot_seat_limit(p_expected integer)
returns integer language sql immutable set search_path = '' as $$
 select least(20, greatest(1, coalesce(p_expected, 0) / 10));
$$;
create or replace function institution_private.pilot_seat_default(p_expected integer)
returns integer language sql immutable set search_path = '' as $$
 select least(5, institution_private.pilot_seat_limit(p_expected));
$$;

-- Turns the signed-in applicant's newest pending request into their institution. Requires a
-- verified email, since the request was typed by anyone and only the inbox owner may own it.
create or replace function public.institution_application_claim(p_actor uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.institution_applications; account auth.users; created uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;
 select * into account from auth.users where id = p_actor;
 if not found then raise exception 'Account not found'; end if;
 if account.email_confirmed_at is null then return jsonb_build_object('claimed', false, 'reason', 'unverified'); end if;
 select * into a from public.institution_applications
 where email = lower(btrim(account.email)) and status = 'pending'
   and (institution_id is null or applicant_auth_id = p_actor)
 order by created_at desc limit 1
 for update;
 if not found then return jsonb_build_object('claimed', false, 'reason', 'none'); end if;
 if a.institution_id is not null then
   return jsonb_build_object('claimed', true, 'institution_id', a.institution_id, 'existing', true);
 end if;
 insert into public.institutions(name, owner_email, owner_auth_id, contact_email, currency, pilot_review)
 values (a.institution_name, a.email, p_actor, a.email,
         case when lower(a.country) in ('bangladesh', 'bd') then 'BDT' else 'USD' end, 'pending')
 returning id into created;
 update public.institution_applications set institution_id = created, applicant_auth_id = p_actor where id = a.id;
 perform institution_private.audit(created, p_actor, 'create', 'Institution created from its access request', null,
   jsonb_build_object('name', a.institution_name, 'expected_seats', a.expected_seats, 'application_id', a.id));
 return jsonb_build_object('claimed', true, 'institution_id', created);
end $$;
revoke all on function public.institution_application_claim(uuid) from public, anon, authenticated;
grant execute on function public.institution_application_claim(uuid) to service_role;

create or replace function public.institution_application_admin(p_actor uuid, p_action text, p_data jsonb default '{}')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 pilot integer := 0; limit_seats integer; a public.institution_applications; result jsonb; i jsonb; inv jsonb;
 target_id uuid; self_serve boolean := false;
 category text := coalesce(p_data->>'status', 'pending'); reason text := btrim(p_data->>'reason');
begin
 if auth.role() is distinct from 'service_role' or not institution_private.is_admin(p_actor) then raise exception 'Admin required' using errcode = '42501'; end if;
 if p_action = 'list' then
  if category not in ('all', 'pending', 'approved', 'declined') then raise exception 'Invalid request status'; end if;
  select jsonb_build_object(
    'entries', coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object(
      'pilot_default', institution_private.pilot_seat_default(x.expected_seats),
      'pilot_max', institution_private.pilot_seat_limit(x.expected_seats),
      'self_serve', x.institution_id is not null and x.status = 'pending')
      order by x.created_at desc, x.id desc), '[]'::jsonb),
    'pending_count', (select count(*) from public.institution_applications where status = 'pending')) into result
  from (select * from public.institution_applications where (category = 'all' or status = category)
   and (coalesce(p_data->>'search', '') = '' or institution_name ilike '%' || (p_data->>'search') || '%' or email ilike '%' || (p_data->>'search') || '%' or contact_name ilike '%' || (p_data->>'search') || '%')
   and (p_data->>'cursor_id' is null or (created_at, id) < ((p_data->>'cursor_date')::timestamptz, (p_data->>'cursor_id')::uuid))
   order by created_at desc, id desc limit 26) x;
  return result;
 end if;
 if p_action not in ('approve', 'decline') then raise exception 'Unknown request operation'; end if;
 if reason is null or length(reason) not between 1 and 1000 then raise exception 'A review reason is required'; end if;
 select * into a from public.institution_applications where id = (p_data->>'application_id')::uuid for update;
 if not found then raise exception 'Request not found'; end if;
 if a.status = (case when p_action = 'approve' then 'approved' else 'declined' end) then return jsonb_build_object('application', to_jsonb(a), 'already_reviewed', true); end if;
 if a.status <> 'pending' then raise exception 'This request has already been reviewed'; end if;
 self_serve := a.institution_id is not null;
 if p_action = 'approve' then
  limit_seats := institution_private.pilot_seat_limit(a.expected_seats);
  pilot := coalesce(nullif(p_data->>'pilot_seats', '')::integer, institution_private.pilot_seat_default(a.expected_seats));
  if pilot < 0 or pilot > limit_seats then
    raise exception 'Pilot seats must be between 0 and % for a % seat request', limit_seats, a.expected_seats;
  end if;
  if self_serve then
   target_id := a.institution_id;
   update public.institutions set pilot_review = 'approved', updated_at = now() where id = target_id;
  else
   if coalesce(p_data->>'currency', 'USD') not in ('USD', 'BDT') then raise exception 'Choose a supported currency'; end if;
   if coalesce(p_data->>'token_hash', '') !~ '^[0-9a-f]{64}$' then raise exception 'Invalid invitation'; end if;
   i := public.institution_action(p_actor, 'create', jsonb_build_object('name', a.institution_name, 'owner_email', a.email, 'contact_email', a.email, 'currency', coalesce(p_data->>'currency', 'USD'), 'reason', reason));
   target_id := (i->>'id')::uuid;
   inv := public.institution_action(p_actor, 'invite_owner', jsonb_build_object('institution_id', target_id, 'email', a.email, 'token_hash', p_data->>'token_hash', 'reason', reason));
  end if;
  if pilot > 0 then
   perform public.institution_action(p_actor, 'grant', jsonb_build_object('institution_id', target_id, 'tier', 'pro', 'quantity', pilot,
    'access_days', 14, 'activation_deadline', now() + interval '45 days', 'reason', 'Pilot seats on approval: ' || reason));
  end if;
  update public.institution_applications set status = 'approved', reviewed_at = now(), reviewed_by = p_actor, decision_reason = reason, institution_id = target_id where id = a.id returning * into a;
  perform institution_private.audit(a.institution_id, p_actor, 'application_approved', reason, null, jsonb_build_object('name', a.institution_name, 'email', a.email, 'expected_seats', a.expected_seats, 'pilot_seats', pilot));
 else
  if self_serve then
   update public.institutions set pilot_review = 'declined', updated_at = now() where id = a.institution_id;
  end if;
  update public.institution_applications set status = 'declined', reviewed_at = now(), reviewed_by = p_actor, decision_reason = reason where id = a.id returning * into a;
  perform institution_private.audit(a.institution_id, p_actor, 'application_declined', reason, null, jsonb_build_object('application_id', a.id, 'name', a.institution_name, 'email', a.email));
 end if;
 return jsonb_build_object('application', to_jsonb(a), 'invitation', inv, 'pilot_seats', pilot, 'self_serve', self_serve,
   'owner_email', a.email, 'institution_name', a.institution_name);
end $$;
revoke all on function public.institution_application_admin(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.institution_application_admin(uuid, text, jsonb) to service_role;
