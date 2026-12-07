-- FEAT-ENT-001. An office city identifies a catalogue place, not a precise address.
alter table public.business_workspaces
 add column city_place_ref text references public.place_catalog(id);
create index business_workspaces_city_place_idx on public.business_workspaces(city_place_ref) where city_place_ref is not null;

create function public.business_office_city(place_key text, legacy_label text)
returns table(place_ref text, city_label text)
language plpgsql stable set search_path=pg_catalog,pg_temp as $$
declare matches integer; countries integer; latitude_span double precision; longitude_span double precision;
begin
 if place_key is null and legacy_label is null then
  return query select null::text,null::text;
  return;
 end if;

 with candidates as (
  select p.id,p.name,p.country_code,p.latitude,p.longitude,concat_ws(', ',p.name,
   case when lower(p.parent_name)<>lower(p.name) then p.parent_name end,p.country_name) as label
  from public.place_catalog p
  where p.place_type in('city','town')
   and (p.id=place_key or place_key is null and p.normalized_name=lower(split_part(legacy_label,',',1)))
 ), exact_matches as (
  select id,country_code,latitude,longitude,case when length(label)<=100 then label else left(name,100) end as label
  from candidates
  where place_key is not null or lower(legacy_label) in(lower(name),lower(label))
 )
 select count(*),count(distinct country_code),max(latitude)-min(latitude),max(longitude)-min(longitude),
  (array_agg(id order by id not like 'builtin:%',id))[1],
  (array_agg(label order by id not like 'builtin:%',id))[1]
 into matches,countries,latitude_span,longitude_span,place_ref,city_label from exact_matches;
 -- Built-in and imported records for one city can share its name. Distinct
 -- places with the same label require an explicit catalogue selection.
 if matches=0 or countries<>1 or latitude_span>0.12 or longitude_span>0.12 then raise exception 'BUSINESS_CITY_REQUIRED';end if;
 return next;
end $$;
revoke all on function public.business_office_city(text,text) from public,anon,authenticated,service_role;

-- Keep the current permissions, identity and version checks in the live definitions.
do $migration$
declare substitution record; definition text;
begin
 for substitution in select * from (values
  ('public.business_workspace_summary(uuid,uuid)',
   $old$'city',w.city,$old$,
   $new$'city',w.city,'cityPlaceRef',w.city_place_ref,$new$),
  ('public.business_workspace_create(uuid,jsonb)',
   $old$kind_value text:=command->>'kind'; city_value text:=nullif(trim(command->>'city'),'');$old$,
   $new$kind_value text:=command->>'kind'; city_value text:=nullif(trim(command->>'city'),''); city_ref text;$new$),
  ('public.business_workspace_create(uuid,jsonb)',
   $old$k not in('name','handle','kind','city'))$old$,
   $new$k not in('name','handle','kind','city','cityPlaceRef'))$new$),
  ('public.business_workspace_create(uuid,jsonb)',
   $old$ perform public.business_prepare_identity(actor_user_id);$old$,
   $new$ if command?'cityPlaceRef' and (command?'city' or jsonb_typeof(command->'cityPlaceRef') not in('string','null') or length(command->>'cityPlaceRef') not between 1 and 150) then raise exception 'INVALID_BUSINESS_INPUT';end if;
 select c.place_ref,c.city_label into city_ref,city_value from public.business_office_city(command->>'cityPlaceRef',city_value) c;
 perform public.business_prepare_identity(actor_user_id);$new$),
  ('public.business_workspace_create(uuid,jsonb)',
   $old$insert into public.business_workspaces(id,name,handle,kind,city,review_workspace)
 values(workspace,label,slug,kind_value,city_value,public.business_review_identity(actor_user_id));$old$,
   $new$insert into public.business_workspaces(id,name,handle,kind,city,city_place_ref,review_workspace)
 values(workspace,label,slug,kind_value,city_value,city_ref,public.business_review_identity(actor_user_id));$new$),
  ('public.business_workspace_command(uuid,uuid,jsonb)',
   $old$key_value text; allowed_keys text[];$old$,
   $new$key_value text; allowed_keys text[]; city_value text; city_ref text;$new$),
  ('public.business_workspace_command(uuid,uuid,jsonb)',
   $old$array['action','expectedVersion','name','city']$old$,
   $new$array['action','expectedVersion','name','city','cityPlaceRef']$new$),
  ('public.business_workspace_command(uuid,uuid,jsonb)',
   $old$  update public.business_workspaces set name=trim(command->>'name'),city=nullif(trim(command->>'city'),'') where id=target_workspace_id;$old$,
   $new$  if command?'cityPlaceRef' and (command?'city' or jsonb_typeof(command->'cityPlaceRef') not in('string','null') or length(command->>'cityPlaceRef') not between 1 and 150) then raise exception 'INVALID_BUSINESS_INPUT';end if;
  city_value:=nullif(trim(command->>'city'),'');
  if (not(command?'cityPlaceRef') and (not(command?'city') or city_value is not distinct from business.city))
   or (command?'cityPlaceRef' and business.city_place_ref is not null and command->>'cityPlaceRef'=business.city_place_ref) then
   city_ref:=business.city_place_ref;
   city_value:=business.city;
  else
   select c.place_ref,c.city_label into city_ref,city_value from public.business_office_city(command->>'cityPlaceRef',city_value) c;
  end if;
  update public.business_workspaces set name=trim(command->>'name'),city=city_value,city_place_ref=city_ref where id=target_workspace_id;$new$)
 ) as patch(signature,before,after) loop
  definition:=pg_get_functiondef(substitution.signature::regprocedure);
  if strpos(definition,substitution.before)=0 then raise exception 'OFFICE_CITY_MIGRATION_TARGET_CHANGED: %',substitution.signature;end if;
  execute replace(definition,substitution.before,substitution.after);
 end loop;
end $migration$;
