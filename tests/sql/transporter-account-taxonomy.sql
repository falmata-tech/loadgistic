-- Rollback-only signup fixtures. Exercise the same commands used by web and Android.
begin;
do $test$
declare
  kind text;
  expected_application text;
  person uuid;
  provider uuid;
  organization uuid;
  handoff text;
  bad_handoff text;
  handle text;
  intent uuid;
  command jsonb;
  result jsonb;
begin
  foreach kind in array array['FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER','LEGACY'] loop
    person:=gen_random_uuid();
    handoff:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
    handle:='taxonomy-'||replace(person::text,'-','');
    expected_application:=case kind when 'FLEET_TRANSPORTER' then 'TRANSPORT_COMPANY'
      when 'LEGACY' then 'SELF_MANAGED_DRIVER' else kind end;
    insert into auth.users (id,email,email_confirmed_at,raw_user_meta_data)
    values(person,handle||'@example.test',now(),'{}');
    perform claim_user_username(person,case kind when 'FLEET_TRANSPORTER' then handle||'-owner' else handle end);
    perform accept_content_policy(person,'2026-10-09');
    command:=jsonb_build_object('firstName','Aster','lastName','Test','accountName','Taxonomy sample',
      'handle',handle,'businessName','Taxonomy sample','phone','+251900000001',
      'applicationType',case kind when 'LEGACY' then 'OWNER_OPERATOR' else expected_application end,
      'drivesTruck',kind in ('OWNER_OPERATOR','SELF_MANAGED_DRIVER'));

    if kind<>'LEGACY' then
      command:=command||jsonb_build_object('transporterType',kind);
      begin
        perform prepare_provider_signup_identity(handoff,command||jsonb_build_object('transporterType','COMPANY_DRIVER'),now()+interval '5 minutes');
        raise exception 'INVITED_DRIVER_CHOICE_ACCEPTED';
      exception when others then
        if sqlerrm <> 'INVALID_TRANSPORTER_TYPE' then raise;end if;
      end;
      if exists(select 1 from provider_signup_intents i where i.token_digest=handoff)
      then raise exception 'REJECTED_SIGNUP_SAVED_AN_INTENT';end if;
    end if;

    if kind='FLEET_TRANSPORTER' then
      bad_handoff:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
      perform prepare_provider_signup_identity(bad_handoff,command||jsonb_build_object('handle',handle||'-owner'),now()+interval '5 minutes');
      begin
        perform complete_eligible_provider_signup(person,bad_handoff);
        raise exception 'PERSONAL_USERNAME_REUSED_FOR_FLEET';
      exception when others then
        if sqlerrm <> 'ACCOUNT_HANDLE_UNAVAILABLE' then raise;end if;
      end;
      if exists(select 1 from profiles p where p.id=person and p.active)
        or exists(select 1 from organization_members m where m.user_id=person)
        or exists(select 1 from provider_signup_intents i where i.token_digest=bad_handoff and i.consumed_at is not null)
      then raise exception 'FAILED_FLEET_SIGNUP_PARTIALLY_PROVISIONED';end if;
    end if;

    intent:=prepare_provider_signup_identity(handoff,command,now()+interval '5 minutes');
    if (select i.application_type from provider_signup_intents i where i.id=intent) is distinct from expected_application
    then raise exception 'SIGNUP_TYPE_CHANGED: %',kind;end if;
    result:=complete_eligible_provider_signup(person,handoff);
    provider:=(result->>'providerProfileId')::uuid;
    organization:=(result->>'organizationId')::uuid;
    if num_nonnulls(provider,organization)<>1
      or public.transporter_operating_model(organization,provider) is distinct from
        (case kind when 'LEGACY' then 'SELF_MANAGED_DRIVER' else kind end)
      or result->>'role' is distinct from (case kind when 'FLEET_TRANSPORTER' then 'TRANSPORTER' else 'DRIVER' end)
      or (select p.drives_truck from profiles p where p.id=person) is distinct from
        (kind in ('OWNER_OPERATOR','SELF_MANAGED_DRIVER'))
    then raise exception 'PROVISIONING_TYPE_CHANGED: %',kind;end if;
    if (select application_type from applications a where a.id=(result->>'applicationId')::uuid) is distinct from expected_application
    then raise exception 'SIGNUP_HISTORY_TYPE_CHANGED: %',kind;end if;
    if exists(select 1 from vehicles v where v.provider_profile_id=provider or v.organization_id=organization)
    then raise exception 'SIGNUP_CREATED_A_VEHICLE: %',kind;end if;
    perform set_config('request.jwt.claim.sub',person::text,true);
    if current_user_projection()->>'provider_operating_model' is distinct from
      (case kind when 'LEGACY' then 'SELF_MANAGED_DRIVER' else kind end)
    then raise exception 'SIGNUP_PROJECTION_CHANGED: %',kind;end if;
  end loop;
  if public.transporter_operating_model(null,null) is not null
    or public.transporter_operating_model(gen_random_uuid(),gen_random_uuid()) is not null
    or has_function_privilege('anon','public.transporter_operating_model(uuid,uuid)','execute')
    or has_function_privilege('authenticated','public.transporter_operating_model(uuid,uuid)','execute')
  then raise exception 'TRANSPORTER_HELPER_ACCESS_DRIFT';end if;
end $test$;
rollback;
