-- FEAT-LST-001: cheap filtering must not change public eligibility or cursor coverage.
-- Every synthetic actor, handle and profile exists only inside this rollback.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
create temporary table directory347_fixtures(user_id uuid,profile_id uuid,handle text,eligible boolean) on commit drop;

do $baseline$
declare definition text; source text; before_source text; start_at integer; end_at integer;
 marker constant text:='), providers as materialized (';
begin
 select pg_get_functiondef(oid),prosrc into strict definition,source
 from pg_proc where oid='public.transporter_directory_page(text,text)'::regprocedure;
 if encode(sha256(convert_to(source,'UTF8')),'hex')<>'15532c925c846067dd6bf114d6e6d9550d95c112c41b7ace1af76ca608246722'
 then raise exception 'DIRECTORY347_TEST_REQUIRES_INSTALLED_MIGRATION';end if;
 start_at:=strpos(source,'with provider_candidates as materialized (');end_at:=strpos(source,marker);
 if start_at=0 or end_at<=start_at then raise exception 'DIRECTORY347_TEST_BASELINE_DRIFT';end if;
 before_source:=left(source,start_at-1)||'with providers as materialized ('||substring(source from end_at+length(marker));
 before_source:=replace(before_source,'from provider_candidates ledger cross join lateral','from public.account_public_handles ledger cross join lateral');
 if encode(sha256(convert_to(before_source,'UTF8')),'hex')<>'15bcbfbbe416566a308f912adf6b6740520bb772b6868010c689610f6e393740'
 then raise exception 'DIRECTORY347_TEST_ORIGINAL_SOURCE_DRIFT';end if;
 definition:=replace(definition,source,before_source);
 definition:=replace(definition,'FUNCTION public.transporter_directory_page(','FUNCTION pg_temp.directory_before347(');
 execute definition;
end $baseline$;

do $fixtures$
declare actor uuid; provider uuid; label text; condition text; i integer;
 nonce text:=left(gen_random_uuid()::text,8);
begin
 -- More than two directory pages of ordinary (not trusted-example) providers.
 for i in 1..81 loop
  actor:=gen_random_uuid();provider:=gen_random_uuid();label:='zz347-public-'||nonce||'-'||lpad(i::text,3,'0');
  insert into auth.users(id,email,email_confirmed_at) values(actor,'directory347-'||actor||'@example.invalid',now());
  update public.profiles set active=true,role='DRIVER' where id=actor;
  insert into public.provider_profiles(id,user_id,business_name,handle,public_visibility)
   values(provider,actor,'Directory347 ordinary provider',label,'PUBLIC');
  insert into public.company_pages(provider_profile_id,published) values(provider,false);
  insert into directory347_fixtures values(actor,provider,label,true);
 end loop;
 -- Hundreds of private/stale reservations must never consume a public page.
 actor:=gen_random_uuid();provider:=gen_random_uuid();label:='aa347-private-'||nonce||'-000';
 insert into auth.users(id,email,email_confirmed_at) values(actor,'directory347-'||actor||'@example.invalid',now());
 update public.profiles set active=true,role='DRIVER' where id=actor;
 insert into public.provider_profiles(id,user_id,business_name,handle,public_visibility)
  values(provider,actor,'Directory347 private provider',label,'PRIVATE');
 insert into public.company_pages(provider_profile_id,published) values(provider,false);
 for i in 1..250 loop
  update public.provider_profiles set handle='aa347-private-'||nonce||'-'||lpad(i::text,3,'0') where id=provider;
 end loop;
 insert into directory347_fixtures values(actor,provider,'aa347-private-'||nonce||'-250',false);

 foreach condition in array array['inactive','suspended','unconfirmed','deactivated','moderated','review','customer'] loop
  actor:=gen_random_uuid();provider:=gen_random_uuid();label:='az347-'||condition||'-'||nonce;
  insert into auth.users(id,email,email_confirmed_at,banned_until)
   values(actor,'directory347-'||actor||'@example.invalid',case when condition='unconfirmed' then null else now() end,
    case when condition='suspended' then now()+interval '1 hour' else null end);
  update public.profiles set active=condition<>'inactive',role=case when condition='customer' then 'SHIPPER'::public.user_role else 'DRIVER'::public.user_role end,
   account_deactivated_at=case when condition='deactivated' then now() else null end where id=actor;
  insert into public.provider_profiles(id,user_id,business_name,handle,public_visibility,content_hidden,review_workspace)
   values(provider,actor,'Directory347 denied provider',label,'PUBLIC',condition='moderated',condition='review');
  insert into public.company_pages(provider_profile_id,published) values(provider,false);
  insert into directory347_fixtures values(actor,provider,label,false);
 end loop;
 -- A currently public ordinary provider keeps its current handle only.
 select user_id,profile_id,handle into strict actor,provider,label from directory347_fixtures where eligible order by handle limit 1;
 update public.provider_profiles set handle=label||'-current' where id=provider;
 update directory347_fixtures set handle=label||'-current' where profile_id=provider;
 if exists(select from public.transporter_directory_page('',label)) then raise exception 'DIRECTORY347_STALE_ALIAS_VISIBLE';end if;
end $fixtures$;

do $parity$
declare cursor_handle text:=''; next_handle text; current_rows jsonb; prior_rows jsonb; fixture record;
 total_rows integer:=0; pages integer:=0; seen text[]:=array[]::text[]; row jsonb; role_name text;
begin
 loop
  select coalesce(jsonb_agg(value order by n),'[]'::jsonb) into current_rows
   from public.transporter_directory_page(cursor_handle,'') with ordinality as q(value,n);
  select coalesce(jsonb_agg(value order by n),'[]'::jsonb) into prior_rows
   from pg_temp.directory_before347(cursor_handle,'') with ordinality as q(value,n);
  if current_rows is distinct from prior_rows then raise exception 'DIRECTORY347_PAGE_FIELDS_OR_ORDER_CHANGED';end if;
  exit when jsonb_array_length(current_rows)=0;
  if jsonb_array_length(current_rows)>40 then raise exception 'DIRECTORY347_PAGE_LIMIT_CHANGED';end if;
  next_handle:=cursor_handle;
  for row in select jsonb_array_elements(current_rows) loop
   if row->>'handle'<=next_handle or row->>'handle'=any(seen) then raise exception 'DIRECTORY347_CURSOR_DUPLICATE_OR_REGRESSION';end if;
   next_handle:=row->>'handle';seen:=array_append(seen,next_handle);total_rows:=total_rows+1;
  end loop;
  cursor_handle:=next_handle;pages:=pages+1;
  if pages>10 then raise exception 'DIRECTORY347_CURSOR_DID_NOT_TERMINATE';end if;
 end loop;
 if pages<3 then raise exception 'DIRECTORY347_MULTIPAGE_FIXTURE_NOT_EXERCISED';end if;
 if (select count(*) from directory347_fixtures f where f.eligible and f.handle=any(seen))<>81
  or exists(select from directory347_fixtures f where not f.eligible and f.handle=any(seen))
 then raise exception 'DIRECTORY347_ELIGIBILITY_OR_COMPLETE_COVERAGE_CHANGED';end if;
 -- Exact-handle reads preserve both permitted and denied outcomes.
 for fixture in select * from directory347_fixtures loop
  select coalesce(jsonb_agg(value),'[]'::jsonb) into current_rows from public.transporter_directory_page('',fixture.handle) value;
  select coalesce(jsonb_agg(value),'[]'::jsonb) into prior_rows from pg_temp.directory_before347('',fixture.handle) value;
  if current_rows is distinct from prior_rows or jsonb_array_length(current_rows)<>(case when fixture.eligible then 1 else 0 end)
   then raise exception 'DIRECTORY347_EXACT_HANDLE_AUTHORITY_CHANGED';end if;
 end loop;
 foreach role_name in array array['anon','authenticated'] loop
  if has_function_privilege(role_name,'public.transporter_directory_page(text,text)','execute')
   or has_function_privilege(role_name,'loadgistic_identity.discovery_provider_identity(uuid,uuid)','execute')
   then raise exception 'DIRECTORY347_DIRECT_RPC_EXPOSED';end if;
 end loop;
 if not has_function_privilege('service_role','public.transporter_directory_page(text,text)','execute')
  then raise exception 'DIRECTORY347_SERVICE_RPC_ACCESS_CHANGED';end if;
 raise notice 'DIRECTORY347_RESULT pages=% fixtures=89 eligible=81 private_stale_reservations=251 complete=true parity=true privileges=true',pages;
end $parity$;
rollback;
