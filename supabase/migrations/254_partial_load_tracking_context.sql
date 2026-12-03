-- FEAT-CAP-001 / FEAT-TRK-001. Other loads are disclosed only as a coarse trust state.
begin;
set local lock_timeout='5s';

create function public.partial_load_owner_context(target_vehicle_id uuid,skip_shipment_id uuid default null) returns text
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select case
  when (select coalesce(c.market_status,c.status::text) from public.capacities c
        where c.vehicle_id=target_vehicle_id order by c.updated_at desc,c.id desc limit 1) is distinct from 'PARTIAL' then null
  else (
    select case when count(*)=0 then 'UNCONFIRMED'
      when bool_and(exists(
        select 1 from public.tracking_sessions s
        where s.shipment_id=p.id and s.state='CONNECTED' and s.owner_user_id is not null
         and public.business_workspace_permission(s.owner_user_id,s.workspace_id,'OWNER')
         and public.business_network_licence_current(s.workspace_id)
      )) then 'VERIFIED' else 'UNVERIFIED' end
    from public.provider_shipments p
    where p.assigned_vehicle_id=target_vehicle_id and p.id is distinct from skip_shipment_id
      and (p.operational_status in('LOADING','IN_TRANSIT','UNLOADING')
   or p.operational_status='ISSUE' and exists(select 1 from public.provider_shipment_events e
    where e.shipment_id=p.id and e.event_type='STATUS' and e.status::text in('LOADING','IN_TRANSIT','UNLOADING')))
  ) end
$$;

create function public.business_shared_partial_load_context(target_workspace_id uuid,target_vehicle_id uuid) returns text
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public.partial_load_owner_context(target_vehicle_id)
 where exists(select 1 from public.account_capacity_grants g where g.recipient_kind='BUSINESS'
  and g.recipient_id=target_workspace_id and g.vehicle_id=target_vehicle_id and g.revoked_at is null
  and public.account_capacity_grant_valid(g.id))
$$;

do $change$
declare target record;definition text;
begin
 for target in select * from (values
 ('public.business_capacity_filtered_page(uuid,uuid,timestamp with time zone,uuid,integer,jsonb)',
  $old$return query select r.payload from public.business_capacity_rows$old$,
  $new$return query select r.payload || case when r.payload->>'status'='PARTIAL'
   then jsonb_build_object('partial_load_owners',public.partial_load_owner_context((r.payload->>'vehicle_id')::uuid))
   else '{}'::jsonb end from public.business_capacity_rows$new$),
 ('public.manage_tracking_request(uuid,uuid,jsonb)',
  $old$'label',t.label,'connected',t.connected)$old$,
  $new$'label',t.label,'connected',t.connected,'partialLoadOwners',
    public.business_shared_partial_load_context(s.workspace_id,t.vehicle_id))$new$),
 ('public.manage_tracking_request(uuid,uuid,jsonb)',
  $old$'selected',s.requested_label,'items'$old$,
  $new$'selected',s.requested_label,'selectedPartialLoadOwners',
    public.business_shared_partial_load_context(s.workspace_id,s.requested_vehicle_id),'items'$new$),
 ('public.incoming_tracking_requests(uuid)',
  $old$w.name as broker$old$,
  $new$w.name as broker,public.partial_load_owner_context(s.requested_vehicle_id) as "partialLoadOwners"$new$),
 ('public.provider_tracking_detail(uuid,text)',
  $old$return result||jsonb_build_object('can_add_partner',$old$,
  $new$return result||jsonb_build_object('partial_load_owners',
    public.partial_load_owner_context((select p.assigned_vehicle_id from public.provider_shipments p where p.id=shipment_id),shipment_id),
    'can_add_partner',$new$),
 ('public.tracking_session_detail(uuid,uuid)',
  $old$'requestExpired',s.state='PENDING_PROVIDER'$old$,
  $new$'partialLoadOwners',case when s.state='CONNECTED' and s.workspace_id is not null and
    (public.business_workspace_permission(actor_user_id,s.workspace_id,'TRACKING')
     or public.provider_tracking_actor_owns_shipment(actor_user_id,s.shipment_id))
    then public.partial_load_owner_context((select p.assigned_vehicle_id from public.provider_shipments p where p.id=s.shipment_id),s.shipment_id) end,
  'requestExpired',s.state='PENDING_PROVIDER'$new$)
 ) t(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(to_regprocedure(target.signature));
  if definition is null or strpos(definition,target.anchor)=0 then
   raise exception 'PARTIAL_LOAD_CONTEXT_DRIFT: %',target.signature;
  end if;
  execute replace(definition,target.anchor,target.replacement);
 end loop;
end
$change$;

revoke all on function public.partial_load_owner_context(uuid,uuid),public.business_shared_partial_load_context(uuid,uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
