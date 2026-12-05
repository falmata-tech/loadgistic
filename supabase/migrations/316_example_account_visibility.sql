-- FEAT-IAM-001 / FEAT-MKT-001 / FEAT-CAP-001 / FEAT-CON-001.
begin;
set local lock_timeout='3s';

-- A hidden example remains connected. This preference changes browsing results
-- only and expires with the authenticated account.
create table loadgistic_identity.hidden_example_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table loadgistic_identity.hidden_example_preferences enable row level security;
revoke all on loadgistic_identity.hidden_example_preferences from public,anon,authenticated,service_role;

create function loadgistic_identity.hides_examples(actor_user_id uuid) returns boolean
language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from loadgistic_identity.hidden_example_preferences p where p.user_id=actor_user_id)
$$;

-- Account ownership is authoritative. A seeded co-owner cannot hide a real
-- workspace, and mailbox aliases and user-editable metadata have no effect.
create function loadgistic_identity.is_example_subject(subject_kind text,subject_id uuid) returns boolean
language sql stable set search_path=pg_catalog,pg_temp as $$
 select case subject_kind
 when 'ORGANIZATION' then public.capacity_example_account(subject_id,null)
 when 'PROVIDER_PROFILE' then public.capacity_example_account(null,subject_id)
 when 'BUSINESS' then coalesce((
   select bool_and(coalesce(p.active and u.deleted_at is null and
    u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1'),false))
   from public.business_workspace_members m
   left join public.profiles p on p.id=m.user_id
   left join auth.users u on u.id=m.user_id
   where m.workspace_id=subject_id and m.role='OWNER' and m.active
 ),false)
 when 'DRIVER' then exists(select 1 from public.profiles p join auth.users u on u.id=p.id
   where p.id=subject_id and p.active and u.deleted_at is null
   and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1'))
 else false end
$$;
revoke all on function loadgistic_identity.hides_examples(uuid),
 loadgistic_identity.is_example_subject(text,uuid) from public,anon,authenticated,service_role;

create function public.set_own_example_visibility(actor_user_id uuid,hide_examples boolean) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if hide_examples is null or not exists(select 1 from public.profiles p join auth.users u on u.id=p.id
  where p.id=actor_user_id and p.active and u.deleted_at is null) then raise exception 'BUSINESS_FORBIDDEN';end if;
 if hide_examples then
  insert into loadgistic_identity.hidden_example_preferences(user_id) values(actor_user_id) on conflict do nothing;
 else
  delete from loadgistic_identity.hidden_example_preferences where user_id=actor_user_id;
 end if;
 return hide_examples;
end $$;
revoke all on function public.set_own_example_visibility(uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_own_example_visibility(uuid,boolean) to service_role;

do $patch$
declare signature text;anchor text;replacement text;definition text;
begin
 for signature,anchor,replacement in values
  ('loadgistic_identity.read_own_account()',')||names;',
   ')||names||jsonb_build_object(''hide_examples'',loadgistic_identity.hides_examples(auth.uid()));'),
  ('public.finish_account_erasure(uuid,uuid)',
   'if result->>''status''=''COMPLETED'' then',
   'if result->>''status''=''COMPLETED'' then
  delete from loadgistic_identity.hidden_example_preferences where user_id=subject_uuid;'),
  ('loadgistic_identity.account_directory_page(uuid,uuid,bigint,boolean,text,integer,integer)',
   'where s.summary is not null and(c.kind<>actor.subject_kind or c.id<>actor.subject_id)',
   'where s.summary is not null and(c.kind<>actor.subject_kind or c.id<>actor.subject_id)
     and (not loadgistic_identity.hides_examples(actor_user_id) or not loadgistic_identity.is_example_subject(c.kind,c.id))'),
  ('loadgistic_identity.account_connection_list(uuid,uuid,bigint,boolean)',
   'from account_connections c where(c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id)
 or(c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id)',
   'from account_connections c where ((c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id)
 or (c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id))
 and (not loadgistic_identity.hides_examples(actor_user_id) or not loadgistic_identity.is_example_subject(
  case when c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id then c.recipient_kind else c.requester_kind end,
  case when c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id then c.recipient_id else c.requester_id end))'),
  ('public.account_capacity_rows(uuid,text,timestamptz,uuid,integer,jsonb)',
   'and (provider.id is not null or organization.type=''TRANSPORT_COMPANY'')',
   'and (provider.id is not null or organization.type=''TRANSPORT_COMPANY'')
    and (not (select loadgistic_identity.hides_examples(actor_user_id))
     or not public.capacity_example_account(vehicle.organization_id,vehicle.provider_profile_id))'),
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   'and (provider.id is not null or organization.type=''TRANSPORT_COMPANY'')',
   'and (provider.id is not null or organization.type=''TRANSPORT_COMPANY'')
    and (not (select loadgistic_identity.hides_examples(actor_user_id))
     or not public.capacity_example_account(vehicle.organization_id,vehicle.provider_profile_id))')
 loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
   raise exception 'EXAMPLE_VISIBILITY_PROJECTION_DRIFT %',signature;
  end if;
  execute replace(definition,anchor,replacement);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
