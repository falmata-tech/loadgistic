-- FEAT-APP/IAM/FLT. Keep the three transporter types distinct from driver assignments and vehicle authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030351);

alter table public.provider_profiles
  add column if not exists transporter_account_type text
  check (transporter_account_type in ('OWNER_OPERATOR','SELF_MANAGED_DRIVER'));
comment on column public.provider_profiles.transporter_account_type is
  'Saved personal transporter category. Neither classification nor the legacy backfill establishes ownership or permission.';

-- Migration 121 collapsed these two application models. Use retained original applications
-- or an existing vehicle declaration to recover the category once. Keep it stable thereafter.
update public.provider_profiles p
set transporter_account_type=case when exists (
  select 1 from public.applications a where a.user_id=p.user_id
    and a.application_type='OWNER_OPERATOR' and a.status='APPROVED'
) or exists (
  select 1 from public.vehicles v where v.provider_profile_id=p.id and v.use_basis in ('OWNED','FINANCED')
) then 'OWNER_OPERATOR' else 'SELF_MANAGED_DRIVER' end
where p.transporter_account_type is null;

create function public.transporter_operating_model(organization_id uuid, provider_profile_id uuid)
returns text language sql stable security definer set search_path=public,pg_temp as $$
  select case
    when num_nonnulls($1,$2)<>1 then null
    when $1 is not null then (select 'FLEET_TRANSPORTER'::text from public.organizations o
      where o.id=$1 and o.type='TRANSPORT_COMPANY')
    else (select coalesce(p.transporter_account_type,'SELF_MANAGED_DRIVER')
      from public.provider_profiles p where p.id=$2)
  end
$$;
revoke all on function public.transporter_operating_model(uuid,uuid) from public,anon,authenticated;
grant execute on function public.transporter_operating_model(uuid,uuid) to service_role;

do $taxonomy$
declare
  signature text;
  routine_name text;
  definition text;
  prior_text text;
  next_text text;
  saved_definition text;
begin
  for signature,prior_text,next_text in values (
    'public.prepare_provider_signup_identity(text,jsonb,timestamptz)',
    $old$ intent_id:=public.prepare_provider_signup_identity_pre_social167(requested_token_digest,command-array['accountName','handle'],requested_expires_at);$old$,
    $new$ if command ? 'transporterType' and (
  name is null or clean_handle is null or jsonb_typeof(command->'transporterType') is distinct from 'string'
  or command->>'transporterType' not in ('FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER')
  or command->>'applicationType' is distinct from case command->>'transporterType'
    when 'FLEET_TRANSPORTER' then 'TRANSPORT_COMPANY' else command->>'transporterType' end
  or jsonb_typeof(command->'drivesTruck') is distinct from 'boolean'
  or (command->>'transporterType'<>'FLEET_TRANSPORTER' and command->'drivesTruck' is distinct from 'true'::jsonb)
 ) then raise exception 'INVALID_TRANSPORTER_TYPE';end if;
 intent_id:=public.prepare_provider_signup_identity_pre_social167(requested_token_digest,command-array['accountName','handle','transporterType'],requested_expires_at);
 -- The older intent command deliberately normalizes the old Owner Operator alias.
 -- Only a validated explicit signup selection restores that distinct type.
 if command->>'transporterType'='OWNER_OPERATOR' then
  update public.provider_signup_intents i set application_type='OWNER_OPERATOR' where i.id=intent_id;
 end if;$new$
  ),(
    'public.complete_provider_signup(uuid,text)',
    $old$ result:=public.complete_provider_signup_pre_social167(actor_user_id,requested_token_digest);$old$,
    $new$ result:=public.complete_provider_signup_pre_social167(actor_user_id,requested_token_digest);
 if intent.application_type in ('OWNER_OPERATOR','SELF_MANAGED_DRIVER') then
  update public.provider_profiles p set transporter_account_type=intent.application_type
  where p.id=(result->>'providerProfileId')::uuid and p.user_id=actor_user_id;
  if not found then raise exception 'TRANSPORTER_TYPE_NOT_SAVED';end if;
 end if;$new$
  ),(
    'public.provider_account_capabilities(uuid)',
    $old$   when p.role='TRANSPORTER' then 'FLEET_TRANSPORTER' when p.drives_truck then 'SELF_MANAGED_DRIVER' end$old$,
    $new$   when p.role='TRANSPORTER' then 'FLEET_TRANSPORTER'
   else (select public.transporter_operating_model(null,x.id) from public.provider_profiles x
     where x.user_id=p.id and p.role='DRIVER') end$new$
  ) loop
    definition:=pg_get_functiondef(signature::regprocedure);
    if (length(definition)-length(replace(definition,prior_text,'')))/length(prior_text)<>1
    then raise exception 'TRANSPORTER_351_SOURCE_DRIFT: %',signature;end if;
    routine_name:=split_part(split_part(signature,'(',1),'.',2);
    saved_definition:=replace(definition,'FUNCTION public.'||routine_name||'(','FUNCTION public.'||routine_name||'_pre_taxonomy351(');
    execute saved_definition;
    execute 'revoke all on function '||replace(signature,'(','_pre_taxonomy351(')||' from public,anon,authenticated,service_role';
    execute replace(definition,prior_text,next_text);
    execute format('comment on function %s is %L',replace(signature,'(','_pre_taxonomy351('),
      jsonb_build_object('before',md5(definition),'after',md5(pg_get_functiondef(signature::regprocedure)))::text);
  end loop;
end $taxonomy$;
notify pgrst,'reload schema';
commit;
