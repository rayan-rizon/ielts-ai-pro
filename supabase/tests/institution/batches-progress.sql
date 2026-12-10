-- Batches and the owner's student progress view, isolated cluster only.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('50000000-0000-0000-0000-000000000001','bp-owner@example.test',now()),
 ('50000000-0000-0000-0000-000000000002','bp-a@example.test',now()),
 ('50000000-0000-0000-0000-000000000003','bp-b@example.test',now()),
 ('50000000-0000-0000-0000-000000000004','bp-stranger@example.test',now()),
 ('50000000-0000-0000-0000-000000000005','bp-other-owner@example.test',now());
insert into public.users(auth_id,email,full_name,role)
select id,email,initcap(split_part(email,'@',1)),'user' from auth.users where id::text like '50000000%';
update public.users set current_estimated_band=6.5,target_band_score=7,last_active=now()-interval '1 day' where email='bp-a@example.test';
update public.system_settings set value='true' where key='institution_enabled';

do $$
declare
 owner uuid:='50000000-0000-0000-0000-000000000001'; a uuid:='50000000-0000-0000-0000-000000000002';
 b uuid:='50000000-0000-0000-0000-000000000003'; stranger uuid:='50000000-0000-0000-0000-000000000004';
 other_owner uuid:='50000000-0000-0000-0000-000000000005';
 inst uuid; other uuid; ord uuid; batch jsonb; batch2 jsonb; r jsonb; seat_a uuid; seat_b uuid; link jsonb; a_user uuid;
begin
 insert into public.institutions(name,owner_auth_id,owner_email,contact_email,status,currency)
 values('Batch Centre',owner,'bp-owner@example.test','bp-owner@example.test','active','USD') returning id into inst;
 insert into public.institutions(name,owner_auth_id,owner_email,contact_email,status,currency)
 values('Other Centre',other_owner,'bp-other-owner@example.test','bp-other-owner@example.test','active','USD') returning id into other;
 insert into public.institution_orders(institution_id,source,status,tier,quantity,access_days,amount_minor,currency,activation_deadline,created_by)
 values(inst,'complimentary','complimentary','pro',3,30,0,'USD',now()+interval '30 days',owner) returning id into ord;
 insert into public.institution_seats(institution_id,order_id,status) select inst,ord,'available' from generate_series(1,3);
 select id into seat_a from public.institution_seats where order_id=ord order by id limit 1;
 update public.institution_seats set status='active',user_auth_id=a,recipient_email='bp-a@example.test',access_until=now()+interval '20 days',activated_at=now() where id=seat_a;

 -- Create, rename and reject duplicates and other institutions.
 batch:=public.institution_batch(owner,'save',jsonb_build_object('institution_id',inst,'name','  Morning batch ','exam_date','2027-01-20'));
 if batch->>'name'<>'Morning batch' or batch->>'exam_date'<>'2027-01-20' then raise exception 'Batch not saved: %',batch; end if;
 begin
  perform public.institution_batch(owner,'save',jsonb_build_object('institution_id',inst,'name','morning BATCH'));
  raise exception 'Duplicate batch name accepted';
 exception when unique_violation then null; end;
 begin
  perform public.institution_batch(stranger,'save',jsonb_build_object('institution_id',inst,'name','Sneaky'));
  raise exception 'Stranger created a batch';
 exception when insufficient_privilege then null; end;
 begin
  perform public.institution_batch(owner,'save',jsonb_build_object('institution_id',inst,'name',''));
  raise exception 'Empty batch name accepted';
 exception when raise_exception then if SQLERRM='Empty batch name accepted' then raise; end if; end;
 batch:=public.institution_batch(owner,'save',jsonb_build_object('institution_id',inst,'batch_id',batch->>'id','name','Morning January'));
 if batch->>'name'<>'Morning January' or batch->>'exam_date' is not null then raise exception 'Rename did not apply: %',batch; end if;

 -- Assign: only this institution's seats and live batches.
 r:=public.institution_batch(owner,'assign',jsonb_build_object('institution_id',inst,'batch_id',batch->>'id','seat_ids',jsonb_build_array(seat_a)));
 if (r->>'moved')::int<>1 or (select batch_id from public.institution_seats where id=seat_a)<>(batch->>'id')::uuid then raise exception 'Assign failed: %',r; end if;
 batch2:=public.institution_batch(other_owner,'save',jsonb_build_object('institution_id',other,'name','Theirs'));
 begin
  perform public.institution_batch(owner,'assign',jsonb_build_object('institution_id',inst,'batch_id',batch2->>'id','seat_ids',jsonb_build_array(seat_a)));
  raise exception 'Assigned into another institution''s batch';
 exception when raise_exception then if SQLERRM like 'Assigned into%' then raise; end if; end;
 r:=public.institution_batch(other_owner,'assign',jsonb_build_object('institution_id',other,'batch_id',batch2->>'id','seat_ids',jsonb_build_array(seat_a)));
 if (r->>'moved')::int<>0 then raise exception 'Another institution moved our seat'; end if;

 -- Progress: latest two scores per skill, recent counts, and nothing from other learners.
 select id into a_user from public.users where auth_id=a;
 insert into public.test_sessions(user_id,test_type,score,is_completed,completed_at) values
  (a_user,'reading',5.5,true,now()-interval '20 days'),
  (a_user,'reading',6.5,true,now()-interval '2 days'),
  (a_user,'listening',7.0,true,now()-interval '40 days'),
  (a_user,'writing',null,true,now()-interval '1 day'),
  (a_user,'speaking',6.0,false,now()-interval '1 day');
 r:=public.institution_progress(owner,jsonb_build_object('institution_id',inst));
 if jsonb_array_length(r->'students')<>1 then raise exception 'Expected one student: %',r; end if;
 if (r->'students'->0->>'batch_id')::uuid<>(batch->>'id')::uuid or (r->'students'->0->>'estimated_band')::numeric<>6.5
  or (r->'students'->0->>'target_band')::numeric<>7 then raise exception 'Student summary wrong: %',r->'students'->0; end if;
 if (r->'students'->0->'skills'->'reading'->>'latest')::numeric<>6.5 or (r->'students'->0->'skills'->'reading'->>'previous')::numeric<>5.5
  or (r->'students'->0->'skills'->'listening'->>'latest')::numeric<>7.0 or r->'students'->0->'skills' ? 'speaking' or r->'students'->0->'skills' ? 'writing'
 then raise exception 'Skill scores wrong: %',r->'students'->0->'skills'; end if;
 if (r->'students'->0->>'tests_7d')::int<>1 or (r->'students'->0->>'tests_30d')::int<>2 then raise exception 'Recent counts wrong: %',r->'students'->0; end if;
 if jsonb_array_length(r->'batches')<>1 then raise exception 'Batches missing: %',r->'batches'; end if;
 begin
  perform public.institution_progress(stranger,jsonb_build_object('institution_id',inst));
  raise exception 'Stranger read progress';
 exception when insufficient_privilege then null; end;

 -- A join link with a batch places the joining student in it.
 link:=public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',inst,'order_id',ord,'code','BATCHJN2','batch_id',batch->>'id','max_uses','1'));
 if (link->>'batch_id')::uuid<>(batch->>'id')::uuid then raise exception 'Join link lost its batch'; end if;
 r:=public.institution_join(b,'join',jsonb_build_object('code','BATCHJN2'));
 select id into seat_b from public.institution_seats where user_auth_id=b;
 if (select batch_id from public.institution_seats where id=seat_b) is distinct from (batch->>'id')::uuid then raise exception 'Joined student not in the batch'; end if;
 begin
  perform public.institution_join_link_manage(owner,'create',jsonb_build_object('institution_id',inst,'order_id',ord,'code','BATCHJN3','batch_id',batch2->>'id'));
  raise exception 'Join link accepted another institution''s batch';
 exception when raise_exception then if SQLERRM like 'Join link accepted%' then raise; end if; end;

 -- Archive keeps the students and frees them from the batch.
 perform public.institution_batch(owner,'archive',jsonb_build_object('institution_id',inst,'batch_id',batch->>'id'));
 if exists(select 1 from public.institution_seats where batch_id=(batch->>'id')::uuid)
  or (select batch_id from public.institution_join_links where code='BATCHJN2') is not null then raise exception 'Archive left students in the batch'; end if;
 if (select count(*) from public.institution_seats where institution_id=inst and user_auth_id is not null)<>2 then raise exception 'Archive removed students'; end if;
 batch:=public.institution_batch(owner,'save',jsonb_build_object('institution_id',inst,'name','Morning January'));
 if batch->>'id' is null then raise exception 'Name could not be reused after archive'; end if;
 if not exists(select 1 from public.institution_audit where institution_id=inst and action in ('batch_save','batch_assign','batch_archive')) then
  raise exception 'Batch changes were not audited';
 end if;
end $$;
rollback;
