-- Taka (BDT) institutions pay for seats by bKash, not Stripe. The owner sends money to the
-- business number, then submits the bKash transaction ID against a pending order. An admin
-- checks the bKash statement and confirms (seats are created) or rejects (order fails).
-- Also: a public, read-only list of the global seat rates for the landing page.

alter table public.institution_orders
  add column manual_method text check (manual_method in ('bkash')),
  add column manual_reference text check (manual_reference ~ '^[A-Z0-9]{8,12}$'),
  add column manual_sender text check (manual_sender ~ '^01[3-9][0-9]{8}$'),
  add column manual_submitted_at timestamptz,
  add column manual_reviewed_by uuid references auth.users(id) on delete set null,
  add column manual_note text check (length(manual_note) <= 500),
  add constraint institution_orders_manual_complete check (
    (manual_method is null and manual_reference is null and manual_sender is null and manual_submitted_at is null)
    or (manual_method is not null and manual_reference is not null and manual_sender is not null and manual_submitted_at is not null)
  );

-- One bKash transaction can pay for one order only.
create unique index institution_orders_manual_reference_key
  on public.institution_orders(manual_reference) where manual_reference is not null;
-- The admin queue: submitted and not yet reviewed.
create index institution_orders_manual_queue_idx
  on public.institution_orders(manual_submitted_at) where status = 'pending' and manual_reference is not null;
create index institution_orders_manual_reviewed_by_idx
  on public.institution_orders(manual_reviewed_by) where manual_reviewed_by is not null;

create or replace function public.institution_manual_payment(p_actor uuid, p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.institution_orders;
  i public.institutions;
  ref text := upper(btrim(coalesce(p_data->>'reference', '')));
  sender text := regexp_replace(coalesce(p_data->>'sender', ''), '[^0-9]', '', 'g');
  note text := nullif(btrim(coalesce(p_data->>'note', '')), '');
  owner_id uuid;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;

  if p_action = 'list' then
    if not institution_private.is_admin(p_actor) then raise exception 'Admin required' using errcode = '42501'; end if;
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'order_id', q.id, 'institution_id', q.institution_id, 'institution_name', n.name,
        'owner_email', n.owner_email, 'tier', q.tier, 'months', q.months, 'quantity', q.quantity,
        'bonus_quantity', q.bonus_quantity, 'amount_minor', q.amount_minor, 'currency', q.currency,
        'method', q.manual_method, 'reference', q.manual_reference, 'sender', q.manual_sender,
        'submitted_at', q.manual_submitted_at) order by q.manual_submitted_at)
      from public.institution_orders q join public.institutions n on n.id = q.institution_id
      where q.status = 'pending' and q.manual_reference is not null), '[]'::jsonb);
  end if;

  select * into o from public.institution_orders where id = (p_data->>'order_id')::uuid for update;
  if o.id is null then raise exception 'Order not found'; end if;
  select * into i from public.institutions where id = o.institution_id;

  if p_action = 'submit' then
    if not institution_private.can_manage(i.id, p_actor) then raise exception 'Institution access denied' using errcode = '42501'; end if;
    if o.source <> 'paid' or o.currency <> 'BDT' then raise exception 'This order is not paid by bKash'; end if;
    if o.status <> 'pending' then raise exception 'This order is already closed'; end if;
    if o.manual_reference is not null then
      if o.manual_reference = ref then return jsonb_build_object('order_id', o.id, 'status', 'checking'); end if;
      raise exception 'A payment is already being checked for this order';
    end if;
    if o.created_at < now() - interval '24 hours' then raise exception 'This price has expired. Start the purchase again.'; end if;
    if ref !~ '^[A-Z0-9]{8,12}$' then raise exception 'Enter the transaction ID from your bKash message'; end if;
    if sender !~ '^01[3-9][0-9]{8}$' then raise exception 'Enter the 11-digit bKash number you paid from'; end if;
    if exists (select 1 from public.institution_orders where manual_reference = ref)
      or exists (select 1 from public.payment_requests where upper(transaction_id) = ref) then
      raise exception 'This transaction ID has already been used';
    end if;
    update public.institution_orders
      set manual_method = 'bkash', manual_reference = ref, manual_sender = sender, manual_submitted_at = now()
      where id = o.id;
    perform institution_private.audit(i.id, p_actor, 'payment', 'bKash payment sent for checking', null,
      jsonb_build_object('order_id', o.id, 'reference', ref, 'amount_minor', o.amount_minor, 'currency', o.currency));
    return jsonb_build_object('order_id', o.id, 'status', 'checking');
  end if;

  if p_action not in ('confirm', 'reject') then raise exception 'Unknown payment operation'; end if;
  if not institution_private.is_admin(p_actor) then raise exception 'Admin required' using errcode = '42501'; end if;
  if o.manual_reference is null then raise exception 'No bKash payment was submitted for this order'; end if;
  if o.status = 'paid' and p_action = 'confirm' then return jsonb_build_object('order_id', o.id, 'status', 'paid', 'already_done', true); end if;
  if o.status <> 'pending' then raise exception 'This order is already closed'; end if;

  if p_action = 'reject' then
    if note is null then raise exception 'Say why the payment was not found'; end if;
    update public.institution_orders set status = 'failed', manual_reviewed_by = p_actor, manual_note = note where id = o.id;
    perform institution_private.audit(i.id, p_actor, 'payment', note, null,
      jsonb_build_object('order_id', o.id, 'reference', o.manual_reference, 'outcome', 'rejected'));
    return jsonb_build_object('order_id', o.id, 'status', 'failed');
  end if;

  update public.institution_orders
    set status = 'paid', paid_at = now(), activation_deadline = now() + interval '90 days',
        manual_reviewed_by = p_actor, manual_note = note
    where id = o.id;
  insert into public.institution_seats(order_id, institution_id) select o.id, o.institution_id from generate_series(1, o.quantity);
  insert into public.institution_seats(order_id, institution_id, bonus) select o.id, o.institution_id, true from generate_series(1, o.bonus_quantity);
  select id into owner_id from public.users where auth_id = o.created_by;
  insert into public.billing_history(user_id, auth_id, amount, currency, payment_method, transaction_id, status, tier, billing_interval, institution_id)
    values (owner_id, o.created_by, (o.pricing_snapshot->>'total')::numeric, o.currency, 'bkash', o.manual_reference, 'paid', o.tier, 'institution_prepaid', i.id)
    on conflict (transaction_id) do nothing;
  perform institution_private.assign_renewal(o.id);
  perform institution_private.audit(i.id, p_actor, 'payment', 'Confirmed bKash payment', null,
    to_jsonb(o) || jsonb_build_object('reference', o.manual_reference, 'bonus_seats', o.bonus_quantity));
  return jsonb_build_object('order_id', o.id, 'status', 'paid');
end $$;
revoke all on function public.institution_manual_payment(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.institution_manual_payment(uuid, text, jsonb) to service_role;

-- Global standard and bulk seat rates for one currency, for the public landing page.
create or replace function public.institution_public_rates(p_currency text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', p.kind, 'tier', p.tier, 'months', p.months, 'quantity', p.quantity, 'amount', p.amount)
    order by p.tier, p.months, p.quantity), '[]'::jsonb)
  from public.institution_pricing p
  where p.institution_id is null and p.enabled and p.kind in ('default', 'bulk')
    and p.currency = case when upper(p_currency) = 'BDT' then 'BDT' else 'USD' end
$$;
revoke all on function public.institution_public_rates(text) from public;
grant execute on function public.institution_public_rates(text) to anon, authenticated, service_role;
