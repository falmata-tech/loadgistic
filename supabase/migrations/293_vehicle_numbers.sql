begin;
set local lock_timeout='3s';

-- Vehicle UUIDs remain the durable identity for assignments, evidence, tracking and grants.
-- Accept the old public number on input, and store one number per vehicle.
create or replace function public.canonical_vehicle_number(value text) returns text
language sql immutable strict parallel safe set search_path=pg_catalog as $$
 select case when btrim(value) ~* '^LG-(TRK|VEH)-'
  then 'LG-VEH-'||upper(substr(btrim(value),8)) else btrim(value) end
$$;
revoke all on function public.canonical_vehicle_number(text) from public,anon,authenticated;
grant execute on function public.canonical_vehicle_number(text) to service_role;

-- Prevent a concurrent registration between the collision check and the rewrite.
lock table public.vehicles in share row exclusive mode;
do $$
declare invalid uuid; collision text;
begin
 select v.id into invalid from public.vehicles v where nullif(trim(v.platform_number),'') is not null
 and public.canonical_vehicle_number(v.platform_number) !~ '^LG-VEH-[A-Z0-9]+(-[A-Z0-9]+)*$' order by id limit 1;
 if found then raise exception 'VEHICLE_NUMBER_REVIEW_REQUIRED for vehicle %',invalid;end if;
 select n into collision from (
  select coalesce(public.canonical_vehicle_number(nullif(trim(platform_number),'')),'LG-VEH-'||upper(replace(id::text,'-',''))) as n from public.vehicles
 ) numbers group by n having count(*)>1 order by n limit 1;
 if found then raise exception 'VEHICLE_NUMBER_COLLISION_REVIEW_REQUIRED for %',collision;end if;
end $$;

create or replace function public.set_vehicle_platform_number() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
declare assigned text;
begin
 if tg_op='UPDATE' then
  assigned:=public.canonical_vehicle_number(nullif(trim(old.platform_number),''));
  if assigned is not null then
   if nullif(trim(new.platform_number),'') is not null and public.canonical_vehicle_number(new.platform_number)<>assigned then
    raise exception 'VEHICLE_NUMBER_IS_IMMUTABLE' using errcode='23514';
   end if;
   new.platform_number:=assigned;
   return new;
  end if;
 end if;
 new.platform_number:=coalesce(public.canonical_vehicle_number(nullif(trim(new.platform_number),'')),'LG-VEH-'||upper(replace(new.id::text,'-','')));
 return new;
end $$;
revoke all on function public.set_vehicle_platform_number() from public,anon,authenticated;
grant execute on function public.set_vehicle_platform_number() to service_role;
create trigger set_vehicle_platform_number before insert or update of platform_number on public.vehicles
 for each row execute function public.set_vehicle_platform_number();
update public.vehicles set platform_number=platform_number
 where platform_number is null or platform_number !~ '^LG-VEH-[A-Z0-9]+(-[A-Z0-9]+)*$';
alter table public.vehicles alter column platform_number set not null;
alter table public.vehicles add constraint vehicle_platform_number_format check(platform_number ~ '^LG-VEH-[A-Z0-9]+(-[A-Z0-9]+)*$');

-- Preserve the existing security modes, ACLs, privacy filters and query plans.
-- Fail if a known input changed underneath us instead of silently dropping compatibility.
do $$
declare fn regprocedure; def text; rec record;
begin
 for rec in select * from (values
  ('public.create_provider_vehicle(uuid,jsonb)', '''LG-TRK-''||upper(substr', '''LG-VEH-''||upper(substr'),
  ('public.demo_world_execute_duty(bigint,uuid)', 'vehicle.platform_number<>''LG-TRK-F0105''','vehicle.platform_number<>''LG-VEH-F0105'''),
  ('public.recover_provider_tracking_pre_route_map(uuid,uuid,jsonb)', 'platform_number=trim(command->>''vehicle_id'')','platform_number=public.canonical_vehicle_number(command->>''vehicle_id'')'),
  ('public.tracking_request_targets(uuid,text,uuid)','position(lower(term) in lower(concat_ws('' '',i.platform_number','position(lower(public.canonical_vehicle_number(term)) in lower(concat_ws('' '',i.platform_number'),
  ('public.managed_admin_operations_page(uuid,text,text,integer,integer)','left(trim(coalesce(search_text,'''')),80)','left(public.canonical_vehicle_number(coalesce(search_text,'''')),80)'),
  ('public.capacity_payload_matches_pre_route_space(jsonb,jsonb)','lower(trim(query->>''q''))','lower(public.canonical_vehicle_number(query->>''q''))'),
  ('public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)','lower(nullif(trim(query->>''q''),'''')) as search_text','lower(nullif(public.canonical_vehicle_number(query->>''q''),'''')) as search_text')
 ) as changes(signature,original,replacement)
 loop
  fn:=rec.signature::regprocedure;def:=pg_get_functiondef(fn);
  if strpos(def,rec.original)=0 then raise exception 'VEHICLE_NUMBER_INPUT_CONTRACT_CHANGED for %',fn;end if;
  execute replace(def,rec.original,rec.replacement);
 end loop;
end $$;

notify pgrst,'reload schema';
commit;
