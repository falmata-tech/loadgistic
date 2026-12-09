-- FEAT-CON-001. A partner invite never creates a membership or a vehicle grant.
begin;
set local lock_timeout='5s';

create table loadgistic_identity.partner_invites (
 id uuid primary key default gen_random_uuid(),
 token_digest text unique not null check(token_digest ~ '^[0-9a-f]{64}$'),
 recipient_digest text not null check(recipient_digest ~ '^[0-9a-f]{64}$'),
 recipient_hint text not null check(length(recipient_hint) between 1 and 120),
 issuer_kind text not null check(issuer_kind in('BUSINESS','ORGANIZATION','PROVIDER_PROFILE')),
 issuer_id uuid not null,
 issuer_actor_id uuid not null references auth.users(id) on delete cascade,
 issuer_revision bigint,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '7 days'),
 claimed_at timestamptz,
 revoked_at timestamptz,
 check((issuer_revision is not null)=(issuer_kind='BUSINESS')),
 check(claimed_at is null or revoked_at is null)
);
create index partner_invites_issuer on loadgistic_identity.partner_invites(issuer_kind,issuer_id,created_at desc);
alter table loadgistic_identity.partner_invites enable row level security;
revoke all on loadgistic_identity.partner_invites from public,anon,authenticated,service_role;

create function loadgistic_identity.invite_partner_actor(actor_user_id uuid, workspace_id uuid, member_revision bigint)
returns table(subject_kind text,subject_id uuid) language plpgsql stable set search_path=pg_catalog,pg_temp as $$
declare actor record;
begin
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,workspace_id,member_revision,false);
 if not found or actor.can_manage is not true or actor.subject_kind not in('BUSINESS','ORGANIZATION','PROVIDER_PROFILE')
  or public.directory_account_review_scope(actor.subject_kind,actor.subject_id) is distinct from false
  or loadgistic_identity.is_example_subject(actor.subject_kind,actor.subject_id)
  or (actor.subject_kind='BUSINESS' and not public.business_workspace_permission(actor_user_id,actor.subject_id,'CAPACITY'))
  or loadgistic_identity.partner_discovery_summary(actor.subject_kind,actor.subject_id) is null then
   raise exception 'PARTNER_INVITE_ACCOUNT_REQUIRED';
 end if;
 return query select actor.subject_kind,actor.subject_id;
end $$;

create function loadgistic_identity.partner_invite_item(invite loadgistic_identity.partner_invites) returns jsonb
language sql stable set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('id',invite.id,'recipientHint',invite.recipient_hint,'createdAt',invite.created_at,'expiresAt',invite.expires_at,'status',
  case when invite.claimed_at is not null then 'USED' when invite.revoked_at is not null then 'REVOKED'
       when invite.expires_at<=clock_timestamp() then 'EXPIRED' else 'PENDING' end);
$$;

create function public.manage_partner_invite(actor_user_id uuid,workspace_id uuid,member_revision bigint,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare actor record; operation text:=command->>'action'; invite loadgistic_identity.partner_invites%rowtype; result jsonb;
begin
 select * into strict actor from loadgistic_identity.invite_partner_actor(actor_user_id,workspace_id,member_revision);
 if operation='LIST' then
  select coalesce(jsonb_agg(loadgistic_identity.partner_invite_item(pending) order by
   (pending.claimed_at is null and pending.revoked_at is null and pending.expires_at>now()) desc,pending.created_at desc,pending.id desc),'[]'::jsonb)
  into result from (select i.* from loadgistic_identity.partner_invites i where i.issuer_kind=actor.subject_kind and i.issuer_id=actor.subject_id
   order by (i.claimed_at is null and i.revoked_at is null and i.expires_at>now()) desc,i.created_at desc,i.id desc limit 25) pending;
  return jsonb_build_object('items',result);
 end if;

 if operation='CREATE' then
  perform pg_advisory_xact_lock(hashtextextended('partner-invites:'||actor.subject_kind||':'||actor.subject_id,0));
  -- Generating another link for the same address replaces any outstanding link.
  update loadgistic_identity.partner_invites i set revoked_at=clock_timestamp()
   where i.issuer_kind=actor.subject_kind and i.issuer_id=actor.subject_id and i.recipient_digest=command->>'recipientDigest'
    and i.claimed_at is null and i.revoked_at is null and i.expires_at>clock_timestamp();
  if (select count(*) from loadgistic_identity.partner_invites i where i.issuer_kind=actor.subject_kind and i.issuer_id=actor.subject_id
   and i.claimed_at is null and i.revoked_at is null and i.expires_at>clock_timestamp())>=20 then raise exception 'PARTNER_INVITE_LIMIT';end if;
  insert into loadgistic_identity.partner_invites(token_digest,recipient_digest,recipient_hint,issuer_kind,issuer_id,issuer_actor_id,issuer_revision)
  values(command->>'tokenDigest',command->>'recipientDigest',command->>'recipientHint',actor.subject_kind,actor.subject_id,actor_user_id,member_revision)
  returning * into invite;
 elsif operation='REVOKE' then
  update loadgistic_identity.partner_invites i set revoked_at=clock_timestamp()
   where i.id=(command->>'id')::uuid and i.issuer_kind=actor.subject_kind and i.issuer_id=actor.subject_id
    and i.claimed_at is null and i.revoked_at is null and i.expires_at>clock_timestamp()
   returning * into invite;
  if not found then raise exception 'PARTNER_INVITE_UNAVAILABLE';end if;
 else raise exception 'PARTNER_INVITE_INVALID';
 end if;
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'PARTNER_INVITE_'||operation,'partner_invite',invite.id,jsonb_build_object('issuerKind',invite.issuer_kind,'issuerId',invite.issuer_id));
 return loadgistic_identity.partner_invite_item(invite);
end $$;

create function public.preview_partner_invite(requested_token_digest text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare invite loadgistic_identity.partner_invites%rowtype;
begin
 select i.* into invite from loadgistic_identity.partner_invites i where i.token_digest=requested_token_digest;
 if not found or invite.revoked_at is not null or invite.claimed_at is not null or invite.expires_at<=clock_timestamp()
 then raise exception 'PARTNER_INVITE_UNAVAILABLE';end if;
 return jsonb_build_object('audience',case when invite.issuer_kind='BUSINESS' then 'PROVIDER' else 'BUSINESS' end,'expiresAt',invite.expires_at);
end $$;

create function public.claim_partner_invite(actor_user_id uuid,workspace_id uuid,member_revision bigint,requested_token_digest text,confirmed boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare invite loadgistic_identity.partner_invites%rowtype; actor record; issuer record; actor_email text; sender_name text; result jsonb;
begin
 if confirmed is null then raise exception 'PARTNER_INVITE_INVALID';end if;
 if confirmed then
  select i.* into invite from loadgistic_identity.partner_invites i where i.token_digest=requested_token_digest for update;
 else
  select i.* into invite from loadgistic_identity.partner_invites i where i.token_digest=requested_token_digest;
 end if;
 if not found or invite.revoked_at is not null or invite.claimed_at is not null or invite.expires_at<=clock_timestamp()
 then raise exception 'PARTNER_INVITE_UNAVAILABLE';end if;
 select lower(btrim(u.email)) into actor_email from auth.users u where u.id=actor_user_id and u.deleted_at is null and u.email_confirmed_at is not null
  and (u.banned_until is null or u.banned_until<=now());
 if not found or actor_email is null or encode(sha256(convert_to(actor_email,'UTF8')),'hex')<>invite.recipient_digest
 then raise exception 'PARTNER_INVITE_RECIPIENT';end if;
 if (invite.issuer_kind='BUSINESS')<>(workspace_id is null) then raise exception 'PARTNER_INVITE_ACCOUNT_REQUIRED';end if;
 select * into strict actor from loadgistic_identity.invite_partner_actor(actor_user_id,workspace_id,member_revision);
 if (invite.issuer_kind='BUSINESS')=(actor.subject_kind='BUSINESS') then raise exception 'PARTNER_INVITE_ACCOUNT_REQUIRED';end if;
 begin
  select * into strict issuer from loadgistic_identity.invite_partner_actor(invite.issuer_actor_id,
   case when invite.issuer_kind='BUSINESS' then invite.issuer_id end,invite.issuer_revision);
 exception when raise_exception then raise exception 'PARTNER_INVITE_UNAVAILABLE';
 end;
 if issuer.subject_kind<>invite.issuer_kind or issuer.subject_id<>invite.issuer_id then raise exception 'PARTNER_INVITE_UNAVAILABLE';end if;
 sender_name:=loadgistic_identity.partner_discovery_summary(issuer.subject_kind,issuer.subject_id)->>'name';
 if not confirmed then return jsonb_build_object('senderName',sender_name);end if;

 if issuer.subject_kind='BUSINESS' then
  result:=public.workspace_request_account_connection(invite.issuer_actor_id,invite.issuer_id,invite.issuer_revision,actor.subject_kind,actor.subject_id);
  if result->>'status'='PENDING' then
   result:=public.workspace_decide_account_connection(actor_user_id,null,null,(result->>'id')::uuid,'ACCEPT');
  end if;
 else
  result:=public.workspace_request_account_connection(actor_user_id,workspace_id,member_revision,issuer.subject_kind,issuer.subject_id);
 end if;
 update loadgistic_identity.partner_invites i set claimed_at=clock_timestamp() where i.id=invite.id;
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'PARTNER_INVITE_CLAIM','partner_invite',invite.id,jsonb_build_object('connectionId',result->>'id','status',result->>'status'));
 return jsonb_build_object('status',result->>'status');
end $$;

revoke all on function loadgistic_identity.invite_partner_actor(uuid,uuid,bigint),
 loadgistic_identity.partner_invite_item(loadgistic_identity.partner_invites) from public,anon,authenticated,service_role;
revoke all on function public.manage_partner_invite(uuid,uuid,bigint,jsonb),public.preview_partner_invite(text),
 public.claim_partner_invite(uuid,uuid,bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.manage_partner_invite(uuid,uuid,bigint,jsonb),public.preview_partner_invite(text),
 public.claim_partner_invite(uuid,uuid,bigint,text,boolean) to service_role;
commit;
