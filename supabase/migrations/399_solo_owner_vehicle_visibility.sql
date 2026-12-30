-- FEAT-FLT-001, FEAT-VER-001. One personally driven Solo vehicle can be
-- eligible without a review. This grants no badge, partner access or link.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
set local search_path=pg_catalog,pg_temp;
select pg_advisory_xact_lock(8030399);

-- Keep activation order private and independent of the driver's assignments,
-- vehicle numbers, edited fields and Live/Draft toggles. Migration 357 already
-- locks and writes the personal profile before adding or restoring a vehicle.
lock table public.vehicles in share row exclusive mode;
create table loadgistic_identity.personal_vehicle_order (
 vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
 provider_profile_id uuid not null references public.provider_profiles(id) on delete cascade,
 position bigint not null check (position>0)
);
alter table loadgistic_identity.personal_vehicle_order enable row level security;
revoke all on loadgistic_identity.personal_vehicle_order from public,anon,authenticated,service_role;
create index personal_vehicle_order_profile_idx
 on loadgistic_identity.personal_vehicle_order(provider_profile_id,position);

-- Vehicles have no creation timestamp. Use only server-recorded creation or
-- restoration events. If any date is missing, tie the legacy cohort. A tied
-- first position confers no exception until there is a single oldest vehicle.
with activations as (
 select a.entity_id,max(a.created_at) activated
 from public.audit_logs a
 where a.entity_type='vehicle' and (
  a.action='PROVIDER_VEHICLE_CREATED' or (
   a.action in ('ADMIN_VEHICLE_STATUS_CHANGED','PROVIDER_VEHICLE_STATUS_CHANGED')
   and a.details->'active'='true'::jsonb))
 group by a.entity_id
)
insert into loadgistic_identity.personal_vehicle_order(vehicle_id,provider_profile_id,position)
 select v.id,v.provider_profile_id,
  case when bool_or(a.activated is null) over (partition by v.provider_profile_id)
   then 1 else dense_rank() over (partition by v.provider_profile_id order by a.activated) end
 from public.vehicles v left join activations a on a.entity_id=v.id
 where v.provider_profile_id is not null and v.active;

create function loadgistic_identity.keep_personal_vehicle_order()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if tg_op='UPDATE' then
  if old.active=new.active and old.provider_profile_id is not distinct from new.provider_profile_id
  then return new;end if;
  if old.provider_profile_id is not null then
   delete from loadgistic_identity.personal_vehicle_order where vehicle_id=old.id;
  end if;
 end if;
 if new.active and new.provider_profile_id is not null then
  insert into loadgistic_identity.personal_vehicle_order(vehicle_id,provider_profile_id,position)
   select new.id,new.provider_profile_id,coalesce(max(o.position),0)+1
   from loadgistic_identity.personal_vehicle_order o where o.provider_profile_id=new.provider_profile_id;
 end if;
 return new;
end $$;
revoke all on function loadgistic_identity.keep_personal_vehicle_order() from public,anon,authenticated,service_role;
create trigger keep_personal_vehicle_order after insert or update of active,provider_profile_id on public.vehicles
 for each row execute function loadgistic_identity.keep_personal_vehicle_order();

-- The current-authority index omits revoked facts. The exception must
-- remember them even when no review remains current.
create index provider_vehicle_authority_history_idx on public.provider_vehicle_authority_reviews(vehicle_id);

do $visibility$
declare
 routine constant regprocedure:='public.provider_vehicle_discovery_allows(uuid)'::regprocedure;
 definition text; metadata jsonb;
 existing constant text:=$line$ if public.transporter_operating_model(vehicle.organization_id,vehicle.provider_profile_id) is distinct from 'SELF_MANAGED_DRIVER' then return false;end if;$line$;
 addition constant text:=$branch$ if vehicle.provider_profile_id is not null and
  public.transporter_operating_model(vehicle.organization_id,vehicle.provider_profile_id)='OWNER_OPERATOR' then
  -- Keep the current exact-proof path above for any reviewed vehicle. The
  -- exception below requires the owner actually driving the first vehicle.
  select p.user_id into owner_id from public.provider_profiles p
   join loadgistic_identity.personal_vehicle_order first_vehicle on first_vehicle.provider_profile_id=p.id
   where p.id=vehicle.provider_profile_id and first_vehicle.vehicle_id=vehicle.id
    and not exists(select 1 from loadgistic_identity.personal_vehicle_order other
     where other.provider_profile_id=p.id and other.vehicle_id<>vehicle.id and other.position<=first_vehicle.position);
  if not found or public.capacity_active_driver_id(vehicle.id) is distinct from owner_id then return false;end if;
  -- Expired, revoked or mismatched authority must not reopen sharing.
  -- A first pending submission neither grants a badge nor suspends visibility.
  return not exists(select 1 from public.provider_vehicle_authority_reviews a where a.vehicle_id=vehicle.id)
   and not exists(select 1 from public.verification_requests r
    where ((r.subject_type='VEHICLE' and r.subject_id=vehicle.id)
      or (r.subject_type='PROVIDER_PROFILE' and r.subject_id=vehicle.provider_profile_id
       and r.related_vehicle_id=vehicle.id and r.verification_type='VEHICLE_AUTHORIZATION'))
     and r.verification_type in ('VEHICLE_OWNERSHIP','VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE')
     and (r.status in ('REJECTED','MORE_INFO')
      or r.status='APPROVED' and r.expires_on<(now() at time zone 'Africa/Addis_Ababa')::date));
 end if;
$branch$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,metadata
 from pg_proc p where p.oid=routine;
 if (select md5(prosrc) from pg_proc where oid=routine)<>'9e3d7cbbcd792b514d51515af43d6118'
  or length(definition)-length(replace(definition,existing,''))<>length(existing)
  or not exists(select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
   where t.tgrelid='public.vehicles'::regclass and t.tgname='limit_self_managed_active_vehicle'
    and t.tgenabled in ('O','A') and md5(p.prosrc)='b15e3109f15a785ae0980a2b5ea94714')
 then raise exception 'SOLO_VEHICLE_POLICY_SOURCE_DRIFT';end if;
 execute replace(definition,existing,addition||existing);
 if (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
  or position(addition in pg_get_functiondef(routine))=0
 then raise exception 'SOLO_VEHICLE_POLICY_POSTCONDITION';end if;
end $visibility$;
notify pgrst,'reload schema';
commit;
