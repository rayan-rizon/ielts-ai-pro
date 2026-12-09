-- Bonus seats, bulk rates and scheduled reconciliation, on the isolated test cluster only.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('20000000-0000-0000-0000-000000000002','bulk-owner@example.com',now()),
 ('20000000-0000-0000-0000-000000000003','bulk-student@example.com',now());
insert into public.users(auth_id,email) values
 ('20000000-0000-0000-0000-000000000002','bulk-owner@example.com'),
 ('20000000-0000-0000-0000-000000000003','bulk-student@example.com');
insert into public.institutions(id,name,owner_auth_id,owner_email) values
 ('20000000-0000-0000-0000-000000000010','Bulk Centre','20000000-0000-0000-0000-000000000002','bulk-owner@example.com');
update public.system_settings set value='true' where key='institution_enabled';

do $$
declare
 owner uuid:='20000000-0000-0000-0000-000000000002';
 student uuid:='20000000-0000-0000-0000-000000000003';
 institution uuid:='20000000-0000-0000-0000-000000000010';
 pro_order uuid:=gen_random_uuid(); premium_order uuid:=gen_random_uuid(); small_order uuid:=gen_random_uuid();
 o public.institution_orders;
begin
 -- The threshold table: 50-99 seats earn 5, 100+ earn 10, package deals earn none.
 if institution_private.bonus_seats(49,'default')<>0 or institution_private.bonus_seats(50,'bulk')<>5
  or institution_private.bonus_seats(99,'bulk')<>5 or institution_private.bonus_seats(100,'bulk')<>10
  or institution_private.bonus_seats(500,'override')<>10 or institution_private.bonus_seats(100,'package')<>0 then
  raise exception 'Bonus seat thresholds are wrong';
 end if;

 -- The database decides the bonus, even when a quote claims more.
 o:=public.institution_prepare_order(owner,pro_order,institution,
  '{"tier":"pro","months":1,"quantity":50,"amount_minor":42450,"total":424.5,"currency":"USD","pricing_kind":"bulk","bonus_seats":50}');
 if o.bonus_quantity<>5 then raise exception 'Pro 50-seat order bonus is %',o.bonus_quantity; end if;
 if (o.pricing_snapshot->>'bonus_seats')::int<>5 or (o.pricing_snapshot->>'total_seats')::int<>55 then
  raise exception 'Quote snapshot does not show the bonus: %',o.pricing_snapshot;
 end if;
 o:=public.institution_prepare_order(owner,premium_order,institution,
  '{"tier":"premium","months":3,"quantity":120,"amount_minor":100000,"total":1000,"currency":"USD","pricing_kind":"bulk"}');
 if o.bonus_quantity<>10 then raise exception 'Premium 120-seat order bonus is %',o.bonus_quantity; end if;
 o:=public.institution_prepare_order(owner,small_order,institution,
  '{"tier":"pro","months":1,"quantity":49,"amount_minor":44051,"total":440.51,"currency":"USD","pricing_kind":"bulk"}');
 if o.bonus_quantity<>0 then raise exception '49 seats earned a bonus'; end if;

 -- Verified payment creates paid seats plus bonus seats, exactly once, with revenue for the paid total only.
 update public.institution_orders set checkout_session_id='cs_bulk_pro' where id=pro_order;
 update public.institution_orders set checkout_session_id='cs_bulk_premium' where id=premium_order;
 perform public.institution_settle_order(pro_order,'cs_bulk_pro','pi_bulk_pro',42450,'USD',now());
 perform public.institution_settle_order(pro_order,'cs_bulk_pro','pi_bulk_pro',42450,'USD',now());
 if (select count(*) from public.institution_seats where order_id=pro_order)<>55 then raise exception 'Pro order did not create 55 seats'; end if;
 if (select count(*) from public.institution_seats where order_id=pro_order and bonus)<>5 then raise exception 'Pro order bonus seats not marked'; end if;
 if (select amount from public.billing_history where transaction_id='cs_bulk_pro')<>424.5 then raise exception 'Bonus seats changed revenue'; end if;
 perform public.institution_settle_order(premium_order,'cs_bulk_premium','pi_bulk_premium',100000,'USD',now());
 if (select count(*) from public.institution_seats where order_id=premium_order and bonus)<>10 then raise exception 'Premium order bonus seats missing'; end if;

 -- A full refund revokes bonus seats together with the paid ones.
 perform public.institution_refund_order('pi_bulk_pro',42450);
 if exists(select 1 from public.institution_seats where order_id=pro_order and status<>'revoked') then raise exception 'Refund left bonus seats usable'; end if;

 -- Global bulk rates are 10%/15%/20% below each default rate.
 if (select string_agg(quantity||':'||amount,',' order by quantity) from public.institution_pricing
     where kind='bulk' and tier='pro' and months=1 and currency='USD')<>'10:8.99,50:8.49,100:7.99' then
  raise exception 'Pro bulk rates are wrong';
 end if;
 if (select string_agg(quantity||':'||amount,',' order by quantity) from public.institution_pricing
     where kind='bulk' and tier='premium' and months=1 and currency='USD')<>'10:14.39,50:13.59,100:12.79' then
  raise exception 'Premium bulk rates are wrong';
 end if;

 -- Scheduled reconciliation still expires an active seat whose end has passed.
 update public.institution_seats set status='active',user_auth_id=student,accepted_at=now()-interval '40 days',
  activated_at=now()-interval '40 days',access_until=now()-interval '1 day'
 where id=(select id from public.institution_seats where order_id=premium_order limit 1);
 perform institution_private.reconcile_all();
 if exists(select 1 from public.institution_seats where user_auth_id=student and status='active') then raise exception 'Overdue seat stayed active'; end if;
 if (institution_private.access(student)->>'subscription_tier')<>'free' then raise exception 'Expired seat still grants access'; end if;
 raise notice 'Institution bulk offer checks passed';
end $$;
rollback;
