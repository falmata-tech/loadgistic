-- FEAT-CON-001 / FEAT-CAP-001. An explicit exclusive workspace share survives
-- ordinary provider handoffs and temporarily inactive recipient eligibility.
begin;
set local lock_timeout='5s';

alter table public.account_capacity_grants add column exclusive boolean not null default false,
 add constraint account_capacity_exclusive_business check (not exclusive or recipient_kind='BUSINESS');
create index account_capacity_live_vehicle_recipients
 on public.account_capacity_grants(vehicle_id,recipient_id) where revoked_at is null;

-- A changed row serializes both grant families even under snapshot isolation.
create table loadgistic_identity.capacity_share_locks (
 vehicle_id uuid primary key references public.vehicles(id) on delete cascade
);
alter table loadgistic_identity.capacity_share_locks enable row level security;
revoke all on loadgistic_identity.capacity_share_locks from public,anon,authenticated,service_role;

create function loadgistic_identity.check_capacity_share(
 target_vehicle uuid,target_workspace uuid,request_exclusive boolean,excluded_grant uuid
) returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform 1 from public.vehicles where id=target_vehicle for no key update;
 insert into loadgistic_identity.capacity_share_locks(vehicle_id) values(target_vehicle)
  on conflict(vehicle_id) do update set vehicle_id=excluded.vehicle_id;

 -- Keep accepted, unrevoked permissions reserved through temporary loss of
 -- a licence, workspace activity, or control of an assigned vehicle.
 if exists(
  select 1 from public.account_capacity_grants g
  join public.account_connections c on c.id=g.connection_id and c.status='ACCEPTED'
  where g.vehicle_id=target_vehicle and g.revoked_at is null and g.recipient_kind='BUSINESS'
   and g.id is distinct from excluded_grant and (
    (g.exclusive or request_exclusive) and g.recipient_id<>target_workspace
    or g.exclusive and request_exclusive
   )
 ) or (request_exclusive and exists(
  select 1 from public.business_capacity_grants g
  where g.vehicle_id=target_vehicle and g.revoked_at is null and g.workspace_id<>target_workspace
 )) then raise exception 'CAPACITY_EXCLUSIVE_CONFLICT';end if;
end $$;

create function loadgistic_identity.guard_account_capacity_share() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare connection_status text;
begin
 if new.revoked_at is not null or new.recipient_kind<>'BUSINESS' then return new;end if;
 if tg_op='UPDATE' and old.revoked_at is null and old.vehicle_id=new.vehicle_id
  and old.recipient_kind=new.recipient_kind and old.recipient_id=new.recipient_id
  and old.connection_id=new.connection_id and not (new.exclusive and not old.exclusive)
 then return new;end if;
 select c.status into connection_status from public.account_connections c where c.id=new.connection_id for share;
 if connection_status='ACCEPTED' then
  perform loadgistic_identity.check_capacity_share(new.vehicle_id,new.recipient_id,new.exclusive,new.id);
 end if;
 return new;
end $$;

create function loadgistic_identity.guard_business_capacity_share() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if new.revoked_at is not null then return new;end if;
 if tg_op='UPDATE' and old.revoked_at is null and old.vehicle_id=new.vehicle_id
  and old.workspace_id=new.workspace_id then return new;end if;
 perform loadgistic_identity.check_capacity_share(new.vehicle_id,new.workspace_id,false,null);
 return new;
end $$;

-- The ordinary connection workflow creates a new row after disconnection.
-- Guard historical or service-side restoration of an existing row as well.
create function loadgistic_identity.guard_capacity_connection_restore() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare saved record;
begin
 for saved in select g.id,g.vehicle_id,g.recipient_id,g.exclusive
  from public.account_capacity_grants g
  where g.connection_id=new.id and g.recipient_kind='BUSINESS' and g.revoked_at is null
  order by g.vehicle_id,g.id
 loop
  perform loadgistic_identity.check_capacity_share(saved.vehicle_id,saved.recipient_id,saved.exclusive,saved.id);
 end loop;
 return new;
end $$;

create trigger guard_account_capacity_exclusivity
 before insert or update of vehicle_id,connection_id,recipient_kind,recipient_id,exclusive,revoked_at
 on public.account_capacity_grants for each row execute function loadgistic_identity.guard_account_capacity_share();
create trigger guard_business_capacity_exclusivity
 before insert or update of vehicle_id,workspace_id,revoked_at
 on public.business_capacity_grants for each row execute function loadgistic_identity.guard_business_capacity_share();
create trigger guard_capacity_connection_restore
 after update of status on public.account_connections
 for each row when(old.status<>'ACCEPTED' and new.status='ACCEPTED')
 execute function loadgistic_identity.guard_capacity_connection_restore();

create function public.grant_account_capacity_access(actor_user_id uuid,target_connection_id uuid,
 target_vehicle_id uuid,requested_exclusive boolean,expected_revision integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor record; relation account_connections%rowtype; recipient_kind text;recipient_id uuid;
 saved account_capacity_grants%rowtype; mode text; share_exists boolean;
begin
 select * into actor from public.directory_actor_account(actor_user_id);
 if not found or not actor.can_manage then raise exception 'DIRECTORY_FORBIDDEN';end if;
 select * into relation from account_connections where id=target_connection_id for share;
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;

 perform 1 from vehicles where id=target_vehicle_id and active for update;
 if not found or not public.private_capacity_actor_controls_vehicle(actor_user_id,target_vehicle_id)
 then raise exception 'DIRECTORY_FORBIDDEN';end if;
 select * into saved from account_capacity_grants
 where connection_id=target_connection_id and vehicle_id=target_vehicle_id and revoked_at is null;
 share_exists:=found;

 -- Revision-bound removal of a restriction follows the vehicle. A current
 -- owner may clear a restriction originally set by an assigned driver.
 if requested_exclusive is false and expected_revision is not null and share_exists then
  if saved.revision<>expected_revision then raise exception 'DIRECTORY_REVISION_CONFLICT';end if;
 else
  if relation.status<>'ACCEPTED' then raise exception 'DIRECTORY_FORBIDDEN';end if;
  if actor.subject_kind=relation.requester_kind and actor.subject_id=relation.requester_id then
   recipient_kind:=relation.recipient_kind;recipient_id:=relation.recipient_id;
  elsif actor.subject_kind=relation.recipient_kind and actor.subject_id=relation.recipient_id then
   recipient_kind:=relation.requester_kind;recipient_id:=relation.requester_id;
  else raise exception 'DIRECTORY_FORBIDDEN';end if;
  if recipient_kind<>'BUSINESS'
   or not public.directory_source_controls_vehicle(actor.subject_kind,actor.subject_id,target_vehicle_id)
   or public.directory_account_review_scope(recipient_kind,recipient_id)
    is distinct from public.business_vehicle_review_scope(target_vehicle_id)
  then raise exception 'DIRECTORY_FORBIDDEN';end if;
  mode:=public.capacity_sharing_mode(target_vehicle_id);
  if mode='EXCLUSIVE' then raise exception 'EXCLUSIVE_RECIPIENT_ONLY';end if;
  if requested_exclusive is true and (mode not in('PRIVATE','BOTH','PUBLIC')
   or not public.business_network_active(recipient_id))
  then raise exception 'DIRECTORY_FORBIDDEN';end if;
  if mode='PUBLIC' then perform public.set_provider_capacity_sharing(actor_user_id,target_vehicle_id,'BOTH');end if;
 end if;

 if share_exists then
  if requested_exclusive is not null and expected_revision is distinct from saved.revision
  then raise exception 'DIRECTORY_REVISION_CONFLICT';end if;
  if requested_exclusive is not null and saved.exclusive is distinct from requested_exclusive then
   update account_capacity_grants g set exclusive=requested_exclusive,revision=g.revision+1
    where g.id=saved.id returning * into saved;
   insert into audit_logs(actor_user_id,action,entity_type,entity_id,details)
    values(actor_user_id,'ACCOUNT_CAPACITY_EXCLUSIVITY_CHANGED','account_capacity_grant',saved.id,
     jsonb_build_object('vehicleId',saved.vehicle_id,'connectionId',saved.connection_id,'exclusive',saved.exclusive));
  end if;
 else
  if expected_revision is not null then raise exception 'DIRECTORY_REVISION_CONFLICT';end if;
  insert into account_capacity_grants(connection_id,vehicle_id,recipient_kind,recipient_id,granted_by,exclusive)
   values(target_connection_id,target_vehicle_id,recipient_kind,recipient_id,actor_user_id,coalesce(requested_exclusive,false))
   returning * into saved;
  insert into audit_logs(actor_user_id,action,entity_type,entity_id,details)
   values(actor_user_id,'ACCOUNT_CAPACITY_GRANTED','account_capacity_grant',saved.id,
    jsonb_build_object('vehicleId',saved.vehicle_id,'connectionId',saved.connection_id,'exclusive',saved.exclusive));
 end if;
 return jsonb_build_object('id',saved.id,'vehicleId',saved.vehicle_id,'connectionId',saved.connection_id,
  'revision',saved.revision,'created',not share_exists,'exclusive',saved.exclusive);
end $$;

create or replace function public.grant_account_capacity_access(actor_user_id uuid,target_connection_id uuid,target_vehicle_id uuid)
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select public.grant_account_capacity_access(actor_user_id,target_connection_id,target_vehicle_id,null,null)-'exclusive'
$$;

-- Recipient reads use current eligibility and return only their own boolean.
-- The public example projection never sees the flag.
create function loadgistic_identity.capacity_exclusive_to_workspace(target_vehicle uuid,target_workspace uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select not public.capacity_public_policy_allows(target_vehicle) and exists(
  select 1 from public.account_capacity_grants g
  where g.vehicle_id=target_vehicle and g.recipient_kind='BUSINESS' and g.recipient_id=target_workspace
   and g.revoked_at is null and g.exclusive and public.account_capacity_grant_valid(g.id))
$$;

do $patch$
declare definition text;anchor text;replacement text;
begin
 definition:=pg_get_functiondef('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 anchor:=$before$|| jsonb_build_object('example_location_source',capacity.example_location_source)$before$;
 replacement:=$after$|| jsonb_build_object(
    'exclusive_to_workspace',loadgistic_identity.capacity_exclusive_to_workspace(vehicle.id,target_workspace_id),
    'example_location_source',capacity.example_location_source)$after$;
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1
 then raise exception 'PRIVATE_CAPACITY_EXCLUSIVITY_PROJECTION_DRIFT';end if;
 execute replace(definition,anchor,replacement);

 definition:=pg_get_functiondef('public.private_capacity_network(uuid)'::regprocedure);
 anchor:=$before$'effective',public.account_capacity_grant_valid(g.id)$before$;
 replacement:=$after$'effective',public.account_capacity_grant_valid(g.id),'exclusive',g.exclusive,
    'connection_accepted',exists(select 1 from public.account_connections c where c.id=g.connection_id and c.status='ACCEPTED')$after$;
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1
 then raise exception 'OWNER_CAPACITY_EXCLUSIVITY_PROJECTION_DRIFT';end if;
 execute replace(definition,anchor,replacement);
end $patch$;

revoke all on function loadgistic_identity.check_capacity_share(uuid,uuid,boolean,uuid),
 loadgistic_identity.guard_account_capacity_share(),loadgistic_identity.guard_business_capacity_share(),
 loadgistic_identity.guard_capacity_connection_restore(),loadgistic_identity.capacity_exclusive_to_workspace(uuid,uuid)
 from public,anon,authenticated,service_role;
revoke all on function public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer) from public,anon,authenticated;
grant execute on function public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer) to service_role;
notify pgrst,'reload schema';
commit;
