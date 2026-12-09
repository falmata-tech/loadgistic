-- FEAT-ENT-001 / FEAT-VER-001. Required business evidence at network activation.
-- Provider identity/address documents remain optional. This does not change
-- signup, public discovery, existing agreed Tracking, Support or vehicle authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create or replace function public.business_network_active(target_workspace_id uuid)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select exists(
  select 1 from public.business_workspaces w
  where w.id=target_workspace_id and w.active and w.kind in('BROKER','SHIPPER')
   and public.business_directory_manager(w.id) is not null
   and not exists(
    select 1 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) required(kind)
    where not exists(
     select 1 from public.verification_requests r
     join public.business_verification_contexts c on c.request_id=r.id
     where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=w.id
      and c.workspace_id=w.id and r.verification_type::text=required.kind
      and r.status='APPROVED' and(r.expires_on is null or r.expires_on>=current_date)
      and c.identity_digest=public.business_document_identity(w.id,required.kind)
      -- The legacy "manager" column records the selected active OWNER. Its
      -- identity fingerprint also includes that owner's ID and current name.
      and(required.kind<>'IDENTITY' or c.manager_user_id=public.business_directory_manager(w.id))
    )
   )
 )
$$;

-- Keep this predicate behind the existing service commands/projections.
revoke all on function public.business_network_active(uuid) from public,anon,authenticated,service_role;
commit;
