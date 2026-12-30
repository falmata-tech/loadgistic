-- Exercise the installed migration and both direct and RPC writes.
begin;
do $storage$
declare audience text;
begin
 foreach audience in array array['anon','authenticated','service_role'] loop
  if has_schema_privilege(audience,'retired_trip_plans','USAGE')
   or has_table_privilege(audience,'retired_trip_plans.plans','SELECT')
   or has_table_privilege(audience,'retired_trip_plans.previews','SELECT')
  then raise exception 'TRIP_RECOVERY_EXPOSED:%',audience;end if;
 end loop;
 if exists(select from public.vehicle_trip_plans where jsonb_array_length(legs)>1)
  or exists(select from public.example_capacity_route_previews where jsonb_array_length(legs)<>1)
 then raise exception 'EXCESS_PLANNED_ROUTES_REMAIN';end if;
 -- The retained ID must agree with the dispatch ordering even if the first
 -- saved record was later, undated, or tied. Plans may have been edited since.
 if exists(
  select from retired_trip_plans.plans a
  cross join lateral (
   select leg from jsonb_array_elements(a.legs) with ordinality r(leg,n)
   order by (leg->>'starts')::timestamptz nulls last,n limit 1
  ) selected
  left join public.vehicle_trip_plans p on p.assignment_id=a.assignment_id
  where a.retained_route_id::text is distinct from selected.leg->>'route_id'
    or (p.revision=a.revision+1 and p.legs is distinct from jsonb_build_array(selected.leg))
 ) then raise exception 'KEPT_WRONG_PLANNED_ROUTE';end if;
end $storage$;
do $test$
declare
 actor uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); truck uuid; pairing uuid; current_id text;
 plan jsonb; saved jsonb; leg jsonb:='{"points":[{"placeRef":"builtin:adama"},{"placeRef":"builtin:addis ababa"}],"inquiries":true}';
 excess jsonb; chosen uuid; arrival timestamptz:=date_trunc('second',now())+interval '2 hours'; rejected boolean:=false;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(actor,actor||'@example.invalid',now(),'{}');
 update public.profiles set role='DRIVER',active=true,drives_truck=true where id=actor;
 insert into public.provider_profiles(id,user_id,business_name,handle) values(provider,actor,'Upcoming route fixture','trip-'||actor);
 perform public.accept_content_policy(actor,'2026-10-09');
 truck:=(public.create_provider_vehicle(actor,'{"make":"Fixture","model":"Truck","plate":"PLAN-284","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(actor,jsonb_build_object('driver_user_id',actor,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.set_provider_vehicle_publication(actor,truck,'LIVE');
 perform public.publish_provider_capacity(actor,jsonb_build_object('vehicle_id',truck,'status','EMPTY','accepted_loads','FTL',
  'visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','current_route_places',leg->'points',
  'journey_start_at',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'journey_end_at',to_char(arrival at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 plan:=public.vehicle_trip_workspace(actor,truck);pairing:=(plan->>'assignment')::uuid;current_id:=plan->>'current_id';
 if plan?'needsPlanReview' or (plan->>'current_ends_at')::timestamptz is distinct from arrival then raise exception 'CURRENT_ARRIVAL_NOT_PROJECTED';end if;
 begin
  perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(leg,leg)));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected or exists(select 1 from public.vehicle_trip_plans where assignment_id=pairing) then raise exception 'SECOND_NEW_ROUTE_ACCEPTED';end if;
 rejected:=false;
 begin insert into public.vehicle_trip_plans(assignment_id,legs) values(pairing,jsonb_build_array(leg,leg));
 exception when check_violation then if position('single_planned_route' in sqlerrm)=0 then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'DIRECT_INSERT_OVER_LIMIT';end if;
 rejected:=false;
 begin
  perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(
   leg||jsonb_build_object('starts',now()-interval '2 days','ends',now()-interval '1 day'))));
 exception when raise_exception then if sqlerrm<>'TRIP_PLAN_BEFORE_CURRENT_ARRIVAL' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'BEFORE_CURRENT_ARRIVAL_ACCEPTED';end if;
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(
  leg||jsonb_build_object('reserved',25,'starts',arrival+interval '15 days','ends',arrival+interval '16 days'))));
 saved:=plan->'legs';
 if jsonb_array_length(saved)<>1 or plan->>'current_id' is distinct from current_id then raise exception 'LONG_UPCOMING_GAP_REJECTED';end if;
 chosen:=(saved->0->>'route_id')::uuid;
 excess:=saved||jsonb_build_array((saved->0)||jsonb_build_object(
  'route_id',gen_random_uuid(),'reserved',75,'starts',arrival+interval '3 days','ends',arrival+interval '4 days'));
 begin
  update public.vehicle_trip_plans set legs=excess where assignment_id=pairing;
  raise exception 'DIRECT_UPDATE_OVER_LIMIT';
 exception when check_violation then if position('single_planned_route' in sqlerrm)=0 then raise;end if;end;
 begin
  insert into public.example_capacity_route_previews(vehicle_id,provider_profile_id,assignment_id,driver_id,plan_revision,legs)
  values(truck,provider,pairing,actor,(plan->>'revision')::int,excess);
  raise exception 'EXAMPLE_OVER_LIMIT';
 exception when check_violation then if position('single_example_planned_route' in sqlerrm)=0 then raise;end if;end;
 begin
  perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',excess));
  raise exception 'SECOND_ROUTE_REPLACED_PLAN';
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;end;
 if public.vehicle_visible_trip_legs(truck) is distinct from saved
  or public.vehicle_trip_workspace(actor,truck) is distinct from plan then raise exception 'FAILED_EDIT_CHANGED_PLAN';end if;
 plan:=public.start_vehicle_planned_route(actor,truck,plan||jsonb_build_object('route_id',chosen,'available_percent',40));
 if plan->>'current_id' is distinct from chosen::text or plan->'legs' is distinct from '[]'::jsonb
  or plan?'needsPlanReview' then raise exception 'START_DID_NOT_CONSUME_PLAN';end if;
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(leg)));
 if jsonb_array_length(plan->'legs')<>1 or plan->>'current_id'<>chosen::text then raise exception 'REMOVED_SLOT_NOT_AVAILABLE';end if;
 raise notice 'PASS: single planned route, private recovery, arrival ordering, direct and RPC limits, start and reuse';
end $test$;
rollback;
