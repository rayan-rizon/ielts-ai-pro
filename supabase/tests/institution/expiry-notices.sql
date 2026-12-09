-- Owner emails for seats ending within 7 days. Runs in the isolated harness; rolled back.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000b1','owner@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b2','soon@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b3','later@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b4','renewing@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b5','paused@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b6','pausedowner@notice.test',now()),
 ('00000000-0000-0000-0000-0000000000b7','unjoined@notice.test',now());
insert into public.users(auth_id,email,role,subscription_tier) values
 ('00000000-0000-0000-0000-0000000000b1','owner@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b2','soon@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b3','later@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b4','renewing@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b5','paused@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b6','pausedowner@notice.test','user','free'),
 ('00000000-0000-0000-0000-0000000000b7','unjoined@notice.test','user','free');

do $$ declare
 centre uuid:=gen_random_uuid(); paused uuid:=gen_random_uuid(); unjoined uuid:=gen_random_uuid();
 alloc uuid:=gen_random_uuid(); paused_alloc uuid:=gen_random_uuid(); unjoined_alloc uuid:=gen_random_uuid();
 soon uuid:=gen_random_uuid(); due record; due_count integer; marked integer;
begin
 insert into public.institutions(id,name,owner_email,owner_auth_id,status) values
  (centre,'Notice Centre','owner@notice.test','00000000-0000-0000-0000-0000000000b1','active'),
  (paused,'Paused Centre','pausedowner@notice.test','00000000-0000-0000-0000-0000000000b6','suspended'),
  (unjoined,'Unjoined Centre','nobody@notice.test',null,'active');
 insert into public.institution_orders(id,institution_id,source,status,tier,quantity,access_days,currency,activation_deadline) values
  (alloc,centre,'complimentary','complimentary','pro',5,30,'USD',now()+interval '60 days'),
  (paused_alloc,paused,'complimentary','complimentary','pro',1,30,'USD',now()+interval '60 days'),
  (unjoined_alloc,unjoined,'complimentary','complimentary','premium',1,30,'USD',now()+interval '60 days');
 insert into public.institution_seats(id,order_id,institution_id,status,recipient_email,user_auth_id,accepted_at,activated_at,access_until) values
  (soon,alloc,centre,'active','soon@notice.test','00000000-0000-0000-0000-0000000000b2',now()-interval '27 days',now()-interval '27 days',now()+interval '3 days'),
  (gen_random_uuid(),alloc,centre,'active','later@notice.test','00000000-0000-0000-0000-0000000000b3',now()-interval '20 days',now()-interval '20 days',now()+interval '10 days'),
  (gen_random_uuid(),alloc,centre,'active','renewing@notice.test','00000000-0000-0000-0000-0000000000b4',now()-interval '25 days',now()-interval '25 days',now()+interval '5 days'),
  (gen_random_uuid(),alloc,centre,'waiting','renewing@notice.test','00000000-0000-0000-0000-0000000000b4',now()-interval '1 day',null,null),
  (gen_random_uuid(),alloc,centre,'expired','gone@notice.test',null,now()-interval '40 days',now()-interval '40 days',now()-interval '10 days'),
  (gen_random_uuid(),paused_alloc,paused,'active','paused@notice.test','00000000-0000-0000-0000-0000000000b5',now()-interval '28 days',now()-interval '28 days',now()+interval '2 days'),
  (gen_random_uuid(),unjoined_alloc,unjoined,'active','unjoined@notice.test','00000000-0000-0000-0000-0000000000b7',now()-interval '28 days',now()-interval '28 days',now()+interval '2 days');

 -- Only the seat ending within 7 days, with no renewal, in an active centre with a joined owner.
 select count(*) into due_count from public.institution_expiry_notices_due();
 if due_count<>1 then raise exception 'Expected one institution due, got %',due_count; end if;
 select * into due from public.institution_expiry_notices_due();
 if due.institution_id<>centre or due.owner_email<>'owner@notice.test' then raise exception 'Wrong institution or owner: %',due; end if;
 if jsonb_array_length(due.seats)<>1 or due.seats->0->>'email'<>'soon@notice.test' or due.seats->0->>'tier'<>'pro' then raise exception 'Wrong seats listed: %',due.seats; end if;

 -- A stale read (end date changed since) marks nothing.
 marked:=public.institution_expiry_notices_mark(centre,jsonb_build_array(jsonb_build_object('seat_id',soon,'access_until',now()+interval '9 days')));
 if marked<>0 then raise exception 'Stale end date was marked'; end if;
 -- Another institution cannot mark this seat.
 marked:=public.institution_expiry_notices_mark(paused,due.seats);
 if marked<>0 then raise exception 'Seat marked under the wrong institution'; end if;

 marked:=public.institution_expiry_notices_mark(centre,due.seats);
 if marked<>1 then raise exception 'Expected one seat marked, got %',marked; end if;
 if exists(select 1 from public.institution_expiry_notices_due()) then raise exception 'Owner would be emailed twice for the same end date'; end if;
 if not exists(select 1 from public.institution_audit where institution_id=centre and action='expiry_notice') then raise exception 'Notice not in institution history'; end if;

 -- Extending the seat to a new date that is still close makes a fresh notice due.
 update public.institution_seats set access_until=now()+interval '6 days' where id=soon;
 if (select count(*) from public.institution_expiry_notices_due())<>1 then raise exception 'Extended end date not noticed'; end if;
 raise notice 'Institution owner expiry notice checks passed';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
do $$ begin
 begin perform public.institution_expiry_notices_due(); raise exception 'Learner read expiry notices';
 exception when insufficient_privilege then null; end;
 begin perform public.institution_expiry_notices_mark(gen_random_uuid(),'[]'); raise exception 'Learner marked expiry notices';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
