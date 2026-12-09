-- Owner onboarding (30-day invitation, pilot seats, reminders) and join links, isolated cluster only.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('40000000-0000-0000-0000-000000000001','join-admin@example.test',now()),
 ('40000000-0000-0000-0000-000000000002','join-owner@example.test',now()),
 ('40000000-0000-0000-0000-000000000003','join-a@example.test',now()),
 ('40000000-0000-0000-0000-000000000004','join-b@example.test',now()),
 ('40000000-0000-0000-0000-000000000005','join-c@example.test',now()),
 ('40000000-0000-0000-0000-000000000006','join-stranger@example.test',now());
insert into public.users(auth_id,email,full_name,role)
select id,email,initcap(split_part(email,'@',1)),case when email like 'join-admin%' then 'admin' else 'user' end
from auth.users where id::text like '40000000%';
update public.system_settings set value='true' where key='institution_enabled';
insert into public.institution_applications(request_key,institution_name,contact_name,email,country,expected_seats,submitted_ip_hash) values
 ('40000000-0000-0000-0000-000000000101','Join Centre','Join Owner','join-owner@example.test','Bangladesh',50,repeat('b',64)),
 ('40000000-0000-0000-0000-000000000102','No Pilot Centre','Other Owner','join-stranger@example.test','India',10,repeat('c',64));

do $$
declare
 admin uuid:='40000000-0000-0000-0000-000000000001'; owner uuid:='40000000-0000-0000-0000-000000000002';
 student_a uuid:='40000000-0000-0000-0000-000000000003'; student_b uuid:='40000000-0000-0000-0000-000000000004';
 student_c uuid:='40000000-0000-0000-0000-000000000005'; stranger uuid:='40000000-0000-0000-0000-000000000006';
 r jsonb; institution uuid; pilot_order public.institution_orders; first_invite public.institution_invitations;
 reminder public.institution_invitations; link jsonb; listed jsonb;
begin
 -- Approval: 30-day owner invitation and 5 Pro pilot seats by default; admins may choose 0, not 21.
 begin
  perform public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',(select id from public.institution_applications where institution_name='No Pilot Centre'),
   'reason','Too many','token_hash',repeat('d',64),'pilot_seats','21'));
  raise exception 'Accepted 21 pilot seats';
 exception when raise_exception then if SQLERRM='Accepted 21 pilot seats' then raise; end if; end;
 r:=public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',(select id from public.institution_applications where institution_name='Join Centre'),
  'reason','Pilot school','token_hash',repeat('e',64)));
 institution:=(r->'application'->>'institution_id')::uuid;
 if (r->>'pilot_seats')::int<>5 then raise exception 'Approval did not report 5 pilot seats: %',r; end if;
 select * into pilot_order from public.institution_orders where institution_id=institution;
 if pilot_order.source<>'complimentary' or pilot_order.tier<>'pro' or pilot_order.quantity<>5 or pilot_order.access_days<>14
  or pilot_order.activation_deadline not between now()+interval '44 days' and now()+interval '46 days' then
  raise exception 'Pilot allocation is wrong: %',to_jsonb(pilot_order);
 end if;
 if exists(select 1 from public.billing_history where institution_id=institution) then raise exception 'Pilot seats created revenue'; end if;
 select * into first_invite from public.institution_invitations where institution_id=institution and kind='owner';
 if first_invite.expires_at not between now()+interval '29 days' and now()+interval '31 days' then raise exception 'Owner invitation does not last 30 days'; end if;
 r:=public.institution_application_admin(admin,'approve',jsonb_build_object('application_id',(select id from public.institution_applications where institution_name='No Pilot Centre'),
  'reason','No pilot','token_hash',repeat('f',64),'pilot_seats','0'));
 if (r->>'pilot_seats')::int<>0 or exists(select 1 from public.institution_orders where institution_id=(r->'application'->>'institution_id')::uuid) then
  raise exception 'Pilot seats were granted when the admin chose 0';
 end if;

 -- Admins see the open owner invitation; owners do not.
 listed:=(select x from jsonb_array_elements(public.institution_action(admin,'list','{}')->'institutions') x where x->>'id'=institution::text);
 if listed->'owner_invitation'->>'id'<>first_invite.id::text then raise exception 'Admin list lacks the open owner invitation: %',listed; end if;

 -- Reminders: none at first, the first after 2 days, the second after 5, never a third.
 if exists(select 1 from public.institution_owner_reminders_due() where institution_id=institution) then raise exception 'Reminder due too early'; end if;
 update public.institution_invitations set created_at=now()-interval '3 days' where id=first_invite.id;
 if (select pilot_seats from public.institution_owner_reminders_due() where institution_id=institution)<>5 then raise exception 'Reminder lacks pilot seat count'; end if;
 update public.system_settings set value='false' where key='institution_enabled';
 if exists(select 1 from public.institution_owner_reminders_due()) then raise exception 'Reminder due while institution access is paused'; end if;
 update public.system_settings set value='true' where key='institution_enabled';
 reminder:=public.institution_owner_reminder_reissue(first_invite.id,repeat('1',64));
 if reminder.reminder_count<>1 or reminder.expires_at<>first_invite.expires_at or reminder.chain_started_at<>now()-interval '3 days' then
  raise exception 'First reminder is wrong: %',to_jsonb(reminder);
 end if;
 if public.institution_owner_reminder_reissue(first_invite.id,repeat('2',64)) is not null then raise exception 'Reminder sent twice'; end if;
 if exists(select 1 from public.institution_owner_reminders_due() where institution_id=institution) then raise exception 'Second reminder due before day 5'; end if;
 update public.institution_invitations set chain_started_at=now()-interval '6 days' where id=reminder.id;
 reminder:=public.institution_owner_reminder_reissue(reminder.id,repeat('3',64));
 if reminder.reminder_count<>2 then raise exception 'Second reminder missing'; end if;
 update public.institution_invitations set chain_started_at=now()-interval '20 days' where id=reminder.id;
 if exists(select 1 from public.institution_owner_reminders_due() where institution_id=institution) then raise exception 'Third reminder due'; end if;

 -- The original link still works after reminders, and joining stops the owner prompt.
 r:=public.institution_action(owner,'accept',jsonb_build_object('token_hash',repeat('e',64)));
 if (select owner_auth_id from public.institutions where id=institution)<>owner then raise exception 'Original owner link stopped working'; end if;
 listed:=(select x from jsonb_array_elements(public.institution_action(admin,'list','{}')->'institutions') x where x->>'id'=institution::text);
 if listed->'owner_invitation' is not null and listed->>'owner_invitation'<>'null' then raise exception 'Joined owner still flagged: %',listed; end if;

 -- Join links: owners only, limited to free seats, valid code format.
 begin
  perform public.institution_join_link_manage(stranger,'create',jsonb_build_object('institution_id',institution,'order_id',pilot_order.id,'code','STRANGER'));
  raise exception 'Stranger created a join link';
 exception when insufficient_privilege then null; end;
 begin
  perform public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',institution,'order_id',pilot_order.id,'code','TOOMANY2','max_uses',6));
  raise exception 'Join link exceeded free seats';
 exception when raise_exception then if SQLERRM='Join link exceeded free seats' then raise; end if; end;
 begin
  perform public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',institution,'order_id',pilot_order.id,'code','BAD0CODE'));
  raise exception 'Ambiguous code accepted';
 exception when check_violation then null; end;
 link:=public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',institution,'order_id',pilot_order.id,'code','JQ7KM2XA','max_uses',2,'expires_in_days',14));
 if (link->>'max_uses')::int<>2 then raise exception 'Join link not created: %',link; end if;
 if jsonb_array_length(public.institution_action(owner,'detail',jsonb_build_object('institution_id',institution))->'join_links')<>1 then raise exception 'Detail lacks join links'; end if;

 -- Students claim seats with the code, at most once each, until the limit.
 r:=public.institution_join(student_a,'preview','{"code":"jq7k-m2xa"}');
 if r->>'name'<>'Join Centre' or (r->>'places_left')::int<>2 or r->>'unavailable' is not null then raise exception 'Preview is wrong: %',r; end if;
 r:=public.institution_join(student_a,'join','{"code":"JQ7KM2XA"}');
 if r->>'status'<>'active' then raise exception 'Student A did not get active access: %',r; end if;
 if (institution_private.access(student_a)->>'subscription_tier')<>'pro' then raise exception 'Joined student lacks Pro access'; end if;
 if (select recipient_email from public.institution_seats where user_auth_id=student_a)<>'join-a@example.test' then raise exception 'Seat recipient not recorded'; end if;
 r:=public.institution_join(student_a,'join','{"code":"JQ7KM2XA"}');
 if (r->>'already_joined')::boolean is not true then raise exception 'Repeat join took another seat'; end if;
 perform public.institution_join(student_b,'join','{"code":"JQ7KM2XA"}');
 if (select used_count from public.institution_join_links where code='JQ7KM2XA')<>2 then raise exception 'Use count is wrong'; end if;
 r:=public.institution_join(student_c,'preview','{"code":"JQ7KM2XA"}');
 if (r->>'places_left')::int<>0 or r->>'unavailable' is null then raise exception 'Full link still offers places: %',r; end if;
 begin
  perform public.institution_join(student_c,'join','{"code":"JQ7KM2XA"}');
  raise exception 'Full link accepted a student';
 exception when raise_exception then if SQLERRM='Full link accepted a student' then raise; end if; end;
 if (select count(*) from public.institution_seats where order_id=pilot_order.id and status='available')<>3 then raise exception 'Seats left in allocation are wrong'; end if;

 -- Revoked and unknown codes stop working.
 link:=public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',institution,'order_id',pilot_order.id,'code','RVK2SEAT','max_uses',1));
 perform public.institution_join_link_manage(owner,'revoke',jsonb_build_object('institution_id',institution,'join_link_id',link->>'id'));
 begin
  perform public.institution_join(student_c,'join','{"code":"RVK2SEAT"}');
  raise exception 'Revoked link accepted a student';
 exception when raise_exception then if SQLERRM='Revoked link accepted a student' then raise; end if; end;
 begin
  perform public.institution_join(student_c,'preview','{"code":"NOPE2222"}');
  raise exception 'Unknown code previewed';
 exception when raise_exception then if SQLERRM='Unknown code previewed' then raise; end if; end;
 if (select count(*) from public.institution_seats where user_auth_id=student_c)<>0 then raise exception 'Student C got a seat'; end if;
 raise notice 'Institution onboarding and join link checks passed';
end $$;

-- Browser roles cannot reach join links or the new functions directly.
do $$ begin
 if has_table_privilege('authenticated','public.institution_join_links','select')
  or has_function_privilege('authenticated','public.institution_join(uuid,text,jsonb)','execute')
  or has_function_privilege('anon','public.institution_join_link_manage(uuid,text,jsonb)','execute')
  or has_function_privilege('authenticated','public.institution_owner_reminder_reissue(uuid,text)','execute')
  or has_function_privilege('authenticated','public.institution_owner_reminders_due()','execute') then
  raise exception 'Browser roles can reach join links or reminders';
 end if;
end $$;
rollback;
