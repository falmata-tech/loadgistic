-- A stationary point from the example catalog is never a device observation.
begin;
set local lock_timeout='5s';

do $patch$
declare entry record; definition text; old_sources text:='in(''TELEMATICS'',''DEVICE_OBSCURED'')';
begin
 for entry in select * from (values
  ('public.account_capacity_rows(uuid,text,timestamptz,uuid,integer,jsonb)',4),
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)',4),
  ('public.capacity_search_public_rows(jsonb,timestamptz,uuid,integer)',8),
  ('public.provider_capacity_workspace(uuid)',5),
  ('public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)',6),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)',8)
 ) signatures(signature,occurrences) loop
  definition:=pg_get_functiondef(entry.signature::regprocedure);
  if (length(definition)-length(replace(definition,old_sources,'')))/length(old_sources)<>entry.occurrences then
    raise exception 'EXAMPLE_POSITION_PROJECTION_CHANGED %',entry.signature;end if;
  definition:=replace(definition,old_sources,'in(''TELEMATICS'',''DEVICE_OBSCURED'',''EXAMPLE'')');
  definition:=replace(definition,'capacity.demo_epoch is not null','(capacity.demo_epoch is not null or capacity.location_source=''EXAMPLE'')');
  definition:=replace(definition,'select c.demo_epoch is not null from','select (c.demo_epoch is not null or c.location_source=''EXAMPLE'') from');
  execute definition;
 end loop;
end $patch$;
-- Public capacity writers accept only the user's selected device source. Keep
-- direct service writes from assigning an example label to an ordinary truck.
create function public.check_example_capacity_position() returns trigger language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if new.location_source='EXAMPLE' and not exists(select 1 from public.vehicles v where v.id=new.vehicle_id
  and (public.capacity_example_account(v.organization_id,v.provider_profile_id) or public.business_vehicle_review_scope(v.id)))
 then raise exception 'EXAMPLE_POSITION_OWNER_REQUIRED';end if;
 return new;
end $$;
revoke all on function public.check_example_capacity_position() from public,anon,authenticated,service_role;
create trigger check_example_capacity_position before insert or update of location_source,vehicle_id on public.capacities
 for each row execute function public.check_example_capacity_position();
notify pgrst,'reload schema';
commit;
