-- Business identities belong to workspaces. Preserve a founder’s existing private reservation.
create or replace function loadgistic_identity.claim_entity_handle(kind text,subject uuid,value text,personal_owner uuid) returns text
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare clean text:=lower(trim(coalesce(value,'')));accepted integer;
begin
 if kind not in ('ORGANIZATION','PROVIDER_PROFILE','BUSINESS') or subject is null or clean!~'^[a-z0-9][a-z0-9_-]{1,63}$' or clean~'^member-[0-9a-f]{32}$'
  or clean in('admin','api','app','login','logout','support','track','tracking','featured','privacy','terms','loadgistic') then raise exception 'INVALID_ACCOUNT_HANDLE';end if;
 perform pg_advisory_xact_lock(hashtextextended('loadgistic-public-handle:'||clean,0));
 if (exists(select 1 from loadgistic_identity.retired_usernames r where r.name_digest=sha256(convert_to(clean,'UTF8'))) and not exists(select 1 from public.account_public_handles h where h.handle=clean and h.subject_kind=kind and h.subject_id=subject)) or exists(select 1 from loadgistic_identity.usernames u where u.username=clean and (kind<>'PROVIDER_PROFILE' or u.user_id is distinct from personal_owner)
  and not (kind='BUSINESS' and exists(select 1 from public.account_public_handles h where h.handle=clean and h.subject_kind='BUSINESS' and h.subject_id=subject))) then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
 insert into public.account_public_handles as h(handle,subject_kind,subject_id) values(clean,kind,subject)
 on conflict(handle) do update set subject_id=excluded.subject_id where h.subject_kind=excluded.subject_kind and h.subject_id=excluded.subject_id;
 get diagnostics accepted=row_count;if accepted<>1 then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
 return clean;
end$$;

create or replace function public.business_workspace_create(actor_user_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,auth,pg_temp as $$
#variable_conflict use_variable
declare workspace uuid:=gen_random_uuid(); label text:=trim(command->>'name'); slug text:=lower(trim(command->>'handle'));
 kind_value text:=command->>'kind'; city_value text:=nullif(trim(command->>'city'),'');
begin
 if command is null or jsonb_typeof(command)<>'object' or exists(select 1 from jsonb_object_keys(command) k where k not in('name','handle','kind','city'))
  or label is null or length(label) not between 2 and 100 or slug is null or slug !~ '^[a-z0-9][a-z0-9_-]{2,59}$'
  or kind_value is null or kind_value not in('BROKER','SHIPPER','RECEIVER') or length(city_value)>100 then raise exception 'INVALID_BUSINESS_INPUT'; end if;
 perform public.business_prepare_identity(actor_user_id);
 if (select count(*) from public.business_workspace_members where user_id=actor_user_id and active and role='OWNER')>=20 then raise exception 'BUSINESS_LIMIT_REACHED'; end if;
 -- Older onboarding required a personal choice before this form. Reserve the
 -- same name for this fresh workspace only when the authenticated founder owns
 -- the previous choice. A competing entity, a retired name, or any failed
 -- downstream insert leaves the transaction unchanged.
 perform pg_advisory_xact_lock(hashtextextended('loadgistic-public-handle:'||slug,0));
 if exists(select 1 from loadgistic_identity.usernames u where u.user_id=actor_user_id and u.chosen and u.username=slug) then
  if exists(select 1 from loadgistic_identity.retired_usernames r where r.name_digest=sha256(convert_to(slug,'UTF8'))) then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
  insert into public.account_public_handles(handle,subject_kind,subject_id) values(slug,'BUSINESS',workspace)
   on conflict(handle) do nothing;
  if not found then raise exception 'ACCOUNT_HANDLE_UNAVAILABLE';end if;
 end if;
 insert into public.business_workspaces(id,name,handle,kind,city,review_workspace)
 values(workspace,label,slug,kind_value,city_value,public.business_review_identity(actor_user_id));
 insert into public.business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking) values(workspace,actor_user_id,'OWNER',true,true);
 insert into public.business_workspace_selections(actor_user_id,workspace_id) values(actor_user_id,workspace)
  on conflict on constraint business_workspace_selections_pkey do update set workspace_id=excluded.workspace_id,updated_at=now();
 insert into public.business_workspace_audit(workspace_id,actor_user_id,action) values(workspace,actor_user_id,'CREATED');
 return public.business_workspace_summary(actor_user_id,workspace);
exception when unique_violation then raise exception 'BUSINESS_HANDLE_UNAVAILABLE';
end $$;
