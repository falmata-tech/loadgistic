-- Local disposable fixtures only. All commercial changes roll back.
begin;
do $test$
declare admin_id uuid;owner_id uuid;driver_id uuid;subscription_record public.subscriptions%rowtype;
  demo_snapshot jsonb;
begin
  select id into strict admin_id from public.profiles where active and role='ADMIN' order by created_at,id limit 1;
  select id into strict owner_id from public.profiles where active and role='TRANSPORTER' and exists(select 1 from public.organization_members m where m.user_id=profiles.id) order by created_at,id limit 1;
  select id into strict driver_id from public.profiles where active and role='DRIVER' and exists(select 1 from public.organization_members m where m.user_id=profiles.id) order by created_at,id limit 1;
  if has_function_privilege('anon','public.admin_demo_status(uuid)','execute')
    or has_function_privilege('authenticated','public.admin_demo_status(uuid)','execute')
    or not has_function_privilege('service_role','public.admin_demo_status(uuid)','execute')
  then raise exception 'UNSAFE_DEMO_STATUS_GRANTS';end if;
  begin
    perform public.admin_demo_status(owner_id);
    raise exception 'NONADMIN_DEMO_STATUS_ALLOWED';
  exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
  demo_snapshot:=public.admin_demo_status(admin_id);
  if jsonb_array_length(demo_snapshot->'capacity') is distinct from (select count(*)::integer from public.demo_world_targets)
    or jsonb_typeof(demo_snapshot->'location') is distinct from 'array'
    or demo_snapshot::text like '%@%'
  then raise exception 'INVALID_DEMO_STATUS_PROJECTION';end if;
  select subscription.* into strict subscription_record from public.subscriptions subscription
    join public.organization_members member on member.organization_id=subscription.organization_id where member.user_id=owner_id;
  update public.subscriptions set status='PAYMENT_REQUIRED',ends_at=now()-interval '30 days' where id=subscription_record.id;
  if not (select workspace_access from public.provider_capacity_actor_scope(driver_id))
    or not (select workspace_access from public.provider_tracking_actor_scope(owner_id))
    or not (select workspace_access from public.provider_profile_actor_scope(owner_id)) then raise exception 'FREE_WORKSPACE_BLOCKED';end if;
  begin
    perform public.save_managed_platform_controls(owner_id,'{"section":"ACCESS","mode":"TRIAL_PAYMENT","confirm":"ENABLE"}');
    raise exception 'NONADMIN_SETTINGS_ALLOWED';
  exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
  begin
    perform public.submit_managed_payment_proof(owner_id,'{"amount_minor":1000}');
    raise exception 'RETIRED_PAYMENT_ALLOWED';
  exception when raise_exception then if sqlerrm<>'BILLING_RETIRED' then raise;end if;end;
  begin
    perform public.save_managed_platform_controls(admin_id,'{"section":"ACCESS","mode":"TRIAL_PAYMENT","confirm":"ENABLE"}');
    raise exception 'RETIRED_ACTIVATION_ALLOWED';
  exception when raise_exception then if sqlerrm<>'BILLING_RETIRED' then raise;end if;end;
  if exists(select 1 from public.platform_controls where access_mode<>'FREE') then raise exception 'PAID_MODE_ENABLED';end if;
  begin
    perform public.save_managed_platform_controls(admin_id,'{"section":"FEATURED","mode":"AUTO","target_count":5}');
    raise exception 'RETIRED_PROGRAMME_ACCEPTED';
  exception when raise_exception then if sqlerrm<>'INVALID_PLATFORM_CONTROLS' then raise;end if;end;
  if public.managed_platform_controls(admin_id) ?| array['featured_mode','featured_target_count']
    or has_function_privilege('anon','public.save_managed_platform_controls(uuid,jsonb)','EXECUTE')
    or has_function_privilege('authenticated','public.save_managed_platform_controls(uuid,jsonb)','EXECUTE')
  then raise exception 'UNSAFE_CONTROLS';end if;
end $test$;
rollback;
