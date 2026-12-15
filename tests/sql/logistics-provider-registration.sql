-- FEAT-IAM-001 / FEAT-ENT-001 / FEAT-VER-001. This exact synthetic setup and
-- all workspace, member, document and review writes roll back.
begin;
set local statement_timeout='45s';

create function pg_temp.assert_logistics(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;

create function pg_temp.expect_logistics_denial(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'EXPECTED_LOGISTICS_DENIAL:%',expected;
end $$;

create function pg_temp.expected_logistics_document(workspace uuid,doc_type text,licence_context text) returns text
language sql as $$
 select encode(sha256(convert_to(jsonb_build_object(
   'workspace',w.id,'type',doc_type,
   'name',case when doc_type<>'IDENTITY' then w.name end,
   'city',case when doc_type='BUSINESS_ADDRESS' then w.city end,
   'manager',case when doc_type='IDENTITY' then p.id end,
   'first',case when doc_type='IDENTITY' then p.first_name end,
   'last',case when doc_type='IDENTITY' then p.last_name end
  )::text||case when doc_type='BUSINESS_LICENSE' then licence_context else '' end,'UTF8')),'hex')
 from public.business_workspaces w join public.profiles p on p.id=public.business_directory_manager(w.id)
 where w.id=workspace
$$;

do $test$
declare
 owner_id uuid:=gen_random_uuid();
 reviewer_id uuid:=gen_random_uuid();
 actor uuid;
 legacy_broker uuid;
 enterprise uuid;
 logistics uuid;
 command jsonb;
 saved jsonb;
 workspace_total bigint;
 marker_total bigint;
 document_id uuid;
 doc_type text;
 privilege_role text;
 legacy_digest text;
 logistics_digest text;
 token text:=substr(replace(gen_random_uuid()::text,'-',''),1,14);
 city_ref text;
begin
 foreach privilege_role in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_logistics(not has_table_privilege(privilege_role,
    'loadgistic_identity.logistics_provider_registrations','SELECT,INSERT,UPDATE,DELETE'),
    'DIRECT_REGISTRATION_MARKER_ACCESS');
  perform pg_temp.assert_logistics(
    has_function_privilege(privilege_role,'public.logistics_workspace_create(uuid,jsonb)','EXECUTE')
     =(privilege_role='service_role')
    and has_function_privilege(privilege_role,'public.business_logistics_provider_registration(uuid)','EXECUTE')
     =(privilege_role='service_role'),
    'REGISTRATION_RPC_MUST_BE_SERVICE_ONLY');
 end loop;
 foreach actor in array array[owner_id,reviewer_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,'logistics349-'||actor||'@example.invalid',now(),now(),'{}','{}');
 end loop;
 update public.profiles set role='SHIPPER',active=true,first_name='Sample',last_name='Owner'
   where id=owner_id;
 update public.profiles set role='ADMIN',active=true where id=reviewer_id;
 perform public.accept_content_policy(owner_id,'2026-10-09');
 select id into strict city_ref from public.place_catalog
   where normalized_name='addis ababa' and latitude is not null and longitude is not null
   order by id limit 1;
 legacy_broker:=(public.business_workspace_create(owner_id,jsonb_build_object(
   'name','Synthetic legacy broker','handle','broker349-'||token,'kind','BROKER','cityPlaceRef',city_ref))->>'id')::uuid;
 enterprise:=(public.business_workspace_create(owner_id,jsonb_build_object(
   'name','Synthetic enterprise','handle','enterprise349-'||token,'kind','BROKER','cityPlaceRef',city_ref))->>'id')::uuid;
 -- Model an enterprise retained from before 350 inside this rollback only.
 -- New application registration cannot choose this kind. Keep its historical
 -- access and licence-identity assertions below rather than converting it.
 update public.business_workspaces set kind='SHIPPER'
 where id=enterprise and handle='enterprise349-'||token
  and exists(select 1 from public.business_workspace_members
   where workspace_id=enterprise and user_id=owner_id and role='OWNER');
 if not found then raise exception 'LEGACY_ENTERPRISE_FIXTURE_SCOPE_CHANGED';end if;
 select count(*) into workspace_total from public.business_workspaces;
 select count(*) into marker_total from loadgistic_identity.logistics_provider_registrations;
 command:=jsonb_build_object('name','Synthetic logistics provider','handle','logistics349-'||token,
   'kind','LOGISTICS_PROVIDER','cityPlaceRef',city_ref);
 perform pg_temp.expect_logistics_denial(format('select public.logistics_workspace_create(%L,%L::jsonb)',
   owner_id,(command||'{"kind":"SHIPPER"}'::jsonb)::text),'INVALID_BUSINESS_INPUT');
 perform pg_temp.expect_logistics_denial(format('select public.logistics_workspace_create(%L,%L::jsonb)',
   owner_id,(command||jsonb_build_object('workspaceId',enterprise))::text),'INVALID_BUSINESS_INPUT');
 perform pg_temp.expect_logistics_denial(format('select public.logistics_workspace_create(%L,%L::jsonb)',
   owner_id,(command||'{"city":"Addis Ababa"}'::jsonb)::text),'INVALID_BUSINESS_INPUT');
 perform pg_temp.assert_logistics((select count(*) from public.business_workspaces)=workspace_total and
   (select count(*) from loadgistic_identity.logistics_provider_registrations)=marker_total,
   'INVALID_REGISTRATION_CREATED_RECORD');
 saved:=public.logistics_workspace_create(owner_id,command);
 logistics:=(saved->>'id')::uuid;
 perform pg_temp.assert_logistics(saved=public.business_workspace_summary(owner_id,logistics)
   and saved->>'kind'='BROKER'
   and (select city_place_ref=city_ref from public.business_workspaces where id=logistics)
   and public.business_logistics_provider_registration(logistics)
   and not public.business_logistics_provider_registration(legacy_broker)
   and not public.business_logistics_provider_registration(enterprise),
   'WRAPPER_CHANGED_LEGACY_SUMMARY_OR_MARKED_OTHER_WORKSPACE');
 perform pg_temp.assert_logistics(public.business_workspace_permission(owner_id,legacy_broker,'TRACKING')
   and public.business_workspace_permission(owner_id,enterprise,'TRACKING')
   and public.business_workspace_permission(owner_id,logistics,'TRACKING')
   and not public.business_network_active(logistics)
   and not public.business_workspace_permission(owner_id,logistics,'CAPACITY'),
   'REGISTRATION_ACTIVATED_CAPACITY_OR_RETIRED_TRACKING');

 legacy_digest:=pg_temp.expected_logistics_document(logistics,'BUSINESS_LICENSE','/freight-broker-review-v1');
 logistics_digest:=pg_temp.expected_logistics_document(logistics,'BUSINESS_LICENSE','/logistics-provider-review-v1');
 perform pg_temp.assert_logistics(legacy_digest<>logistics_digest
   and public.business_document_identity(logistics,'BUSINESS_LICENSE')=logistics_digest
   and public.business_document_identity(legacy_broker,'BUSINESS_LICENSE')=
     pg_temp.expected_logistics_document(legacy_broker,'BUSINESS_LICENSE','/freight-broker-review-v1')
   and public.business_document_identity(enterprise,'BUSINESS_LICENSE')=
     pg_temp.expected_logistics_document(enterprise,'BUSINESS_LICENSE',''),
   'LICENCE_NAMESPACE_BOUNDARY_CHANGED');
 foreach doc_type in array array['IDENTITY','BUSINESS_ADDRESS','BUSINESS_LICENSE'] loop
  document_id:=public.submit_managed_verification(owner_id,jsonb_build_object(
    'subject_type','BUSINESS_WORKSPACE','subject_id',logistics,'verification_type',doc_type,
    'document_name','Synthetic '||doc_type,'storage_path','supabase://verification/verification/lsp349-'||logistics||'-'||doc_type||'.pdf',
    'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30));
  perform pg_temp.assert_logistics(not public.business_network_active(logistics),'PENDING_LOGISTICS_DOCUMENT_ACTIVATED');
  if doc_type='BUSINESS_LICENSE' then
   update public.business_verification_contexts set identity_digest=legacy_digest where request_id=document_id;
   perform pg_temp.expect_logistics_denial(format('select public.review_managed_verification(%L,%L,''APPROVED'',''Legacy licence check.'')',
     reviewer_id,document_id),'VERIFICATION_SUBJECT_CHANGED');
   perform pg_temp.assert_logistics(not public.business_network_active(logistics),'LEGACY_BROKER_LICENCE_ACTIVATED_LOGISTICS');
   update public.business_verification_contexts set identity_digest=logistics_digest where request_id=document_id;
  end if;
  perform public.review_managed_verification(reviewer_id,document_id,'APPROVED','Synthetic review confirms the current registration evidence.');
  perform pg_temp.assert_logistics(public.business_network_active(logistics)=(doc_type='BUSINESS_LICENSE'),
    'LOGISTICS_REVIEW_MUST_REQUIRE_ALL_THREE_DOCUMENTS');
 end loop;
 perform pg_temp.assert_logistics(public.business_workspace_permission(owner_id,logistics,'CAPACITY')
   and not public.business_network_active(legacy_broker)
   and not public.business_network_active(enterprise),
   'LOGISTICS_APPROVAL_CROSSED_WORKSPACE_SCOPE');
 raise notice 'PASS349: private service-only registration, unchanged legacy summaries and licence identities, scoped review and all three current documents required.';
end $test$;
rollback;
