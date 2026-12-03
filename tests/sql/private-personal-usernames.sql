-- Synthetic identities only. Every mutation and namespace reservation rolls back.
begin;
create function pg_temp.check292(ok boolean,message text) returns void language plpgsql as $$begin if ok is not true then raise exception '%',message;end if;end$$;
create function pg_temp.denied292(query text,expected text) returns void language plpgsql as $$begin begin execute query;exception when others then if sqlerrm=expected then return;end if;raise;end;raise exception 'Expected %',expected;end$$;
do $test$
declare newcomer uuid:=gen_random_uuid();competitor uuid:=gen_random_uuid();individual uuid:=gen_random_uuid();team uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();admin_id uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();organization uuid:=gen_random_uuid();view jsonb; value text;
 name text:='person-'||left(newcomer::text,8);alias text:='owner-'||left(individual::text,8);teamhandle text:='fleet-'||left(team::text,8);
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) select id,id||'@example.test',now(),'{"fixture_source":"loadgistic","fixture_key":"user-public-owner-01","username":"admin"}'::jsonb from unnest(array[newcomer,competitor,individual,team,staff,admin_id]) x(id);
 perform pg_temp.check292((select count(distinct username)=6 and bool_and(username ~ '^member-[0-9a-f]{32}$' and not chosen) from loadgistic_identity.usernames where user_id=any(array[newcomer,competitor,individual,team,staff,admin_id])),'Every unverified bootstrapped role needs an independent private name');
 perform pg_temp.check292(public.claim_user_username(newcomer,' @'||upper(name)||' ')=name and public.claim_user_username(newcomer,name)=name,'Normalized/idempotent choice');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,name),'USERNAME_UNAVAILABLE');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',newcomer,'different-name'),'USERNAME_ALREADY_CHOSEN');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,'@admin'),'INVALID_USERNAME');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,'member-'||replace(team::text,'-','')),'INVALID_USERNAME');
 perform pg_temp.denied292(format('insert into public.organizations(name,handle,type) values (%L,%L,%L)','Synthetic fleet',name,'TRANSPORT_COMPANY'),'ACCOUNT_HANDLE_UNAVAILABLE');
 insert into public.organizations(id,name,handle,type) values(organization,'Synthetic fleet',teamhandle,'TRANSPORT_COMPANY');
 insert into public.organization_members(organization_id,user_id,membership_role) values(organization,team,'OWNER');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',team,teamhandle),'USERNAME_UNAVAILABLE');
 -- A broker chooses one workspace handle. A founder formerly required to choose
 -- a personal alias may use it only for their own new workspace.
 declare founder uuid:=gen_random_uuid();new_buyer uuid:=gen_random_uuid();workspace_id uuid;result jsonb;
 old_name text:='broker-'||left(founder::text,8);new_name text:='buyer-'||left(new_buyer::text,8);cmd jsonb;
 begin
  insert into auth.users(id,email,email_confirmed_at) select id,id||'@example.test',now() from unnest(array[founder,new_buyer]) id;
  perform public.claim_user_username(founder,old_name);
  cmd:=jsonb_build_object('name','Synthetic freight desk','handle',old_name,'kind','BROKER');
  perform pg_temp.denied292(format('select public.business_workspace_create(%L,%L::jsonb)',new_buyer,cmd),'ACCOUNT_HANDLE_UNAVAILABLE');
  result:=public.business_workspace_create(founder,cmd);workspace_id:=(result->>'id')::uuid;
  perform pg_temp.check292(result->>'handle'=old_name and result->>'membershipRole'='OWNER' and result->>'actorId'=founder::text,'Same-founder legacy alias can identify their new brokerage');
  perform pg_temp.check292(public.user_username_state(founder)=jsonb_build_object('username',old_name,'username_chosen',true) and (select subject_id=workspace_id and subject_kind='BUSINESS' from public.account_public_handles where handle=old_name),'Private reservation kept and public namespace belongs to workspace');
  perform pg_temp.check292(public.resolve_public_provider_handle(old_name) is null,'Business handle never publishes a personal profile');
  perform pg_temp.denied292(format('select public.business_workspace_create(%L,%L::jsonb)',founder,cmd),'ACCOUNT_HANDLE_UNAVAILABLE');
  perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',new_buyer,old_name),'USERNAME_UNAVAILABLE');
  perform pg_temp.denied292(format('insert into public.business_workspaces(name,handle,kind) values (%L,%L,%L)','Synthetic duplicate',name,'BROKER'),'ACCOUNT_HANDLE_UNAVAILABLE');
  cmd:=jsonb_set(cmd,'{handle}',to_jsonb(new_name));result:=public.business_workspace_create(new_buyer,cmd);
  perform pg_temp.check292(result->>'handle'=new_name and not (public.user_username_state(new_buyer)->>'username_chosen')::boolean,'Workspace succeeds with no personal username claim');
  perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,new_name),'USERNAME_UNAVAILABLE');
  perform pg_temp.check292(not has_function_privilege('authenticated','public.business_workspace_create(uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','loadgistic_identity.claim_entity_handle(text,uuid,text,uuid)','EXECUTE'),'Authenticated clients cannot reserve another founder’s alias');
 end;
 -- Legacy company signup supplies a public organization handle only.
 declare founder uuid:=gen_random_uuid();token text:=encode(gen_random_bytes(32),'hex');alias_name text:='company-signup-'||left(founder::text,8);result jsonb;
 begin
  insert into auth.users(id,email,email_confirmed_at) values(founder,founder||'@example.test',now());
  perform public.prepare_provider_signup_identity(token,jsonb_build_object('firstName','Synthetic','lastName','Manager','phone','+251900000237','applicationType','TRANSPORT_COMPANY','businessName','Example dispatch','accountName','Example dispatch','handle',alias_name,'notes',''),now()+interval '10 minutes');
  perform public.accept_content_policy(founder,'2026-10-09');
  result:=public.complete_eligible_provider_signup(founder,token);
  perform pg_temp.check292((select handle=alias_name from public.organizations where id=(result->>'organizationId')::uuid) and (select role='TRANSPORTER' from public.profiles where id=founder),'Legacy company identity and role preserved');
  perform pg_temp.check292((public.user_username_state(founder)->>'username_chosen')::boolean=false,'Company public name never chooses the manager personal username');
  perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',founder,alias_name),'USERNAME_UNAVAILABLE');
 end;
 perform pg_temp.check292(public.claim_user_username(individual,alias)=alias,'An independent owner can pick a name first');
 insert into public.provider_profiles(id,user_id,business_name,handle) values(provider,individual,'Synthetic operator',alias);
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,alias),'USERNAME_UNAVAILABLE');
 perform pg_temp.check292(public.resolve_public_provider_handle(name) is null and public.resolve_public_provider_handle(alias) is null,'Personal usernames create no public profile');
 perform pg_temp.check292(public.user_username_state(newcomer)=jsonb_build_object('username',name,'username_chosen',true),'Service-only fallback returns only the caller-bound identity');
 perform pg_temp.denied292(format('select public.seed_example_user_username(%L)',newcomer),'EXAMPLE_USERNAME_SCOPE_REQUIRED');
 update public.profiles set active=true,role='DRIVER' where id=newcomer;
 perform set_config('request.jwt.claim.sub',newcomer::text,true);
 view:=public.current_user_projection();perform pg_temp.check292(view->>'username'=name and (view->>'username_chosen')::boolean,'Authenticated own projection');
 update public.profiles set active=true,role='SUPPORT' where id=staff;
 insert into public.support_agent_profiles(user_id,active,can_manage_operations,can_manage_customers) values(staff,true,true,false)
 on conflict(user_id) do update set active=true,can_manage_operations=true,can_manage_customers=false;
 perform pg_temp.denied292(format('select * from public.admin_user_username_lookup(%L,null,%L)',staff,name),'FORBIDDEN');
 update public.support_agent_profiles set can_manage_customers=true where user_id=staff;
 perform pg_temp.check292(exists(select 1 from public.admin_user_username_lookup(staff,null,name) u where u.user_id=newcomer),'Only active customer staff can resolve usernames');
 update public.support_agent_profiles set active=false where user_id=staff;
 perform pg_temp.denied292(format('select * from public.admin_user_username_lookup(%L,null,%L)',staff,name),'FORBIDDEN');
 update public.profiles set active=true,role='ADMIN' where id=admin_id;
 perform pg_temp.check292((select count(*)=1 and bool_and(u.user_id=newcomer and u.username=name) from public.admin_user_username_lookup(admin_id,null,'@'||upper(name)) u),'Exact admin alias lookup');
 perform pg_temp.check292((select count(*)=2 from public.admin_user_username_lookup(admin_id,array[newcomer,team],null)),'Bounded staff list');
 perform pg_temp.denied292(format('select * from public.admin_user_username_lookup(%L,null,%L)',newcomer,name),'FORBIDDEN');
 perform pg_temp.denied292(format('select * from public.admin_user_username_lookup(%L,array_fill(gen_random_uuid(),array[101]),null)',admin_id),'INVALID_USERNAME_LOOKUP');
 perform pg_temp.check292(not has_table_privilege('authenticated','loadgistic_identity.usernames','SELECT') and not has_table_privilege('anon','loadgistic_identity.usernames','SELECT') and not has_function_privilege('authenticated','public.user_username_state(uuid)','EXECUTE') and not has_function_privilege('anon','public.claim_user_username(uuid,text)','EXECUTE') and not has_function_privilege('authenticated','public.admin_user_username_lookup(uuid,uuid[],text)','EXECUTE'),'No personal directory or direct mutation');
 update auth.users set deleted_at=clock_timestamp() where id=newcomer;
 perform pg_temp.check292(public.user_username_state(newcomer) is null and not exists(select 1 from loadgistic_identity.usernames a where a.username=name) and exists(select 1 from loadgistic_identity.retired_usernames where name_digest=sha256(convert_to(name,'UTF8'))),'Soft-erased account leaves only a digest');
 perform pg_temp.denied292(format('select public.claim_user_username(%L,%L)',competitor,name),'USERNAME_UNAVAILABLE');
 perform pg_temp.denied292(format('insert into public.organizations(name,handle,type) values (%L,%L,%L)','Synthetic fleet',name,'TRANSPORT_COMPANY'),'ACCOUNT_HANDLE_UNAVAILABLE');
end $test$;
rollback;
