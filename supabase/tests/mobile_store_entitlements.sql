-- Run against an isolated Supabase replay. All synthetic rows roll back.
begin;

do $$
declare
  learner uuid;
  store_only uuid := gen_random_uuid();
  customer uuid;
  new_revision bigint;
  old_revision bigint;
  method text;
  request_id uuid;
  access_data jsonb;
  approval_time timestamptz;
  reservation jsonb;
begin
  if has_function_privilege('authenticated','public.mobile_store_account(uuid,text,uuid)','EXECUTE')
     or has_function_privilege('anon','public.mobile_store_apply_snapshot(uuid,bigint,jsonb)','EXECUTE')
     or has_schema_privilege('authenticated','mobile_store_private','USAGE') then
    raise exception 'Store verification is reachable without service authorization';
  end if;

  foreach method in array array['bkash','nagad'] loop
    learner := gen_random_uuid();
    insert into auth.users(id,email,email_confirmed_at,created_at,raw_app_meta_data,raw_user_meta_data)
    values (learner, learner::text || '@store-fixture.invalid', now(), now(), '{}'::jsonb, '{}'::jsonb);
    if not exists(select 1 from public.users where auth_id=learner) then
      raise exception 'Learner profile was not provisioned';
    end if;

    perform set_config('request.jwt.claim.sub',learner::text,true);
    insert into public.payment_requests(auth_id,tier,interval,amount,currency,payment_method,transaction_id,sender_phone,status)
    values (learner,'pro','quarterly',1234,'BDT',method,replace(learner::text,'-',''),'01700000000','pending')
    returning id into request_id;
    if public.get_my_institution_access()->>'subscription_tier' <> 'free' then
      raise exception 'Unapproved % payment granted access', method;
    end if;

    update public.payment_requests set status='approved' where id=request_id;
    access_data := public.get_my_institution_access();
    approval_time := (access_data->>'subscription_end_date')::timestamptz;
    if access_data->>'subscription_tier' <> 'pro'
      or approval_time is distinct from now() + interval '3 months'
      or public.current_subscription_tier() <> 'pro' then
      raise exception 'Approved % payment did not synchronize to learner access', method;
    end if;
    if public.mobile_store_account(learner,'prepare')->>'error' <> 'already_active' then
      raise exception 'An existing % customer can start an additional native purchase', method;
    end if;

    customer := (public.mobile_store_account(learner,'account')->>'customerId')::uuid;
    old_revision := public.mobile_store_begin_sync(customer);
    new_revision := public.mobile_store_begin_sync(customer);
    perform public.mobile_store_apply_snapshot(customer,new_revision,jsonb_build_array(
      jsonb_build_object('store','app_store','tier','premium','expires_at',now()+interval '1 month')));
    if public.get_my_institution_access()->>'subscription_tier' <> 'premium' then
      raise exception 'Verified store access did not combine with existing % access', method;
    end if;
    if public.mobile_store_apply_snapshot(customer,old_revision,'[]'::jsonb) then
      raise exception 'Stale provider snapshot overwrote newer access';
    end if;
    new_revision := public.mobile_store_begin_sync(customer);
    perform public.mobile_store_apply_snapshot(customer,new_revision,'[]'::jsonb);
    access_data := public.get_my_institution_access();
    if access_data->>'subscription_tier' <> 'pro'
       or (access_data->>'subscription_end_date')::timestamptz is distinct from approval_time then
      raise exception 'Store refund affected approved % access', method;
    end if;
  end loop;

  insert into auth.users(id,email,email_confirmed_at,created_at,raw_app_meta_data,raw_user_meta_data)
  values (store_only, store_only::text || '@store-fixture.invalid', now(), now(), '{}'::jsonb, '{}'::jsonb);
  perform set_config('request.jwt.claim.sub',store_only::text,true);
  reservation := public.mobile_store_account(store_only,'prepare');
  customer := (reservation->>'customerId')::uuid;
  if reservation->>'purchaseToken' is null or public.mobile_store_account(store_only,'prepare')->>'error' <> 'purchase_pending' then
    raise exception 'Opening checkout twice did not reuse a single purchase slot';
  end if;
  perform public.mobile_store_account(store_only,'cancel',(reservation->>'purchaseToken')::uuid);
  if public.mobile_store_account(store_only,'prepare')->>'purchaseToken' is null then
    raise exception 'A cancelled store sheet did not release its purchase slot';
  end if;
  new_revision := public.mobile_store_begin_sync(customer);
  perform public.mobile_store_apply_snapshot(customer,new_revision,jsonb_build_array(
    jsonb_build_object('store','play_store','tier','pro','expires_at',now()+interval '3 months'),
    jsonb_build_object('store','app_store','tier','premium','expires_at',now()+interval '1 month')));
  if public.get_my_institution_access()->>'subscription_tier' <> 'premium'
    or public.current_subscription_tier() <> 'premium' then
    raise exception 'Store-only access is missing from an existing entitlement reader';
  end if;
  new_revision := public.mobile_store_begin_sync(customer);
  perform public.mobile_store_apply_snapshot(customer,new_revision,jsonb_build_array(
    jsonb_build_object('store','play_store','tier','pro','expires_at',now()+interval '3 months')));
  if public.get_my_institution_access()->>'subscription_tier' <> 'pro' then
    raise exception 'Refunded Premium did not fall back to active Play Pro';
  end if;
end $$;

rollback;
