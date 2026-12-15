-- FEAT-IAM-001 / FEAT-ENT-001 / FEAT-VER-001. Register a logistics service
-- provider through the existing business capability and verification rules.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030349);

-- This registration fact is written only for the newly created workspace.
-- Keeping it private also keeps the legacy business workspace DTO exact.
create table if not exists loadgistic_identity.logistics_provider_registrations (
 workspace_id uuid primary key references public.business_workspaces(id) on delete cascade
);
alter table loadgistic_identity.logistics_provider_registrations enable row level security;
revoke all on loadgistic_identity.logistics_provider_registrations from public,anon,authenticated,service_role;

do $registration_shape$
declare registry regclass:='loadgistic_identity.logistics_provider_registrations'::regclass;
begin
 if (select count(*) from pg_attribute where attrelid=registry and attnum>0 and not attisdropped)<>1
  or not exists(select 1 from pg_attribute where attrelid=registry and attname='workspace_id'
    and atttypid='uuid'::regtype and attnotnull and not attisdropped)
  or not exists(select 1 from pg_constraint where conrelid=registry and contype='p'
    and pg_get_constraintdef(oid)='PRIMARY KEY (workspace_id)')
  or not exists(select 1 from pg_constraint where conrelid=registry and contype='f' and convalidated
    and confrelid='public.business_workspaces'::regclass and confdeltype='c'
    and cardinality(conkey)=1 and confkey=array[(select attnum from pg_attribute
       where attrelid='public.business_workspaces'::regclass and attname='id' and not attisdropped)])
  or exists(select 1 from pg_policy where polrelid=registry)
 then raise exception 'LOGISTICS_REGISTRATION_SHAPE_CHANGED';end if;
end $registration_shape$;

-- Keep the previous licence digest exactly for existing freight brokers and
-- enterprise shippers. A logistics registration needs its own licence review.
do $logistics_document_namespace$
declare
 routine regprocedure:='public.business_document_identity(uuid,text)'::regprocedure;
 original_hash constant text:='49f741dcb923a468b1ce15e640aa1ecac507c82d8e73c1c9e1bc4895e610c8ea';
 current_hash constant text:='f4efbdb44d7cec82db02028a84f07ebd9fb8771944d02221c1e54b61c70b0501';
 definition text; source_hash text; routine_metadata jsonb;
 old_context text:=$old$case when document_type='BUSINESS_LICENSE' and w.kind='BROKER' then '/freight-broker-review-v1' else '' end$old$;
 new_context text:=$new$case when document_type='BUSINESS_LICENSE' and w.kind='BROKER' then case when exists(select 1 from loadgistic_identity.logistics_provider_registrations registration where registration.workspace_id=w.id) then '/logistics-provider-review-v1' else '/freight-broker-review-v1' end else '' end$new$;
begin
 select pg_get_functiondef(p.oid),encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),to_jsonb(p)-'prosrc'
 into strict definition,source_hash,routine_metadata from pg_proc p where p.oid=routine;
 if source_hash=original_hash
  and (length(definition)-length(replace(definition,old_context,'')))/length(old_context)=1 then
  execute replace(definition,old_context,new_context);
 elsif source_hash<>current_hash then
  raise exception 'LOGISTICS_DOCUMENT_CONTEXT_CHANGED';
 end if;
 if (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from routine_metadata
  or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine) is distinct from current_hash
 then raise exception 'LOGISTICS_DOCUMENT_CONTEXT_POSTCONDITION';end if;
end $logistics_document_namespace$;

create or replace function public.business_logistics_provider_registration(target_workspace_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from loadgistic_identity.logistics_provider_registrations r
   where r.workspace_id=target_workspace_id)
$$;

create function public.logistics_workspace_create(actor_user_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 saved jsonb;
 workspace uuid;
begin
 if jsonb_typeof(command) is distinct from 'object' then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if command->>'kind' is distinct from 'LOGISTICS_PROVIDER'
   or jsonb_typeof(command->'name') is distinct from 'string'
   or jsonb_typeof(command->'handle') is distinct from 'string'
   or (command?'city' and (command?'cityPlaceRef' or jsonb_typeof(command->'city') not in('string','null')))
   or (command?'cityPlaceRef' and jsonb_typeof(command->'cityPlaceRef') not in('string','null'))
   or exists(select 1 from jsonb_object_keys(command) as field(name)
     where field.name not in('name','handle','kind','city','cityPlaceRef'))
 then raise exception 'INVALID_BUSINESS_INPUT';end if;

 saved:=public.business_workspace_create(actor_user_id,jsonb_set(command,'{kind}','"BROKER"'::jsonb));
 workspace:=(saved->>'id')::uuid;
 insert into loadgistic_identity.logistics_provider_registrations(workspace_id)
 select w.id from public.business_workspaces w where w.id=workspace and w.kind='BROKER';
 if not found then raise exception 'LOGISTICS_REGISTRATION_FAILED';end if;
 return public.business_workspace_summary(actor_user_id,workspace);
end
$$;

revoke all on function public.business_logistics_provider_registration(uuid),public.logistics_workspace_create(uuid,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.business_logistics_provider_registration(uuid),public.logistics_workspace_create(uuid,jsonb)
 to service_role;
notify pgrst,'reload schema';
commit;
