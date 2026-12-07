-- Only the upcoming-count trigger is suppressed for the rollback-only legacy
-- fixture. Direct and service writes otherwise obey the current limit.
begin;
create function pg_temp.trip_input(route jsonb) returns jsonb language sql as $$
 select jsonb_build_object('route_id',route->'route_id','reserved',route->'reserved','inquiries',route->'inquiries',
  'starts',route->'starts','ends',route->'ends','points',(select jsonb_agg(jsonb_build_object('placeRef',p->>'place_ref') order by n)
   from jsonb_array_elements(route->'route_points') with ordinality point(p,n)))
$$;
do $test$
declare
 actor uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); truck uuid; pairing uuid; current_id text;
 plan jsonb; saved jsonb; inputs jsonb; leg jsonb:='{"points":[{"placeRef":"builtin:adama"},{"placeRef":"builtin:addis ababa"}],"inquiries":true}';
 historical jsonb; chosen uuid:=gen_random_uuid(); arrival timestamptz:=date_trunc('second',now())+interval '2 hours'; rejected boolean:=false;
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
 if (plan->>'current_ends_at')::timestamptz is distinct from arrival then raise exception 'CURRENT_ARRIVAL_NOT_PROJECTED';end if;
 begin
  perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(leg,leg)));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected or exists(select 1 from public.vehicle_trip_plans where assignment_id=pairing) then raise exception 'SECOND_NEW_ROUTE_ACCEPTED';end if;
 rejected:=false;
 begin insert into public.vehicle_trip_plans(assignment_id,legs) values(pairing,jsonb_build_array(leg,leg));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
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
 historical:=saved||jsonb_build_array((saved->0)||jsonb_build_object(
  'route_id',chosen,'reserved',75,'starts',arrival+interval '3 days','ends',arrival+interval '4 days'));
 set constraints public.retire_route_photos_after_plan immediate;
 alter table public.vehicle_trip_plans disable trigger check_upcoming_route_limit;
 update public.vehicle_trip_plans set legs=historical where assignment_id=pairing;
 alter table public.vehicle_trip_plans enable trigger check_upcoming_route_limit;
 plan:=public.vehicle_trip_workspace(actor,truck);
 if plan->'legs' is distinct from historical or (plan->>'needsPlanReview')::boolean is distinct from true
  or public.dispatch_upcoming_leg(public.vehicle_visible_trip_legs(truck)) is distinct from jsonb_build_array(historical->1)
 then raise exception 'LEGACY_PROVIDER_OR_PARTNER_PROJECTION';end if;
 select jsonb_agg(pg_temp.trip_input(v) order by n) into inputs from jsonb_array_elements(historical) with ordinality a(v,n);
 rejected:=false;
 begin perform public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_set(inputs,'{1,reserved}','95')));
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'EDITED_MULTIPLE_LEGACY_ROUTES';end if;
 rejected:=false;
 begin update public.vehicle_trip_plans set legs=historical||jsonb_build_array(historical->0) where assignment_id=pairing;
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'DIRECT_UPDATE_GREW_OVERFLOW';end if;
 plan:=public.start_vehicle_planned_route(actor,truck,plan||jsonb_build_object('route_id',chosen,'available_percent',40));
 if plan->>'current_id' is distinct from chosen::text or plan->'legs' is distinct from saved
  or (plan->>'needsPlanReview')::boolean is distinct from false then raise exception 'START_LOST_SIBLING_OR_REUSED_SLOT';end if;
 plan:=public.vehicle_trip_workspace(actor,truck,plan||'{"legs":[]}'::jsonb);
 plan:=public.vehicle_trip_workspace(actor,truck,plan||jsonb_build_object('legs',jsonb_build_array(leg)));
 if jsonb_array_length(plan->'legs')<>1 or plan->>'current_id'<>chosen::text then raise exception 'REMOVED_SLOT_NOT_AVAILABLE';end if;
 set constraints public.retire_route_photos_after_plan immediate;
 -- Exact closed-transaction restore is available only to the table owner.
 alter table public.vehicle_trip_plans disable trigger check_upcoming_route_limit;
 update public.vehicle_trip_plans set legs=historical where assignment_id=pairing;
 alter table public.vehicle_trip_plans enable trigger check_upcoming_route_limit;
 if (select legs from public.vehicle_trip_plans where assignment_id=pairing) is distinct from historical
  or not exists(select 1 from pg_trigger where tgrelid='public.vehicle_trip_plans'::regclass
   and tgname='check_upcoming_route_limit' and tgenabled='O')
 then raise exception 'EXACT_LEGACY_RESTORE_OR_TRIGGER_FAILED';end if;
 raise notice 'PASS: single upcoming route, actual arrival ordering, legacy review, explicit start and exact privileged restoration';

end $test$;
rollback;
