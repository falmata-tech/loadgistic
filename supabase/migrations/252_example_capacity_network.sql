-- FEAT-CAP-001 / FEAT-MKT-001. Public capacity uses trusted example provenance.
begin;
set local lock_timeout='5s';

create function public.capacity_example_account(owner_org uuid,owner_profile uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,auth,pg_temp as $$
 select case
 when owner_org is not null and owner_profile is null then
   exists(select 1 from public.organization_members m where m.organization_id=owner_org and m.membership_role='OWNER')
   and not exists(select 1 from public.organization_members m where m.organization_id=owner_org and m.membership_role='OWNER'
     and not exists(select 1 from public.profiles p join auth.users u on u.id=p.id
       where p.id=m.user_id and p.active and u.deleted_at is null
       and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1')))
 when owner_profile is not null and owner_org is null then
   exists(select 1 from public.provider_profiles x join public.profiles p on p.id=x.user_id and p.active
     join auth.users u on u.id=p.id and u.deleted_at is null
     where x.id=owner_profile and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1'))
 else false end
$$;

-- Existing explicit shares survive BOTH -> PRIVATE. Legacy PUBLIC had no valid
-- partner audience, so it stays unshared until a provider saves a private policy.
create or replace function public.capacity_sharing_mode(target_vehicle_id uuid) returns text
language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((
  select case
    when s.mode in('PUBLIC','BOTH') and not public.capacity_example_account(v.organization_id,v.provider_profile_id)
      then case s.mode when 'BOTH' then 'PRIVATE' else 'UNSHARED' end
    else s.mode end
  from public.vehicle_capacity_sharing s join public.vehicles v on v.id=s.vehicle_id
  where v.id=target_vehicle_id
 ),'PRIVATE')
$$;

create or replace function public.capacity_public_policy_allows(target_vehicle_id uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.vehicles v
 left join public.organizations o on o.id=v.organization_id
 left join public.provider_profiles p on p.id=v.provider_profile_id
 where v.id=target_vehicle_id and not coalesce(o.content_hidden,p.content_hidden,false)
 and not coalesce(o.review_workspace,p.review_workspace,false)
 and public.capacity_example_account(v.organization_id,v.provider_profile_id))
$$;

do $change$
declare definition text; original text;
begin
 definition:=pg_get_functiondef('public.set_provider_capacity_sharing(uuid,uuid,text,text,text)'::regprocedure);
 original:=definition;
 definition:=replace(definition,'select * into previous from public.vehicle_capacity_sharing where vehicle_id=target_vehicle_id;',
   'select * into previous from public.vehicle_capacity_sharing where vehicle_id=target_vehicle_id;
    if not exists(select 1 from public.vehicles v where v.id=target_vehicle_id
      and public.capacity_example_account(v.organization_id,v.provider_profile_id)) then
      if mode_value in(''PUBLIC'',''BOTH'') then mode_value:=''PRIVATE'';end if;
      if previous.mode=''PUBLIC'' and mode_value=''PRIVATE'' then
        update public.account_capacity_grants g set revoked_at=clock_timestamp()
        where g.vehicle_id=target_vehicle_id and g.revoked_at is null;
      end if;
    end if;');
 if definition=original then raise exception 'EXAMPLE_SHARING_POLICY_DRIFT';end if;
 execute definition;

 definition:=pg_get_functiondef('public.capacity_owner_documents(uuid[],uuid[])'::regprocedure);
 original:=definition;
 definition:=regexp_replace(definition,
   $pattern$'account_is_demo',case owner.subject_type(.|\n)*?else false end$pattern$,
   $replacement$'account_is_demo',public.capacity_example_account(
     case when owner.subject_type='ORGANIZATION' then owner.subject_id end,
     case when owner.subject_type='PROVIDER_PROFILE' then owner.subject_id end)$replacement$);
 if definition=original then raise exception 'EXAMPLE_OWNER_PROJECTION_DRIFT';end if;
 execute definition;
end
$change$;

revoke all on function public.capacity_example_account(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.capacity_example_account(uuid,uuid) to service_role;
commit;
