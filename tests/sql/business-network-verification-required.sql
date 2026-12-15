-- Required business evidence uses the existing owner-bound private records.
-- All identities, documents, reviews, Tracking and Support fixtures roll back.
begin;
set local statement_timeout='45s';
set local search_path=public,extensions,pg_temp;
create function pg_temp.require344(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;
create function pg_temp.denied344(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'EXPECTED_DENIAL:%',expected;
end $$;
create function pg_temp.document344(workspace uuid,kind text) returns jsonb language sql as $$
 select jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,'verification_type',kind,
  'document_name','Synthetic '||kind,'storage_path','supabase://verification/verification/policy344-'||workspace||'-'||kind||'.pdf',
  'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)
$$;
do $test$
declare administrator uuid:=gen_random_uuid();provider_actor uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();
 owner_actor uuid;next_owner uuid;workspace uuid;vehicle uuid;second_vehicle uuid;actor uuid;kind text;document_type text;
 request_id uuid;requests uuid[];position integer;value jsonb;revision bigint;invitation uuid;session_id uuid;pending_session uuid;shipment uuid;case_id uuid;connection uuid;grant_id uuid;
 city_refs text[];id_context uuid;
begin
 foreach actor in array array[administrator,provider_actor] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
  values(actor,'business-policy344-'||actor||'@example.invalid',now(),now(),'{}','{}');
 end loop;
 update profiles set role='ADMIN',active=true where id=administrator;
 update profiles set role='DRIVER',active=true,drives_truck=true,first_name='Synthetic',full_name='Synthetic provider' where id=provider_actor;
 insert into provider_profiles(id,user_id,business_name,handle) values(provider,provider_actor,'Optional provider evidence','optional344-'||left(provider::text,12));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Optional provider evidence');
 perform accept_content_policy(provider_actor,'2026-10-09');
 vehicle:=(create_provider_vehicle(provider_actor,'{"make":"Synthetic","model":"First van","plate":"POLICY344-A","cargo_configuration":"Cargo van","use_basis":"OWNED"}')->>'id')::uuid;
 second_vehicle:=(create_provider_vehicle(provider_actor,'{"make":"Synthetic","model":"Second van","plate":"POLICY344-B","cargo_configuration":"Cargo van","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(provider_actor,jsonb_build_object('driver_user_id',provider_actor,'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
 perform set_provider_vehicle_publication(provider_actor,vehicle,'LIVE');
 perform pg_temp.require344(not exists(select 1 from verification_requests where submitted_by=provider_actor),'PROVIDER_OPTIONAL_EVIDENCE_BECAME_REQUIRED');
 perform set_provider_vehicle_publication(provider_actor,second_vehicle,'LIVE');
 perform pg_temp.require344(provider_vehicle_discovery_allows(vehicle) and not provider_vehicle_discovery_allows(second_vehicle),
  'SELF_MANAGED_PRIMARY_OR_ADDITIONAL_VEHICLE_PROOF_POLICY');
 select array_agg(city.id order by wanted.position) into city_refs from(values('addis ababa',1),('adama',2))wanted(name,position)
 cross join lateral(select id from place_catalog where normalized_name=wanted.name and latitude is not null and longitude is not null order by id limit 1)city;
 foreach kind in array array['BROKER','SHIPPER'] loop
  owner_actor:=gen_random_uuid();next_owner:=gen_random_uuid();requests:='{}';
  foreach actor in array array[owner_actor,next_owner] loop
   insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,'business-policy344-'||actor||'@example.invalid',now(),now(),'{}','{}');
   update profiles set role='SHIPPER',active=true,first_name='Owner',last_name='Private family name',full_name='Owner Private family name' where id=actor;
   perform accept_content_policy(actor,'2026-10-09');
  end loop;
  workspace:=(business_workspace_create(owner_actor,jsonb_build_object('name','Synthetic '||kind,'handle','policy344-'||left(owner_actor::text,12),'kind','BROKER','cityPlaceRef',city_refs[1]))->>'id')::uuid;
  if kind='SHIPPER' then
   -- Historical enterprise evidence must remain tested after its signup is retired.
   -- This exact rollback-only fixture changes kind before any document snapshots.
   update business_workspaces b set kind='SHIPPER'
    where b.id=workspace and b.handle='policy344-'||left(owner_actor::text,12)
     and business_workspace_permission(owner_actor,b.id,'OWNER');
   if not found then raise exception 'HISTORICAL_BUSINESS_FIXTURE_NOT_RESTORED';end if;
  end if;
  perform pg_temp.require344(business_workspace_permission(owner_actor,workspace,'ACCESS') and business_workspace_permission(owner_actor,workspace,'TRACKING')
   and not business_workspace_permission(owner_actor,workspace,'CAPACITY'),'UNVERIFIED_'||kind||'_ACTIVATED');
  perform pg_temp.require344(directory_account_summary('BUSINESS',workspace) is not null,'SIGNUP_OR_DIRECTORY_HIDDEN');
  perform pg_temp.require344(not business_network_active(gen_random_uuid()) and not business_network_active(null),'MISSING_WORKSPACE_ELIGIBLE');
  update profiles set first_name=null where id=owner_actor;
  perform pg_temp.denied344(format('select submit_managed_verification(%L,%L::jsonb)',owner_actor,pg_temp.document344(workspace,'IDENTITY')),'BUSINESS_MANAGER_NAME_REQUIRED');
  update profiles set first_name='Owner' where id=owner_actor;
  foreach document_type in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
   request_id:=submit_managed_verification(owner_actor,pg_temp.document344(workspace,document_type));requests:=array_append(requests,request_id);
   perform pg_temp.require344(not business_network_active(workspace),'PENDING_DOCUMENT_ACTIVATED_'||kind);
   perform review_managed_verification(administrator,request_id,'APPROVED','Synthetic reviewed evidence under the required business policy.');
   if document_type<>'BUSINESS_ADDRESS' then perform pg_temp.require344(not business_network_active(workspace),'PARTIAL_DOCUMENTS_ACTIVATED_'||kind);end if;
  end loop;
  perform pg_temp.require344(business_network_active(workspace) and business_workspace_permission(owner_actor,workspace,'CAPACITY'),'ALL_CURRENT_DOCUMENTS_FAILED_'||kind);
  select c.manager_user_id into strict id_context from business_verification_contexts c where c.request_id=requests[1];
  perform pg_temp.require344(id_context=owner_actor and business_directory_manager(workspace)=owner_actor,'IDENTITY_IS_NOT_CURRENT_OWNER');
  for position in 1..3 loop
   foreach document_type in array array['PENDING','MORE_INFO','REJECTED'] loop
    update verification_requests set status=document_type::verification_status where id=requests[position];
    perform pg_temp.require344(not business_network_active(workspace),'NON_APPROVED_'||position||'_ACTIVATED_'||kind);
   end loop;
   update verification_requests set status='APPROVED',expires_on=current_date-1 where id=requests[position];
   perform pg_temp.require344(not business_network_active(workspace),'EXPIRED_'||position||'_ACTIVATED_'||kind);
   update verification_requests set expires_on=current_date+30 where id=requests[position];
   perform pg_temp.require344(business_network_active(workspace),'RESTORED_CURRENT_DOCUMENT_FAILED');
  end loop;
  -- Current name/address and owner identity are checked, not only old approval status.
  select version into revision from business_workspaces where id=workspace;
  perform business_workspace_command(owner_actor,workspace,jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',revision,'name','Renamed '||kind));
  perform pg_temp.require344(not business_network_active(workspace),'STALE_BUSINESS_NAME_ACTIVATED');
  select version into revision from business_workspaces where id=workspace;
  perform business_workspace_command(owner_actor,workspace,jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',revision,'name','Synthetic '||kind));
  update profiles set last_name='Changed private family name' where id=owner_actor;
  perform pg_temp.require344(not business_network_active(workspace),'STALE_OWNER_IDENTITY_ACTIVATED');
  update profiles set last_name='Private family name' where id=owner_actor;
  select version into revision from business_workspaces where id=workspace;
  perform business_workspace_command(owner_actor,workspace,jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',revision,'name','Synthetic '||kind,'cityPlaceRef',city_refs[2]));
  perform pg_temp.require344(not business_network_active(workspace),'STALE_LOCATION_ACTIVATED');
  select version into revision from business_workspaces where id=workspace;
  perform business_workspace_command(owner_actor,workspace,jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',revision,'name','Synthetic '||kind,'cityPlaceRef',city_refs[1]));
  perform pg_temp.require344(business_network_active(workspace),'EXACT_RESTORED_DETAILS_FAILED');
  connection:=(request_account_connection(owner_actor,'PROVIDER_PROFILE',provider)->>'id')::uuid;
  perform decide_account_connection(provider_actor,connection,'ACCEPT');
  grant_id:=(grant_account_capacity_access(provider_actor,connection,vehicle)->>'id')::uuid;
  value:=create_tracking_session(owner_actor,jsonb_build_object('workspaceId',workspace,'route',jsonb_build_array(jsonb_build_object('placeRef',city_refs[1]),jsonb_build_object('placeRef',city_refs[2])),
   'cargoDescription','Synthetic existing agreed shipment','deliveryDate',current_date+2));session_id:=(value->>'id')::uuid;
  value:=manage_tracking_request(owner_actor,session_id,'{"action":"SEARCH","query":""}');
  value:=manage_tracking_request(owner_actor,session_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',provider_actor,'revision',value->'revision'));
  value:=accept_tracking_request(provider_actor,session_id,(value->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');shipment:=(value->>'shipmentId')::uuid;
  pending_session:=(create_tracking_session(owner_actor,jsonb_build_object('workspaceId',workspace,'route',jsonb_build_array(jsonb_build_object('placeRef',city_refs[1]),jsonb_build_object('placeRef',city_refs[2])),
   'cargoDescription','Synthetic unassigned future shipment','deliveryDate',current_date+3))->>'id')::uuid;
  update verification_requests set expires_on=current_date-1 where id=requests[1];
  perform pg_temp.require344(not business_network_active(workspace) and (tracking_session_detail(owner_actor,session_id)->'shipment'->>'id')::uuid=shipment,'EXISTING_AGREED_TRACKING_LOCKED');
  perform pg_temp.require344(workspace_account_connection_page(owner_actor,workspace,1,1,false)->>'total'='1','EXISTING_PARTNER_HISTORY_LOCKED');
  perform pg_temp.denied344(format('select request_account_connection(%L,''PROVIDER_PROFILE'',%L)',owner_actor,provider),'DIRECTORY_FORBIDDEN');
  perform pg_temp.denied344(format('select manage_partner_invite(%L,%L,1,''{"action":"LIST"}'')',owner_actor,workspace),'PARTNER_INVITE_ACCOUNT_REQUIRED');
  perform pg_temp.denied344(format('select manage_tracking_request(%L,%L,''{"action":"SEARCH","query":""}'')',owner_actor,pending_session),'BUSINESS_FORBIDDEN');
  perform revoke_account_capacity_access(provider_actor,grant_id,1);
  perform decide_account_connection(owner_actor,connection,'REVOKE');
  perform pg_temp.require344((select status='REVOKED' from account_connections where id=connection)
   and(select revoked_at is not null from account_capacity_grants where id=grant_id),'LAPSED_DOCUMENTS_PREVENTED_DISCONNECT_OR_REVOKE');
  update verification_requests set expires_on=current_date+30 where id=requests[1];
  connection:=(request_account_connection(owner_actor,'PROVIDER_PROFILE',provider)->>'id')::uuid;
  update verification_requests set expires_on=current_date-1 where id=requests[1];
  perform decide_account_connection(provider_actor,connection,'DECLINE');
  perform pg_temp.require344((select status='DECLINED' from account_connections where id=connection),'LAPSED_DOCUMENTS_PREVENTED_DECLINE');
  case_id:=create_managed_tracking_support_conversation(owner_actor,'{"category":"LOAD_TRACKING","body":"Help with an agreed shipment while renewing business evidence."}',session_id,null);
  perform pg_temp.require344(managed_support_thread(owner_actor,case_id,null,50)->'trackingContext'->>'reference'=tracking_session_detail(owner_actor,session_id)->>'reference','EXISTING_SUPPORT_LOCKED');
  update verification_requests set expires_on=current_date+30 where id=requests[1];
  -- Normal ownership transfer changes the identity subject without exposing the old owner's proof.
  select version into revision from business_workspaces where id=workspace;
  invitation:=(business_workspace_command(owner_actor,workspace,jsonb_build_object('action','INVITE','expectedVersion',revision,'email','business-policy344-'||next_owner||'@example.invalid','role','ADMIN','capacity',true,'tracking',true))->>'invitationId')::uuid;
  perform business_workspace_accept_invitation(next_owner,invitation);
  perform pg_temp.denied344(format('select submit_managed_verification(%L,%L::jsonb)',next_owner,pg_temp.document344(workspace,'IDENTITY')),'FORBIDDEN');
  select version into revision from business_workspaces where id=workspace;
  perform business_workspace_command(owner_actor,workspace,jsonb_build_object('action','TRANSFER_OWNERSHIP','expectedVersion',revision,'userId',next_owner));
  perform pg_temp.require344(business_directory_manager(workspace)=next_owner and not business_network_active(workspace),'OLD_OWNER_ID_ACTIVATED_NEW_OWNER');
  perform pg_temp.require344(not exists(select 1 from jsonb_array_elements(business_verification_center(next_owner,workspace)->'requests')r where r->>'id'=requests[1]::text),'OLD_OWNER_PRIVATE_ID_EXPOSED');
  request_id:=submit_managed_verification(next_owner,pg_temp.document344(workspace,'IDENTITY'));
  perform review_managed_verification(administrator,request_id,'APPROVED','Synthetic new-owner identity proof.');
  perform pg_temp.require344(business_network_active(workspace),'NEW_OWNER_REVIEW_DID_NOT_REACTIVATE');
  perform pg_temp.require344(directory_account_summary('BUSINESS',workspace)::text not like '%Private family name%' and directory_account_summary('BUSINESS',workspace)::text !~ 'storage_path|identity_digest|manager_user_id','PRIVATE_DOCUMENT_OR_NAME_PROJECTED');
 end loop;
 perform pg_temp.require344(not has_function_privilege('anon','public.business_network_active(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.business_network_active(uuid)','EXECUTE')
  and not has_function_privilege('service_role','public.business_network_active(uuid)','EXECUTE'),'INTERNAL_PREDICATE_GRANTS_CHANGED');
 raise notice 'PASS344: both business kinds require all three owner-bound current approved documents; partial/nonapproved/expired/stale/transfer denied; signup, directory, agreed Tracking and Support preserved; transporter optional evidence and extra-Live authority safeguard unchanged; private proof/owner family name not projected.';
end $test$;
rollback;
