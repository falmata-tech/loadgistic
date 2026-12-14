-- Practice dismissal is actor-scoped and has no effect on operational records.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

do $$
declare
 actor uuid:=gen_random_uuid();
 other_actor uuid:=gen_random_uuid();
 fleet_driver uuid:=gen_random_uuid();
 fleet uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();
 public_before jsonb;
 capacity_before jsonb;
 profile_before jsonb;
 operational_before jsonb;
 role_name text;
begin
 foreach role_name in array array['anon','authenticated'] loop
  if has_function_privilege(role_name,'public.own_practice_preference(uuid,boolean)','EXECUTE') then raise exception 'browser can run service RPC'; end if;
 end loop;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,'loadgistic_identity.hidden_practice_preferences','SELECT,INSERT,UPDATE,DELETE') then raise exception 'direct preference table access'; end if;
 end loop;
 if not has_function_privilege('service_role','public.own_practice_preference(uuid,boolean)','EXECUTE') then raise exception 'missing service API'; end if;

 insert into auth.users(id,email,email_confirmed_at) values
  (actor,'practice-'||actor||'@example.invalid',now()),
  (other_actor,'practice-'||other_actor||'@example.invalid',now()),
  (fleet_driver,'practice-'||fleet_driver||'@example.invalid',now()),
  (staff,'practice-'||staff||'@example.invalid',now());
 update public.profiles set active=true,role='SHIPPER' where id=actor;
 update public.profiles set active=true,role='RECEIVER' where id=other_actor;
 update public.profiles set active=true,role='DRIVER' where id=fleet_driver;
 insert into public.organizations(id,name,handle,type) values(fleet,'Practice SQL test fleet','practice-'||fleet,'TRANSPORT_COMPANY');
 insert into public.drivers(organization_id,user_id,name) values(fleet,fleet_driver,'Practice SQL test driver');
 update public.profiles set active=true,role='SUPPORT' where id=staff;

 select jsonb_agg(item order by item) into public_before from public.transporter_directory_page() as rows(item);
 select jsonb_agg(payload order by payload) into capacity_before from public.public_capacity_page();
 select to_jsonb(p) into profile_before from public.profiles p where p.id=actor;
 select jsonb_build_array((select count(*) from public.vehicles),(select count(*) from public.provider_shipments),
   (select count(*) from public.capacities),(select count(*) from public.business_workspaces)) into operational_before;

 if public.own_practice_preference(actor) or public.own_practice_preference(other_actor) or public.own_practice_preference(fleet_driver) then raise exception 'new actor must see practice by default'; end if;
 if not public.own_practice_preference(actor,true) or not public.own_practice_preference(actor,true)
  or not public.own_practice_preference(actor) or public.own_practice_preference(other_actor)
  or loadgistic_identity.hides_examples(actor) then raise exception 'practice hide lost or altered marketplace preference'; end if;
 perform public.set_own_example_visibility(other_actor,true);
 if public.own_practice_preference(other_actor) then raise exception 'public example setting hid private practice'; end if;
 if public.own_practice_preference(actor,false) or public.own_practice_preference(actor)
  or not loadgistic_identity.hides_examples(other_actor) then raise exception 'restore not isolated'; end if;
 if not public.own_practice_preference(fleet_driver,true) then raise exception 'company driver cannot dismiss'; end if;
 begin
  perform public.own_practice_preference(staff,true);
  raise exception 'staff preference should be rejected';
 exception when raise_exception then
  if sqlerrm<>'BUSINESS_FORBIDDEN' then raise; end if;
 end;
 if public_before is distinct from (select jsonb_agg(item order by item) from public.transporter_directory_page() as rows(item))
  or capacity_before is distinct from (select jsonb_agg(payload order by payload) from public.public_capacity_page())
  or profile_before is distinct from (select to_jsonb(p) from public.profiles p where p.id=actor)
  or operational_before is distinct from jsonb_build_array((select count(*) from public.vehicles),(select count(*) from public.provider_shipments),
   (select count(*) from public.capacities),(select count(*) from public.business_workspaces)) then
  raise exception 'private practice changed a public projection or operational record';
 end if;
 update public.profiles set active=false where id=fleet_driver;
 begin
  perform public.own_practice_preference(fleet_driver);
  raise exception 'inactive profile must be denied';
 exception when raise_exception then
  if sqlerrm<>'BUSINESS_FORBIDDEN' then raise; end if;
 end;
 delete from auth.users where id=fleet_driver;
 if exists(select 1 from loadgistic_identity.hidden_practice_preferences where user_id=fleet_driver) then raise exception 'practice choice survived account deletion'; end if;
end $$;
rollback;
