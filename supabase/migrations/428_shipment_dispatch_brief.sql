-- FEAT-TRK-001. A per-shipment choice, independent of vehicle groups and
-- the driver's public or shared reports. Existing jobs have no inferred type.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table public.tracking_sessions add column dispatch_operation text
 check(dispatch_operation in('GENERAL','FULL','SHARED','TERMINAL','LOCAL'));

-- Retain dispatch permissions, stop order validation, the original receipt
-- and terms transaction. The operation is part of that receipt's digest.
do $brief$
declare
 create_definition text:=pg_get_functiondef('loadgistic_tracking.create_session(uuid,jsonb,boolean)'::regprocedure);
 detail_definition text:=pg_get_functiondef('public.tracking_session_detail(uuid,uuid)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ($old$'clientRequestId','continuityTerms'$old$,$new$'clientRequestId','continuityTerms','dispatchOperation'$new$),
  ($old$workspace:=(command->>'workspaceId')::uuid;$old$,
   $new$if command?'dispatchOperation' and (jsonb_typeof(command->'dispatchOperation') is distinct from 'string'
    or command->>'dispatchOperation' not in ('GENERAL','FULL','SHARED','TERMINAL','LOCAL'))
   then raise exception 'INVALID_TRACKING_INPUT';end if;
 workspace:=(command->>'workspaceId')::uuid;$new$),
  ('pickup_date,delivery_date,broker_reference)','pickup_date,delivery_date,broker_reference,dispatch_operation)'),
  ($old$nullif(trim(command->>'brokerReference'),'')) returning * into s;$old$,
   $new$nullif(trim(command->>'brokerReference'),''),command->>'dispatchOperation') returning * into s;$new$)
 ) x(prior,replacement) loop
  if length(create_definition)-length(replace(create_definition,edit.prior,''))<>length(edit.prior)
  then raise exception 'SHIPMENT_OPERATION_CREATE_CHANGED';end if;
  create_definition:=replace(create_definition,edit.prior,edit.replacement);
 end loop;
 execute create_definition;
 if strpos(detail_definition,$old$'shipment',shipment);$old$)=0 then raise exception 'SHIPMENT_OPERATION_DETAIL_CHANGED';end if;
 execute replace(detail_definition,$old$'shipment',shipment);$old$,
  $new$'shipment',shipment)||case when s.dispatch_operation is not null and active
    and public.business_workspace_permission(actor_user_id,s.workspace_id,'TRACKING') is true
   then jsonb_build_object('dispatchOperation',s.dispatch_operation) else '{}'::jsonb end;$new$);
end $brief$;

-- Only augment the existing actor-scoped, eligible request list. Drivers
-- need to decide whether they can meet the windows before accepting.
-- Never send pins, labels, contacts, stop instructions or team group names.
create or replace function public.incoming_tracking_requests_with_terms(actor uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(jsonb_agg(r.item||jsonb_build_object('continuityTerms',public.tracking_terms_projection(actor,s))||
  jsonb_strip_nulls(jsonb_build_object('dispatchOperation',s.dispatch_operation,
   'pickupWindow',case when z.stops->0->>'windowStart' is not null then
    jsonb_build_object('start',z.stops->0->>'windowStart','end',z.stops->0->>'windowEnd') end,
   'deliveryWindow',case when z.stops->-1->>'windowStart' is not null then
    jsonb_build_object('start',z.stops->-1->>'windowStart','end',z.stops->-1->>'windowEnd') end))
  order by r.n),'[]'::jsonb)
 from jsonb_array_elements(public.incoming_tracking_requests(actor)) with ordinality as r(item,n)
 join public.tracking_sessions s on s.id=(r.item->>'id')::uuid
 left join loadgistic_tracking.stop_snapshots z on z.session_id=s.id and z.workspace_id=s.workspace_id
$$;
revoke all on function public.incoming_tracking_requests_with_terms(uuid) from public,anon,authenticated;
grant execute on function public.incoming_tracking_requests_with_terms(uuid) to service_role;
notify pgrst,'reload schema';
commit;
