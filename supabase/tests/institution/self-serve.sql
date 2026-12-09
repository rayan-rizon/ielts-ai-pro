-- Self-serve requests and the pilot seat rule. Runs in the isolated harness; rolled back.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000d1','admin@self.test',now()),
 ('00000000-0000-0000-0000-0000000000d2','small@self.test',now()),
 ('00000000-0000-0000-0000-0000000000d3','big@self.test',now()),
 ('00000000-0000-0000-0000-0000000000d4','unverified@self.test',null),
 ('00000000-0000-0000-0000-0000000000d5','decline@self.test',now());
insert into public.users(auth_id,email,role,subscription_tier) values
 ('00000000-0000-0000-0000-0000000000d1','admin@self.test','admin','free'),
 ('00000000-0000-0000-0000-0000000000d2','small@self.test','user','free'),
 ('00000000-0000-0000-0000-0000000000d3','big@self.test','user','free'),
 ('00000000-0000-0000-0000-0000000000d4','unverified@self.test','user','free'),
 ('00000000-0000-0000-0000-0000000000d5','decline@self.test','user','free');

do $$ declare
 admin uuid:='00000000-0000-0000-0000-0000000000d1'; small uuid:='00000000-0000-0000-0000-0000000000d2';
 big uuid:='00000000-0000-0000-0000-0000000000d3'; unverified uuid:='00000000-0000-0000-0000-0000000000d4';
 declined uuid:='00000000-0000-0000-0000-0000000000d5';
 result jsonb; small_app uuid; big_app uuid; legacy_app uuid; decline_app uuid; small_inst uuid; entry jsonb;
begin
 perform public.institution_action(admin,'enable','{"enabled":true}');
 -- The rule: 10% of the request, at least 1, default at most 5, never above 20.
 if institution_private.pilot_seat_default(5)<>1 or institution_private.pilot_seat_limit(5)<>1 then raise exception 'A 5-seat request must get 1 pilot seat'; end if;
 if institution_private.pilot_seat_default(50)<>5 or institution_private.pilot_seat_default(30)<>3 then raise exception 'Pilot default wrong'; end if;
 if institution_private.pilot_seat_limit(1000)<>20 or institution_private.pilot_seat_default(1000)<>5 then raise exception 'Pilot cap wrong'; end if;

 -- Requests as the edge function stores them.
 perform public.institution_application_submit(jsonb_build_object('request_key',gen_random_uuid(),'institution_name','Small Centre','contact_name','Sam','email','small@self.test','country','Bangladesh','expected_seats',5,'message',''),repeat('a',64));
 perform public.institution_application_submit(jsonb_build_object('request_key',gen_random_uuid(),'institution_name','Big Centre','contact_name','Bea','email','big@self.test','country','India','expected_seats',60,'message',''),repeat('b',64));
 perform public.institution_application_submit(jsonb_build_object('request_key',gen_random_uuid(),'institution_name','Hidden Centre','contact_name','Uma','email','unverified@self.test','country','India','expected_seats',10,'message',''),repeat('c',64));
 perform public.institution_application_submit(jsonb_build_object('request_key',gen_random_uuid(),'institution_name','Legacy Centre','contact_name','Lee','email','legacy@self.test','country','India','expected_seats',5,'message',''),repeat('d',64));
 perform public.institution_application_submit(jsonb_build_object('request_key',gen_random_uuid(),'institution_name','Spam Centre','contact_name','Dee','email','decline@self.test','country','India','expected_seats',40,'message',''),repeat('e',64));
 select id into small_app from public.institution_applications where email='small@self.test';
 select id into big_app from public.institution_applications where email='big@self.test';
 select id into legacy_app from public.institution_applications where email='legacy@self.test';
 select id into decline_app from public.institution_applications where email='decline@self.test';

 -- Signing in with a verified email turns the request into the applicant's institution at once.
 result:=public.institution_application_claim(small);
 if (result->>'claimed')::boolean is not true then raise exception 'Verified applicant not given an institution: %',result; end if;
 small_inst:=(result->>'institution_id')::uuid;
 if (select owner_auth_id from public.institutions where id=small_inst)<>small then raise exception 'Applicant is not the owner'; end if;
 if (select currency from public.institutions where id=small_inst)<>'BDT' then raise exception 'Bangladesh request not billed in BDT'; end if;
 if (select pilot_review from public.institutions where id=small_inst)<>'pending' then raise exception 'Pilot review not pending'; end if;
 if (select status from public.institution_applications where id=small_app)<>'pending' then raise exception 'Request left the review queue'; end if;
 if exists(select 1 from public.institution_seats where institution_id=small_inst) then raise exception 'Seats granted before review'; end if;
 if exists(select 1 from public.institution_invitations where institution_id=small_inst) then raise exception 'Self-serve owner was sent an invitation'; end if;
 -- Claiming again returns the same institution.
 if (public.institution_application_claim(small)->>'institution_id')::uuid<>small_inst then raise exception 'Second claim made another institution'; end if;
 if (select count(*) from public.institutions where owner_auth_id=small)<>1 then raise exception 'Duplicate institution'; end if;
 -- The owner can use the panel before review.
 result:=public.institution_action(small,'detail',jsonb_build_object('institution_id',small_inst));
 if result->'institution'->>'pilot_review'<>'pending' then raise exception 'Panel does not show the review state'; end if;

 -- An unverified email cannot take the request.
 if (public.institution_application_claim(unverified)->>'reason')<>'unverified' then raise exception 'Unverified email claimed a request'; end if;
 if exists(select 1 from public.institutions where owner_email='unverified@self.test') then raise exception 'Unverified email got an institution'; end if;

 -- The list tells the admin the suggested and maximum pilot seats.
 result:=public.institution_application_admin(admin,'list','{"status":"pending"}');
 select e into entry from jsonb_array_elements(result->'entries') e where e->>'id'=small_app::text;
 if (entry->>'pilot_default')::int<>1 or (entry->>'pilot_max')::int<>1 or (entry->>'self_serve')::boolean is not true then raise exception 'List pilot fields wrong: %',entry; end if;

 -- The bug: approving a 5-seat request with 5 pilot seats is refused, and the default is 1.
 begin perform public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',small_app,'reason','ok','pilot_seats',5)); raise exception '5 free seats for a 5-seat request';
 exception when others then if SQLERRM='5 free seats for a 5-seat request' then raise; end if; end;
 result:=public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',small_app,'reason','Looks real'));
 if (result->>'pilot_seats')::int<>1 or (result->>'self_serve')::boolean is not true then raise exception 'Wrong approval result: %',result; end if;
 if (select count(*) from public.institution_seats where institution_id=small_inst)<>1 then raise exception 'Small centre should have 1 pilot seat'; end if;
 if (select pilot_review from public.institutions where id=small_inst)<>'approved' then raise exception 'Pilot review not approved'; end if;
 if (select count(*) from public.institutions where owner_auth_id=small)<>1 then raise exception 'Approval created another institution'; end if;
 if result->'invitation' is not null and result->'invitation'<>'null'::jsonb then raise exception 'Approval sent an owner invitation to a self-serve owner'; end if;

 -- Bigger request: default 5, admin may go up to 6 (10% of 60), not beyond.
 perform public.institution_application_claim(big);
 begin perform public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',big_app,'reason','ok','pilot_seats',7)); raise exception 'Above the cap';
 exception when others then if SQLERRM='Above the cap' then raise; end if; end;
 result:=public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',big_app,'reason','ok','pilot_seats',6));
 if (select count(*) from public.institution_seats s join public.institution_applications a on a.institution_id=s.institution_id where a.id=big_app)<>6 then raise exception 'Big centre seat count wrong'; end if;

 -- Declining a self-serve request keeps the institution (they can still buy) and grants nothing.
 perform public.institution_application_claim(declined);
 perform public.institution_application_admin(admin,'decline',jsonb_build_object('application_id',decline_app,'reason','No pilot'));
 if (select pilot_review from public.institutions where owner_auth_id=declined)<>'declined' then raise exception 'Decline not recorded on the institution'; end if;
 if exists(select 1 from public.institution_seats s join public.institutions i on i.id=s.institution_id where i.owner_auth_id=declined) then raise exception 'Declined request got seats'; end if;

 -- Old-style request (applicant never signed in): approval still creates and invites, with the same rule.
 result:=public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',legacy_app,'reason','ok','token_hash',repeat('f',64),'currency','USD'));
 if (result->>'pilot_seats')::int<>1 or result->'invitation' is null or (result->>'self_serve')::boolean then raise exception 'Legacy approval wrong: %',result; end if;
 raise notice 'Institution self-serve request checks passed';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
do $$ begin
 begin perform public.institution_application_claim('00000000-0000-0000-0000-0000000000d2'); raise exception 'Learner claimed directly';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
