-- FEAT-TRK-001. End customer links independently of the freight agreement.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Keep the decision on the single canonical session, never on the vehicle.
-- Neither field belongs in an operational or customer-facing projection.
alter table public.tracking_sessions
 add column customer_access_ended_at timestamptz,
 add column customer_access_ended_by uuid references public.profiles(id) on delete set null;

-- Retain the existing owner delegation rules independently of the cutoff.
-- A transporter named as its own customer is not a logistics account.
create function loadgistic_tracking.customer_link_manager(actor uuid,s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from public.profiles p where p.id=actor and p.role='SHIPPER')
 and coalesce(case when s.origin_kind='BROKER_REQUEST' then
  public.business_workspace_permission(actor,s.workspace_id,'TRACKING') and
  public.business_workspace_permission(actor,s.workspace_id,'TEAM')
 when s.origin_kind='AUTHORIZED_SHIPMENT' then
  public.tracking229_owner_active(actor,s) and (
   s.workspace_id is null or (public.tracking_business_share_active(s.shipment_id,s.workspace_id) and
    public.business_workspace_permission(actor,s.workspace_id,'TRACKING')))
 end,false)
$$;

create function loadgistic_tracking.customer_access_closed(s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select s.customer_access_ended_at is not null or s.state='CANCELLED'
  or (s.state='PENDING_PROVIDER' and s.pending_expires_at<=clock_timestamp())
  or (s.state='CONNECTED' and not exists(
   select 1 from public.provider_shipments p where p.id=s.shipment_id
    and p.operational_status not in ('COMPLETED','CANCELLED')
    and (p.guest_expires_at is null or p.guest_expires_at>clock_timestamp())))
$$;

-- The same gate already protects issuance, share receipts, the live guest
-- read (including existing browser/app grants), and manager capabilities.
-- Do not change tracking229_source_active: reviews and proof outlive delivery.
create or replace function loadgistic_tracking.customer_link_owner(actor uuid,s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select not loadgistic_tracking.customer_access_closed(s)
  and loadgistic_tracking.customer_link_manager(actor,s)
$$;

-- Only touch link records on automatic closure. Taking a session write lock
-- here would reverse the existing session -> shipment lock order.
create function loadgistic_tracking.expire_customer_links()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare sid uuid; stamp timestamptz:=clock_timestamp();
begin
 if tg_table_name='provider_shipments' then
  if new.operational_status not in ('COMPLETED','CANCELLED')
   and (new.guest_expires_at is null or new.guest_expires_at>stamp)
   and (old.guest_expires_at is null or old.guest_expires_at>stamp) then return new;end if;
  select t.id into sid from public.tracking_sessions t where t.shipment_id=new.id;
 else
  sid:=new.id;
 end if;
 update public.tracking_session_links l set revoked_at=stamp
 where l.session_id=sid and l.revoked_at is null and l.expires_at>stamp;
 return new;
end $$;
create trigger expire_tracking_customer_links
 after update of operational_status,guest_expires_at on public.provider_shipments
 for each row execute function loadgistic_tracking.expire_customer_links();
create trigger close_tracking_customer_links
 after update of state,customer_access_ended_at on public.tracking_sessions
 for each row when (new.state='CANCELLED' or new.customer_access_ended_at is not null)
 execute function loadgistic_tracking.expire_customer_links();

-- Only already-final shipments lose existing, unexpired credentials at cutover.
update public.tracking_session_links l set revoked_at=statement_timestamp()
from public.tracking_sessions s
where s.id=l.session_id and l.revoked_at is null and l.expires_at>statement_timestamp()
 and (s.state='CANCELLED' or exists(select 1 from public.provider_shipments p
  where p.id=s.shipment_id and p.operational_status in ('COMPLETED','CANCELLED')));

create function public.tracking_customer_access(
 actor_user_id uuid,target_session_id uuid,target_shipment_id uuid,end_access boolean
) returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 s public.tracking_sessions;
 manager boolean;
 ended boolean;
 can_end boolean;
 stamp timestamptz;
begin
 if num_nonnulls(target_session_id,target_shipment_id)<>1 or end_access is null
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 if end_access then
  select * into s from public.tracking_sessions t
   where t.id=target_session_id or t.shipment_id=target_shipment_id for update;
  if s.id is not null then perform public.tracking229_lock_actor(actor_user_id,s);end if;
 else
  select * into s from public.tracking_sessions t
   where t.id=target_session_id or t.shipment_id=target_shipment_id;
 end if;
 if s.id is null then
  -- Historic shipments without a session cannot issue links. Do not bind one.
  if not end_access and target_shipment_id is not null
   and loadgistic_tracking.viewer_side(actor_user_id,s,target_shipment_id) is not null
  then return jsonb_build_object('canEnd',false,'ended',false);end if;
  raise exception 'NOT_FOUND';
 end if;
 if public.tracking229_can_read(actor_user_id,s) is distinct from true
  or public.business_customer_identity(actor_user_id,false) is distinct from true
 then raise exception 'NOT_FOUND';end if;

 -- Fleet assignment alone grants no power over someone else's customer links.
 manager:=loadgistic_tracking.customer_link_manager(actor_user_id,s)
  or (s.state='CONNECTED' and public.provider_tracking_actor_owns_shipment(actor_user_id,s.shipment_id)
   and exists(select 1 from public.provider_shipments p where p.id=s.shipment_id and (
    exists(select 1 from public.organization_members m where m.organization_id=p.provider_organization_id
     and m.user_id=actor_user_id and m.membership_role='OWNER')
    or exists(select 1 from public.provider_profiles pr where pr.id=p.provider_profile_id and pr.user_id=actor_user_id))));
 ended:=loadgistic_tracking.customer_access_closed(s);
 can_end:=manager is true and not ended and public.tracking229_source_active(s) is true
  and exists(select 1 from public.tracking_session_links l where l.session_id=s.id
   and l.revoked_at is null and l.expires_at>clock_timestamp()
   and loadgistic_tracking.customer_link_manager(l.created_by,s));
 if end_access then
  if manager is distinct from true then raise exception 'FORBIDDEN';end if;
  if not ended then
   if not can_end then raise exception 'TRACKING_SESSION_CHANGED';end if;
   stamp:=clock_timestamp();
   update public.tracking_sessions set customer_access_ended_at=stamp,customer_access_ended_by=actor_user_id,
    revision=revision+1,updated_at=stamp where id=s.id;
   ended:=true;
   can_end:=false;
  end if;
 end if;
 return jsonb_build_object('canEnd',can_end,'ended',ended);
end $$;
revoke all on function loadgistic_tracking.customer_link_manager(uuid,public.tracking_sessions),
 loadgistic_tracking.customer_access_closed(public.tracking_sessions),
 loadgistic_tracking.expire_customer_links() from public,anon,authenticated,service_role;
revoke all on function public.tracking_customer_access(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.tracking_customer_access(uuid,uuid,uuid,boolean) to service_role;
notify pgrst,'reload schema';
commit;
