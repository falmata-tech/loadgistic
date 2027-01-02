-- FEAT-MKT-001. A transporter result must have a vehicle in the selected
-- Dispatch roster. Never derive a team's actual groups from vehicle type.
begin;
set local lock_timeout='3s';
create function public.dispatch_transporter_search(
 search_scope text, query jsonb, requested_page integer,
 actor_user_id uuid default null, target_workspace_id uuid default null
) returns jsonb language plpgsql stable security invoker
 set search_path=pg_catalog,pg_temp set jit=off as $$
declare
 page_number integer:=greatest(1,least(coalesce(requested_page,1),10000));
 vehicles jsonb[]:='{}';
 batch jsonb[];
 last_update timestamptz;
 last_id uuid;
 answer jsonb;
begin
 if jsonb_typeof(query) is distinct from 'object' or length(query->>'q')>120 then
  raise exception 'INVALID_SEARCH';
 end if;
 if search_scope='GROUP' then
  if actor_user_id is null or target_workspace_id is null or nullif(query->>'dispatch_group','') is null
    or query - 'q' - 'dispatch_group' <> '{}'::jsonb then raise exception 'INVALID_BUSINESS_INPUT';end if;
  -- The map rechecks access, grant, current connection and membership for
  -- this actor on each read. The group limit is 50 vehicles.
  vehicles:=array(select payload from public.business_capacity_filtered_page(
   actor_user_id,target_workspace_id,null,null,100,query));
 elsif search_scope='DEMO' then
  if actor_user_id is not null or target_workspace_id is not null or query ? 'dispatch_group' then
   raise exception 'INVALID_SEARCH';
  end if;
  -- The public map returns up to 16 rows plus a look-ahead row. Include
  -- the latter once, then continue strictly after it, within this snapshot.
  loop
   batch:=array(select payload from public.demo_dispatch_page(query - 'viewport',last_update,last_id,16)
    with ordinality as d(payload,n) order by d.n);
   vehicles:=vehicles||batch;
   exit when cardinality(batch)<17;
   if batch[17]->>'updated_at' is null or batch[17]->>'id' is null or
     ((batch[17]->>'updated_at')::timestamptz,(batch[17]->>'id')::uuid)>=(last_update,last_id)
    then raise exception 'INVALID_DEMO_CURSOR';end if;
   last_update:=(batch[17]->>'updated_at')::timestamptz;
   last_id:=(batch[17]->>'id')::uuid;
  end loop;
 else raise exception 'INVALID_SEARCH';
 end if;

 -- Only emit account fields. No vehicle ID, driver, location, phone or
 -- route survives the projection. Calculate the rank once per transporter.
 with matches as (
  select item->>'provider_handle' as handle,item->>'provider_name' as title,
   item->>'provider_organization_id' as organization_id,item->>'provider_profile_id' as profile_id,
   min(item->>'vehicle_id') as vehicle_id,count(distinct item->>'vehicle_id') as matching_trucks
  from unnest(vehicles) item
  where search_scope='GROUP' or (item->>'current_signal_geometry_visible')::boolean is true
  group by 1,2,3,4
 ), providers as materialized (
  select handle,title,matching_trucks,
   public.capacity_example_account(organization_id::uuid,profile_id::uuid) is true as example,
   public.capacity_search_metadata(jsonb_build_object('provider_organization_id',organization_id,
     'provider_profile_id',profile_id,'vehicle_id',vehicle_id)) as meta
  from matches
 ), entries as (
  select 'PROVIDER:'||handle as key,meta->>'kind' as kind,title,meta->>'headline' as subtitle,
    left(meta->>'about',220) as description,handle as identifier,handle,null::text as capacity_id,
    meta->>'city' as city,null::text as status,title as owner,null::text as driver,
    coalesce(meta->'owner_documents','[]') as documents,meta->>'account_name' as account_name,
    meta->>'manager_name' as manager_name,example,matching_trucks,
    public.capacity_text_score(query->>'q',concat_ws(' ',title,handle,meta->>'account_name',meta->>'manager_name'),
      concat_ws(' ',meta->>'headline',meta->>'about',meta->>'city',title)) as score
  from providers where search_scope='GROUP' or example
 ), ranked as (
  select *,row_number() over(order by score desc,case kind when 'COMPANY' then 0 when 'OWNER_OPERATOR' then 1 else 2 end,
    lower(title),key) as position from entries
 )
 select jsonb_build_object(
   'items',coalesce(jsonb_agg(to_jsonb(r)-'score'-'position' order by position)
      filter(where position>(page_number-1)*15 and position<=page_number*15),'[]'::jsonb),
   'total',count(*),'page',page_number,'pageSize',15,'hasMore',count(*)>page_number*15)
 into answer from ranked r;
 return answer;
end $$;
revoke all on function public.dispatch_transporter_search(text,jsonb,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function public.dispatch_transporter_search(text,jsonb,integer,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
