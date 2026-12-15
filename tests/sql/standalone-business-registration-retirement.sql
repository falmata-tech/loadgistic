-- FEAT-IAM-001 / FEAT-ENT-001. New registration is logistics-only; retained
-- enterprise/receiver workspaces and personal recipient identities stay valid.
-- Every synthetic identity and historical-state fixture rolls back.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function pg_temp.business350_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;

create function pg_temp.business350_denied(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;
 exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'BUSINESS350_EXPECTED_DENIAL:%',expected;
end $$;

create function pg_temp.business350_state(actor uuid) returns jsonb language sql as $$
 select jsonb_build_object(
  'profile',(select to_jsonb(p) from public.profiles p where p.id=actor),
  'workspaces',(select count(*) from public.business_workspaces),
  'members',(select count(*) from public.business_workspace_members),
  'selections',(select count(*) from public.business_workspace_selections),
  'handles',(select count(*) from public.account_public_handles),
  'audit',(select count(*) from public.business_workspace_audit),
  'logistics',(select count(*) from loadgistic_identity.logistics_provider_registrations))
$$;

-- Keep hashes of the unchanged authority/identity/recipient helpers as a guard
-- around every attempted creation and retained-state read below.
create temporary table business350_unchanged_helpers on commit drop as
 select p.oid,to_jsonb(p) metadata from pg_proc p where p.oid in (
  'public.business_prepare_identity(uuid)'::regprocedure,
  'public.business_customer_identity(uuid,boolean)'::regprocedure,
  'public.business_workspace_summary(uuid,uuid)'::regprocedure,
  'public.business_document_identity(uuid,text)'::regprocedure,
  'public.logistics_workspace_create(uuid,jsonb)'::regprocedure,
  'public.native_push_personal_tracking_owner(uuid)'::regprocedure);

do $business350_test$
declare
 denied_owner uuid:=gen_random_uuid(); broker_owner uuid:=gen_random_uuid(); logistics_owner uuid:=gen_random_uuid();
 personal_shipper uuid:=gen_random_uuid(); personal_receiver uuid:=gen_random_uuid();
 actor uuid; broker uuid; logistics uuid; retained uuid; row jsonb; snapshot jsonb;
 legacy_before jsonb; legacy_licence text; requested_kind text; caller text;
 token text:=left(replace(gen_random_uuid()::text,'-',''),12);
 fixture_handle text;
begin
 perform pg_temp.business350_assert((select encode(sha256(convert_to(prosrc,'UTF8')),'hex')
  from pg_proc where oid='public.business_workspace_create(uuid,jsonb)'::regprocedure)
   ='eec56146d7e32fa1c362ef942de66e79ee8eaaa9c3f7676f288c7766813dca7b',
  'BUSINESS350_CURRENT_CREATE_REQUIRED');
 foreach caller in array array['anon','authenticated','service_role'] loop
  perform pg_temp.business350_assert(has_function_privilege(caller,'public.business_workspace_create(uuid,jsonb)','EXECUTE')=(caller='service_role')
   and has_function_privilege(caller,'public.logistics_workspace_create(uuid,jsonb)','EXECUTE')=(caller='service_role'),
   'BUSINESS350_SERVICE_ONLY_BOUNDARY_CHANGED');
 end loop;
 foreach actor in array array[denied_owner,broker_owner,logistics_owner,personal_shipper,personal_receiver] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,'business350-'||actor||'@example.invalid',now(),'{}','{}');
 end loop;
 perform pg_temp.business350_assert((select not active and role='DRIVER' from public.profiles where id=denied_owner),
  'BUSINESS350_PRISTINE_FIXTURE_REQUIRED');
 snapshot:=pg_temp.business350_state(denied_owner);
 foreach requested_kind in array array['SHIPPER','RECEIVER'] loop
  perform pg_temp.business350_denied(format('select public.business_workspace_create(%L,%L::jsonb)',denied_owner,
   jsonb_build_object('name','Retired registration must not persist','handle','retired350-'||lower(requested_kind)||'-'||token,'kind',requested_kind)::text),
   'LOGISTICS_PROVIDER_SIGNUP_ONLY');
  perform pg_temp.business350_assert(pg_temp.business350_state(denied_owner)=snapshot,'BUSINESS350_DENIAL_CHANGED_IDENTITY_OR_TENANT');
 end loop;
 -- An unknown or malformed kind keeps the ordinary input denial.
 perform pg_temp.business350_denied(format('select public.business_workspace_create(%L,%L::jsonb)',denied_owner,
  jsonb_build_object('name','Malformed kind','handle','bad350-'||token,'kind','ADMIN')::text),'INVALID_BUSINESS_INPUT');
 perform pg_temp.business350_assert(pg_temp.business350_state(denied_owner)=snapshot,'BUSINESS350_INVALID_INPUT_CHANGED_STATE');

 row:=public.business_workspace_create(broker_owner,jsonb_build_object(
  'name','Compatibility freight broker','handle','broker350-'||token,'kind','BROKER'));
 broker:=(row->>'id')::uuid;
 perform pg_temp.business350_assert(row->>'kind'='BROKER' and row->>'actorId'=broker_owner::text
  and row->>'membershipRole'='OWNER' and not public.business_logistics_provider_registration(broker),
  'BUSINESS350_BROKER_COMPATIBILITY_CHANGED');
 perform pg_temp.business350_assert((select active and role='SHIPPER' from public.profiles where id=broker_owner),
  'BUSINESS350_COMPATIBILITY_PROFILE_CHANGED');

 row:=public.logistics_workspace_create(logistics_owner,jsonb_build_object(
  'name','Current logistics provider','handle','logistics350-'||token,'kind','LOGISTICS_PROVIDER'));
 logistics:=(row->>'id')::uuid;
 perform pg_temp.business350_assert(row->>'kind'='BROKER' and row->>'actorId'=logistics_owner::text
  and row->>'membershipRole'='OWNER' and public.business_logistics_provider_registration(logistics),
  'BUSINESS350_LOGISTICS_ROUTE_CHANGED');
 perform pg_temp.business350_assert((select active and role='SHIPPER' from public.profiles where id=logistics_owner),
  'BUSINESS350_LOGISTICS_PROFILE_COMPATIBILITY_CHANGED');
 snapshot:=pg_temp.business350_state(broker_owner);
 foreach requested_kind in array array['SHIPPER','RECEIVER'] loop
  perform pg_temp.business350_denied(format('select public.business_workspace_create(%L,%L::jsonb)',broker_owner,
   jsonb_build_object('name','Existing member retired registration','handle','member350-'||lower(requested_kind)||'-'||token,'kind',requested_kind)::text),
   'LOGISTICS_PROVIDER_SIGNUP_ONLY');
  perform pg_temp.business350_assert(pg_temp.business350_state(broker_owner)=snapshot,'BUSINESS350_MEMBER_DENIAL_CHANGED_STATE');
 end loop;

 foreach requested_kind in array array['SHIPPER','RECEIVER'] loop
  fixture_handle:='history350-'||lower(requested_kind)||'-'||token;
  retained:=(public.business_workspace_create(broker_owner,jsonb_build_object(
   'name','Retained historical business','handle',fixture_handle,'kind','BROKER'))->>'id')::uuid;
  -- Test-only pre350 state, exact newly created synthetic workspace. This is
  -- not an alternate production registration path or authority exception.
  update public.business_workspaces set kind=requested_kind where id=retained and handle=fixture_handle
   and exists(select 1 from public.business_workspace_members m where m.workspace_id=retained and m.user_id=broker_owner and m.role='OWNER');
  if not found then raise exception 'BUSINESS350_HISTORICAL_FIXTURE_SCOPE_CHANGED';end if;
  legacy_before:=public.business_workspace_summary(broker_owner,retained);
  legacy_licence:=public.business_document_identity(retained,'BUSINESS_LICENSE');
  perform pg_temp.business350_assert(legacy_before->>'kind'=requested_kind
   and public.business_workspace_permission(broker_owner,retained,'ACCESS')
   and public.business_workspace_permission(broker_owner,retained,'TRACKING')
   and not public.business_workspace_permission(denied_owner,retained,'ACCESS'),
   'BUSINESS350_RETAINED_WORKSPACE_AUTHORITY_CHANGED');
  row:=public.business_workspace_select(broker_owner,retained);
  perform pg_temp.business350_assert(row=legacy_before and public.business_document_identity(retained,'BUSINESS_LICENSE')=legacy_licence,
   'BUSINESS350_RETAINED_SUMMARY_OR_EVIDENCE_CHANGED');
 end loop;

 -- Personal recipient roles have no enterprise workspace and must not be
 -- converted, activated differently or assigned logistics membership.
 update public.profiles set active=true,role='SHIPPER' where id=personal_shipper;
 update public.profiles set active=true,role='RECEIVER' where id=personal_receiver;
 foreach actor in array array[personal_shipper,personal_receiver] loop
  snapshot:=pg_temp.business350_state(actor);
  perform pg_temp.business350_assert(public.business_customer_identity(actor,false)
   and not exists(select from public.business_workspace_members m where m.user_id=actor),
   'BUSINESS350_PERSONAL_RECIPIENT_IDENTITY_CHANGED');
  perform pg_temp.business350_denied(format('select public.business_workspace_create(%L,%L::jsonb)',actor,
   jsonb_build_object('name','Retired personal registration','handle','person350-'||left(actor::text,8),'kind','SHIPPER')::text),
   'LOGISTICS_PROVIDER_SIGNUP_ONLY');
  perform pg_temp.business350_assert(pg_temp.business350_state(actor)=snapshot,'BUSINESS350_PERSONAL_RECIPIENT_MUTATED');
 end loop;
 perform pg_temp.business350_assert(not exists(select from business350_unchanged_helpers saved
  join pg_proc p on p.oid=saved.oid where to_jsonb(p) is distinct from saved.metadata),
  'BUSINESS350_UNRELATED_AUTHORITY_HELPER_CHANGED');
 raise notice 'BUSINESS350_PASS: retired creation denied before writes, BROKER/logistics positive, retained SHIPPER/RECEIVER and personal recipient semantics unchanged';
end $business350_test$;
rollback;
