-- A person's sign-in identity is independent of the public fleet/business identity.
begin;
set local lock_timeout='5s';
create table loadgistic_identity.usernames(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 username text not null unique check(username ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
 chosen boolean not null default false
);
alter table loadgistic_identity.usernames enable row level security;
revoke all on loadgistic_identity.usernames from public,anon,authenticated,service_role;

create function loadgistic_identity.bootstrap_username() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 insert into loadgistic_identity.usernames(user_id,username) values(new.id,'member-'||replace(gen_random_uuid()::text,'-',''));
 return new;
end$$;
revoke all on function loadgistic_identity.bootstrap_username() from public,anon,authenticated,service_role;
create trigger bootstrap_private_username after insert on public.profiles for each row execute function loadgistic_identity.bootstrap_username();
insert into loadgistic_identity.usernames(user_id,username)
 select p.id,'member-'||replace(gen_random_uuid()::text,'-','') from public.profiles p;

do $$begin
 if exists(select 1 from loadgistic_identity.usernames u join public.account_public_handles h on h.handle=u.username) then raise exception 'USERNAME_BOOTSTRAP_COLLISION';end if;
end$$;

-- Keep only a private name digest after ordinary account erasure.
-- The managed local fixture importer recreates its own identities during a
-- development reset. Its server-marked examples keep their authored usernames.
create table loadgistic_identity.retired_usernames(name_digest bytea primary key);
alter table loadgistic_identity.retired_usernames enable row level security;
revoke all on loadgistic_identity.retired_usernames from public,anon,authenticated,service_role;
create function loadgistic_identity.retire_username() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare saved text;
begin
 if tg_op='UPDATE' and (old.deleted_at is not null or new.deleted_at is null) then return new;end if;
 select u.username into saved from loadgistic_identity.usernames u where u.user_id=old.id and u.chosen for update;
 if saved is not null then
  perform pg_advisory_xact_lock(hashtextextended('loadgistic-public-handle:'||saved,0));
  if coalesce(old.raw_app_meta_data->>'fixture_source','')<>'loadgistic' then
   insert into loadgistic_identity.retired_usernames values(sha256(convert_to(saved,'UTF8'))) on conflict do nothing;
  end if;
  if tg_op='UPDATE' then update loadgistic_identity.usernames set chosen=false,username='member-'||replace(gen_random_uuid()::text,'-','') where user_id=old.id;end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end$$;
revoke all on function loadgistic_identity.retire_username() from public,anon,authenticated,service_role;
create trigger retire_personal_username before delete or update of deleted_at on auth.users for each row execute function loadgistic_identity.retire_username();

-- Keep the existing three entity kinds, historical reservations and public resolver intact.
-- Both personal and entity claims take the same per-name lock before testing either registry.
create function loadgistic_identity.claim_entity_handle(kind text,subject uuid,value text,personal_owner uuid) returns text
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare clean text:=lower(trim(coalesce(value,'')));accepted integer;
begin
 if kind not in ('ORGANIZATION','PROVIDER_PROFILE','BUSINESS') or subject is null or clean!~'^[a-z0-9][a-z0-9_-]{1,63}$' or clean~'^member-[0-9a-f]{32}$'
  or clean in('admin','api','app','login','logout','support','track','tracking','featured','privacy','terms','loadgistic') then raise exception 'INVALID_ACCOUNT_HANDLE';end if;
 perform pg_advisory_xact_lock(hashtextextended('loadgistic-public-handle:'||clean,0));
 if (exists(select 1 from loadgistic_identity.retired_usernames r where r.name_digest=sha256(convert_to(clean,'UTF8'))) and not exists(select 1 from public.account_public_handles h where h.handle=clean and h.subject_kind=kind and h.subject_id=subject)) or exists(select 1 from loadgistic_identity.usernames u where u.username=clean and (kind<>'PROVIDER_PROFILE' or u.user_id is distinct from personal_owner)) then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
 insert into public.account_public_handles as h(handle,subject_kind,subject_id) values(clean,kind,subject)
 on conflict(handle) do update set subject_id=excluded.subject_id where h.subject_kind=excluded.subject_kind and h.subject_id=excluded.subject_id;
 get diagnostics accepted=row_count;if accepted<>1 then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
 return clean;
end$$;
revoke all on function loadgistic_identity.claim_entity_handle(text,uuid,text,uuid) from public,anon,authenticated,service_role;
create or replace function public.account_claim_public_handle(kind text,subject uuid,value text) returns text
language sql security definer set search_path=pg_catalog,pg_temp as $$
 select loadgistic_identity.claim_entity_handle(kind,subject,value,(select p.user_id from public.provider_profiles p where kind='PROVIDER_PROFILE' and p.id=subject));
$$;
create or replace function public.account_handle_claim_trigger() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if tg_op='UPDATE' and new.handle is not distinct from old.handle then return new;end if;
 if tg_table_name='provider_profiles' then new.handle:=loadgistic_identity.claim_entity_handle('PROVIDER_PROFILE',new.id,new.handle,new.user_id);
 else new.handle:=loadgistic_identity.claim_entity_handle(case tg_table_name when 'organizations' then 'ORGANIZATION' else 'BUSINESS' end,new.id,new.handle,null);end if;
 return new;
end$$;

create function public.claim_user_username(actor_user_id uuid,requested_username text) returns text
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare clean text:=lower(regexp_replace(btrim(coalesce(requested_username,'')),'^@',''));current_name loadgistic_identity.usernames%rowtype;
begin
 if clean!~'^[a-z0-9][a-z0-9_-]{1,63}$' or clean~'^member-[0-9a-f]{32}$' or clean in('admin','api','app','login','logout','support','track','tracking','featured','privacy','terms','loadgistic') then raise exception 'INVALID_USERNAME';end if;
 perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=actor_user_id and p.account_deactivated_at is null and u.deleted_at is null and u.email_confirmed_at is not null for update of p;
 if not found then raise exception 'USERNAME_IDENTITY_REQUIRED';end if;
 select * into strict current_name from loadgistic_identity.usernames a where a.user_id=actor_user_id for update;
 if current_name.chosen then
  if current_name.username=clean then return clean;end if;
  raise exception 'USERNAME_ALREADY_CHOSEN';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('loadgistic-public-handle:'||clean,0));
 if exists(select 1 from loadgistic_identity.retired_usernames r where r.name_digest=sha256(convert_to(clean,'UTF8'))) or exists(select 1 from loadgistic_identity.usernames a where a.username=clean and a.user_id<>actor_user_id)
  or exists(select 1 from public.account_public_handles h where h.handle=clean and not(h.subject_kind='PROVIDER_PROFILE' and exists(select 1 from public.provider_profiles p where p.id=h.subject_id and p.user_id=actor_user_id))) then raise exception 'USERNAME_UNAVAILABLE';end if;
 update loadgistic_identity.usernames set username=clean,chosen=true where user_id=actor_user_id;
 return clean;
end$$;
revoke all on function public.claim_user_username(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_user_username(uuid,text) to service_role;
create function public.user_username_state(actor_user_id uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('username',a.username,'username_chosen',a.chosen) from loadgistic_identity.usernames a join auth.users u on u.id=a.user_id where a.user_id=actor_user_id and u.deleted_at is null;
$$;
revoke all on function public.user_username_state(uuid) from public,anon,authenticated;
grant execute on function public.user_username_state(uuid) to service_role;
-- The security-invoker public projection still requires auth.uid() and never accepts a target user.
create or replace function loadgistic_identity.read_own_account() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare account jsonb;names jsonb;
begin
 account:=public.current_user_projection_pre_social167();if account is null then return null;end if;
 if auth.uid() is distinct from (account->>'id')::uuid then return null;end if;
 names:=public.user_username_state(auth.uid());if names is null then return null;end if;
 return account||jsonb_build_object('provider_account_name',public.provider_public_account_name(nullif(account->>'organization_id','')::uuid,coalesce(nullif(account->>'provider_profile_id','')::uuid,nullif(account->>'employer_provider_profile_id','')::uuid)))||names;
end$$;

-- Legacy independent signup already asked the owner to choose a personal public handle.
-- Claim it only after the normal provisioning/alias operation passes, in the same transaction.
-- A modern user can choose a different personal and published handle; a company's handle stays the company's.
create or replace function public.complete_provider_signup(actor_user_id uuid,requested_token_digest text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare result jsonb;intent public.provider_signup_intents%rowtype;
begin
 select * into intent from public.provider_signup_intents where token_digest=requested_token_digest;
 result:=public.complete_provider_signup_pre_social167(actor_user_id,requested_token_digest);
 if intent.public_account_name is not null then
  perform public.set_provider_public_identity(actor_user_id,jsonb_build_object('account_name',intent.public_account_name,'handle',intent.requested_public_handle));
  if intent.application_type in('OWNER_OPERATOR','SELF_MANAGED_DRIVER') and exists(select 1 from loadgistic_identity.usernames a where a.user_id=actor_user_id and not a.chosen) then perform public.claim_user_username(actor_user_id,intent.requested_public_handle);end if;
 end if;
 return result;
end$$;
-- Staff may resolve one exact personal username or attach names to a bounded page
-- they already obtained from the existing Accounts (CUSTOMERS) workspace.
create function public.admin_user_username_lookup(actor_user_id uuid,requested_user_ids uuid[] default null,requested_username text default null)
returns table(user_id uuid,username text,username_chosen boolean) language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare clean text:=lower(regexp_replace(btrim(coalesce(requested_username,'')),'^@',''));
begin
 if not exists(select 1 from public.profiles p left join public.support_agent_profiles staff on staff.user_id=p.id where p.id=actor_user_id and p.active and (p.role::text='ADMIN' or (p.role::text='SUPPORT' and staff.active and staff.can_manage_customers))) then raise exception 'FORBIDDEN';end if;
 if (requested_user_ids is null)=(requested_username is null) or cardinality(requested_user_ids)>100 or (requested_username is not null and clean!~'^[a-z0-9][a-z0-9_-]{1,63}$') then raise exception 'INVALID_USERNAME_LOOKUP';end if;
 return query select u.user_id,u.username,u.chosen from loadgistic_identity.usernames u where (requested_user_ids is not null and u.user_id=any(requested_user_ids)) or (requested_username is not null and u.username=clean);
end$$;
revoke all on function public.admin_user_username_lookup(uuid,uuid[],text) from public,anon,authenticated;
grant execute on function public.admin_user_username_lookup(uuid,uuid[],text) to service_role;

-- Only this authored fixture family or an explicitly registered private reviewer
-- receives a chosen example identity. User-editable metadata cannot establish provenance.
create function public.seed_example_user_username(actor_user_id uuid) returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare existing loadgistic_identity.usernames%rowtype; fixture record; base text; candidate text; suffix integer:=0;
begin
 select p.full_name,u.raw_app_meta_data->>'fixture_source' as source,u.raw_app_meta_data->>'local_example_role' as local_role,u.raw_user_meta_data->>'fixture_key' as fixture_key, pp.handle as individual_handle,
  public.native_review_account_allowed(p.id) as review_allowed
 into fixture from public.profiles p join auth.users u on u.id=p.id left join public.provider_profiles pp on pp.user_id=p.id where p.id=actor_user_id and p.active and u.deleted_at is null and u.email_confirmed_at is not null for update of p;
 if not found or not coalesce(fixture.review_allowed or (fixture.source in('loadgistic','loadgistic-production-pilot-v1') and fixture.fixture_key ~ '^user-(admin|support|transporter|driver|company-driver(-2)?|public-(fleet-[0-9]{2}|fleet-driver-[0-9]{3}|owner-[0-9]{2}))$') or (fixture.source='loadgistic' and fixture.local_role in('broker','enterprise')),false) then raise exception 'EXAMPLE_USERNAME_SCOPE_REQUIRED';end if;
 select * into strict existing from loadgistic_identity.usernames a where a.user_id=actor_user_id for update;
 if existing.chosen then return existing.username;end if;
 base:=case when fixture.local_role in('broker','enterprise') then 'example-'||fixture.local_role||'-desk' when fixture.individual_handle is not null then fixture.individual_handle else nullif(trim(both '-' from regexp_replace(lower(fixture.full_name),'[^a-z0-9]+','-','g')),'') end;
 base:=left(coalesce(base,'example-operator'),56);if length(base)<2 or base in('admin','api','app','login','logout','support','track','tracking','featured','privacy','terms','loadgistic') then base:='example-'||base;end if;
 loop
  candidate:=case when suffix=0 then base else base||'-'||suffix::text end;
  begin return public.claim_user_username(actor_user_id,candidate);
  exception when raise_exception then if sqlerrm<>'USERNAME_UNAVAILABLE' or suffix>=1000 then raise;end if;end;
  suffix:=suffix+1;
 end loop;
end$$;
revoke all on function public.seed_example_user_username(uuid) from public,anon,authenticated;
grant execute on function public.seed_example_user_username(uuid) to service_role;
do $$declare actor_id uuid;begin
 for actor_id in select p.id from public.profiles p join auth.users u on u.id=p.id where p.active and u.deleted_at is null and u.email_confirmed_at is not null and (
  (u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1') and u.raw_user_meta_data->>'fixture_key' ~ '^user-(admin|support|transporter|driver|company-driver(-2)?|public-(fleet-[0-9]{2}|fleet-driver-[0-9]{3}|owner-[0-9]{2}))$')
  or (u.raw_app_meta_data->>'fixture_source'='loadgistic' and u.raw_app_meta_data->>'local_example_role' in ('broker','enterprise')) or public.native_review_account_allowed(p.id)) order by u.raw_user_meta_data->>'fixture_key' nulls last,p.id
 loop perform public.seed_example_user_username(actor_id); end loop;
end$$;
notify pgrst,'reload schema';
commit;
