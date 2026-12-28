-- FEAT-TRK-001. A new email-addressed shipment belongs to one logistics
-- workspace. A staff contact never becomes the personal shipment owner.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;

-- Legacy grants keep their historical identity. New registrations cannot
-- be moved to another employer by an address change or team reassignment.
alter table public.tracking_sessions add column registered_workspace_id uuid,
 add constraint tracking_registered_workspace_scope check (
  registered_workspace_id is null or (origin_kind='AUTHORIZED_SHIPMENT' and not awaiting_partner
   and workspace_id is not distinct from registered_workspace_id)
 );
create function loadgistic_tracking.guard_registered_team() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if new.business_workspace_id is not null and exists(
  select 1 from public.tracking_sessions s where s.shipment_id=new.shipment_id
   and s.registered_workspace_id is not null and (s.registered_workspace_id<>new.business_workspace_id
    or s.owner_user_id is distinct from new.owner_actor_id))
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 return new;
end $$;
create trigger guard_registered_team before insert or update of business_workspace_id,owner_actor_id on public.tracking_sharing_controls
 for each row execute function loadgistic_tracking.guard_registered_team();

create or replace function public.tracking229_owner_active(actor_user_id uuid,s public.tracking_sessions) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select s.origin_kind='AUTHORIZED_SHIPMENT' and s.owner_user_id=actor_user_id and public.business_customer_identity(actor_user_id,false)
 and exists(select 1 from public.provider_tracking_recipients r where r.shipment_id=s.shipment_id and r.recipient_role='OWNER' and r.revoked_at is null)
 and (s.registered_workspace_id is null or (
  public.business_workspace_permission(actor_user_id,s.registered_workspace_id,'OWNER')
  and public.business_workspace_permission(actor_user_id,s.registered_workspace_id,'TRACKING')
  and exists(select 1 from public.business_workspaces w join public.profiles p on p.id=actor_user_id
    where w.id=s.registered_workspace_id and w.kind='BROKER' and p.role='SHIPPER'
     and w.review_workspace=public.business_shipment_review_scope(s.shipment_id))))
$$;

-- The server digests the canonical owner's address, never the staff contact.
-- Resolve again under lock at write time, rejecting ambiguous membership,
-- lost tracking permission, a changed owner and cross-review data.
create function public.resolve_tracking_logistics_partner(actor_user_id uuid,contact_email text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare recipient record;
begin
 if not exists(select 1 from public.provider_tracking_actor_scope(actor_user_id) a where a.can_manage_tracking)
 then raise exception 'FORBIDDEN';end if;
 select w.id as team,owner_member.user_id as holder,lower(trim(owner_account.email)) as email into strict recipient
 from auth.users account
 join public.profiles contact on contact.id=account.id and contact.role='SHIPPER'
 join public.business_workspace_members member on member.user_id=account.id and member.active and member.can_view_tracking
 join public.business_workspaces w on w.id=member.workspace_id and w.active and w.kind='BROKER'
 join public.business_workspace_members owner_member on owner_member.workspace_id=w.id
   and owner_member.role='OWNER' and owner_member.active and owner_member.can_view_tracking
 join public.profiles holder on holder.id=owner_member.user_id and holder.role='SHIPPER'
 join auth.users owner_account on owner_account.id=holder.id
 where lower(trim(account.email))=lower(trim(contact_email))
  and w.review_workspace=public.business_review_identity(actor_user_id)
  and public.business_workspace_permission(account.id,w.id,'TRACKING')
  and public.business_workspace_permission(holder.id,w.id,'TRACKING')
 for share of account,contact,member,w,owner_member,holder,owner_account;
 return jsonb_build_object('workspaceId',recipient.team,'ownerId',recipient.holder,'ownerEmail',recipient.email);
exception when no_data_found or too_many_rows then raise exception 'TRACKING_REGISTERED_OWNER_REQUIRED';
end $$;

create function loadgistic_tracking.bind_registered_team(job uuid,recipient jsonb) returns void
language plpgsql set search_path=pg_catalog,pg_temp as $$
declare team uuid:=(recipient->>'workspaceId')::uuid;holder uuid:=(recipient->>'ownerId')::uuid; recipient_id uuid;
begin
 select r.id into recipient_id from public.provider_tracking_recipients r where r.shipment_id=job and r.recipient_role='OWNER'
  and r.recipient_email=recipient->>'ownerEmail' and r.revoked_at is null;
 if recipient_id is null then raise exception 'TRACKING_REGISTERED_OWNER_REQUIRED';end if;
 update public.tracking_sessions s set workspace_id=team,registered_workspace_id=team
 where s.shipment_id=job and s.owner_user_id=holder and s.workspace_id is null and not s.awaiting_partner;
 if not found then raise exception 'TRACKING_SESSION_CHANGED';end if;
 insert into public.tracking_sharing_controls(shipment_id,owner_recipient_id,business_workspace_id,owner_actor_id)
 values(job,recipient_id,team,holder);
end $$;

-- Keep the original shipment validation, locking, evidence, review isolation
-- and notifications behind the constrained service entry points only.
alter function public.create_provider_tracking_with_recipients(uuid,jsonb) set schema loadgistic_tracking;
alter function public.attach_tracking_partner(uuid,uuid,text,text) set schema loadgistic_tracking;
revoke all on function loadgistic_tracking.create_provider_tracking_with_recipients(uuid,jsonb),
 loadgistic_tracking.attach_tracking_partner(uuid,uuid,text,text),
 loadgistic_tracking.bind_registered_team(uuid,jsonb),loadgistic_tracking.guard_registered_team()
 from public,anon,authenticated,service_role;

create function public.create_provider_tracking_with_recipients(actor_user_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare recipient jsonb;created jsonb;
begin
 recipient:=public.resolve_tracking_logistics_partner(actor_user_id,coalesce(command->>'contact_email',command->>'customer_email'));
 if recipient->>'ownerEmail' is distinct from lower(trim(command->>'customer_email')) or
  (command?'recipient_workspace_id' and recipient->>'workspaceId' is distinct from command->>'recipient_workspace_id')
 then raise exception 'TRACKING_REGISTERED_OWNER_REQUIRED';end if;
 created:=loadgistic_tracking.create_provider_tracking_with_recipients(actor_user_id,command-'contact_email'-'recipient_workspace_id');
 perform loadgistic_tracking.bind_registered_team((created->>'id')::uuid,recipient);
 return created;
end $$;

create function public.attach_tracking_partner(actor_user_id uuid,target_shipment_id uuid,partner_email text,recipient_digest text,
 contact_email text default null,recipient_workspace_id uuid default null) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare recipient jsonb;
begin
 if not public.provider_tracking_actor_owns_shipment(actor_user_id,target_shipment_id) then raise exception 'NOT_FOUND';end if;
 if not exists(select 1 from public.tracking_sessions s where s.shipment_id=target_shipment_id and s.awaiting_partner)
 then raise exception 'TRACKING_SESSION_CHANGED';end if;
 recipient:=public.resolve_tracking_logistics_partner(actor_user_id,coalesce(contact_email,partner_email));
 if recipient->>'ownerEmail' is distinct from lower(trim(partner_email)) or
  (recipient_workspace_id is not null and recipient->>'workspaceId' is distinct from recipient_workspace_id::text)
 then raise exception 'TRACKING_REGISTERED_OWNER_REQUIRED';end if;
 perform loadgistic_tracking.attach_tracking_partner(actor_user_id,target_shipment_id,partner_email,recipient_digest);
 perform loadgistic_tracking.bind_registered_team(target_shipment_id,recipient);
 return true;
end $$;

revoke all on function public.resolve_tracking_logistics_partner(uuid,text),
 public.create_provider_tracking_with_recipients(uuid,jsonb),public.attach_tracking_partner(uuid,uuid,text,text,text,uuid)
 from public,anon,authenticated;
grant execute on function public.resolve_tracking_logistics_partner(uuid,text),
 public.create_provider_tracking_with_recipients(uuid,jsonb),public.attach_tracking_partner(uuid,uuid,text,text,text,uuid)
 to service_role;
notify pgrst,'reload schema';
commit;
