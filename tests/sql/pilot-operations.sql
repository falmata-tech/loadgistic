-- FEAT-ADM-001 / FEAT-CAP-001. All changes roll back.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='30s';

do $test$
declare
 actor uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); admin_id uuid;
 workspace uuid; licence_id uuid; request_id uuid; request_source verification_requests%rowtype;
 lane jsonb; items jsonb; preferred_lane jsonb; preferred_saved jsonb; space_lane jsonb; space_saved jsonb;
 radius_key text; distance text;
 work_session uuid:=gen_random_uuid(); stale timestamp with time zone:=now()-interval '4 days';
begin
 select id into strict admin_id from profiles where role='ADMIN' and active limit 1;
 insert into auth.users(id,email,email_confirmed_at) values
 (actor,actor||'@example.invalid',now()),(other,other||'@example.invalid',now());
 update profiles set role='SHIPPER',active=true,first_name='Synthetic',last_name='Tester' where id in(actor,other);
 workspace:=(business_workspace_create(actor,jsonb_build_object(
  'kind','BROKER','name','Synthetic lanes','handle','lane-'||substr(actor::text,1,8)))->>'id')::uuid;
 licence_id:=public.submit_managed_verification(actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
  'verification_type','BUSINESS_LICENSE','document_name','Synthetic freight broker licence',
  'storage_path','supabase://verification/verification/pilot-'||actor||'.pdf','original_name','synthetic.pdf','mime_type','application/pdf'));
 perform public.review_managed_verification(admin_id,licence_id,'APPROVED','Synthetic licence confirms freight brokerage.');
 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=actor;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 lane:=jsonb_build_object('action','SAVE','name','Regular lane','privateMarket',true,
  'filters',jsonb_build_object('originPlaceRef','builtin:addis ababa','destinationPlaceRef','builtin:adama',
    'originRadiusKm','5','destinationRadiusKm','300'));
 items:=broker_lane_command(actor,workspace,lane);
 if jsonb_array_length(items)<>1 or items->0->>'name'<>'Regular lane' or not (items->0->>'privateMarket')::boolean
 then raise exception 'SAVED_LANE_WRITE_FAILED';end if;
 if broker_lane_command(actor,workspace,lane)<>items then raise exception 'SAVED_LANE_RETRY_CHANGED_ID';end if;
 if items->0->'filters' is distinct from lane->'filters' then raise exception 'SAVED_LANE_RADIUS_BOUNDARY_CHANGED';end if;
 foreach radius_key in array array['originRadiusKm','destinationRadiusKm','currentAreaRadiusKm','truckLocationRadiusKm'] loop
  foreach distance in array array['1','4','301','5.5','invalid'] loop
   begin
    perform broker_lane_command(actor,workspace,jsonb_set(lane,array['filters',radius_key],to_jsonb(distance)));
    raise exception 'INVALID_SAVED_RADIUS_ACCEPTED:%:%',radius_key,distance;
   exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;end;
  end loop;
 end loop;
 begin
  update broker_saved_lanes set filters=filters||'{"destinationRadiusKm":"4"}'::jsonb where id=(items->0->>'id')::uuid;
  raise exception 'SAVED_LANE_DIRECT_RADIUS_ACCEPTED';
 exception when check_violation then if position('saved_lane_radius_range' in sqlerrm)=0 then raise;end if;end;
 if broker_lane_command(actor,workspace,'{"action":"LIST"}')<>items then raise exception 'REJECTED_RADIUS_CHANGED_LANE';end if;
 preferred_lane:=jsonb_build_object('action','SAVE','name','Preferred service area','privateMarket',true,
  'filters',jsonb_build_object('currentAreaPlaceRef','builtin:adama','currentAreaRadiusKm','25',
    'routeScope','PREFERRED','geometry','RADIUS','providers','fleet-a,fleet-b'));
 select value into strict preferred_saved from jsonb_array_elements(broker_lane_command(actor,workspace,preferred_lane))
  where value->>'name'='Preferred service area';
 if preferred_saved->'filters' is distinct from preferred_lane->'filters' then raise exception 'SAVED_PREFERRED_FILTERS_CHANGED';end if;
 begin
  perform broker_lane_command(actor,workspace,preferred_lane||'{"filters":{"routeScope":"PREFERRED","geometry":"RADIUS","origin":"Adama"}}');
  raise exception 'SAVED_INCOMPATIBLE_PREFERRED_SHAPE';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;
 end;
 begin
  perform broker_lane_command(actor,workspace,preferred_lane||'{"filters":{"routeScope":"CURRENT","providers":"fleet-a,https://invalid.example"}}');
  raise exception 'SAVED_INVALID_PROVIDER_HANDLE';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;
 end;
 if broker_lane_command(actor,workspace,jsonb_build_object('action','REMOVE','id',preferred_saved->>'id'))<>items
 then raise exception 'EXISTING_SAVED_LANE_CHANGED';end if;
 space_lane:=jsonb_build_object('action','SAVE','name','Reusable dispatch search','privateMarket',true,
  'filters',jsonb_build_object('status','EMPTY,PARTIAL','minAvailablePercent','25','truckCityPlaceRef','builtin:adama',
   'truckLocationRadiusKm','50','locationSource','MOBILE','ownerDocs','IDENTITY','photoPresent','true','photoMaxAgeHours','24'));
 select value into strict space_saved from jsonb_array_elements(broker_lane_command(actor,workspace,space_lane))
  where value->>'name'='Reusable dispatch search';
 if space_saved->'filters' is distinct from space_lane->'filters' or not exists(
  select 1 from jsonb_array_elements(broker_lane_command(actor,workspace,'{"action":"LIST"}')) result where result=space_saved)
 then raise exception 'SAVED_REUSABLE_FILTERS_CHANGED';end if;
 begin
  perform broker_lane_command(actor,workspace,space_lane||'{"filters":{"status":{"scope":"EMPTY"}}}');
  raise exception 'SAVED_NESTED_FILTER';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;
 end;
 begin
  perform broker_lane_command(actor,workspace,space_lane||'{"filters":{"status":"EMPTY","nearLat":"9.03"}}');
  raise exception 'SAVED_UNSUPPORTED_FILTER';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;
 end;
 if broker_lane_command(actor,workspace,jsonb_build_object('action','REMOVE','id',space_saved->>'id'))<>items
 then raise exception 'EXISTING_SAVED_LANE_CHANGED_AFTER_REMOVE';end if;
 begin
  perform broker_lane_command(other,workspace,'{"action":"LIST"}');
  raise exception 'CROSS_WORKSPACE_READ';
 exception when raise_exception then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;
 end;
 insert into tracking_sessions(id,workspace_id,created_by,origin_kind,route,cargo_summary,delivery_date)
 values(work_session,workspace,actor,'BROKER_REQUEST','[{"label":"Synthetic pickup"},{"label":"Synthetic delivery"}]',
  'Synthetic broker request',current_date+2);
 if not exists(select 1 from jsonb_array_elements(staff_broker_work(admin_id,actor)) w where w->>'id'=work_session::text)
  or staff_broker_work(admin_id,other)<>'[]'::jsonb then raise exception 'BROKER_STAFF_CROSS_SCOPE';end if;
 begin
  perform staff_work_exceptions(actor);
  raise exception 'BROKER_SEES_STAFF_QUEUE';
 exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;
 end;
 select * into strict request_source from verification_requests where subject_type='VEHICLE' limit 1;
 insert into verification_requests(subject_type,subject_id,submitted_by,verification_type,document_name,original_name,storage_path,mime_type,status,submitted_at)
 values('VEHICLE',request_source.subject_id,request_source.submitted_by,request_source.verification_type,
  'Synthetic overdue review','review.jpg','fixture/review.jpg','image/jpeg','PENDING',stale) returning id into request_id;
 if not exists(select 1 from jsonb_array_elements(staff_work_exceptions(admin_id)) x where x->>'id'=request_id::text)
 then raise exception 'STAFF_QUEUE_MISSING_OVERDUE_REVIEW';end if;
 begin
  perform review_managed_verification(admin_id,request_id,'MORE_INFO','  ');
  raise exception 'EMPTY_REVIEW_NOTE_SAVED';
 exception when raise_exception then if sqlerrm<>'VERIFICATION_REVIEW_NOTE_REQUIRED' then raise;end if;
 end;
 perform review_managed_verification(admin_id,request_id,'MORE_INFO','Please include the registered vehicle name.');
 if not exists(select 1 from verification_requests where id=request_id and status='MORE_INFO'
  and review_note='Please include the registered vehicle name.') then raise exception 'REVIEW_NOTE_NOT_SAVED';end if;
 if broker_lane_command(actor,workspace,jsonb_build_object('action','REMOVE','id',items->0->>'id'))<>'[]'::jsonb
 then raise exception 'SAVED_LANE_NOT_REMOVED';end if;
 raise notice 'PASS: saved broker lanes, cross-workspace denial, staff scope, note enforcement';
end
$test$;
rollback;
