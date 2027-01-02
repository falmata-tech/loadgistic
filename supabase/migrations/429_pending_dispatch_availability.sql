-- FEAT-TRK-001 / FEAT-CON-001. A valid offer can outlive a temporary
-- dispatch restriction. Keep decline and withdrawal open. Expose neither
-- the kind of restriction nor the other party to either participant.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function loadgistic_tracking.pending_dispatch_notice(vehicle uuid,team uuid)
returns jsonb language sql stable set search_path='' as $$
 select case
  when vehicle is null or team is null then '{}'::jsonb
  when not loadgistic_tracking.dispatch_available(vehicle,team)
    or loadgistic_tracking.vehicle_on_tracking_hold(vehicle)
   then '{"acceptancePaused":true}'::jsonb
  else '{}'::jsonb end
$$;
revoke all on function loadgistic_tracking.pending_dispatch_notice(uuid,uuid)
 from public,anon,authenticated,service_role;

-- Evaluate only after the original actor, selection and expiry checks.
-- The existing assignment guards remain authoritative on the write path.
do $notice$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('public.manage_tracking_request(uuid,uuid,jsonb)',
   $old$return jsonb_build_object('revision',s.revision,'selected',s.requested_label,$old$,
   $new$return loadgistic_tracking.pending_dispatch_notice(s.requested_vehicle_id,s.workspace_id)
   ||jsonb_build_object('revision',s.revision,'selected',s.requested_label,$new$),
  ('public.incoming_tracking_requests_with_terms(uuid)',
   $old$r.item||jsonb_build_object('continuityTerms',public.tracking_terms_projection(actor,s))$old$,
   $new$r.item||loadgistic_tracking.pending_dispatch_notice(s.requested_vehicle_id,s.workspace_id)
    ||jsonb_build_object('continuityTerms',public.tracking_terms_projection(actor,s))$new$)
 ) e(signature,prior,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior)
  then raise exception 'PENDING_DISPATCH_PROJECTION_CHANGED: %',edit.signature;end if;
  execute replace(definition,edit.prior,edit.replacement);
 end loop;
end $notice$;
notify pgrst,'reload schema';
commit;
