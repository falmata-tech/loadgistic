-- Load into one operator session. Calling this temp function and its readback
-- in a single transaction keeps the setup atomic. No API RPC is installed.
create or replace function pg_temp.play_review_delivery_writes() returns jsonb
language sql volatile set search_path=pg_catalog,pg_temp as $$
 select jsonb_object_agg(relname,jsonb_build_array(n_tup_ins,n_tup_upd,n_tup_del)) from pg_stat_xact_user_tables
 where schemaname='public' and relname in ('native_push_outbox','access_email_deliveries','email_deliveries',
  'business_workspace_invitations','fleet_driver_invitations','shared_capacity_email_otps','provider_tracking_email_otps')
$$;

-- Remove the older temp-only entry point so an old receipt cannot omit proof bindings.
drop function if exists pg_temp.prepare_play_enterprise(jsonb,jsonb);
create or replace function pg_temp.prepare_play_enterprise(members jsonb,trucks jsonb,verification jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
 broker uuid; owner_id uuid; enterprise uuid; target_handle text; m record; v record;
 target_kind text; target_id uuid; review_pair text;
 original uuid; result jsonb; before_team jsonb; after_team jsonb;
 expected_vehicles uuid[]; visible_vehicles uuid[]; grant_ids uuid[]:='{}';
 reviewer uuid; proof record; proof_reference text; document_id uuid; document_status public.verification_status;
 broker_documents_before jsonb;broker_documents_after jsonb;
 outbound_before jsonb:=pg_temp.play_review_delivery_writes(); report public.capacities; points jsonb; first_stop jsonb; last_stop jsonb;
begin
 if jsonb_typeof(members) is distinct from 'array' or jsonb_typeof(trucks) is distinct from 'array'
  or jsonb_array_length(members)<>1 or jsonb_array_length(trucks)<>2 then
  raise exception 'EXACT_REVIEW_BINDINGS_REQUIRED';end if;
 select min((p->>'workspace_id')::uuid::text)::uuid into broker from jsonb_array_elements(members) p;
 select (p->>'user_id')::uuid into strict owner_id from jsonb_array_elements(members) p where p->>'role'='OWNER';
 if jsonb_typeof(verification) is distinct from 'object' or (select count(*) from jsonb_object_keys(verification))<>2
  or not(verification?'reviewerId') or jsonb_typeof(verification->'documents') is distinct from 'array'
  or jsonb_array_length(verification->'documents')<>3 then raise exception 'EXACT_REVIEW_DOCUMENT_BINDINGS_REQUIRED';end if;
 reviewer:=(verification->>'reviewerId')::uuid;
 if reviewer is null or not public.managed_actor_has_permission(reviewer,'TRUST') then raise exception 'EXPLICIT_REVIEW_TRUST_ACTOR_REQUIRED';end if;
 if not exists(select 1 from public.profiles p where p.id=owner_id and nullif(btrim(p.first_name),'') is not null)
  then raise exception 'REVIEW_ENTERPRISE_OWNER_NAME_REQUIRED';end if;
 if (select count(distinct item->>'type') from jsonb_array_elements(verification->'documents') item)<>3
  or exists(select 1 from jsonb_array_elements(verification->'documents') item where jsonb_typeof(item)<>'object'
   or (select count(*) from jsonb_object_keys(item))<>6 or not(item ?& array['type','storagePath','objectId','updatedAt','size','mimeType'])
   or jsonb_typeof(item->'size') is distinct from 'number') then raise exception 'EXACT_REVIEW_DOCUMENT_BINDINGS_REQUIRED';end if;
 for proof in select * from jsonb_to_recordset(verification->'documents') as x(type text,"storagePath" text,"objectId" uuid,"updatedAt" timestamptz,size bigint,"mimeType" text) loop
  proof_reference:='supabase://verification/verification/example-network/v1/'||case proof.type
   when 'IDENTITY' then 'owner-id.jpg' when 'BUSINESS_LICENSE' then 'enterprise-licence.jpg' when 'BUSINESS_ADDRESS' then 'business-location.jpg' end;
  if proof_reference is null or proof."storagePath" is distinct from proof_reference or proof."mimeType" is distinct from 'image/jpeg'
   or proof.size is null or proof.size not between 1 and 4194304 then raise exception 'EXACT_REVIEW_DOCUMENT_BINDINGS_REQUIRED';end if;
  perform 1 from storage.objects o where o.id=proof."objectId" and o.bucket_id='verification'
   and o.name=substr(proof_reference,length('supabase://verification/')+1) and o.updated_at=proof."updatedAt"
   and o.metadata->>'mimetype'='image/jpeg' and(o.metadata->>'size')::bigint=proof.size for share;
  if not found then raise exception 'REVIEW_DOCUMENT_OBJECT_CHANGED';end if;
 end loop;
 target_handle:='review-enterprise-'||replace(broker::text,'-','');
 perform pg_advisory_xact_lock(hashtextextended('play-enterprise:'||broker::text,0));
 perform 1 from public.business_workspaces w where w.id=broker and w.kind='BROKER' and w.review_workspace and w.active for update;
 if not found or public.business_network_active(broker) then raise exception 'UNLICENSED_PRIVATE_REVIEW_BROKER_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]') into broker_documents_before
  from public.verification_requests r where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=broker;
 perform 1 from public.business_workspace_members where workspace_id=broker for share;
 select jsonb_agg(to_jsonb(r) order by r.user_id) into before_team from (
  select b.workspace_id,b.user_id,b.role,b.can_view_capacity,b.can_view_tracking,s.workspace_id as selection_id
  from public.business_workspace_members b left join public.business_workspace_selections s on s.actor_user_id=b.user_id
  where b.workspace_id=broker and b.active) r;
 if before_team is distinct from (select jsonb_agg(p order by p->>'user_id') from jsonb_array_elements(members)p)
  or not exists(select 1 from public.business_workspace_members b where b.workspace_id=broker and b.user_id=owner_id
    and b.role='OWNER' and b.can_view_capacity and b.can_view_tracking)
  or exists(select 1 from jsonb_array_elements(members)p where not public.native_review_account_allowed((p->>'user_id')::uuid)
    or not public.business_workspace_permission((p->>'user_id')::uuid,broker,'ACCESS')) then
  raise exception 'REVIEW_MEMBERS_OR_SELECTION_CHANGED';end if;
 select array_agg((p->>'vehicle_id')::uuid order by (p->>'vehicle_id')::uuid) into expected_vehicles from jsonb_array_elements(trucks)p;
 if expected_vehicles[1]=expected_vehicles[2] or (select count(*) from jsonb_array_elements(trucks)p where p->>'organization_id' is not null)<>1
  or (select count(*) from jsonb_array_elements(trucks)p where p->>'provider_profile_id' is not null and
        (p->>'controller_id')::uuid=owner_id and (p->>'driver_id')::uuid=owner_id)<>1 then
  raise exception 'EXACT_FLEET_AND_INDEPENDENT_REQUIRED';end if;
 for v in select * from jsonb_to_recordset(trucks) as x(vehicle_id uuid,organization_id uuid,provider_profile_id uuid,
    driver_id uuid,assignment_id uuid,controller_id uuid,report_id uuid,report_updated_at timestamptz,
    provider_can_publish boolean,published_pages integer,status text,availability_geometry text,stops integer) order by vehicle_id loop
  perform 1 from public.vehicles q join public.app_review_accounts a on a.user_id=v.controller_id and a.enabled
   where q.id=v.vehicle_id and q.active and q.publication_status='LIVE' and public.business_vehicle_review_scope(q.id)
   and q.organization_id is not distinct from v.organization_id and q.provider_profile_id is not distinct from v.provider_profile_id
   and v.driver_id is not null and v.driver_id=public.capacity_active_driver_id(q.id)
   and exists(select 1 from public.driver_vehicle_assignments assignment where assignment.id=v.assignment_id
        and assignment.active and assignment.vehicle_id=q.id and assignment.driver_user_id=v.driver_id)
   and public.native_review_account_allowed(v.driver_id) and public.native_review_account_allowed(v.controller_id)
   and ((q.organization_id=a.organization_id and exists(select 1 from public.organization_members om where om.organization_id=q.organization_id
         and om.user_id=v.controller_id and om.membership_role='OWNER'))
      or (q.provider_profile_id=a.provider_profile_id and exists(select 1 from public.provider_profiles pp where pp.id=q.provider_profile_id and pp.user_id=v.controller_id)))
   and public.private_capacity_actor_controls_vehicle(v.controller_id,q.id) and public.capacity_sharing_mode(q.id)='PRIVATE'
   and v.provider_can_publish and public.provider_scope_can_publish(q.organization_id,q.provider_profile_id)
   and v.published_pages=1 and v.published_pages=(select count(*) from public.company_pages cp where cp.published
        and cp.organization_id is not distinct from q.organization_id and cp.provider_profile_id is not distinct from q.provider_profile_id)
   for update of q;
  if not found then raise exception 'PRIVATE_REVIEW_TRUCK_AUTHORITY_CHANGED';end if;
  if public.directory_account_visible(case when v.organization_id is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end,coalesce(v.organization_id,v.provider_profile_id))
    or exists(select 1 from public.example_market_vehicle_ids() public_example where public_example.vehicle_id=v.vehicle_id)
   then raise exception 'REVIEW_TRUCK_HAS_PUBLIC_EXPOSURE';end if;
  select c.* into report from public.capacities c where c.vehicle_id=v.vehicle_id order by c.updated_at desc,c.id desc limit 1 for update;
  if not found or report.id is distinct from v.report_id or report.updated_at is distinct from v.report_updated_at
    or coalesce(report.market_status,report.status::text) is distinct from v.status
    or v.status is distinct from 'EMPTY' or report.provider_organization_id is distinct from v.organization_id
    or report.provider_profile_id is distinct from v.provider_profile_id then raise exception 'REVIEW_REPORT_CHANGED';end if;
  if v.provider_profile_id is not null and v.availability_geometry='RADIUS' and v.stops=0 then
   -- Authored logistics example. No inference from the driver's location, saved
   -- preferred corridors or customer freight. Keep the original report's age.
   points:=public.provider_capacity_place_points('[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:adama"}]'::jsonb,2,2,'REVIEW_STOPS_UNAVAILABLE');
   if report.availability_geometry='RADIUS' and coalesce(jsonb_array_length(report.current_route_points_json),0)=0 then
    if exists(select 1 from public.cargo_space_photos p where p.vehicle_id=v.vehicle_id and p.route_id is not null)
     or exists(select 1 from public.cargo_space_photo_requests r where r.vehicle_id=v.vehicle_id and r.route_id is not null) then
      raise exception 'REVIEW_ROUTE_HAS_EXISTING_PHOTO_HISTORY';end if;
    first_stop:=points->0;last_stop:=points->-1;
    update public.capacities set availability_geometry='ROUTE',movement_scope='INTERCITY',current_route_points_json=points,
     origin=first_stop->>'label',destination=last_stop->>'label',current_route_origin=first_stop->>'label',current_route_destination=last_stop->>'label',
     corridor=concat(first_stop->>'label',' → ',last_stop->>'label'),origin_place_ref=first_stop->>'place_ref',current_origin_place_ref=first_stop->>'place_ref',
     origin_lat=(first_stop->>'lat')::float8,current_origin_lat=(first_stop->>'lat')::float8,origin_lng=(first_stop->>'lng')::float8,current_origin_lng=(first_stop->>'lng')::float8,
     destination_place_ref=last_stop->>'place_ref',current_destination_place_ref=last_stop->>'place_ref',destination_lat=(last_stop->>'lat')::float8,
     current_destination_lat=(last_stop->>'lat')::float8,destination_lng=(last_stop->>'lng')::float8,current_destination_lng=(last_stop->>'lng')::float8,
     local_place_ref=null,local_place_label=null,local_center_lat=null,local_center_lng=null,local_radius_km=null,work_radius_km=null,
     capacity_area_center_place_ref=null,capacity_area_center_label=null,capacity_area_center_lat=null,capacity_area_center_lng=null,
     capacity_area_boundary_json='[]',route_instance_id=gen_random_uuid() where id=report.id;
    if not exists(select 1 from public.capacities c where c.id=report.id and c.updated_at=report.updated_at
       and c.current_route_points_json=points and c.location_lat is not distinct from report.location_lat and c.location_lng is not distinct from report.location_lng
       and c.location_updated_at is not distinct from report.location_updated_at) then raise exception 'REVIEW_REPORT_PROVENANCE_CHANGED';end if;
   elsif report.availability_geometry is distinct from 'ROUTE' or report.current_route_points_json is distinct from points then
    raise exception 'REVIEW_AUTHORED_ROUTE_CHANGED';end if;
  -- A previously refreshed independent reviewer can already have a current
  -- route. Preserve that exact report instead of requiring its retired radius
  -- format. Both provider bindings were authorized and locked above.
  elsif v.availability_geometry is distinct from 'ROUTE' or v.stops is null or v.stops not between 2 and 5
    or jsonb_array_length(report.current_route_points_json) is distinct from v.stops
    or not public.usable_planned_route(report.availability_geometry,report.current_route_points_json) then
   raise exception 'REVIEW_FLEET_ROUTE_CHANGED';end if;
 end loop;
 select w.id into enterprise from public.business_workspaces w where w.handle=target_handle for update;
 if enterprise is null then
  enterprise:=(public.business_workspace_create(owner_id,jsonb_build_object('kind','SHIPPER','name','Private review Enterprise','handle',target_handle))->>'id')::uuid;
  select (p->>'selection_id')::uuid into original from jsonb_array_elements(members)p where (p->>'user_id')::uuid=owner_id;
  perform public.business_workspace_select(owner_id,original);
 else
  if (select count(*) from public.business_capacity_grants g where g.workspace_id=enterprise and g.revoked_at is null and g.vehicle_id=any(expected_vehicles))<>2
    then raise exception 'REVIEW_ENTERPRISE_EXISTING_GRANTS_CHANGED';end if;
  if not exists(select 1 from public.business_workspaces w where w.id=enterprise and w.active and w.kind='SHIPPER'
    and w.review_workspace and w.name='Private review Enterprise' and public.business_workspace_permission(owner_id,w.id,'OWNER'))
    or exists(select 1 from public.business_workspace_members b where b.workspace_id=enterprise and
       not exists(select 1 from jsonb_array_elements(members)p where (p->>'user_id')::uuid=b.user_id and b.active
          and b.role=p->>'role' and b.can_view_capacity=(p->>'can_view_capacity')::boolean and b.can_view_tracking=(p->>'can_view_tracking')::boolean))
    then raise exception 'REVIEW_ENTERPRISE_IDENTITY_OR_TEAM_CHANGED';end if;
 end if;
 if exists(select 1 from public.business_capacity_grants g where g.workspace_id=enterprise and (g.revoked_at is not null or not(g.vehicle_id=any(expected_vehicles))))
  or exists(select 1 from public.account_capacity_grants g where g.recipient_kind='BUSINESS' and g.recipient_id=enterprise)
  or exists(select 1 from public.business_workspace_invitations i where i.workspace_id=enterprise) then
   raise exception 'REVIEW_ENTERPRISE_HAS_UNEXPECTED_HISTORY';end if;
 if public.business_directory_manager(enterprise) is distinct from owner_id then raise exception 'REVIEW_ENTERPRISE_OWNER_CHANGED';end if;
 for proof in select * from jsonb_to_recordset(verification->'documents') as x(type text,"storagePath" text,"objectId" uuid,"updatedAt" timestamptz,size bigint,"mimeType" text) loop
  document_id:=null;document_status:=null;
  select r.id,r.status into document_id,document_status from public.verification_requests r
   join public.business_verification_contexts c on c.request_id=r.id
   where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=enterprise and c.workspace_id=enterprise
    and r.verification_type::text=proof.type and r.status in('PENDING','APPROVED')
    and(r.expires_on is null or r.expires_on>=current_date)
    and c.identity_digest=public.business_document_identity(enterprise,proof.type)
   order by r.status='APPROVED' desc,r.submitted_at desc,r.id desc limit 1 for update of r;
  if document_id is not null and not exists(select 1 from public.verification_requests r where r.id=document_id
   and r.storage_path=proof."storagePath" and r.mime_type='image/jpeg') then raise exception 'REVIEW_ENTERPRISE_DOCUMENT_CHANGED';end if;
  if document_id is null then
   document_id:=public.submit_managed_verification(owner_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',enterprise,
    'verification_type',proof.type,'document_name','Example '||proof.type,'storage_path',proof."storagePath",
    'original_name',case proof.type when 'IDENTITY' then 'owner-id.jpg' when 'BUSINESS_LICENSE' then 'enterprise-licence.jpg' else 'business-location.jpg' end,
    'mime_type','image/jpeg','expires_on',current_date+30));
  end if;
  if document_status is distinct from 'APPROVED' then
   perform public.review_managed_verification(reviewer,document_id,'APPROVED','Operator-reviewed fictional Play account owner and business evidence.');
  end if;
 end loop;
 if not public.business_network_active(enterprise) then raise exception 'REVIEW_ENTERPRISE_DOCUMENTS_NOT_CURRENT';end if;
 for v in select * from jsonb_to_recordset(trucks) as x(vehicle_id uuid,controller_id uuid,
    organization_id uuid,provider_profile_id uuid) order by vehicle_id loop
  -- Only the two previously checked, private Play reviewer vehicles. Their
  -- hidden profiles never participate in public marketplace discovery.
  target_kind:=case when v.organization_id is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end;
  target_id:=coalesce(v.organization_id,v.provider_profile_id);
  review_pair:='BUSINESS:'||enterprise||'|'||target_kind||':'||target_id;
  if loadgistic_identity.vehicle_partner_connection(enterprise,v.vehicle_id) is null then
   if not public.business_vehicle_review_scope(v.vehicle_id)
     or not public.native_review_account_allowed(v.controller_id)
     or not exists(select 1 from public.business_workspaces w where w.id=enterprise and w.review_workspace)
     or exists(select 1 from public.account_connections c where c.pair_key=review_pair)
   then raise exception 'REVIEW_CONNECTION_SCOPE_CHANGED';end if;
   insert into public.account_connections(requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by,decided_by)
    values('BUSINESS',enterprise,target_kind,target_id,review_pair,'ACCEPTED',owner_id,v.controller_id);
  end if;
  result:=public.grant_business_capacity_access(v.controller_id,v.vehicle_id,enterprise);
  if not exists(select 1 from public.business_capacity_grants g where g.id=(result->>'id')::uuid and g.workspace_id=enterprise
   and g.vehicle_id=v.vehicle_id and g.created_by=v.controller_id and g.revoked_at is null) then raise exception 'REVIEW_GRANT_MISMATCH';end if;
  grant_ids:=array_append(grant_ids,(result->>'id')::uuid);
 end loop;
 for m in select * from jsonb_to_recordset(members) as x(user_id uuid,role text,can_view_capacity boolean,can_view_tracking boolean,selection_id uuid) loop
  if public.business_workspace_permission(m.user_id,broker,'CAPACITY')
    or public.business_workspace_permission(m.user_id,enterprise,'CAPACITY')<>m.can_view_capacity
    or public.business_workspace_permission(m.user_id,enterprise,'TRACKING')<>m.can_view_tracking
    or (select s.workspace_id from public.business_workspace_selections s where s.actor_user_id=m.user_id) is distinct from m.selection_id then
    raise exception 'REVIEW_SELECTION_OR_PERMISSION_MISMATCH';end if;
  if m.can_view_capacity then
   select array_agg((r.payload->>'vehicle_id')::uuid order by (r.payload->>'vehicle_id')::uuid) into visible_vehicles
    from public.business_capacity_filtered_page(m.user_id,enterprise) r;
   if visible_vehicles is distinct from expected_vehicles then raise exception 'REVIEW_CAPACITY_FEED_MISMATCH';end if;
  end if;
 end loop;
 select jsonb_agg(to_jsonb(r) order by r.user_id) into after_team from (
  select b.user_id,b.role,b.can_view_capacity,b.can_view_tracking from public.business_workspace_members b where b.workspace_id=enterprise and b.active)r;
 if after_team is distinct from (select jsonb_agg(p-'workspace_id'-'selection_id' order by p->>'user_id') from jsonb_array_elements(members)p)
   or public.directory_account_visible('BUSINESS',enterprise) then raise exception 'REVIEW_BOUNDARY_MISMATCH';end if;
 if exists(select 1 from public.business_workspace_members b where b.workspace_id=enterprise and not public.business_review_identity(b.user_id))
   or pg_temp.play_review_delivery_writes() is distinct from outbound_before then raise exception 'REVIEW_ISOLATION_OR_DELIVERY_SIDE_EFFECT';end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]') into broker_documents_after
  from public.verification_requests r where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=broker;
 if broker_documents_before is distinct from broker_documents_after then raise exception 'REVIEW_BROKER_DOCUMENTS_CHANGED';end if;
 return jsonb_build_object('outbound_writes',0,'public_vehicles',0,'workspace_id',enterprise,'member_count',jsonb_array_length(members),'vehicle_count',cardinality(expected_vehicles),'grants',grant_ids);
end $$;
