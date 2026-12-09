-- One-click renewal. Runs in the isolated harness; rolled back.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000c1','admin@renew.test',now()),
 ('00000000-0000-0000-0000-0000000000c2','owner@renew.test',now()),
 ('00000000-0000-0000-0000-0000000000c3','rina@renew.test',now()),
 ('00000000-0000-0000-0000-0000000000c4','gone@renew.test',now());
insert into public.users(auth_id,email,role,subscription_tier) values
 ('00000000-0000-0000-0000-0000000000c1','admin@renew.test','admin','free'),
 ('00000000-0000-0000-0000-0000000000c2','owner@renew.test','user','free'),
 ('00000000-0000-0000-0000-0000000000c3','rina@renew.test','user','free'),
 ('00000000-0000-0000-0000-0000000000c4','gone@renew.test','user','free');

do $$ declare
 admin uuid:='00000000-0000-0000-0000-0000000000c1'; owner uuid:='00000000-0000-0000-0000-0000000000c2';
 rina uuid:='00000000-0000-0000-0000-0000000000c3'; gone uuid:='00000000-0000-0000-0000-0000000000c4';
 institution uuid; other uuid; allocation uuid; renewal uuid:=gen_random_uuid(); rina_seat uuid; gone_seat uuid; new_seat uuid;
 result jsonb; students jsonb; old_end timestamptz;
begin
 result:=public.institution_action(admin,'create','{"name":"Renew Centre","owner_email":"owner@renew.test"}'); institution:=(result->>'id')::uuid;
 result:=public.institution_action(admin,'create','{"name":"Other Centre","owner_email":"admin@renew.test"}'); other:=(result->>'id')::uuid;
 perform public.institution_action(admin,'enable','{"enabled":true}');
 perform public.institution_action(admin,'invite_owner',jsonb_build_object('institution_id',institution,'email','owner@renew.test','token_hash','renew-owner'));
 perform public.institution_action(owner,'accept','{"token_hash":"renew-owner"}');
 result:=public.institution_action(admin,'grant',jsonb_build_object('institution_id',institution,'tier','pro','quantity',2,'access_days',14,'activation_deadline',now()+interval '45 days','reason','Pilot'));
 allocation:=(result->>'id')::uuid;
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','rina@renew.test','name','Rina','token_hash','renew-rina','order_id',allocation)); rina_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(rina,'accept','{"token_hash":"renew-rina"}');
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','gone@renew.test','token_hash','renew-gone','order_id',allocation)); gone_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(gone,'accept','{"token_hash":"renew-gone"}');
 update public.institution_seats set status='expired' where id=gone_seat;

 -- A pending paid order for one seat, as checkout creates it.
 insert into public.institution_orders(id,institution_id,source,status,tier,quantity,months,amount_minor,currency)
 values(renewal,institution,'paid','pending','pro',1,1,999,'USD');

 begin perform public.institution_renewal_attach(institution,renewal,array[rina_seat,rina_seat,gone_seat]); raise exception 'Expired student attached';
 exception when others then if SQLERRM='Expired student attached' then raise; end if; end;
 begin perform public.institution_renewal_attach(other,renewal,array[rina_seat]); raise exception 'Order attached through another institution';
 exception when others then if SQLERRM='Order attached through another institution' then raise; end if; end;
 insert into public.institution_seats(order_id,institution_id,status) values(allocation,institution,'available');
 begin perform public.institution_renewal_attach(institution,renewal,array[rina_seat,(select id from public.institution_seats where order_id=allocation and status='available' limit 1)]);
   raise exception 'More students than seats attached';
 exception when others then if SQLERRM='More students than seats attached' then raise; end if; end;
 if public.institution_renewal_attach(institution,renewal,array[rina_seat,rina_seat])<>1 then raise exception 'Duplicate ids not collapsed'; end if;
 if (select renewal_seat_ids from public.institution_orders where id=renewal)<>array[rina_seat] then raise exception 'Renewal list not stored'; end if;
 if not (public.institution_action(owner,'detail',jsonb_build_object('institution_id',institution))->'orders' @> jsonb_build_array(jsonb_build_object('id',renewal,'renewal_seat_ids',jsonb_build_array(rina_seat)))) then
   raise exception 'Owner detail does not show the renewal list'; end if;

 -- Nothing to invite until payment arrives.
 begin perform public.institution_renewal_claim(institution,renewal); raise exception 'Claimed before payment';
 exception when others then if SQLERRM='Claimed before payment' then raise; end if; end;

 -- Settlement: paid, seats created.
 update public.institution_orders set status='paid',paid_at=now(),activation_deadline=now()+interval '90 days' where id=renewal;
 insert into public.institution_seats(order_id,institution_id,status) values(renewal,institution,'available');
 -- A paid order keeps its list even if attach is called again.
 if public.institution_renewal_attach(institution,renewal,'{}')<>1 then raise exception 'Paid renewal list changed'; end if;

 students:=public.institution_renewal_claim(institution,renewal);
 if students<>'[{"email":"rina@renew.test","name":"Rina"}]'::jsonb then raise exception 'Wrong students to invite: %',students; end if;
 begin perform public.institution_renewal_claim(institution,renewal); raise exception 'Claimed twice';
 exception when others then if SQLERRM='Claimed twice' then raise; end if; end;
 perform public.institution_renewal_release(institution,renewal);
 if jsonb_array_length(public.institution_renewal_claim(institution,renewal))<>1 then raise exception 'Release did not allow a retry'; end if;

 -- The invitation the edge function sends next: Rina accepts while active and waits, then continues without a gap.
 result:=public.institution_action(owner,'invite',jsonb_build_object('institution_id',institution,'email','rina@renew.test','name','Rina','token_hash','renew-again','order_id',renewal)); new_seat:=(result->>'seat_id')::uuid;
 perform public.institution_action(rina,'accept','{"token_hash":"renew-again"}');
 if (select status from public.institution_seats where id=new_seat)<>'waiting' then raise exception 'Renewal seat did not wait'; end if;
 update public.institution_seats set accepted_at=now()-interval '2 days' where id=new_seat;
 update public.institution_seats set activated_at=now()-interval '14 days',access_until=now()-interval '1 hour' where id=rina_seat returning access_until into old_end;
 if (institution_private.access(rina)->'institution_access'->>'seat_id')::uuid<>new_seat then raise exception 'Renewal seat did not take over'; end if;
 if (select activated_at from public.institution_seats where id=new_seat)<>old_end then raise exception 'Renewal left a gap'; end if;
 raise notice 'Institution renewal checks passed';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
do $$ begin
 begin perform public.institution_renewal_claim(gen_random_uuid(),gen_random_uuid()); raise exception 'Learner claimed a renewal';
 exception when insufficient_privilege then null; end;
 begin perform public.institution_renewal_attach(gen_random_uuid(),gen_random_uuid(),'{}'); raise exception 'Learner attached a renewal';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
