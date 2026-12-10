-- bKash payments for taka institutions and the public rate list, isolated cluster only.
begin;
select set_config('request.jwt.claim.role','service_role',true);
insert into auth.users(id,email,email_confirmed_at) values
 ('60000000-0000-0000-0000-000000000001','bk-owner@example.test',now()),
 ('60000000-0000-0000-0000-000000000002','bk-admin@example.test',now()),
 ('60000000-0000-0000-0000-000000000003','bk-stranger@example.test',now());
insert into public.users(auth_id,email,full_name,role)
select id,email,initcap(split_part(email,'@',1)),case when email like 'bk-admin%' then 'admin' else 'user' end
from auth.users where id::text like '60000000%';
update public.system_settings set value='true' where key='institution_enabled';

do $$
declare
 owner uuid:='60000000-0000-0000-0000-000000000001'; admin uuid:='60000000-0000-0000-0000-000000000002';
 stranger uuid:='60000000-0000-0000-0000-000000000003';
 inst uuid; usd_inst uuid; ord uuid; ord2 uuid; usd_ord uuid; r jsonb; n int;
 quote jsonb:='{"tier":"pro","months":1,"quantity":10,"amount_minor":500000,"total":5000,"pricing_kind":"bulk"}';
begin
 insert into public.institutions(name,owner_auth_id,owner_email,contact_email,status,currency)
 values('Dhaka Centre',owner,'bk-owner@example.test','bk-owner@example.test','active','BDT') returning id into inst;
 insert into public.institutions(name,owner_auth_id,owner_email,contact_email,status,currency)
 values('Dollar Centre',owner,'bk-owner@example.test','bk-owner@example.test','active','USD') returning id into usd_inst;
 select id into ord from public.institution_prepare_order(owner,gen_random_uuid(),inst,quote);
 select id into usd_ord from public.institution_prepare_order(owner,gen_random_uuid(),usd_inst,quote);

 -- Only taka orders take bKash.
 begin perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',usd_ord,'reference','ABC1234567','sender','01712345678'));
  raise exception 'USD order accepted bKash'; exception when raise_exception then if sqlerrm not like '%not paid by bKash%' then raise; end if; end;
 -- Strangers cannot submit.
 begin perform public.institution_manual_payment(stranger,'submit',jsonb_build_object('order_id',ord,'reference','ABC1234567','sender','01712345678'));
  raise exception 'stranger submitted'; exception when insufficient_privilege then null; end;
 -- Bad reference and bad phone are refused.
 begin perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord,'reference','x1','sender','01712345678'));
  raise exception 'short reference accepted'; exception when raise_exception then if sqlerrm not like '%transaction ID%' then raise; end if; end;
 begin perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord,'reference','ABC1234567','sender','12345'));
  raise exception 'bad phone accepted'; exception when raise_exception then if sqlerrm not like '%11-digit%' then raise; end if; end;

 r:=public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord,'reference',' abc1234567 ','sender','017-1234-5678'));
 if r->>'status'<>'checking' then raise exception 'submit failed %',r; end if;
 if (select manual_reference from public.institution_orders where id=ord)<>'ABC1234567' then raise exception 'reference not normalised'; end if;
 -- Same submission again is a no-op; a different one is refused.
 r:=public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord,'reference','ABC1234567','sender','01712345678'));
 begin perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord,'reference','ZZZ1234567','sender','01712345678'));
  raise exception 'second reference accepted'; exception when raise_exception then if sqlerrm not like '%already being checked%' then raise; end if; end;
 -- A reference cannot pay two orders.
 select id into ord2 from public.institution_prepare_order(owner,gen_random_uuid(),inst,quote);
 begin perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord2,'reference','ABC1234567','sender','01712345678'));
  raise exception 'reference reused'; exception when raise_exception then if sqlerrm not like '%already been used%' then raise; end if; end;

 -- Owners cannot list, confirm or reject.
 begin perform public.institution_manual_payment(owner,'list','{}'); raise exception 'owner listed'; exception when insufficient_privilege then null; end;
 begin perform public.institution_manual_payment(owner,'confirm',jsonb_build_object('order_id',ord)); raise exception 'owner confirmed'; exception when insufficient_privilege then null; end;

 r:=public.institution_manual_payment(admin,'list','{}');
 if jsonb_array_length(r)<>1 or r->0->>'reference'<>'ABC1234567' or r->0->>'institution_name'<>'Dhaka Centre' then raise exception 'queue wrong %',r; end if;

 r:=public.institution_manual_payment(admin,'confirm',jsonb_build_object('order_id',ord));
 if r->>'status'<>'paid' then raise exception 'confirm failed %',r; end if;
 select count(*) into n from public.institution_seats where order_id=ord;
 if n<>10+(select bonus_quantity from public.institution_orders where id=ord) then raise exception 'wrong seat count %',n; end if;
 if not exists(select 1 from public.billing_history where transaction_id='ABC1234567' and payment_method='bkash' and currency='BDT') then raise exception 'no billing row'; end if;
 -- Confirming twice creates nothing new.
 r:=public.institution_manual_payment(admin,'confirm',jsonb_build_object('order_id',ord));
 if not (r->>'already_done')::boolean then raise exception 'double confirm not idempotent'; end if;
 if (select count(*) from public.institution_seats where order_id=ord)<>n then raise exception 'double confirm added seats'; end if;
 if jsonb_array_length(public.institution_manual_payment(admin,'list','{}'))<>0 then raise exception 'queue not cleared'; end if;

 -- Reject needs a reason and fails the order.
 perform public.institution_manual_payment(owner,'submit',jsonb_build_object('order_id',ord2,'reference','QQQ7654321','sender','01812345678'));
 begin perform public.institution_manual_payment(admin,'reject',jsonb_build_object('order_id',ord2)); raise exception 'reject without reason'; exception when raise_exception then if sqlerrm not like '%why%' then raise; end if; end;
 perform public.institution_manual_payment(admin,'reject',jsonb_build_object('order_id',ord2,'note','No matching bKash payment'));
 if (select status from public.institution_orders where id=ord2)<>'failed' then raise exception 'reject did not fail order'; end if;
 if exists(select 1 from public.institution_seats where order_id=ord2) then raise exception 'rejected order has seats'; end if;

 -- Public rates: taka for BDT, dollars otherwise, global rows only.
 insert into public.institution_pricing(kind,tier,months,currency,quantity,amount) values('default','pro',1,'BDT',1,900) on conflict do nothing;
 insert into public.institution_pricing(institution_id,kind,tier,months,currency,quantity,amount) values(inst,'override','pro',1,'BDT',1,1) on conflict do nothing;
 r:=public.institution_public_rates('bdt');
 if exists(select 1 from jsonb_array_elements(r) e where (e->>'amount')::numeric=1) then raise exception 'institution rate leaked'; end if;
 if jsonb_array_length(r)=0 then raise exception 'no BDT rates'; end if;
 if exists(select 1 from public.institution_pricing where institution_id is null and currency='USD' and enabled)
   and jsonb_array_length(public.institution_public_rates('EUR'))=0 then raise exception 'fallback to USD failed'; end if;
  raise notice 'Institution bKash payment checks passed';
end $$;
rollback;
