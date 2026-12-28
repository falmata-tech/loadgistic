-- FEAT-CON-001. Owner-authored profile fields only. Operational data,
-- shipment lanes, private vehicles and contact records are never imported.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

create function loadgistic_identity.valid_logistics_choices(services text[],vehicles text[])
returns boolean language sql immutable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select cardinality(services)<=3 and cardinality(vehicles)<=13
  and coalesce(array_ndims(services),1)=1 and coalesce(array_ndims(vehicles),1)=1
  and cardinality(services)=(select count(distinct value) from unnest(services) value)
  and cardinality(vehicles)=(select count(distinct value) from unnest(vehicles) value)
  and services <@ array['Freight brokerage','Freight forwarding','Third-party logistics']
  and vehicles <@ array['Cargo van','Pickup truck','Pickup stake body','Mini Open Body Truck',
   'Mini Stake Body Truck','Mini Box Truck','Light Stake Body Truck','Light Box Truck',
   'Medium Stake Body Truck','Medium Box Truck','Heavy Rigid Stake Body Truck',
   'Heavy Rigid Stake Body Truck + Trailer','Tractor + Dry Van Trailer']
$$;

create table loadgistic_identity.logistics_offerings(
 workspace_id uuid primary key references public.business_workspaces(id) on delete cascade,
 services text[] not null, vehicles text[] not null,
 constraint valid_logistics_choices check (loadgistic_identity.valid_logistics_choices(services,vehicles))
);
create table loadgistic_identity.logistics_coverage(
 workspace_id uuid not null references loadgistic_identity.logistics_offerings on delete cascade,
 lane boolean not null,
 ordinal smallint not null check (ordinal between 1 and 8),
 origin text not null references public.place_catalog(id),
 destination text references public.place_catalog(id),
 primary key (workspace_id,lane,ordinal),
 unique nulls not distinct (workspace_id,origin,destination),
 check (lane=(destination is not null) and origin is distinct from destination)
);
alter table loadgistic_identity.logistics_offerings enable row level security;
alter table loadgistic_identity.logistics_coverage enable row level security;
revoke all on loadgistic_identity.logistics_offerings,loadgistic_identity.logistics_coverage
 from public,anon,authenticated,service_role;
create index logistics_offerings_services on loadgistic_identity.logistics_offerings using gin(services);
create index logistics_offerings_vehicles on loadgistic_identity.logistics_offerings using gin(vehicles);
create index logistics_coverage_origin on loadgistic_identity.logistics_coverage(origin,destination,workspace_id);
create index logistics_coverage_destination on loadgistic_identity.logistics_coverage(destination,workspace_id) where lane;

-- The picker can offer OSM and built-in rows for the same town. Resolve
-- candidate IDs once per search. Never join on city text alone.
create function loadgistic_identity.logistics_locality(ref text)
returns text[] language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select array_agg(p.id)
 from public.place_catalog q join public.place_catalog p
 on p.id=q.id or (q.normalized_name=p.normalized_name and q.country_code=p.country_code
  and (p.parent_name is null or q.parent_name is null or p.parent_name=q.parent_name)
  and power(sin(radians(p.latitude-q.latitude)/2),2)
     +cos(radians(p.latitude))*cos(radians(q.latitude))*power(sin(radians(p.longitude-q.longitude)/2),2)
     <=power(sin(5.0/(2*6371)),2))
 where q.id=ref and q.place_type in ('city','town') and p.place_type in ('city','town')
$$;

create function loadgistic_identity.logistics_offering_fields(workspace uuid)
returns jsonb language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 with points as (
  select c.lane,c.ordinal,
   jsonb_build_object('placeRef',a.id,'label',concat_ws(', ',a.name,a.country_name)) as pickup,
   jsonb_build_object('placeRef',b.id,'label',concat_ws(', ',b.name,b.country_name)) as delivery
  from loadgistic_identity.logistics_coverage c
   join public.place_catalog a on a.id=c.origin and a.place_type in ('city','town')
   left join public.place_catalog b on b.id=c.destination and b.place_type in ('city','town')
  where c.workspace_id=workspace and (not c.lane or b.id is not null)
 )
 select jsonb_build_object(
  'services',coalesce(o.services,'{}'::text[]),'vehicles',coalesce(o.vehicles,'{}'::text[]),
  'areas',coalesce((select jsonb_agg(pickup order by ordinal) from points where not lane),'[]'::jsonb),
  'lanes',coalesce((select jsonb_agg(jsonb_build_object('from',pickup,'to',delivery) order by ordinal)
                     from points where lane),'[]'::jsonb))
 from (values(workspace)) w(id) left join loadgistic_identity.logistics_offerings o on w.id=o.workspace_id
$$;

create function public.logistics_public_profile_settings(actor_user_id uuid,target_workspace_id uuid,structured boolean)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare settings jsonb;
begin
 settings:=public.logistics_public_profile_settings(actor_user_id,target_workspace_id);
 return settings||case when structured then loadgistic_identity.logistics_offering_fields(target_workspace_id) else '{}'::jsonb end;
end $$;

-- One lock, version and audit event for the entire edit. Null arrays as a
-- group mean an older client is editing only its existing fields.
create function public.save_logistics_public_profile(actor_user_id uuid,target_workspace_id uuid,expected_revision bigint,
 published boolean,bio text,coverage text,phone text,
 service_types text[],vehicle_types text[],area_refs text[],pickup_refs text[],delivery_refs text[])
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare workspace public.business_workspaces; current_offer loadgistic_identity.logistics_offerings;
 structured boolean:=num_nonnulls(service_types,vehicle_types,area_refs,pickup_refs,delivery_refs)>0;
 changed boolean:=false;
begin
 if expected_revision is null or expected_revision<1 or published is null or bio is null or coverage is null
  or char_length(bio)>280 or bio~'[[:cntrl:]]' or char_length(coverage)>120 or coverage~'[[:cntrl:]]'
  or (phone is not null and phone !~ '^\+[1-9][0-9]{6,14}$')
 then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 select w.* into workspace from public.business_workspaces w
 where w.id=target_workspace_id and w.kind='BROKER' and not w.review_workspace for update;
 if not found or not public.business_workspace_permission(actor_user_id,target_workspace_id,'OWNER')
 then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
 if workspace.version<>expected_revision then raise exception 'LOGISTICS_PROFILE_REVISION_CONFLICT';end if;
 if published and not loadgistic_identity.logistics_public_eligible(workspace)
 then raise exception 'LOGISTICS_PROFILE_INELIGIBLE';end if;
 select * into current_offer from loadgistic_identity.logistics_offerings where workspace_id=workspace.id;
 if structured then
  if num_nulls(service_types,vehicle_types,area_refs,pickup_refs,delivery_refs)>0
   or not loadgistic_identity.valid_logistics_choices(service_types,vehicle_types)
   or cardinality(area_refs)>8 or cardinality(pickup_refs)>8 or cardinality(delivery_refs)<>cardinality(pickup_refs)
   or coalesce(array_ndims(area_refs),1)<>1 or coalesce(array_ndims(pickup_refs),1)<>1 or coalesce(array_ndims(delivery_refs),1)<>1
   or exists(select from unnest(area_refs||pickup_refs||delivery_refs) ref where not exists(
    select from public.place_catalog p where p.id=ref and p.place_type in ('city','town')))
  then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
  if exists(select from unnest(area_refs) with ordinality a(ref,i),unnest(area_refs) with ordinality b(ref,i)
      where a.i<b.i and b.ref=any(loadgistic_identity.logistics_locality(a.ref)))
   or exists(select from unnest(pickup_refs,delivery_refs) with ordinality a(x,y,i)
      where a.y=any(loadgistic_identity.logistics_locality(a.x))
       or exists(select from unnest(pickup_refs,delivery_refs) with ordinality b(x,y,i)
          where b.i>a.i and b.x=any(loadgistic_identity.logistics_locality(a.x))
            and b.y=any(loadgistic_identity.logistics_locality(a.y))))
  then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;

  changed:=service_types<>coalesce(current_offer.services,'{}'::text[])
     or vehicle_types<>coalesce(current_offer.vehicles,'{}'::text[])
     or area_refs<>array(select origin from loadgistic_identity.logistics_coverage where workspace_id=workspace.id and not lane order by ordinal)
     or pickup_refs<>array(select origin from loadgistic_identity.logistics_coverage where workspace_id=workspace.id and lane order by ordinal)
     or delivery_refs<>array(select destination from loadgistic_identity.logistics_coverage where workspace_id=workspace.id and lane order by ordinal);
  if changed then
   delete from loadgistic_identity.logistics_offerings where workspace_id=workspace.id;
   if cardinality(service_types||vehicle_types||area_refs||pickup_refs)>0 then
    insert into loadgistic_identity.logistics_offerings values(workspace.id,service_types,vehicle_types);
    insert into loadgistic_identity.logistics_coverage(workspace_id,lane,ordinal,origin,destination)
     select workspace.id,false,i,ref,null from unnest(area_refs) with ordinality a(ref,i)
     union all select workspace.id,true,i,x,y from unnest(pickup_refs,delivery_refs) with ordinality a(x,y,i);
   end if;
  end if;
 elsif published and not workspace.public_profile_published and current_offer.workspace_id is not null then
  -- A legacy client cannot see what it is about to publish.
  raise exception 'LOGISTICS_PROFILE_REVISION_CONFLICT';
 end if;
 if changed or (workspace.public_profile_published,workspace.public_profile_bio,workspace.public_profile_coverage,workspace.public_profile_phone)
  is distinct from (published,bio,coverage,phone) then
  update public.business_workspaces set public_profile_published=published,public_profile_bio=bio,
   public_profile_coverage=coverage,public_profile_phone=phone,version=version+1,updated_at=clock_timestamp()
  where id=workspace.id returning * into workspace;
  insert into public.business_workspace_audit(workspace_id,actor_user_id,action)
  values(target_workspace_id,actor_user_id,'PUBLIC_LOGISTICS_PROFILE_CHANGED');
 end if;
 return loadgistic_identity.logistics_public_settings(workspace)
     ||case when structured then loadgistic_identity.logistics_offering_fields(workspace.id) else '{}'::jsonb end;
end $$;

create or replace function public.save_logistics_public_profile(actor_user_id uuid,target_workspace_id uuid,expected_revision bigint,
 published boolean,bio text,coverage text,phone text)
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select public.save_logistics_public_profile($1,$2,$3,$4,$5,$6,$7,null,null,null,null,null)
$$;

-- Keep the visible-fields and audience checks shared across all clients.
-- Match before pagination. Enrich only detailed cards on the selected page.
create function public.logistics_directory_page(search_text text,after_handle text,only_handle text,
 hide_examples boolean,viewer_id uuid,include_basic boolean,service_types text[],vehicle_types text[],
 area_ref text,pickup_ref text,delivery_ref text)
returns setof jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare query text:=lower(search_text);
 escaped_query text:=replace(replace(replace(query,'\','\\'),'%','\%'),'_','\_');
 digits text:=case when query ~ '^\+?[0-9 ().-]+$' then regexp_replace(query,'[^0-9]','','g') end;
 handle_query text:=ltrim(escaped_query,'@');
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);
 structured boolean:=num_nonnulls(service_types,vehicle_types,area_ref,pickup_ref,delivery_ref)>0;
 filtered boolean:=coalesce(cardinality(service_types)>0,false) or coalesce(cardinality(vehicle_types)>0,false)
           or num_nonnulls(area_ref,pickup_ref,delivery_ref)>0;
 area_ids text[]:=loadgistic_identity.logistics_locality(area_ref);
 pickup_ids text[]:=loadgistic_identity.logistics_locality(pickup_ref);
 delivery_ids text[]:=loadgistic_identity.logistics_locality(delivery_ref);
begin
 if query is null or char_length(query)>100 or query~'[[:cntrl:]]' or after_handle is null or only_handle is null
  or (after_handle<>'' and after_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$')
  or (only_handle<>'' and (only_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or query<>'' or after_handle<>'' or filtered))
  or include_basic is null or hide_examples is null
  or (structured and loadgistic_identity.valid_logistics_choices(service_types,vehicle_types) is not true)
  or num_nonnulls(pickup_ref,delivery_ref)=1 or (area_ref is not null and (area_ids is null or pickup_ref is not null))
  or (pickup_ref is not null and (pickup_ids is null or delivery_ids is null or delivery_ref=any(pickup_ids)))
 then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 return query
 with candidates as materialized (
  select w.id,w.handle,w.name,w.public_profile_bio,w.public_profile_coverage,w.public_profile_phone,
   p.name office,p.country_name,flags.example,flags.detailed
  from public.business_workspaces w
  left join public.place_catalog p on p.id=w.city_place_ref and p.place_type in ('city','town')
  left join loadgistic_identity.logistics_offerings o on o.workspace_id=w.id and structured and w.public_profile_published
  cross join lateral (
   select query='' or (handle_query<>'' and w.handle collate "C" like handle_query||'%')
    or (query not like '@%' and strpos(lower(w.name),query)>0)
    or (service_pattern is not null and lower(w.name) ~ service_pattern) as identity_match,
    (query not like '@%' and digits is null and (
      strpos(lower(p.name),query)>0
      or strpos(lower(w.public_profile_coverage),query)>0
      or strpos(lower(w.public_profile_bio),query)>0
      or (o.workspace_id is not null and (
       strpos(lower(array_to_string(o.services||o.vehicles,' ')),query)>0
       or exists(select from loadgistic_identity.logistics_coverage c
        join public.place_catalog lc on lc.id in(c.origin,c.destination) and lc.place_type in ('city','town')
        where c.workspace_id=w.id and strpos(lower(lc.name),query)>0)))))
     or (service_pattern is not null and (lower(w.public_profile_bio) ~ service_pattern
        or lower(array_to_string(o.services,' ')) ~ service_pattern)) as details_match,
    length(digits) between 7 and 15 and w.public_profile_phone='+'||digits as phone_match
   offset 0
  ) matches
  cross join lateral (
   select loadgistic_identity.is_example_subject('BUSINESS',w.id) as example,
    case when w.public_profile_published and p.id is not null then public.business_network_active(w.id) else false end as detailed
   where (matches.identity_match or (w.public_profile_published and (matches.details_match or matches.phone_match)))
    and loadgistic_identity.logistics_directory_identity(w)
   offset 0
  ) flags
  where w.active and w.kind='BROKER' and not w.review_workspace
   and w.handle collate "C">after_handle and (only_handle='' or w.handle=only_handle)
   and (flags.detailed or (include_basic and viewer_id is not null and not filtered))
   and (matches.identity_match or (flags.detailed and (matches.details_match or (matches.phone_match and not flags.example))))
   and (not filtered or (
      (cardinality(service_types)=0 or o.services && service_types)
      and (cardinality(vehicle_types)=0 or o.vehicles && vehicle_types)
      and (area_ids is null or exists(select from loadgistic_identity.logistics_coverage c
           where c.workspace_id=w.id and (c.origin=any(area_ids) or c.destination=any(area_ids))))
      and (pickup_ids is null or exists(select from loadgistic_identity.logistics_coverage c
           where c.workspace_id=w.id and c.origin=any(pickup_ids) and c.destination=any(delivery_ids)))))
   and case (select loadgistic_identity.directory_audience(viewer_id))
    when 'ALL' then (not hide_examples or not flags.example)
    when 'REAL' then not flags.example
    when 'DEMO' then flags.example and flags.detailed
    else false end
  order by w.handle collate "C" limit 13
 )
 select jsonb_build_object('handle',r.handle,'name',r.name,'example',r.example,
  'city',case when r.detailed then concat_ws(', ',r.office,r.country_name) else '' end,
  'bio',case when r.detailed then r.public_profile_bio else '' end,
  'coverage',case when r.detailed then r.public_profile_coverage else '' end,
  'phone',case when r.detailed and not r.example then r.public_profile_phone end)
  ||case when structured and r.detailed then loadgistic_identity.logistics_offering_fields(r.id) else '{}'::jsonb end
 from candidates r order by r.handle collate "C";
end $$;

create or replace function public.logistics_directory_page(search_text text,after_handle text,only_handle text,
 hide_examples boolean,viewer_id uuid,include_basic boolean)
returns setof jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select * from public.logistics_directory_page($1,$2,$3,$4,$5,$6,null,null,null,null,null)
$$;

revoke all on function loadgistic_identity.valid_logistics_choices(text[],text[]),
 loadgistic_identity.logistics_locality(text),loadgistic_identity.logistics_offering_fields(uuid)
 from public,anon,authenticated,service_role;
revoke all on function public.logistics_public_profile_settings(uuid,uuid,boolean),
 public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text,text[],text[],text[],text[],text[]),
 public.logistics_directory_page(text,text,text,boolean,uuid,boolean,text[],text[],text,text,text)
 from public,anon,authenticated,service_role;
grant execute on function public.logistics_public_profile_settings(uuid,uuid,boolean),
 public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text,text[],text[],text[],text[],text[]),
 public.logistics_directory_page(text,text,text,boolean,uuid,boolean,text[],text[],text,text,text)
 to service_role;
notify pgrst,'reload schema';
commit;
