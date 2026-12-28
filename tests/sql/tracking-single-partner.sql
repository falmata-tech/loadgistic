begin;
set local search_path=public,extensions,pg_temp;
do $test$
declare provider uuid:=gen_random_uuid(); partner uuid:=gen_random_uuid(); other_account uuid:=gen_random_uuid();
 shipment uuid:=gen_random_uuid(); provider_profile uuid:=gen_random_uuid(); uid uuid; truck uuid; cities text[]; sid uuid; cmd jsonb;
 partner_address text:='partner-'||partner||'@example.invalid'; authority jsonb; link jsonb; guest jsonb;
begin
 foreach uid in array array[provider,partner,other_account] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
  values(uid,'partner-'||uid||'@example.invalid',clock_timestamp(),clock_timestamp(),'{}');
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=provider;
 update profiles set role='SHIPPER',active=true where id in(partner,other_account);
 perform public.business_workspace_create(partner,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(partner::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle) values(provider_profile,provider,'Single partner fixture','partner-'||provider);
 perform accept_content_policy(provider,'2026-10-09');perform accept_content_policy(partner,'2026-10-09');
 truck:=(create_provider_vehicle(provider,'{"make":"Synthetic","model":"Partner","plate":"SQL-230","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(provider,jsonb_build_object('driver_user_id',provider,'vehicle_id',truck,'can_manage_tracking',true,'can_manage_capacity',true));
 select array_agg(id order by id) into cities from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 3)c;
 cmd:=jsonb_build_object('id',shipment,'code','LGX-'||upper(left(shipment::text,8)),'vehicle_id',truck,'origin_place_ref',cities[1],
 'passing_place_ref',cities[2],'destination_place_ref',cities[3],'cargo_summary','Partner order test','expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY');
 perform start_tracking_without_partner(provider,cmd);
 select id into strict sid from tracking_sessions where shipment_id=shipment and awaiting_partner and owner_user_id is null;
 if (provider_tracking_detail(provider,shipment::text)->>'can_add_partner')::boolean is distinct from true
 or exists(select 1 from provider_tracking_recipients where shipment_id=shipment) then raise exception 'UNPARTNERED_START';end if;
 begin perform attach_tracking_partner(other_account,shipment,partner_address,repeat('a',64));raise exception 'FOREIGN_ATTACH_ALLOWED';
 exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
 begin perform attach_tracking_partner(provider,shipment,'unknown@example.invalid',repeat('a',64));raise exception 'UNKNOWN_ATTACH_ALLOWED';
 exception when raise_exception then if sqlerrm<>'TRACKING_REGISTERED_OWNER_REQUIRED' then raise;end if;end;
 foreach uid in array array[other_account,provider] loop
  begin perform attach_tracking_partner(provider,shipment,'partner-'||uid||'@example.invalid',repeat('a',64));raise exception 'PERSONAL_ATTACH_ALLOWED';
  exception when raise_exception then if sqlerrm<>'TRACKING_REGISTERED_OWNER_REQUIRED' then raise;end if;end;
  begin perform create_provider_tracking_with_recipients(provider,cmd||jsonb_build_object('customer_email','partner-'||uid||'@example.invalid'));
   raise exception 'PERSONAL_CREATE_ALLOWED';
  exception when raise_exception then if sqlerrm<>'TRACKING_REGISTERED_OWNER_REQUIRED' then raise;end if;end;
 end loop;
 perform attach_tracking_partner(provider,shipment,partner_address,repeat('a',64));
 if (select owner_user_id from tracking_sessions where id=sid) is distinct from partner or
 (select count(*) from provider_tracking_recipients where shipment_id=shipment and recipient_role='OWNER')<>1 or
 (provider_tracking_detail(provider,shipment::text)->>'can_add_partner')::boolean is distinct from false or
 (tracking_session_workspace(partner,null)->>'total')::int<>1 then raise exception 'PARTNER_BINDING';end if;
 begin perform attach_tracking_partner(provider,shipment,'partner-'||other_account||'@example.invalid',repeat('b',64));raise exception 'SECOND_PARTNER_ALLOWED';
 exception when raise_exception then if sqlerrm<>'TRACKING_SESSION_CHANGED' then raise;end if;end;
 authority:=tracking_session_detail(partner,sid)->'capabilities';
 if authority->'canIssueLink' is distinct from 'true'::jsonb then raise exception 'PARTNER_LINK_AUTHORITY';end if;
 link:=issue_tracking_session_link(partner,sid,repeat('b',64),repeat('c',64),'{"allowLocation":false}');
 guest:=read_tracking_session_link(repeat('b',64),repeat('c',64));
 if guest->>'sessionId' is distinct from sid::text or guest?'capabilities' or guest?'owner_user_id' or guest::text like '%'||partner_address||'%' then raise exception 'GUEST_SCOPE';end if;
 update provider_shipments set operational_status='CANCELLED' where id=shipment;
 if read_tracking_session_link(repeat('b',64),repeat('c',64)) is not null
  or tracking_customer_access(partner,sid,null,false) is distinct from '{"ended":true,"canEnd":false}'::jsonb
 then raise exception 'CANCELLED_CUSTOMER_LINK_READABLE';end if;
 -- Correcting a status must never restore a previously distributed credential.
 update provider_shipments set operational_status='CREATED' where id=shipment;
 if read_tracking_session_link(repeat('b',64),repeat('c',64)) is not null
 then raise exception 'REOPENED_SHIPMENT_RESTORED_OLD_LINK';end if;
 if has_function_privilege('service_role','loadgistic_tracking.attach_tracking_partner(uuid,uuid,text,text)','EXECUTE') or
 has_function_privilege('service_role','loadgistic_tracking.create_provider_tracking_with_recipients(uuid,jsonb)','EXECUTE') or
 has_function_privilege('authenticated','resolve_tracking_logistics_partner(uuid,text)','EXECUTE') or
 has_function_privilege('authenticated','attach_tracking_partner(uuid,uuid,text,text,text,uuid)','EXECUTE') or
 has_function_privilege('anon','start_tracking_without_partner(uuid,jsonb)','EXECUTE') then raise exception 'PARTNER_RPC_GRANT';end if;
end $test$;

-- A customer without an account receives only a link and a separate code.
-- A registered partner claim must retire every transporter-issued link.
create function pg_temp.direct_link_denied(actor uuid,sid uuid)
returns void language plpgsql as $$
begin
 perform issue_tracking_session_link(actor,sid,repeat('e',64),repeat('f',64),'{"allowLocation":false}');
 raise exception 'UNAUTHORIZED_DIRECT_LINK';
exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise; end if;
end $$;

do $direct$
declare fleet boolean; manager uuid; employee uuid; customer uuid; actor uuid; account uuid;
 job uuid; vehicle uuid; sid uuid; places text[]; reviewer uuid; kind text; doc uuid; fact uuid; binding jsonb;
 requirements jsonb; link jsonb; guest jsonb; token text; code text; template jsonb;
 scenario integer; i integer; extra uuid; source_doc uuid;
 member_id uuid; team uuid; second_team uuid; destination text; employee_email text; other_job uuid;
 driver_access jsonb; delivery jsonb; before_revision bigint;
 historic_token text;
 today date:=(statement_timestamp() at time zone 'Africa/Addis_Ababa')::date;
begin
 select id into strict reviewer from profiles where active and role='ADMIN' order by id limit 1;
 select array_agg(id order by id) into places from (select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
 for scenario in 1..4 loop
  fleet:=scenario>2;
  manager:=gen_random_uuid();employee:=gen_random_uuid();customer:=gen_random_uuid();account:=gen_random_uuid();job:=gen_random_uuid();
  foreach actor in array array[manager,employee,customer] loop
   insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
    values(actor,'direct-'||actor||'@example.invalid',now(),now(),'{}');
   update profiles set active=true,drives_truck=(actor=manager and not fleet),
    role=(case when actor=customer then 'SHIPPER' when actor=manager and fleet then 'TRANSPORTER' else 'DRIVER' end)::user_role
    where id=actor;
   perform accept_content_policy(actor,'2026-10-09');
  end loop;
  perform public.business_workspace_create(customer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)));
  if fleet then
   insert into organizations(id,name,handle,type) values(account,'Direct fleet','direct-'||manager,'TRANSPORT_COMPANY');
   insert into organization_members(user_id,organization_id,membership_role) values(manager,account,'OWNER'),(employee,account,'DRIVER');
   insert into drivers(user_id,organization_id,name,active) values(employee,account,'Direct driver',true);
  else
   insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
    values(account,manager,'Direct provider','direct-'||manager,case when scenario=1 then 'SELF_MANAGED_DRIVER' else 'OWNER_OPERATOR' end);
  end if;
  vehicle:=(create_provider_vehicle(manager,jsonb_build_object('make','Synthetic','model','Direct','plate','DIRECT-393-'||scenario,
   'cargo_configuration','Mini Box Truck','use_basis',case when fleet then 'PERMISSION' else 'OWNED' end))->>'id')::uuid;
  perform update_fleet_driver_access(manager,jsonb_build_object('driver_user_id',case when fleet then employee else manager end,
   'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
  perform start_tracking_without_partner(manager,jsonb_build_object('id',job,'code','LGX-'||upper(left(job::text,8)),
   'vehicle_id',vehicle,'origin_place_ref',places[1],'destination_place_ref',places[2],'cargo_summary','Direct shipment',
   'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY'));
  select id into strict sid from tracking_sessions where shipment_id=job and awaiting_partner and owner_user_id is null;
  if link_tracking_shipment(manager,job,null)->>'id' is distinct from sid::text then raise exception 'DIRECT_RESOLVE_SESSION';end if;
  requirements:=tracking_session_detail(manager,sid)->'directLinkRequirements';
  if fleet and requirements is distinct from '["NATIONAL_ID","BUSINESS_LICENSE","BUSINESS_ADDRESS","VEHICLE_AUTHORITY","FLEET_MINIMUM"]'::jsonb
   then raise exception 'DIRECT_MISSING_REQUIREMENTS %',requirements;end if;
  perform pg_temp.direct_link_denied(manager,sid);

  template:=jsonb_build_object('document_name','Synthetic evidence','original_name','synthetic.pdf','mime_type','application/pdf');
  foreach kind in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
   doc:=submit_managed_verification(manager,template||jsonb_build_object('subject_type',case when fleet then 'ORGANIZATION' else 'PROVIDER_PROFILE' end,
    'subject_id',account,'verification_type',kind,'expires_on',today+2,
    'storage_path','supabase://verification/verification/direct-'||gen_random_uuid()||'.pdf'));
   perform pg_temp.direct_link_denied(manager,sid);
   perform review_managed_verification(reviewer,doc,'APPROVED','Reviewed direct shipment evidence.');
  end loop;
  doc:=submit_managed_verification(manager,template||jsonb_build_object('subject_type','VEHICLE','subject_id',vehicle,
   'verification_type',case when fleet then 'VEHICLE_AUTHORIZATION' else 'VEHICLE_OWNERSHIP' end,
   'storage_path','supabase://verification/verification/direct-'||gen_random_uuid()||'.pdf')
   ||case when fleet then jsonb_build_object('related_vehicle_id',vehicle,'expires_on',today+30) else '{}'::jsonb end);
  perform review_managed_verification(reviewer,doc,'APPROVED','Reviewed vehicle source document.');
  perform pg_temp.direct_link_denied(manager,sid);
  if fleet and tracking_session_detail(manager,sid)->'directLinkRequirements' is distinct from '["VEHICLE_AUTHORITY","FLEET_MINIMUM"]'::jsonb
   then raise exception 'DIRECT_APPROVAL_NOT_AUTHORITY';end if;
  binding:=jsonb_build_object('fact_kind',case when fleet then 'PERMISSION' else 'OWNERSHIP' end,'review_note','Direct vehicle and holder matched.')
   ||case when fleet then jsonb_build_object('expires_on',today+30) else '{}'::jsonb end;
  fact:=confirm_provider_vehicle_authority(reviewer,doc,binding||jsonb_build_object('context_revision',
   managed_provider_authority_review_context(reviewer,array[doc])->0->>'contextRevision'));
  -- Model an old 392 credential backed by all four exact reviews. Neither a
  -- solo account nor a fleet of one can use it under today's minimum.
  historic_token:=repeat('e',63)||scenario;
  insert into tracking_session_links(session_id,link_digest,code_digest,allow_location,created_by,created_at,expires_at,direct_evidence)
   values(sid,historic_token,repeat('f',64),false,manager,now(),now()+interval '1 day',
    array(select r.id from verification_requests r where r.subject_id=account and r.status='APPROVED'
     order by array_position(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'],r.verification_type::text))||fact);
  if read_tracking_session_link(historic_token,repeat('f',64)) is not null
   or open_tracking_customer_link(historic_token,repeat('f',64),sid,gen_random_uuid()) is not null
   then raise exception 'PREVIOUS_DIRECT_AUTHORITY_SURVIVED';end if;
  if not fleet then
   perform pg_temp.direct_link_denied(manager,sid);
   if tracking_session_detail(manager,sid)->>'directLinkRequirements' is not null
    or tracking_session_detail(manager,sid)#>>'{capabilities,canIssueLink}' is distinct from 'false'
    then raise exception 'DIRECT_SOLO_CONTROL';end if;
   perform attach_tracking_partner(manager,job,'direct-'||customer||'@example.invalid',repeat('d',64));
   if tracking_session_detail(customer,sid)#>>'{capabilities,canIssueLink}' is distinct from 'true'
    then raise exception 'SOLO_CANNOT_SEND_TO_TEAM';end if;
   continue;
  end if;
  for i in 2..3 loop
   extra:=(create_provider_vehicle(manager,jsonb_build_object('make','Synthetic','model','Spare','plate','DIRECT-393-'||scenario||'-'||i,
    'cargo_configuration','Mini Box Truck','use_basis','OWNED'))->>'id')::uuid;
   source_doc:=submit_managed_verification(manager,template||jsonb_build_object('subject_type','VEHICLE','subject_id',extra,
    'verification_type','VEHICLE_OWNERSHIP','storage_path','supabase://verification/verification/direct-'||gen_random_uuid()||'.pdf'));
   perform review_managed_verification(reviewer,source_doc,'APPROVED','Reviewed additional vehicle source.');
   if tracking_session_detail(manager,sid)->'directLinkRequirements' is distinct from '["FLEET_MINIMUM"]'::jsonb
    then raise exception 'DIRECT_TWO_VEHICLES';end if;
   perform pg_temp.direct_link_denied(manager,sid);
   perform confirm_provider_vehicle_authority(reviewer,source_doc,jsonb_build_object('fact_kind','OWNERSHIP',
    'review_note','Verified additional fleet vehicle.','context_revision',managed_provider_authority_review_context(reviewer,array[source_doc])->0->>'contextRevision'));
  end loop;
  if tracking_session_detail(manager,sid)->'directLinkRequirements' is distinct from '[]'::jsonb
   or tracking_session_detail(manager,sid)#>>'{capabilities,canIssueLink}' is distinct from 'true' then raise exception 'DIRECT_OWNER_INELIGIBLE';end if;
  perform pg_temp.direct_link_denied(employee,sid);
  if tracking_session_detail(employee,sid)->>'directLinkRequirements' is not null then raise exception 'DIRECT_DISCLOSED_TO_DRIVER';end if;
  token:=repeat(scenario::text,64);code:=repeat('9',64);
  link:=issue_tracking_session_link(manager,sid,token,code,'{"allowLocation":false,"expiresInDays":30}');
  if (link->>'expiresAt')::timestamptz>((today+3)::timestamp at time zone 'Africa/Addis_Ababa') then raise exception 'DIRECT_OVERLONG';end if;
  if not record_tracking_customer_share(manager,sid,(link->>'id')::uuid,gen_random_uuid()) then raise exception 'DIRECT_SHARE';end if;
  guest:=open_tracking_customer_link(token,code,sid,gen_random_uuid());
  if guest->>'sessionId' is distinct from sid::text or guest::text~'directLinkRequirements|direct_evidence|capabilities|storage_path'
   or read_tracking_session_link(token,repeat('0',64)) is not null then raise exception 'DIRECT_GUEST_SCOPE';end if;
  update vehicles set active=false where id=extra;
  if read_tracking_session_link(token,code) is not null
   or tracking_session_detail(manager,sid)->'directLinkRequirements' is distinct from '["FLEET_MINIMUM"]'::jsonb
   then raise exception 'DIRECT_FLEET_SHRANK';end if;
  perform pg_temp.direct_link_denied(manager,sid);
  update vehicles set active=true where id=extra;
  if scenario=3 then
   member_id:=gen_random_uuid();other_job:=gen_random_uuid();
   destination:='direct-'||customer||'@example.invalid';employee_email:='contact-'||member_id||'@example.invalid';
   team:=(resolve_tracking_logistics_partner(employee,destination)->>'workspaceId')::uuid;
   insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data) values(member_id,employee_email,now(),now(),'{}');
   update profiles set active=true,role='SHIPPER' where id=member_id;
   insert into business_workspace_members(workspace_id,user_id,role,can_view_tracking) values(team,member_id,'STAFF',false);
   begin perform resolve_tracking_logistics_partner(employee,employee_email);raise exception 'UNAUTHORIZED_STAFF_CONTACT';
   exception when raise_exception then if sqlerrm<>'TRACKING_REGISTERED_OWNER_REQUIRED' then raise;end if;end;
   update business_workspace_members set can_view_tracking=true where workspace_id=team and user_id=member_id;
   if resolve_tracking_logistics_partner(employee,employee_email)->>'ownerEmail' is distinct from destination then raise exception 'STAFF_OWNER';end if;
   driver_access:=jsonb_build_object('driver_user_id',employee,'vehicle_id',vehicle,'can_manage_capacity',true);
   delivery:=jsonb_build_object('id',other_job,'code','LGX-'||upper(left(other_job::text,8)),'vehicle_id',vehicle,
    'origin_place_ref',places[1],'destination_place_ref',places[2],'cargo_summary','Driver order',
    'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY','customer_email',destination,'contact_email',employee_email,
    'recipient_workspace_id',team,'customer_email_digest',repeat('c',64),'tracking_code_hash',repeat('1',64),'review_code_hash',repeat('2',64));
   perform update_fleet_driver_access(manager,driver_access||'{"can_manage_tracking":false}');
   begin perform attach_tracking_partner(employee,job,destination,repeat('0',64),employee_email,team);raise exception 'UNAUTHORIZED_DRIVER_ATTACHED';
   exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
   begin perform create_provider_tracking_with_recipients(employee,delivery);raise exception 'UNAUTHORIZED_DRIVER_CREATED';
   exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
   perform update_fleet_driver_access(manager,driver_access||'{"can_manage_tracking":true}');
   perform attach_tracking_partner(employee,job,destination,repeat('0',64),employee_email,team);
   perform create_provider_tracking_with_recipients(employee,delivery);
   if (select count(*) from tracking_sessions s where s.shipment_id in(job,other_job) and s.workspace_id=team and s.owner_user_id=customer)<>2
    or tracking_session_detail(member_id,sid)#>>'{capabilities,canIssueLink}' is distinct from 'false'
    or tracking_session_detail(member_id,sid)#>>'{capabilities,canReadProof}' is distinct from 'false'
   then raise exception 'STAFF_SCOPE';end if;
   perform pg_temp.direct_link_denied(member_id,sid);
   second_team:=(business_workspace_create(customer,jsonb_build_object('name','Other company','kind','BROKER','handle','other-'||left(team::text,12)))->>'id')::uuid;
   begin perform resolve_tracking_logistics_partner(employee,destination);raise exception 'AMBIGUOUS_PARTNER';
   exception when raise_exception then if sqlerrm<>'TRACKING_REGISTERED_OWNER_REQUIRED' then raise;end if;end;
   begin perform tracking_owner_sharing_command(job,repeat('0',64),clock_timestamp(),
    jsonb_build_object('action','ATTACH_BUSINESS','expectedRevision',0,'workspaceId',second_team),customer);
    raise exception 'CROSS_TEAM_MOVE';
   exception when raise_exception then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;end;
   update business_workspace_members set can_view_tracking=false where workspace_id=team and user_id=member_id;
   begin perform tracking_session_detail(member_id,sid);raise exception 'REVOKED_STAFF_ACCESS';
   exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
   perform pg_temp.direct_link_denied(manager,sid);
   if read_tracking_session_link(token,code) is not null or exists(select 1 from tracking_session_links where session_id=sid and revoked_at is null)
    or tracking_session_detail(customer,sid)#>>'{capabilities,canIssueLink}' is distinct from 'true' then raise exception 'DIRECT_PARTNER_TRANSFER';end if;
   -- The same person owns both teams. A stale tab must not issue for the wrong team.
   select revision into strict before_revision from tracking_sessions where id=sid;
   begin
    perform issue_tracking_session_link(customer,sid,repeat('4',64),code,
     jsonb_build_object('allowLocation',false,'workspaceId',second_team));
    raise exception 'CROSS_TEAM_LINK_ISSUED';
   exception when raise_exception then if sqlerrm<>'TRACKING_SESSION_CHANGED' then raise;end if;end;
   if exists(select 1 from tracking_session_links where session_id=sid and revoked_at is null)
    or (select revision from tracking_sessions where id=sid) is distinct from before_revision
    then raise exception 'STALE_TEAM_CHANGED_SESSION';end if;
   perform issue_tracking_session_link(customer,sid,repeat('5',64),code,
    jsonb_build_object('allowLocation',false,'workspaceId',team));
   if read_tracking_session_link(repeat('5',64),code) is null then raise exception 'TEAM_LINK_UNAVAILABLE';end if;
   update business_workspaces set active=false where id=team;
   if read_tracking_session_link(repeat('5',64),code) is not null then raise exception 'TEAM_CLOSED_LINK';end if;
   begin perform tracking_session_detail(customer,sid);raise exception 'TEAM_CLOSED_ACCOUNT';
   exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
  else
   perform revoke_provider_vehicle_authority(reviewer,fact,'Synthetic authority withdrawn.');
   if read_tracking_session_link(token,code) is not null
    or open_tracking_customer_link(token,code,sid,gen_random_uuid()) is not null
    or tracking_customer_access(manager,sid,null,false)->>'canEnd' is distinct from 'true'
    then raise exception 'DIRECT_WITHDRAWN';end if;
   perform pg_temp.direct_link_denied(manager,sid);
   fact:=confirm_provider_vehicle_authority(reviewer,doc,binding||jsonb_build_object('context_revision',
    managed_provider_authority_review_context(reviewer,array[doc])->0->>'contextRevision'));
   if read_tracking_session_link(token,code) is not null then raise exception 'DIRECT_RENEWAL_RESTORED_LINK';end if;
   perform issue_tracking_session_link(manager,sid,repeat('6',64),code,'{"allowLocation":false}');
   perform revoke_provider_vehicle_authority(reviewer,fact,'Synthetic authority withdrawn again.');
   perform revoke_tracking_session_link(manager,sid,(link->>'id')::uuid);
   perform tracking_customer_access(manager,sid,null,true);
   perform pg_temp.direct_link_denied(manager,sid);
  end if;
 end loop;
end $direct$;
rollback;
