-- FEAT-CON-001. A large team may work with hundreds of transporters.
-- Resolve both directions of the exact ownership relationship before the
-- more expensive account checks. Keep the scope check on every candidate.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

create or replace function loadgistic_identity.vehicle_partner_connection(workspace uuid, vehicle uuid)
returns uuid language sql stable security invoker set search_path=pg_catalog,pg_temp as $$
 with candidates as materialized (
  select c.id,c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id
  from public.vehicles v join public.account_connections c on c.status='ACCEPTED'
   and ((c.requester_kind='BUSINESS' and c.requester_id=workspace and (
       c.recipient_kind='ORGANIZATION' and c.recipient_id=v.organization_id
       or c.recipient_kind='PROVIDER_PROFILE' and c.recipient_id=v.provider_profile_id))
    or (c.recipient_kind='BUSINESS' and c.recipient_id=workspace and (
       c.requester_kind='ORGANIZATION' and c.requester_id=v.organization_id
       or c.requester_kind='PROVIDER_PROFILE' and c.requester_id=v.provider_profile_id)))
  where v.id=vehicle and v.active
 )
 select id from candidates
 where loadgistic_identity.partner_same_scope(requester_kind,requester_id,recipient_kind,recipient_id)
 order by id limit 1
$$;

commit;
