-- FEAT-FLT-001 / FEAT-CAP-001 / FEAT-CON-001. Restore courier options for
-- local delivery. No vehicle, assignment, report or shipment is rewritten.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Change just the allowlists installed after 286. Preserve all subsequent
-- owner, authority, trailer, publication and unfinished shipment checks.
do $catalog$
declare
 routine regprocedure;definition text;
 anchor text:=$item$'Cargo van','Pickup truck','Pickup stake body'$item$;
 prefix text:=$item$'Courier motorcycle','Courier car',$item$;
begin
 foreach routine in array array[
  'public.create_provider_vehicle(uuid,jsonb)'::regprocedure,
  'public.update_provider_vehicle_details(uuid,jsonb)'::regprocedure,
  'public.capacity_filter_values(text,text)'::regprocedure
 ] loop
  definition:=pg_get_functiondef(routine);
  if length(definition)-length(replace(definition,anchor,''))<>length(anchor)
     or strpos(definition,'Courier motorcycle')>0 or strpos(definition,'Courier car')>0
  then raise exception 'COURIER_CATALOG_CHANGED: %',routine;end if;
  execute replace(definition,anchor,prefix||anchor);
 end loop;
end $catalog$;

-- Publication and on-duty capacity reports share this existing check.
-- Historical retired trailers remain readable without becoming selectable.
create or replace function public.freight_configuration_retired(configuration text) returns boolean
language sql immutable set search_path=pg_catalog,pg_temp as $$
 select coalesce(configuration in('Tractor + Container Trailer','Tractor + Heavy Equipment Trailer'),false)
$$;

-- The same private constraint validates saved team requirements, directory
-- searches and profile edits. Keep the existing service types unchanged.
create or replace function loadgistic_identity.valid_logistics_choices(services text[],vehicles text[])
returns boolean language sql immutable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select cardinality(services)<=3 and cardinality(vehicles)<=15
  and coalesce(array_ndims(services),1)=1 and coalesce(array_ndims(vehicles),1)=1
  and cardinality(services)=(select count(distinct value) from unnest(services) value)
  and cardinality(vehicles)=(select count(distinct value) from unnest(vehicles) value)
  and services <@ array['Freight brokerage','Freight forwarding','Third-party logistics']
  and vehicles <@ array['Courier motorcycle','Courier car','Cargo van','Pickup truck','Pickup stake body','Mini Open Body Truck',
   'Mini Stake Body Truck','Mini Box Truck','Light Stake Body Truck','Light Box Truck',
   'Medium Stake Body Truck','Medium Box Truck','Heavy Rigid Stake Body Truck',
   'Heavy Rigid Stake Body Truck + Trailer','Tractor + Dry Van Trailer']
$$;
notify pgrst,'reload schema';
commit;
