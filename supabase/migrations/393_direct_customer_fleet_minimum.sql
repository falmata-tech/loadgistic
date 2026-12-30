-- FEAT-TRK-001. Direct customer links are a fleet operation. An assigned
-- driver, a self-managed driver and an owner operator cannot issue one.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;

-- Apply the same threshold at issue, on every read and in the manager view.
-- Count each active vehicle once, even if it has several approved documents.
-- This view also checks expiry, revocation and the current vehicle identity.
create function loadgistic_tracking.direct_requirements(evidence uuid[],target_shipment_id uuid)
returns text[] language sql stable strict set search_path=pg_catalog,pg_temp as $$
 select loadgistic_tracking.direct_requirements(evidence)||
  case when 3=(select count(*) from (
    select distinct a.vehicle_id from public.provider_shipments p
    join public.current_provider_vehicle_authority_rows a on a.organization_id=p.provider_organization_id
    where p.id=target_shipment_id and a.provider_profile_id is null
     and a.fact_kind in ('OWNERSHIP','PERMISSION')
    limit 3
  ) qualified)
  then array[]::text[] else array['FLEET_MINIMUM'] end
$$;
revoke all on function loadgistic_tracking.direct_requirements(uuid[],uuid)
 from public,anon,authenticated,service_role;

create or replace function loadgistic_tracking.link_issuer_current(l public.tracking_session_links,s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select case when l.direct_evidence is null then loadgistic_tracking.customer_link_owner(l.created_by,s)
 else not loadgistic_tracking.customer_access_closed(s)
  and coalesce(l.direct_evidence=loadgistic_tracking.direct_evidence(l.created_by,s),false)
  and cardinality(loadgistic_tracking.direct_requirements(l.direct_evidence,s.shipment_id))=0 end
$$;

-- Keep existing grant bindings, including the exact selected vehicle and
-- owner documents. A fleet below the minimum can still revoke its old links.
do $upgrade$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('loadgistic_tracking.direct_evidence(uuid,public.tracking_sessions)',
   $a$if p.provider_organization_id is not null and exists($a$,
   $b$if public.transporter_operating_model(p.provider_organization_id,p.provider_profile_id)='FLEET_TRANSPORTER' and exists($b$),
  ('loadgistic_tracking.direct_evidence(uuid,public.tracking_sessions)',
   $a$elsif p.provider_profile_id is not null and exists(
  select 1 from public.provider_profiles pr join public.profiles a on a.id=pr.user_id
  where pr.user_id=actor and pr.id=p.provider_profile_id and a.role='DRIVER')
 then account_kind:='PROVIDER_PROFILE';account_id:=p.provider_profile_id;
 else return null;end if;$a$,
   $b$else return null;end if;$b$),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'direct_proof is null or array_position(direct_proof,null) is not null',
   'cardinality(loadgistic_tracking.direct_requirements(direct_proof,s.shipment_id)) is distinct from 0'),
  ('public.tracking_session_detail(uuid,uuid)',
   'loadgistic_tracking.direct_requirements(loadgistic_tracking.direct_evidence(actor_user_id,s))',
   'loadgistic_tracking.direct_requirements(loadgistic_tracking.direct_evidence(actor_user_id,s),s.shipment_id)')
 ) as changes(signature,anchor,replacement)
 loop
  definition:=pg_get_functiondef(patch.signature::regprocedure);
  if length(definition)-length(replace(definition,patch.anchor,''))<>length(patch.anchor)
   then raise exception 'DIRECT_FLEET_SOURCE_CHANGED % %',patch.signature,left(patch.anchor,40);end if;
  execute replace(definition,patch.anchor,patch.replacement);
 end loop;
end $upgrade$;
notify pgrst,'reload schema';
commit;
