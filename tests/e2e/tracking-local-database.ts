import {execFileSync} from 'node:child_process';
import {isContinuityTestEndpoint} from '../../scripts/local-scenario-user.mjs';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
// Same bounded local-Postgres cleanup pattern as business-runtime-parity. No
// private-table REST grants or application cleanup bypass are introduced.
const databaseContainer=process.env.LOADGISTIC_LOCAL_DB_CONTAINER||'supabase_db_loadgistic-local';
export function localDatabase(){
 const continuity=isContinuityTestEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL||'http://localhost');
 const port=continuity?'58322':'55322';
 if(!continuity&&(process.env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:55321'||!/^supabase_db_loadgistic-(?:local|review-[0-9]{8})$/.test(databaseContainer)))throw Error('EXACT_LOCAL_TRACKING_DATABASE_REQUIRED');
 try{
  const ports=JSON.parse(execFileSync('docker',['inspect','--format','{{json .NetworkSettings.Ports}}',databaseContainer],{timeout:5000,stdio:'pipe',encoding:'utf8',maxBuffer:16384}));
  const mappings=ports?.['5432/tcp'];
  if(!Array.isArray(mappings)||mappings.length<1||mappings.length>2||new Set(mappings.map(item=>item.HostIp)).size!==mappings.length
   ||!mappings.every(item=>item.HostPort===port&&['127.0.0.1','::1','0.0.0.0','::'].includes(item.HostIp)))throw Error();
 }catch{throw Error('EXACT_LOCAL_TRACKING_DATABASE_REQUIRED');}
 return databaseContainer;
}
export function cleanupBroker(workspaceId:string,ownerId:string,handle:string,sessionId:string,providerId:string,vehicleId:string){
 if(!uuid.test(workspaceId)||!uuid.test(ownerId)||!/^tracking-link-[0-9a-f]{8}$/.test(handle)
  ||[sessionId,providerId,vehicleId].some(value=>value&&!uuid.test(value)))throw Error('EXACT_LOCAL_TRACKING_WORKSPACE_REQUIRED');
 const container=localDatabase();
 const sql=`begin;set local lock_timeout='5s';set local statement_timeout='10s';do $cleanup$
 declare s public.tracking_sessions%rowtype;n integer;fixture_connection uuid;
 begin
  if not exists(select 1 from public.business_workspaces where id='${workspaceId}' and handle='${handle}' and name='Tracking link ${handle.slice(-8)}')
   or not exists(select 1 from public.business_workspace_members where workspace_id='${workspaceId}' and user_id='${ownerId}' and role='OWNER')
   or exists(select 1 from public.business_workspace_members where workspace_id='${workspaceId}' and user_id<>'${ownerId}')
   or not exists(select 1 from auth.users where id='${ownerId}' and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key'like'tracking-owner-%')
   or exists(select 1 from public.tracking_sharing_controls where business_workspace_id='${workspaceId}')
   then raise exception 'TRACKING_LINK_WORKSPACE_SCOPE_CHANGED';end if;
  select c.id into fixture_connection from public.account_connections c
   join public.provider_profiles pr on pr.id=c.recipient_id and pr.user_id=nullif('${providerId}','')::uuid
   join public.vehicles v on v.provider_profile_id=pr.id and v.id=nullif('${vehicleId}','')::uuid
   where c.requester_kind='BUSINESS' and c.requester_id='${workspaceId}' and c.requested_by='${ownerId}'
    and c.recipient_kind='PROVIDER_PROFILE' for update of c;
  if exists(select 1 from public.account_connections c where (c.requester_id='${workspaceId}' or c.recipient_id='${workspaceId}')
    and c.id is distinct from fixture_connection)
   or exists(select 1 from public.account_capacity_grants g where g.connection_id=fixture_connection
    and (g.recipient_id<>'${workspaceId}' or g.recipient_kind<>'BUSINESS' or g.vehicle_id<>nullif('${vehicleId}','')::uuid))
   then raise exception 'TRACKING_LINK_CONNECTION_SCOPE_CHANGED';end if;
  delete from public.audit_logs where entity_id=fixture_connection or entity_id in
   (select id from public.account_capacity_grants where connection_id=fixture_connection);
  delete from public.account_capacity_grants where connection_id=fixture_connection;
  delete from public.account_connections where id=fixture_connection;
  -- Reconcile saved state even when connect committed before its response could
  -- be parsed. A foreign or second session is never silently deleted.
  if(select count(*)from public.tracking_sessions where workspace_id='${workspaceId}')>1 then raise exception 'TRACKING_LINK_SESSION_SCOPE_CHANGED';end if;
  select *into s from public.tracking_sessions where workspace_id='${workspaceId}' for update;
  if found then
   if s.created_by is distinct from '${ownerId}'::uuid or s.cargo_summary is distinct from 'Synthetic broker load ${handle.slice(-8)}'
    or(nullif('${sessionId}','')is not null and s.id is distinct from nullif('${sessionId}','')::uuid)
    then raise exception 'TRACKING_LINK_SESSION_SCOPE_CHANGED';end if;
   if s.state='CONNECTED'and s.shipment_id is not null then
    if not exists(select 1 from public.provider_shipments where id=s.shipment_id and assigned_vehicle_id=nullif('${vehicleId}','')::uuid
     and assigned_driver_user_id=nullif('${providerId}','')::uuid and created_by=nullif('${providerId}','')::uuid and cargo_summary=s.cargo_summary)
     then raise exception 'TRACKING_LINK_CONNECTED_SCOPE_CHANGED';end if;
    delete from public.audit_logs where entity_id=s.shipment_id;
    delete from public.provider_shipments where id=s.shipment_id;
   elsif s.state='PENDING_PROVIDER'and s.shipment_id is null then
    delete from public.tracking_sessions where id=s.id;
   else raise exception 'TRACKING_LINK_SESSION_SCOPE_CHANGED';end if;
   delete from public.audit_logs where entity_id=s.id;
  end if;
  delete from public.verification_requests where subject_type='BUSINESS_WORKSPACE' and subject_id='${workspaceId}' and submitted_by='${ownerId}';
  delete from public.business_workspace_selections where workspace_id='${workspaceId}';
  delete from public.business_workspace_audit where workspace_id='${workspaceId}';
  delete from public.business_workspace_members where workspace_id='${workspaceId}';
  delete from public.business_workspaces where id='${workspaceId}' and handle='${handle}';
  get diagnostics n=row_count;if n<>1 then raise exception 'TRACKING_LINK_WORKSPACE_DELETE_COUNT';end if;
 end $cleanup$;commit;`;
 try{execFileSync('docker',['exec',container,'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:15_000,stdio:'pipe'});}
 catch{throw Error('EXACT_LOCAL_TRACKING_WORKSPACE_CLEANUP_FAILED');}
}
