-- Enroll specific demonstration vehicles without granting vehicle authority.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table loadgistic_identity.example_fleet_vehicles (
  vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  fixture_source text not null check (fixture_source in ('loadgistic', 'loadgistic-production-pilot-v1'))
);
create index example_fleet_vehicles_organization_idx
  on loadgistic_identity.example_fleet_vehicles (organization_id);
alter table loadgistic_identity.example_fleet_vehicles enable row level security;
revoke all on loadgistic_identity.example_fleet_vehicles from public, anon, authenticated, service_role;

create function loadgistic_identity.example_fleet_can_publish(target_organization_id uuid)
returns boolean
language sql stable
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.organizations o
    join public.organization_members m
      on m.organization_id = o.id and m.membership_role = 'OWNER'
    join public.profiles p on p.id = m.user_id and p.active and p.role = 'TRANSPORTER'
    join auth.users u on u.id = p.id and u.deleted_at is null
    where o.id = target_organization_id
      and o.type = 'TRANSPORT_COMPANY' and not o.review_workspace and not o.content_hidden
      and exists (
        select 1 from loadgistic_identity.example_fleet_vehicles e
        where e.organization_id = o.id and e.owner_user_id = m.user_id
          and e.fixture_source = u.raw_app_meta_data->>'fixture_source'
      )
      and not exists (
        select 1 from public.organization_members other
        where other.organization_id = o.id and other.membership_role = 'OWNER'
          and other.user_id <> m.user_id
      )
      and not exists (
        select 1
        from public.vehicles v
        where v.organization_id = o.id and v.active and v.publication_status = 'LIVE'
          and not exists (
            select 1 from loadgistic_identity.example_fleet_vehicles e
            where e.vehicle_id = v.id and e.organization_id = o.id
              and e.owner_user_id = m.user_id
              and e.fixture_source = u.raw_app_meta_data->>'fixture_source'
          )
      )
  );
$$;
revoke all on function loadgistic_identity.example_fleet_can_publish(uuid) from public, anon, authenticated, service_role;

-- The publication gate also serves the directory and previews. Authority
-- reviews and document badges continue to read their original evidence.
do $patch$
declare
  signature constant regprocedure := 'public.provider_scope_can_publish(uuid,uuid)'::regprocedure;
  definition text := pg_get_functiondef(signature);
  anchor constant text := '  or (select count(*) from public.vehicles v where v.active and v.publication_status=''LIVE''';
  example_check constant text :=
    '  or (target_provider_profile_id is null and loadgistic_identity.example_fleet_can_publish(target_organization_id))';
begin
  if (length(definition) - length(replace(definition, anchor, ''))) <> length(anchor) then
    raise exception 'EXAMPLE_FLEET_PUBLICATION_SOURCE_DRIFT';
  end if;
  execute replace(definition, anchor, example_check || E'\n' || anchor);
end $patch$;
commit;
