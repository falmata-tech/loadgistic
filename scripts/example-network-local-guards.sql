-- Rollback-only readback of fixture-specific guards on the four named local vehicles.
-- The caller loads the shared corridor function and supplies the reviewed operations.
do $edits$
declare e jsonb; approved uuid[]; v uuid; existing uuid; rev integer; changes jsonb; rejected boolean;
begin
 select value into strict e from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb) where value->>'vehicle'='veh-public-fleet-01-2';
 v:=(e->'ids'->>'vehicle')::uuid;
 approved:=array(select x::uuid from jsonb_array_elements_text(e->'approved_scope_vehicles')x);
 select (a.details->>'route')::uuid,(a.details->>'revision')::int into strict existing,rev from public.audit_logs a where a.action='EXAMPLE_NETWORK_CORRIDOR'
  and a.entity_id=v and a.details->>'source'='example-network-preference-v1/veh-public-fleet-01-2/western-distribution';
 rejected:=false;
 begin perform pg_temp.apply_example_network_corridors(e,array[v]);exception when raise_exception then
  if sqlerrm='EXAMPLE_CORRIDOR_FLEET_CHANGED' then rejected:=true;else raise;end if;end;
 if not rejected then raise exception 'EXPECTED_INCOMPLETE_FLEET_DENIAL';end if;
 -- The nested exception rolls back this simulated user edit before continuing.
 begin
  changes:=jsonb_build_object('action','EDIT','id',existing,'revision',rev,'vehicles',jsonb_build_array(v),
   'points',jsonb_build_array(jsonb_build_object('place_ref','builtin:adama'),jsonb_build_object('place_ref','builtin:awash')));
  perform public.manage_transporter_corridor((e->'ids'->>'owner')::uuid,changes);
  perform pg_temp.apply_example_network_corridors(e,approved);
  raise exception 'EXPECTED_EDITED_CORRIDOR_DENIAL';
 exception when raise_exception then if sqlerrm not like 'EXAMPLE_CORRIDOR_EDITED %' then raise;end if;end;
 begin
  perform public.manage_transporter_corridor((e->'ids'->>'owner')::uuid,jsonb_build_object('action','REMOVE','id',existing,'revision',rev));
  perform pg_temp.apply_example_network_corridors(e,approved);
  raise exception 'EXPECTED_REMOVED_CORRIDOR_DENIAL';
 exception when raise_exception then if sqlerrm not like 'EXAMPLE_CORRIDOR_EDITED %' then raise;end if;end;
end $edits$;
