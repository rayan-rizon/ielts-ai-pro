-- Seat and allocation deadlines. Runs in the isolated database harness; everything is rolled back.
-- Time is simulated by moving deadlines into the past, because now() is fixed inside a transaction.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000a1','admin@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a2','owner@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a3','ends@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a4','unread@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a5','current@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a6','late@expiry.test',now()),
 ('00000000-0000-0000-0000-0000000000a7','free@expiry.test',now());
insert into public.users(auth_id,email,role,subscription_tier,subscription_end_date) values
 ('00000000-0000-0000-0000-0000000000a1','admin@expiry.test','admin','free',null),
 ('00000000-0000-0000-0000-0000000000a2','owner@expiry.test','user','free',null),
 ('00000000-0000-0000-0000-0000000000a3','ends@expiry.test','user','free',null),
 ('00000000-0000-0000-0000-0000000000a4','unread@expiry.test','user','free',null),
 ('00000000-0000-0000-0000-0000000000a5','current@expiry.test','user','free',null),
 ('00000000-0000-0000-0000-0000000000a6','late@expiry.test','user','free',null),
 ('00000000-0000-0000-0000-0000000000a7','free@expiry.test','user','free',null);

do $$ declare
 admin uuid:='00000000-0000-0000-0000-0000000000a1'; owner uuid:='00000000-0000-0000-0000-0000000000a2';
 ends uuid:='00000000-0000-0000-0000-0000000000a3'; unread uuid:='00000000-0000-0000-0000-0000000000a4';
 current_student uuid:='00000000-0000-0000-0000-0000000000a5'; late uuid:='00000000-0000-0000-0000-0000000000a6';
 free_student uuid:='00000000-0000-0000-0000-0000000000a7';
 institution uuid; allocation uuid; renewal uuid; lapsing uuid;
 ends_seat uuid; renewal_seat uuid; unread_seat uuid; current_seat uuid; late_seat uuid; spare_seat uuid;
 ended_at timestamptz; result jsonb; quota record; baseline record; ends_id uuid; free_id uuid;
begin
 result:=public.institution_action(admin,'create','{"name":"Expiry Centre","owner_email":"owner@expiry.test"}'); institution:=(result->>'id')::uuid;
 perform public.institution_action(admin,'enable','{"enabled":true}');
 perform public.institution_action(admin,'invite_owner',jsonb_build_object('institution_id',institution,'email','owner@expiry.test','token_hash','expiry-owner'));
 perform public.institution_action(owner,'accept','{"token_hash":"expiry-owner"}');
 result:=public.institution_action(admin,'grant',jsonb_build_object('institution_id',institution,'tier','pro','quantity',3,'access_days',30,'activation_deadline',now()+interval '90 days','reason','Expiry pilot'));
 allocation:=(result->>'id')::uuid;
 result:=public.institution_action(admin,'grant',jsonb_build_object('institution_id',institution,'tier','pro','quantity',1,'access_days',30,'activation_deadline',now()+interval '90 days','reason','Renewal'));
 renewal:=(result->>'id')::uuid;
 result:=public.institution_action(admin,'grant',jsonb_build_object('institution_id',institution,'tier','pro','quantity',2,'access_days',30,'activation_deadline',now()+interval '90 days','reason','Unused batch'));
 lapsing:=(result->>'id')::uuid;

 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','ends@expiry.test','token_hash','expiry-ends','order_id',allocation)); ends_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(ends,'accept','{"token_hash":"expiry-ends"}');
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','unread@expiry.test','token_hash','expiry-unread','order_id',allocation)); unread_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(unread,'accept','{"token_hash":"expiry-unread"}');
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','current@expiry.test','token_hash','expiry-current','order_id',allocation)); current_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(current_student,'accept','{"token_hash":"expiry-current"}');
 if (select count(*) from public.institution_seats where id in (ends_seat,unread_seat,current_seat) and status='active')<>3 then raise exception 'Seats did not start'; end if;

 -- 1. A seat stops giving Pro at its end date, even before the scheduled job has run.
 update public.institution_seats set activated_at=now()-interval '30 days 1 minute',access_until=now()-interval '1 minute' where id=ends_seat;
 if (select status from public.institution_seats where id=ends_seat)<>'active' then raise exception 'Setup: seat already expired'; end if;
 result:=institution_private.access(ends);
 if result->>'subscription_tier'<>'free' then raise exception 'Ended seat still grants %',result->>'subscription_tier'; end if;
 if result->'institution_access' is not null and result->'institution_access'<>'null'::jsonb then raise exception 'Ended seat still listed as access: %',result->'institution_access'; end if;
 if (select status from public.institution_seats where id=ends_seat)<>'expired' then raise exception 'Reading access did not close the ended seat'; end if;

 -- Every paid gate falls back to Free for the ended student, matching a learner who never had a seat.
 select id into ends_id from public.users where auth_id=ends; select id into free_id from public.users where auth_id=free_student;
 if (select subscription_tier from public.institution_learner_profiles where auth_id=ends)<>'free' then raise exception 'Learner profile kept Pro after the end date'; end if;
 if skill_lab_private.tier(ends_id)<>'free' then raise exception 'Practice Lab kept Pro after the end date'; end if;
 if (objective_private.test_start_status((select u from public.users u where id=ends_id),'reading')->>'limit')::int
    <>(objective_private.test_start_status((select u from public.users u where id=free_id),'reading')->>'limit')::int then raise exception 'Reading limit not back to Free'; end if;
 select * into quota from public.check_user_rate_limit(ends_id,'free','writing');
 select * into baseline from public.check_user_rate_limit(free_id,'free','writing');
 if quota.daily_remaining<>baseline.daily_remaining then raise exception 'Writing allowance % is not the Free %',quota.daily_remaining,baseline.daily_remaining; end if;

 -- 2. The exact end instant counts as ended.
 update public.institution_seats set activated_at=now()-interval '30 days',access_until=now() where id=current_seat;
 if institution_private.access(current_student)->>'subscription_tier'<>'free' then raise exception 'Seat still active at its exact end time'; end if;

 -- 3. One minute before the end the seat still grants Pro, with the right end date.
 insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-0000-0000-0000000000a8','soon@expiry.test',now());
 insert into public.users(auth_id,email,role,subscription_tier) values('00000000-0000-0000-0000-0000000000a8','soon@expiry.test','user','free');
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','soon@expiry.test','token_hash','expiry-soon','order_id',lapsing));
 perform public.institution_action('00000000-0000-0000-0000-0000000000a8','accept','{"token_hash":"expiry-soon"}');
 update public.institution_seats set activated_at=now()-interval '30 days',access_until=now()+interval '1 minute' where id=(result->>'seat_id')::uuid;
 result:=institution_private.access('00000000-0000-0000-0000-0000000000a8');
 if result->>'subscription_tier'<>'pro' then raise exception 'Seat ended early'; end if;
 if (result->>'subscription_end_date')::timestamptz<>now()+interval '1 minute' then raise exception 'Wrong end date shown: %',result->>'subscription_end_date'; end if;

 -- 4. The scheduled job closes ended seats for students who never open the app.
 update public.institution_seats set activated_at=now()-interval '31 days',access_until=now()-interval '1 day' where id=unread_seat;
 perform institution_private.reconcile_all();
 if (select status from public.institution_seats where id=unread_seat)<>'expired' then raise exception 'Scheduled job left an ended seat active'; end if;

 -- 5. A renewal seat starts exactly when the previous seat ends: no gap and no double counting.
 update public.users set subscription_tier='free',subscription_end_date=null where auth_id=ends;
 update public.institution_seats set status='active',activated_at=now()-interval '30 days 2 hours',access_until=now()-interval '2 hours' where id=ends_seat;
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','ends@expiry.test','token_hash','expiry-renew','order_id',renewal)); renewal_seat:=(result->>'seat_id')::uuid;
 -- Accepting while the old seat is still on the books reserves the renewal.
 update public.institution_seats set access_until=now()+interval '1 day' where id=ends_seat;
 perform public.institution_action(ends,'accept','{"token_hash":"expiry-renew"}');
 if (select status from public.institution_seats where id=renewal_seat)<>'waiting' then raise exception 'Renewal did not wait for the current seat'; end if;
 update public.institution_seats set accepted_at=now()-interval '3 days' where id=renewal_seat;
 update public.institution_seats set access_until=now()-interval '2 hours' where id=ends_seat returning access_until into ended_at;
 result:=institution_private.access(ends);
 if result->>'subscription_tier'<>'pro' or result->'institution_access'->>'seat_id'<>renewal_seat::text then raise exception 'Renewal did not take over: %',result; end if;
 if (select activated_at from public.institution_seats where id=renewal_seat)<>ended_at then raise exception 'Renewal left a gap or overlap'; end if;
 if (select access_until from public.institution_seats where id=renewal_seat)<>ended_at+interval '30 days' then raise exception 'Renewal length wrong'; end if;

 -- 6. Unused seats lapse at the allocation deadline; accepted seats keep their own end date.
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','late@expiry.test','token_hash','expiry-late','order_id',lapsing)); late_seat:=(result->>'seat_id')::uuid;
 select id into spare_seat from public.institution_seats where order_id=lapsing and status='available' limit 1;
 if spare_seat is not null then raise exception 'Setup: lapsing allocation should be fully assigned'; end if;
 result:=public.institution_action(admin,'grant',jsonb_build_object('institution_id',institution,'tier','pro','quantity',1,'access_days',30,'activation_deadline',now()+interval '90 days','reason','Spare'));
 select id into spare_seat from public.institution_seats where order_id=(result->>'id')::uuid;
 update public.institution_orders set activation_deadline=now()-interval '1 minute' where id in (lapsing,(result->>'id')::uuid);
 perform institution_private.reconcile_all();
 if (select status from public.institution_seats where id=late_seat)<>'expired' then raise exception 'Unaccepted invitation survived the deadline'; end if;
 if (select status from public.institution_seats where id=spare_seat)<>'expired' then raise exception 'Unused seat survived the deadline'; end if;
 if institution_private.access('00000000-0000-0000-0000-0000000000a8')->>'subscription_tier'<>'pro' then raise exception 'Deadline cut short an accepted seat'; end if;
 begin perform public.institution_action(late,'accept','{"token_hash":"expiry-late"}'); raise exception 'Late acceptance allowed';
 exception when others then if SQLERRM='Late acceptance allowed' then raise; end if; end;
 if institution_private.access(late)->>'subscription_tier'<>'free' then raise exception 'Late student got access'; end if;
 begin perform public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','free@expiry.test','token_hash','expiry-after','order_id',lapsing)); raise exception 'Invited from a lapsed allocation';
 exception when others then if SQLERRM='Invited from a lapsed allocation' then raise; end if; end;
 raise notice 'Institution seat and allocation expiry checks passed';
end $$;
rollback;
