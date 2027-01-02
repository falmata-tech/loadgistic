-- Service tags are optional, independent directory filters only.
begin;
set local lock_timeout='5s';
create or replace function loadgistic_identity.valid_logistics_choices(services text[],vehicles text[])
returns boolean language sql immutable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select cardinality(services)<=5 and cardinality(vehicles)<=15
  and coalesce(array_ndims(services),1)=1 and coalesce(array_ndims(vehicles),1)=1
  and cardinality(services)=(select count(distinct value) from unnest(services) value)
  and cardinality(vehicles)=(select count(distinct value) from unnest(vehicles) value)
  and services <@ array['Freight brokerage','Freight forwarding','Third-party logistics','Courier delivery','Local distribution']
  and vehicles <@ array['Courier motorcycle','Courier car','Cargo van','Pickup truck','Pickup stake body','Mini Open Body Truck',
   'Mini Stake Body Truck','Mini Box Truck','Light Stake Body Truck','Light Box Truck',
   'Medium Stake Body Truck','Medium Box Truck','Heavy Rigid Stake Body Truck',
   'Heavy Rigid Stake Body Truck + Trailer','Tractor + Dry Van Trailer']
$$;
notify pgrst,'reload schema';
commit;
