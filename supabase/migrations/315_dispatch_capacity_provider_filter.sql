-- FEAT-CAP-001. Apply a workspace's selected providers before the feed cursor.
begin;
set local lock_timeout='3s';

do $patch$
declare
 definition text:=pg_get_functiondef('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 anchor text:=$anchor$ and public.capacity_search_matches(payload,query - 'photo_present' - 'photo_max_age_hours')$anchor$;
 provider_match text:=$match$
 and (not (query ? 'provider_handles') or case when jsonb_typeof(query->'provider_handles')='array' then
   jsonb_array_length(query->'provider_handles') between 1 and 32
   and (query->'provider_handles') ? lower(payload->>'provider_handle')
   else false end)
$match$;
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1
   then raise exception 'DISPATCH_CAPACITY_PROVIDER_FILTER_DRIFT';end if;
 execute replace(definition,anchor,provider_match||anchor);
end $patch$;

-- The selector sees the same authorized, eligible providers as its unfiltered
-- map. It also includes private grants without a public directory listing.
create function public.business_capacity_provider_options(actor_user_id uuid,target_workspace_id uuid)
returns table(handle text,name text) language plpgsql stable security definer
set search_path=pg_catalog,pg_temp as $$
begin
 if not public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') then
  raise exception 'BUSINESS_FORBIDDEN';
 end if;
 return query
  select lower(r.payload->>'provider_handle'),min(r.payload->>'provider_name')
  from public.business_capacity_rows(actor_user_id,target_workspace_id,null,null,100,'{}'::jsonb) r
  where (r.payload->>'provider_handle') ~* '^[a-z0-9][a-z0-9_-]{1,63}$' and nullif(r.payload->>'provider_name','') is not null
  group by lower(r.payload->>'provider_handle')
  order by min(r.payload->>'provider_name'),lower(r.payload->>'provider_handle');
end $$;
revoke all on function public.business_capacity_provider_options(uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_capacity_provider_options(uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
