-- FEAT-TRK-001. Exercise actual issuance, credential revalidation and access receipts.
begin;
set local search_path=public,extensions,pg_temp;
-- Use the normal document and Trust decisions inside this rollback-only fixture.
create function pg_temp.verify_link_team(holder uuid,team_id uuid) returns void language plpgsql as $$
declare reviewer uuid; kind text; request_id uuid;
begin
 select id into strict reviewer from profiles where active and role='ADMIN' order by id limit 1;
 update profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=holder;
 foreach kind in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
  request_id:=submit_managed_verification(holder,jsonb_build_object(
   'subject_type','BUSINESS_WORKSPACE','subject_id',team_id,'verification_type',kind,
   'document_name','Synthetic '||kind,'original_name','synthetic.pdf','mime_type','application/pdf',
   'storage_path','supabase://verification/verification/link-'||team_id||'-'||kind||'.pdf','expires_on',current_date+10));
  perform review_managed_verification(reviewer,request_id,'APPROVED','Synthetic current owner and business evidence.');
 end loop;
 if not business_network_active(team_id) then raise exception 'INELIGIBLE_LINK_FIXTURE';end if;
end $$;

create function pg_temp.activity_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;
create function pg_temp.activity_denied(statement text,expected text) returns void language plpgsql as $$
declare prior bigint;
begin
 select count(*) into prior from loadgistic_tracking.access_events;
 begin
  execute statement;
  raise exception 'ACTIVITY_EXPECTED_DENIAL';
 exception when raise_exception then
  if sqlerrm<>expected then raise;end if;
 end;
 perform pg_temp.activity_assert((select count(*)=prior from loadgistic_tracking.access_events),'ACTIVITY_DENIAL_WROTE_HISTORY');
end $$;
do $test$
#variable_conflict use_variable
declare
 owner_id uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid(); staff_id uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 driver_id uuid:=gen_random_uuid(); driver_profile uuid:=gen_random_uuid(); actor_id uuid;
 workspace_id uuid; enterprise_workspace uuid; vehicle uuid; places text[]; version bigint;
 shipment uuid:=gen_random_uuid(); second_shipment uuid:=gen_random_uuid(); legacy_shipment uuid:=gen_random_uuid();
 session_id uuid; second_session uuid; pending_id uuid; link_id uuid; admin_link uuid; legacy_cursor uuid;bound_session uuid;old_active_link uuid;
 first_open uuid:=gen_random_uuid(); denied_open uuid:=gen_random_uuid(); open_count integer;
 link_digest text:=repeat('9',64); code_digest text:=repeat('8',64);
 admin_token text:=repeat('7',64); admin_code text:=repeat('6',64);
 cmd jsonb; result jsonb; later jsonb; guest jsonb; event_cursor uuid; role_name text; expiry_stamp timestamptz;
begin
 foreach actor_id in array array[owner_id,admin_id,staff_id,other_id,driver_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
  values(actor_id,'activity-'||actor_id||'@example.invalid',clock_timestamp(),clock_timestamp(),'{}');
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver_id;
 update profiles set role='SHIPPER',active=true where id in(owner_id,admin_id,staff_id,other_id);
 insert into provider_profiles(id,user_id,business_name,handle) values(driver_profile,driver_id,'Tracking activity test','activity-'||driver_id);
 perform accept_content_policy(owner_id,'2026-10-09');
 perform accept_content_policy(admin_id,'2026-10-09');
 perform accept_content_policy(driver_id,'2026-10-09');
 vehicle:=(create_provider_vehicle(driver_id,'{"make":"Synthetic","model":"Activity fixture","plate":"SQL-340","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver_id,jsonb_build_object('driver_user_id',driver_id,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 select array_agg(id order by id) into places from (
  select id from place_catalog where longitude is not null and latitude is not null order by id limit 2
 ) cities;
 workspace_id:=(business_workspace_create(owner_id,jsonb_build_object('name','Tracking activity test','handle','activity-'||left(owner_id::text,12),'kind','BROKER'))->>'id')::uuid;
 foreach actor_id in array array[admin_id,staff_id] loop
  role_name:=case when actor_id=admin_id then 'ADMIN' else 'STAFF' end;
  select w.version into version from business_workspaces w where w.id=workspace_id;
  result:=business_workspace_command(owner_id,workspace_id,jsonb_build_object('action','INVITE','expectedVersion',version,
    'email','activity-'||actor_id||'@example.invalid','role',role_name,'capacity',false,'tracking',true));
  perform business_workspace_accept_invitation(actor_id,(result->>'invitationId')::uuid);
 end loop;
 pending_id:=(create_tracking_session(owner_id,jsonb_build_object('workspaceId',workspace_id,'route',jsonb_build_array(
  jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2])),
  'cargoDescription','Tracking activity fixture cargo','deliveryDate',current_date+2))->>'id')::uuid;
 -- Pending requests stay readable. Only otherwise-authorized managers should
 -- see why they cannot send a customer link. Do not tell read-only staff.
 result:=tracking_session_detail(admin_id,pending_id);
 perform pg_temp.activity_assert(result @> '{"teamLinkVerificationRequired":true,"capabilities":{"canIssueLink":false,"canRevokeLink":true}}'
  and not (tracking_session_detail(staff_id,pending_id)?'teamLinkVerificationRequired'),'ACTIVITY_PENDING_VERIFICATION');
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',staff_id,pending_id,
  admin_token,admin_code,'{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',admin_id,pending_id,
  admin_token,admin_code,jsonb_build_object('workspaceId',workspace_id,'allowLocation',false)),'TRACKING_TEAM_VERIFICATION_REQUIRED');
 perform pg_temp.activity_assert(not exists(select 1 from tracking_session_links l where l.session_id=pending_id)
  and tracking_session_detail(admin_id,pending_id)->'revision'=result->'revision','ACTIVITY_UNVERIFIED_MUTATION');
 perform pg_temp.verify_link_team(owner_id,workspace_id);
 result:=tracking_session_detail(admin_id,pending_id);
 perform pg_temp.activity_assert(not (result?'teamLinkVerificationRequired'),'ACTIVITY_VERIFIED_STILL_BLOCKED');
 perform pg_temp.activity_assert(result->'capabilities'->>'canManageRequest'='true' and result->'capabilities'->>'canIssueLink'='true','ACTIVITY_WORKSPACE_ADMIN_AUTHORITY');
 admin_link:=(issue_tracking_session_link(admin_id,pending_id,admin_token,admin_code,'{"allowLocation":false}')->>'id')::uuid;
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',staff_id,pending_id,link_digest,code_digest,
  '{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.activity_assert(open_tracking_customer_link(admin_token,admin_code,pending_id,gen_random_uuid()) is not null,'ACTIVITY_PENDING_OWNER_LINK_DENIED');
 perform pg_temp.activity_assert(tracking_customer_access(admin_id,pending_id,null,false)='{"canEnd":true,"ended":false}'::jsonb
  and tracking_customer_access(staff_id,pending_id,null,false)='{"canEnd":false,"ended":false}'::jsonb,'ACTIVITY_DELEGATE_ACCESS');
 perform pg_temp.activity_denied(format('select tracking_customer_access(%L,%L,null,true)',staff_id,pending_id),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select tracking_customer_access(%L,%L,null,true)',other_id,pending_id),'NOT_FOUND');
 update business_workspace_members m set active=false where m.workspace_id=workspace_id and m.user_id=admin_id;
 perform pg_temp.activity_assert(open_tracking_customer_link(admin_token,admin_code,pending_id,gen_random_uuid()) is null
  and read_tracking_session_link(admin_token,admin_code) is null,'ACTIVITY_REMOVED_ISSUER_LINK_READABLE');
 perform pg_temp.activity_denied(format('select record_tracking_access_open(%L,%L,null,%L)',admin_id,pending_id,denied_open),'NOT_FOUND');
 perform pg_temp.activity_denied(format('select tracking_access_activity(%L,%L,null,null)',admin_id,pending_id),'NOT_FOUND');
 perform revoke_tracking_session_link(owner_id,pending_id,admin_link);
 enterprise_workspace:=(business_workspace_create(owner_id,jsonb_build_object('name','Activity enterprise fixture',
  'handle','activity-shipper-'||left(owner_id::text,12),'kind','BROKER'))->>'id')::uuid;
 -- Keep existing enterprise access/evidence coverage without exposing retired signup.
 update business_workspaces b set kind='SHIPPER'
  where b.id=enterprise_workspace and b.handle='activity-shipper-'||left(owner_id::text,12)
   and business_workspace_permission(owner_id,b.id,'OWNER');
 if not found then raise exception 'HISTORICAL_BUSINESS_FIXTURE_NOT_RESTORED';end if;
 perform pg_temp.verify_link_team(owner_id,enterprise_workspace);

 pending_id:=(create_tracking_session(owner_id,jsonb_build_object('workspaceId',enterprise_workspace,'route',jsonb_build_array(
  jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2])),
  'cargoDescription','Tracking activity pending transition','deliveryDate',current_date+2))->>'id')::uuid;
 perform pg_temp.activity_assert(record_tracking_access_open(owner_id,pending_id,null,first_open),'ACTIVITY_PENDING_OPEN');
 insert into company_pages(provider_profile_id,published,account_name) values(driver_profile,true,'Tracking activity provider');
 perform set_provider_vehicle_publication(driver_id,vehicle,'LIVE');
 perform business_workspace_select(owner_id,enterprise_workspace);
 result:=request_account_connection(owner_id,'PROVIDER_PROFILE',driver_profile);
 perform decide_account_connection(driver_id,(result->>'id')::uuid,'ACCEPT');
 perform grant_account_capacity_access(driver_id,(result->>'id')::uuid,vehicle);
 result:=manage_tracking_request(owner_id,pending_id,'{"action":"SEARCH","query":""}');
 result:=manage_tracking_request(owner_id,pending_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,
  'driverId',driver_id,'revision',result->'revision'));
 perform accept_tracking_request(driver_id,pending_id,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 perform pg_temp.activity_assert(not record_tracking_access_open(owner_id,pending_id,null,first_open),'ACTIVITY_PENDING_TO_CONNECTED_RETRY');

 cmd:=jsonb_build_object('vehicle_id',vehicle,'origin_place_ref',places[1],'destination_place_ref',places[2],
  'cargo_summary','Tracking activity fixture shipment','expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY');
 foreach actor_id in array array[shipment,second_shipment,legacy_shipment] loop
  perform start_tracking_without_partner(driver_id,cmd||jsonb_build_object('id',actor_id,'code','LGX-'||upper(left(actor_id::text,8))));
 end loop;
 select t.id into strict session_id from tracking_sessions t where t.shipment_id=shipment;
 select t.id into strict second_session from tracking_sessions t where t.shipment_id=second_shipment;
 delete from tracking_sessions t where t.shipment_id=legacy_shipment;
 perform pg_temp.activity_assert(record_tracking_access_open(driver_id,null,legacy_shipment,first_open),'ACTIVITY_HISTORICAL_SHIPMENT_OPEN');
 perform pg_temp.activity_assert(tracking_customer_access(driver_id,null,legacy_shipment,false)='{"canEnd":false,"ended":false}'::jsonb,'ACTIVITY_LEGACY_CAN_END');
 perform pg_temp.activity_assert(not exists(select 1 from tracking_sessions t where t.shipment_id=legacy_shipment),'ACTIVITY_LEGACY_RECORD_CREATED');
 bound_session:=(link_tracking_shipment(driver_id,legacy_shipment,null)->>'id')::uuid;
 perform pg_temp.activity_assert(bound_session is not null and not record_tracking_access_open(driver_id,null,legacy_shipment,first_open)
  and not record_tracking_access_open(driver_id,bound_session,null,first_open),'ACTIVITY_SCOPE_BINDING_RETRY');
 perform pg_temp.activity_assert((select count(*)=1 from loadgistic_tracking.access_events e where e.shipment_id=legacy_shipment
  or e.session_id=bound_session),'ACTIVITY_SCOPE_BINDING_DOUBLE_COUNT');

 perform attach_tracking_partner(driver_id,shipment,'activity-'||owner_id||'@example.invalid',repeat('3',64));
 perform pg_temp.activity_denied(format('select tracking_customer_access(%L,%L,null,true)',owner_id,session_id),'TRACKING_SESSION_CHANGED');
 perform pg_temp.activity_denied(format('select tracking_customer_access(%L,%L,%L,true)',owner_id,session_id,shipment),'INVALID_TRACKING_INPUT');
 select (issue_tracking_session_link(owner_id,session_id,link_digest,code_digest,'{"allowLocation":false}')->>'id')::uuid into link_id;
 perform pg_temp.activity_assert((tracking_session_detail(driver_id,session_id)->'capabilities'->>'canIssueLink')::boolean=false
  and (tracking_session_detail(driver_id,session_id)->'capabilities'->>'canRevokeLink')::boolean=false,'ACTIVITY_DRIVER_CAN_MANAGE_LINKS');
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',driver_id,session_id,
  repeat('4',64),repeat('5',64),'{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select revoke_tracking_session_link(%L,%L,%L)',driver_id,session_id,link_id),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select record_tracking_customer_share(%L,%L,%L,%L)',driver_id,session_id,link_id,first_open),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select record_tracking_access_open(%L,%L,null,%L)',other_id,session_id,denied_open),'NOT_FOUND');
 perform pg_temp.activity_denied(format('select tracking_access_activity(%L,%L,null,null)',other_id,session_id),'NOT_FOUND');

 perform pg_temp.activity_assert(open_tracking_customer_link(link_digest,code_digest,second_session,first_open) is null
  and open_tracking_customer_link(link_digest,repeat('0',64),session_id,first_open) is null,'ACTIVITY_INVALID_GUEST_LOGGED');
 perform read_tracking_session_link(link_digest,code_digest);
 perform read_tracking_session_link(link_digest,code_digest);
 perform pg_temp.activity_assert((select count(*)=0 from loadgistic_tracking.access_events e where e.session_id=session_id),'ACTIVITY_POLL_LOGGED');
 guest:=open_tracking_customer_link(link_digest,code_digest,session_id,first_open);
 perform pg_temp.activity_assert(guest->>'sessionId'=session_id::text and guest::text!~'occurredAt|open_key|linkId|activity-', 'ACTIVITY_GUEST_PROJECTION_LEAK');
 perform open_tracking_customer_link(link_digest,code_digest,session_id,first_open);
 perform open_tracking_customer_link(link_digest,code_digest,session_id,gen_random_uuid());
 perform pg_temp.activity_assert((select count(*)=2 from loadgistic_tracking.access_events e where e.session_id=session_id and e.kind='GUEST_OPENED'),'ACTIVITY_GUEST_IDEMPOTENCY_REVISIT');
 perform pg_temp.activity_assert(record_tracking_customer_share(owner_id,session_id,link_id,first_open)
  and not record_tracking_customer_share(owner_id,session_id,link_id,first_open),'ACTIVITY_SHARE_IDEMPOTENCY');
 perform pg_temp.activity_assert(record_tracking_access_open(driver_id,null,shipment,first_open)
  and not record_tracking_access_open(driver_id,session_id,null,first_open),'ACTIVITY_DRIVER_OPEN_IDEMPOTENCY');
 perform pg_temp.activity_assert(record_tracking_access_open(owner_id,session_id,null,first_open),'ACTIVITY_OWNER_OPEN');
 perform record_tracking_access_open(driver_id,second_session,null,first_open);
 result:=tracking_access_activity(owner_id,session_id,null,null);
 later:=tracking_access_activity(driver_id,null,shipment,null);
 perform pg_temp.activity_assert(result->>'nextCursor' is null and jsonb_array_length(result->'events')=5
  and jsonb_path_exists(result,'$.events[*] ? (@.kind == "DRIVER_OPENED")') and not jsonb_path_exists(result,'$.events[*] ? (@.kind == "OWNER_OPENED")')
  and jsonb_array_length(later->'events')=5 and jsonb_path_exists(later,'$.events[*] ? (@.kind == "OWNER_OPENED")')
  and not jsonb_path_exists(later,'$.events[*] ? (@.kind == "DRIVER_OPENED")'),'ACTIVITY_OPPOSITE_SIDE_SCOPE');
 perform pg_temp.activity_assert(later::text!~'digest|email|token|open_key|actor|activity-'
  and jsonb_array_length(tracking_access_activity(driver_id,second_session,null,null)->'events')=0,'ACTIVITY_CROSS_SHIPMENT_OR_CREDENTIAL_LEAK');
 select e.id into legacy_cursor from loadgistic_tracking.access_events e where e.shipment_id=second_shipment;
 perform pg_temp.activity_denied(format('select tracking_access_activity(%L,%L,null,%L)',owner_id,session_id,legacy_cursor),'INVALID_TRACKING_INPUT');

 -- Verify stable cursor ordering even when events share the published timestamp.
 insert into loadgistic_tracking.access_events(session_id,kind,open_key,occurred_at)
 select session_id,'DRIVER_OPENED',extensions.digest('activity-page-'||i::text,'sha256'),statement_timestamp()
 from generate_series(1,101) i;
 result:=tracking_access_activity(owner_id,session_id,null,null);
 event_cursor:=(result->>'nextCursor')::uuid;
 later:=tracking_access_activity(owner_id,session_id,null,event_cursor);
 perform pg_temp.activity_assert(jsonb_array_length(result->'events')=100 and event_cursor is not null and
  jsonb_array_length(later->'events')=6 and later->>'nextCursor' is null and not exists(
   select 1 from jsonb_array_elements(result->'events') a join jsonb_array_elements(later->'events') b on a->>'id'=b->>'id'
  ),'ACTIVITY_CURSOR_PAGE_GAP');

 select p.guest_expires_at into expiry_stamp from provider_shipments p where p.id=shipment;
 update provider_shipments p set guest_expires_at=clock_timestamp()-interval '1 second' where p.id=shipment;
 perform pg_temp.activity_assert(open_tracking_customer_link(link_digest,code_digest,session_id,gen_random_uuid()) is null,'ACTIVITY_SHIPMENT_GUEST_EXPIRED');
 update provider_shipments p set guest_expires_at=expiry_stamp where p.id=shipment;
 perform pg_temp.activity_assert(read_tracking_session_link(link_digest,code_digest) is null,'ACTIVITY_EXPIRED_LINK_REACTIVATED');
 link_digest:=repeat('d',64);code_digest:=repeat('e',64);
 link_id:=(issue_tracking_session_link(owner_id,session_id,link_digest,code_digest,'{"allowLocation":false}')->>'id')::uuid;
 update shipment_party_grants g set revoked_at=clock_timestamp() where g.shipment_id=shipment and g.party_role='SHIPPER';
 perform pg_temp.activity_assert(open_tracking_customer_link(link_digest,code_digest,session_id,gen_random_uuid()) is null,'ACTIVITY_REVOKED_OWNER_GRANT');
 perform pg_temp.activity_denied(format('select record_tracking_access_open(%L,%L,null,%L)',owner_id,session_id,denied_open),'NOT_FOUND');
 update shipment_party_grants g set revoked_at=null where g.shipment_id=shipment and g.party_role='SHIPPER';
 perform revoke_tracking_session_link(owner_id,session_id,link_id);
 perform pg_temp.activity_assert(open_tracking_customer_link(link_digest,code_digest,session_id,gen_random_uuid()) is null,'ACTIVITY_REVOKED_LINK_OPEN');
 -- Model a link issued by the old provider-allowed policy before cutover.
 insert into tracking_session_links(session_id,link_digest,code_digest,allow_location,created_by,expires_at)
 values(session_id,repeat('4',64),repeat('5',64),false,driver_id,clock_timestamp()+interval '1 day');
 perform pg_temp.activity_assert(read_tracking_session_link(repeat('4',64),repeat('5',64)) is null and
  open_tracking_customer_link(repeat('4',64),repeat('5',64),session_id,gen_random_uuid()) is null,
  'ACTIVITY_OLD_PROVIDER_LINK_RETAINED_GUEST_AUTHORITY');

 -- Newer revoked links must never push an older live link out of the owner's bounded panel.
 old_active_link:=(issue_tracking_session_link(owner_id,session_id,repeat('a',64),repeat('b',64),
  '{"allowLocation":false}')->>'id')::uuid;
 update tracking_session_links l set created_at=l.created_at-interval '6 days' where l.id=old_active_link;
 insert into tracking_session_links(session_id,link_digest,code_digest,allow_location,created_by,expires_at,revoked_at)
 select session_id,encode(extensions.digest('revoked-link-340-'||i,'sha256'),'hex'),
  encode(extensions.digest('revoked-code-340-'||i,'sha256'),'hex'),false,owner_id,
  clock_timestamp()+interval '1 day',clock_timestamp() from generate_series(1,101) i;
 result:=tracking_session_detail(owner_id,session_id);
 perform pg_temp.activity_assert(jsonb_array_length(result->'links')=100 and exists(
  select 1 from jsonb_array_elements(result->'links') with ordinality l(entry,position)
  where l.entry->>'id'=old_active_link::text and l.position<=2),'ACTIVITY_ACTIVE_LINK_HIDDEN');
 perform revoke_tracking_session_link(owner_id,session_id,old_active_link);
 perform pg_temp.activity_assert(read_tracking_session_link(repeat('a',64),repeat('b',64)) is null,'ACTIVITY_OLD_LIVE_LINK_REVOCATION');

 -- Stale issuer credentials alone cannot enable a permanent customer cutoff.
 perform pg_temp.activity_assert(tracking_customer_access(owner_id,session_id,null,false)='{"canEnd":false,"ended":false}'::jsonb,'ACTIVITY_INVALID_ISSUER_CAN_END');
 perform issue_tracking_session_link(owner_id,session_id,repeat('a',63)||'1',repeat('b',63)||'1','{"allowLocation":false}');
 perform issue_tracking_session_link(owner_id,session_id,repeat('a',63)||'2',repeat('b',63)||'2','{"allowLocation":false}');
 perform issue_tracking_session_link(owner_id,pending_id,repeat('a',63)||'3',repeat('b',63)||'3','{"allowLocation":false}');
 perform pg_temp.activity_assert(tracking_customer_access(driver_id,null,shipment,false)='{"canEnd":true,"ended":false}'::jsonb
  and tracking_customer_access(owner_id,null,shipment,false)='{"canEnd":true,"ended":false}'::jsonb,'ACTIVITY_OWNER_AND_SOLO_MANAGER');
 perform pg_temp.activity_assert(tracking_customer_access(owner_id,session_id,null,true)='{"canEnd":false,"ended":true}'::jsonb,'ACTIVITY_OWNER_END');
 perform pg_temp.activity_assert(read_tracking_session_link(repeat('a',63)||'1',repeat('b',63)||'1') is null
  and open_tracking_customer_link(repeat('a',63)||'2',repeat('b',63)||'2',session_id,gen_random_uuid()) is null
  and read_tracking_session_link(repeat('a',63)||'3',repeat('b',63)||'3') is not null,'ACTIVITY_CUTOFF_WRONG_SHIPMENT');
 perform pg_temp.activity_assert(tracking_customer_access(driver_id,null,shipment,true)='{"canEnd":false,"ended":true}'::jsonb
  and (select s.customer_access_ended_by=owner_id from tracking_sessions s where s.id=session_id)
  and tracking_session_detail(owner_id,session_id)->'capabilities'->>'canIssueLink'='false','ACTIVITY_IDEMPOTENT_END');
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',owner_id,session_id,
  repeat('a',63)||'4',repeat('b',63)||'4','{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.activity_denied(format('select record_tracking_customer_share(%L,%L,%L,%L)',owner_id,session_id,link_id,gen_random_uuid()),'FORBIDDEN');
 perform pg_temp.activity_assert(tracking_customer_access(driver_id,pending_id,null,true)='{"canEnd":false,"ended":true}'::jsonb
  and (select s.state='CONNECTED' from tracking_sessions s where s.id=pending_id),'ACTIVITY_SOLO_MANAGER_END');
 perform pg_temp.activity_assert(not has_function_privilege('anon','tracking_customer_access(uuid,uuid,uuid,boolean)','EXECUTE')
  and not has_function_privilege('authenticated','tracking_customer_access(uuid,uuid,uuid,boolean)','EXECUTE')
  and has_function_privilege('service_role','tracking_customer_access(uuid,uuid,uuid,boolean)','EXECUTE'),'ACTIVITY_END_PUBLIC_GRANT');

 -- The history view and bounded scheduled cleanup use the same retention rule.
 insert into loadgistic_tracking.access_events(session_id,kind,open_key,occurred_at)
 values(session_id,'DRIVER_OPENED',extensions.digest('expired-activity-340','sha256'),statement_timestamp()-interval '91 days');
 perform loadgistic_tracking.purge_access_events(100);
 perform pg_temp.activity_assert(not exists(select 1 from loadgistic_tracking.access_events e where e.open_key=extensions.digest('expired-activity-340','sha256')),'ACTIVITY_RETENTION_PURGE');
 perform pg_temp.activity_assert(not has_schema_privilege('service_role','loadgistic_tracking','USAGE')
  and not has_table_privilege('service_role','loadgistic_tracking.access_events','SELECT,INSERT,UPDATE,DELETE')
  and not has_function_privilege('anon','open_tracking_customer_link(text,text,uuid,uuid)','EXECUTE')
  and not has_function_privilege('authenticated','tracking_access_activity(uuid,uuid,uuid,uuid)','EXECUTE')
  and has_function_privilege('service_role','tracking_access_activity(uuid,uuid,uuid,uuid)','EXECUTE'),'ACTIVITY_RPC_GRANTS');
 raise notice 'PASS link ownership, live-link priority, open retries, cursor, expiry and retention';
end $test$;

do $fleet$
declare manager uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();customer uuid:=gen_random_uuid();actor uuid;
 org uuid:=gen_random_uuid();job uuid:=gen_random_uuid();vehicle uuid;sid uuid;places text[];result jsonb;access jsonb;
begin
 foreach actor in array array[manager,employee,customer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,'fleet-activity-'||actor||'@example.invalid',now(),now());
  update profiles set role=(case actor when manager then 'TRANSPORTER' when employee then 'DRIVER' else 'SHIPPER' end)::user_role,
   active=true where id=actor;
  perform accept_content_policy(actor,'2026-10-09');
 end loop;
 perform pg_temp.verify_link_team(customer,(business_workspace_create(customer,jsonb_build_object(
  'name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)))->>'id')::uuid);
 insert into organizations(id,name,handle,type) values(org,'Tracking activity fleet','activity-fleet-'||manager,'TRANSPORT_COMPANY');
 insert into organization_members(user_id,organization_id,membership_role) values(manager,org,'OWNER'),(employee,org,'DRIVER');
 insert into drivers(user_id,organization_id,name,active) values(employee,org,'Activity company driver',true);
 vehicle:=(create_provider_vehicle(manager,'{"make":"Synthetic","model":"Activity fleet vehicle","plate":"FLEET-340","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 access:=jsonb_build_object('driver_user_id',employee,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true);
 perform update_fleet_driver_access(manager,access);
 select array_agg(id order by id) into places from (select id from place_catalog where latitude is not null order by id limit 2) cities;
 perform start_tracking_without_partner(manager,jsonb_build_object('id',job,'code','LGX-'||upper(left(job::text,8)),
  'vehicle_id',vehicle,'origin_place_ref',places[1],'destination_place_ref',places[2],'cargo_summary','Activity fleet shipment',
  'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY'));
 select s.id into strict sid from tracking_sessions s where s.shipment_id=job;
 perform attach_tracking_partner(manager,job,'fleet-activity-'||customer||'@example.invalid',repeat('1',64));
 perform pg_temp.activity_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',manager,sid,
  repeat('2',64),repeat('3',64),'{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.activity_assert(record_tracking_access_open(manager,null,job,gen_random_uuid()),'ACTIVITY_FLEET_OWNER_OPEN');
 perform pg_temp.activity_assert(record_tracking_access_open(employee,null,job,gen_random_uuid()),'ACTIVITY_ASSIGNED_EMPLOYEE_OPEN');
 result:=tracking_access_activity(customer,sid,null,null);
 perform pg_temp.activity_assert(jsonb_array_length(result->'events')=2 and
  jsonb_path_exists(result,'$.events[*] ? (@.kind == "PROVIDER_OPENED")') and
  jsonb_path_exists(result,'$.events[*] ? (@.kind == "DRIVER_OPENED")'),'ACTIVITY_FLEET_ROLE_ATTRIBUTION');
 perform issue_tracking_session_link(customer,sid,repeat('2',64),repeat('3',64),'{"allowLocation":false}');
 perform pg_temp.activity_assert(tracking_customer_access(employee,null,job,false)='{"canEnd":false,"ended":false}'::jsonb
  and tracking_customer_access(manager,null,job,false)='{"canEnd":true,"ended":false}'::jsonb,'ACTIVITY_MANAGER_ONLY');
 perform pg_temp.activity_denied(format('select tracking_customer_access(%L,%L,null,true)',employee,sid),'FORBIDDEN');
 perform pg_temp.activity_assert(tracking_customer_access(manager,null,job,true)='{"canEnd":false,"ended":true}'::jsonb,'ACTIVITY_FLEET_END');
 perform pg_temp.activity_assert(read_tracking_session_link(repeat('2',64),repeat('3',64)) is null
  and tracking_session_detail(employee,sid)->>'state'='CONNECTED'
  and tracking_session_detail(customer,sid)->'capabilities'->>'canManageTeam'='true','ACTIVITY_FLEET_END_REMOVED_TEAM');
 perform update_fleet_driver_access(manager,access||'{"can_manage_tracking":false}'::jsonb);
 perform pg_temp.activity_denied(format('select tracking_access_activity(%L,%L,null,null)',employee,sid),'NOT_FOUND');
 perform pg_temp.activity_denied(format('select record_tracking_access_open(%L,%L,null,%L)',employee,sid,gen_random_uuid()),'NOT_FOUND');
 perform pg_temp.activity_assert(record_tracking_access_open(customer,sid,null,gen_random_uuid()),'ACTIVITY_FLEET_OWNER_OPENS');
 perform pg_temp.activity_assert(jsonb_path_exists(tracking_access_activity(manager,null,job,null),'$.events[*] ? (@.kind == "OWNER_OPENED")'),
  'ACTIVITY_FLEET_SEES_SHIPMENT_OWNER');
 raise notice 'PASS distinct fleet owner and company driver opens, and revoked driver access';
end $fleet$;
rollback;
