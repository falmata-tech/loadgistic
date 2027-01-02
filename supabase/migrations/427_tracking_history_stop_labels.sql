-- FEAT-TRK-001. Match the driver's home labels in authorized tracking history.
-- Keep normal paging and exact-reference lookup. Restrict stop lookup to
-- the current page of unfinished local jobs, under the same access check.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create or replace function public.provider_tracking_history(actor_user_id uuid, requested_page integer, requested_reference text)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare
  workspace jsonb:=public.provider_tracking_workspace(actor_user_id,1);
  reference text:=upper(btrim(coalesce(requested_reference,'')));
  page_size constant integer:=20;
  requested integer:=greatest(1,least(coalesce(requested_page,1),1000000));
  result jsonb;
begin
  if length(reference)>40 then raise exception 'INVALID_TRACKING_INPUT';end if;
  if not coalesce((workspace->'access'->>'can_manage_tracking')::boolean,false) then
    return workspace||jsonb_build_object('shipments','[]'::jsonb,'page',1,'pageCount',1);
  end if;

  with authorized as materialized (
    select s.id,s.code,s.origin,s.destination,s.cargo_summary,s.operational_status,s.updated_at,
      s.assigned_vehicle_id,s.assigned_driver_user_id
    from public.provider_shipments s
    where (reference='' or s.code=reference)
      and (s.assigned_driver_user_id=actor_user_id
        or s.provider_organization_id in (select m.organization_id from public.organization_members m
          where m.user_id=actor_user_id and m.membership_role='OWNER')
        or s.provider_profile_id in (select p.id from public.provider_profiles p where p.user_id=actor_user_id))
      and public.provider_tracking_actor_owns_shipment(actor_user_id,s.id)
  ), pages as (
    select greatest(1,ceil(count(*)::numeric/page_size)::integer) as count from authorized
  ), current_page as (
    select least(requested,count) as number,count from pages
  ), window_rows as (
    select a.id,a.code,a.origin,a.destination,a.cargo_summary,a.operational_status,a.updated_at,
      vehicle.platform_number,vehicle.make as vehicle_make,vehicle.model as vehicle_model,driver.full_name as driver_name
    from authorized a join public.vehicles vehicle on vehicle.id=a.assigned_vehicle_id
    join public.profiles driver on driver.id=a.assigned_driver_user_id
    order by a.updated_at desc,a.id desc
    offset ((select number from current_page)-1)*page_size limit page_size
  ), local_stops as materialized (
    select w.*,case when w.origin=w.destination
     and w.operational_status in ('CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE')
     then public.tracking_shipment_stops(actor_user_id,w.id) end as stops
    from window_rows w
  ), summaries as (
    select w.id,w.code,w.cargo_summary,w.operational_status,w.updated_at,
      w.platform_number,w.vehicle_make,w.vehicle_model,w.driver_name,
      coalesce(nullif(trim(w.stops->0->>'label'),''),w.origin) as origin,
      coalesce(nullif(trim(w.stops->-1->>'label'),''),w.destination) as destination
    from local_stops w
  )
  select jsonb_build_object('shipments',coalesce((select jsonb_agg(to_jsonb(w) order by w.updated_at desc,w.id desc) from summaries w),'[]'::jsonb),
    'page',number,'pageCount',count)
  into result from current_page;
  return workspace||result;
end $$;

revoke all on function public.provider_tracking_history(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.provider_tracking_history(uuid,integer,text) to service_role;
notify pgrst,'reload schema';
commit;
