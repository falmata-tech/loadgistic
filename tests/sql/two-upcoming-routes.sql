-- Historical plans used to allow 12 entries. The one historical fixture write
-- below suppresses triggers only in this rollback session on a synthetic row.
begin;
create function pg_temp.trip_input(route jsonb) returns jsonb language sql as $$
 select jsonb_build_object('route_id',route->'route_id','reserved',route->'reserved','inquiries',route->'inquiries',
  'starts',route->'starts','ends',route->'ends','points',(select jsonb_agg(jsonb_build_object('placeRef',p->>'place_ref') order by n)
   from jsonb_array_elements(route->'route_points') with ordinality point(p,n)))
$$;
do $test$
declare
 actor uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); truck uuid; pairing uuid; current_id text;
 plan jsonb; saved jsonb; edited jsonb; inputs jsonb; leg jsonb:='{"points":[{"placeRef":"builtin:adama"},{"placeRef":"builtin:addis ababa"}],"inquiries":true}';
 historical jsonb; chosen uuid:=gen_random_uuid(); before_stamp text; rejected boolean:=false;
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
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 plan:=public.vehicle_trip_workspace(actor,truck);pairing:=(plan->>'assignment')::uuid;current_id:=plan->>'current_id';
 begin
  perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(leg,leg,leg)));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected or exists(select 1 from public.vehicle_trip_plans where assignment_id=pairing) then raise exception 'THIRD_NEW_ROUTE_ACCEPTED';end if;
 rejected:=false;
 begin insert into public.vehicle_trip_plans(assignment_id,legs) values(pairing,jsonb_build_array(leg,leg,leg));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'DIRECT_INSERT_OVER_LIMIT';end if;
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(
  leg||jsonb_build_object('reserved',25,'starts',now()-interval '2 days','ends',now()-interval '1 day'),leg||'{"reserved":60}')));
 saved:=plan->'legs';before_stamp:=saved->0->>'space_updated_at';
 if jsonb_array_length(saved)<>2 or jsonb_array_length(public.vehicle_visible_trip_legs(truck))<>2 or plan->>'current_id' is distinct from current_id then raise exception 'DATES_CHANGED_TRIP_LIFECYCLE';end if;
 historical:=saved||jsonb_build_array((saved->1)||jsonb_build_object('route_id',chosen,'reserved',75));
 perform set_config('session_replication_role','replica',true);
 update public.vehicle_trip_plans set legs=historical where assignment_id=pairing;
 perform set_config('session_replication_role','origin',true);
 plan:=public.vehicle_trip_workspace(actor,truck);
 if plan->'legs' is distinct from historical then raise exception 'LEGACY_ROUTES_TRUNCATED';end if;
 select jsonb_agg(pg_temp.trip_input(v) order by n) into inputs from jsonb_array_elements(historical) with ordinality a(v,n);
 rejected:=false;
 begin perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_set(inputs,'{2}',leg)));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'REPLACED_LEGACY_ROUTE_WITH_UNRELATED_ROUTE';end if;
 rejected:=false;
 begin perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_set(inputs,'{2,route_id}',inputs->0->'route_id')));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'DUPLICATE_LEGACY_ROUTE_ID_REUSED';end if;
 rejected:=false;
 begin update public.vehicle_trip_plans set legs=historical||jsonb_build_array(historical->0) where assignment_id=pairing;
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'DIRECT_UPDATE_GREW_OVERFLOW';end if;
 edited:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_set(inputs,'{2,reserved}','95')));
 if edited->'legs'->0 is distinct from saved->0 or edited->'legs'->1 is distinct from saved->1 or edited->'legs'->2->>'route_id'<>chosen::text
  or edited->'legs'->2->>'reserved'<>'95' or edited->'legs'->0->>'space_updated_at' is distinct from before_stamp then raise exception 'LEGACY_EDIT_LOST_ESTIMATES_OR_IDS';end if;
 plan:=public.start_vehicle_planned_route(actor,truck,edited||jsonb_build_object('route_id',chosen,'available_percent',40));
 if plan->>'current_id' is distinct from chosen::text or plan->'legs' is distinct from saved then raise exception 'START_LOST_SIBLINGS_OR_REUSED_SLOT';end if;
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(pg_temp.trip_input(saved->1))));
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(pg_temp.trip_input(saved->1),leg)));
 if jsonb_array_length(plan->'legs')<>2 or plan->'legs'->0 is distinct from saved->1 or plan->>'current_id'<>chosen::text then raise exception 'REMOVED_SLOT_NOT_AVAILABLE';end if;
 raise notice 'Two planned routes plus current, elapsed dates, stable legacy IDs/estimates, explicit start/removal and raw DB writes passed';
end $test$;
rollback;
