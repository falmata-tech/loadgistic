-- FEAT-CON-001. Continue to accept older shipper/broker share commands while
-- storing new customer shares on the accepted connection. Historical shares
-- and the isolated review/bootstrap operations keep their existing contract.
begin;
set local lock_timeout='5s';

create function public.grant_connected_business_capacity_access(actor_user_id uuid,target_vehicle_id uuid,target_workspace_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare actor record;connection_id uuid;
begin
 select * into actor from public.directory_actor_account(actor_user_id);
 if not found or not actor.can_manage or not public.private_capacity_actor_controls_vehicle(actor_user_id,target_vehicle_id)
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 if not public.business_network_active(target_workspace_id)
 then raise exception 'CAPACITY_CONNECTION_REQUIRED';end if;
 select c.id into connection_id from public.account_connections c where c.status='ACCEPTED'
 and ((c.requester_kind='BUSINESS' and c.requester_id=target_workspace_id
    and c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id)
   or (c.recipient_kind='BUSINESS' and c.recipient_id=target_workspace_id
    and c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id))
 order by c.id limit 1 for share;
 if not found then raise exception 'CAPACITY_CONNECTION_REQUIRED';end if;
 return (public.grant_account_capacity_access(actor_user_id,connection_id,target_vehicle_id)-'connectionId')
  ||jsonb_build_object('workspaceId',target_workspace_id);
end $$;

-- A previously installed client can revoke an ID from either generation.
create function public.revoke_connected_business_capacity_access(actor_user_id uuid,target_grant_id uuid,expected_revision integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if exists(select 1 from public.account_capacity_grants g where g.id=target_grant_id and g.recipient_kind='BUSINESS') then
  return public.revoke_account_capacity_access(actor_user_id,target_grant_id,expected_revision);
 end if;
 return public.revoke_business_capacity_access(actor_user_id,target_grant_id,expected_revision);
end $$;

revoke all on function public.grant_connected_business_capacity_access(uuid,uuid,uuid),
 public.revoke_connected_business_capacity_access(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.grant_connected_business_capacity_access(uuid,uuid,uuid),
 public.revoke_connected_business_capacity_access(uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
