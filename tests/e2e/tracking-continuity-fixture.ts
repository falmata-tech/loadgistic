import {execFileSync} from 'node:child_process';
import {localDatabase} from './tracking-local-database';
import {isContinuityTestEndpoint} from '../../scripts/local-scenario-user.mjs';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
function targetSql(sql:string){
 return execFileSync('docker',['exec','-i',localDatabase(),'psql','-X','-A','-t','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],
  {input:sql,encoding:'utf8',timeout:20_000,stdio:['pipe','pipe','pipe']}).trim();
}
function identifiers(...values:string[]){
 if(values.some(value=>!uuid.test(value)))throw Error('EXACT_CONTINUITY_IDENTIFIERS_REQUIRED');
}
export function requireContinuityBrowser(baseURL:string){
 const isolated=isContinuityTestEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL||'http://localhost');
 if(!isolated)throw Error('ISOLATED_CONTINUITY_PROJECT_REQUIRED');
 if(baseURL!=='http://127.0.0.1:3110')throw Error('LOOPBACK_CONTINUITY_WEB_REQUIRED');
 if(targetSql("select to_regprocedure('public.sweep_tracking_continuity(integer)') is not null and to_regclass('public.tracking_continuity_terms') is not null;")!=='t')throw Error('LOCAL_CONTINUITY_SCHEMA_REQUIRED');
}
export function attachFixtureGps(provider:string,vehicle:string,gateway:string){
 identifiers(provider,vehicle,gateway);
 targetSql(`begin;set local lock_timeout='5s';do $$
 declare actor uuid;profile uuid;d jsonb;imei text:='306'||lpad((floor(random()*999999999999)::bigint)::text,12,'0');
 begin
  select p.id into strict profile from public.provider_profiles p join auth.users u on u.id=p.user_id
   join public.vehicles v on v.provider_profile_id=p.id where v.id='${vehicle}' and p.user_id='${provider}'
   and u.email ~ '^continuity-[a-f0-9]{8}@loadgistic[.]local$';
  select id into strict actor from public.profiles where role='ADMIN' and active order by id limit 1;
  perform public.register_telematics_gateway(actor,'${gateway}','Local continuity browser fixture',encode(gen_random_bytes(32),'hex'),false);
  d:=public.provision_telematics_device(actor,jsonb_build_object('gatewayId','${gateway}','gatewayDeviceId',306,'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerProviderProfileId',profile,'label','Local continuity browser fixture','synthetic',false,'modelProfile','UNVERIFIED'));
  perform public.assign_telematics_device('${provider}',jsonb_build_object('deviceId',d->>'id','vehicleId','${vehicle}','expectedRevision',d->>'revision'));
  perform public.select_telematics_location_source('${provider}',jsonb_build_object('vehicleId','${vehicle}','source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 end $$;commit;`);
}
export function removeFixtureGps(provider:string,vehicle:string,gateway:string){
 identifiers(provider,vehicle,gateway);
 targetSql(`begin;do $$ declare d uuid;begin
  select x.id into strict d from public.telematics_devices x join public.telematics_gateways g on g.id=x.gateway_id
   join public.provider_profiles p on p.id=x.provider_profile_id join public.telematics_device_assignments a on a.device_id=x.id
   where g.id='${gateway}' and p.user_id='${provider}' and a.vehicle_id='${vehicle}' and g.label='Local continuity browser fixture'
   and x.label=g.label and x.gateway_device_id=306 and x.active and a.ended_at is null;
  if exists(select from public.telematics_devices where gateway_id='${gateway}' and id<>d)
   or exists(select from public.provider_shipments where tracking_gps_assignment_id in(select id from public.telematics_device_assignments where device_id=d))
   then raise exception 'CONTINUITY_FIXTURE_STILL_REFERENCED';end if;
  delete from public.audit_logs where entity_id in(d,'${gateway}'::uuid);
  delete from public.telematics_devices where id=d;
  delete from public.telematics_gateways where id='${gateway}';
 end $$;commit;`);
}

// The scheduler clock can be advanced only in the private database fixture.
// Reject a run with a competing agreement or incident before invoking the sweep.
function fixtureMilestone(session:string,buyer:string,provider:string,vehicle:string,proof:string,deadline:boolean){
 identifiers(session,buyer,provider,vehicle);
 if(!/^supabase:\/\/shipment-proof\/tracking-proof\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/.test(proof))throw Error('TRACKING_FIXTURE_PROOF_REQUIRED');
 const receipt=deadline
  ? `select id from public.tracking_continuity_cases where session_id='${session}' and terms_revision=2;`
  : `select '${session}'::uuid;`;
 const result=targetSql(`begin;set local statement_timeout='15s';do $$
 declare movement uuid;outcome jsonb;begin
  select s.shipment_id into strict movement from public.tracking_sessions s join public.tracking_continuity_terms t on t.session_id=s.id
   join public.provider_shipments p on p.id=s.shipment_id join auth.users u on u.id=s.owner_user_id
   where s.id='${session}' and s.owner_user_id='${buyer}' and p.assigned_vehicle_id='${vehicle}' and p.assigned_driver_user_id='${provider}'
   and u.raw_app_meta_data->>'fixture_source'='loadgistic' and u.raw_app_meta_data->>'fixture_key' like 'tracking-owner-%'
   and t.revision=2 and t.state='ACCEPTED' and t.reporting_window_minutes=75 and t.decided_by='${buyer}';
  if split_part('${proof}','/',5)<>movement::text then raise exception 'CONTINUITY_PROOF_SCOPE';end if;
  if exists(select from public.tracking_continuity_terms t join public.tracking_sessions s on s.id=t.session_id
   join public.provider_shipments p on p.id=s.shipment_id where t.session_id<>'${session}' and t.state='ACCEPTED'
   and p.operational_status in('IN_TRANSIT','UNLOADING','ISSUE'))
   or exists(select from public.tracking_continuity_cases where session_id<>'${session}' and recovered_at is null and tracking_ended_at is null)
   then raise exception 'ANOTHER_CONTINUITY_CLOCK_ACTIVE';end if;
  if exists(select from public.provider_shipments where id=movement and operational_status='CREATED') then
   perform public.update_provider_tracking_status('${provider}',movement,'{"next_status":"TO_PICKUP"}');
   perform public.update_provider_tracking_status('${provider}',movement,jsonb_build_object('next_status','LOADING','proof',jsonb_build_object('path','${proof}','original_name','synthetic-proof.png','mime_type','image/png')));
   -- The shipment already uses its paired tracker. Status changes send no phone fix.
   perform public.update_provider_tracking_status('${provider}',movement,'{"next_status":"IN_TRANSIT"}');
  elsif not exists(select from public.provider_shipments p join public.provider_shipment_events e on e.shipment_id=p.id
    where p.id=movement and p.operational_status='IN_TRANSIT' and e.created_by='${provider}' and e.proof_storage_path='${proof}')
   then raise exception 'CONTINUITY_FIXTURE_TRANSIT_REQUIRED';end if;
  if not ${deadline?'true':'false'} then return;end if;
  outcome:=public.evaluate_tracking_continuity(clock_timestamp()+interval '76 minutes',1);
  if (outcome->>'opened')::int<>1 or not exists(select from public.tracking_continuity_cases where session_id='${session}' and terms_revision=2 and vehicle_id='${vehicle}')
   then raise exception 'CONTINUITY_FIXTURE_DID_NOT_OPEN';end if;
 end $$;
 ${receipt}
 commit;`);
 identifiers(result);return result;
}
export function beginFixtureTransit(session:string,buyer:string,provider:string,vehicle:string,proof:string){
 fixtureMilestone(session,buyer,provider,vehicle,proof,false);
}
export function elapseFixtureWindow(session:string,buyer:string,provider:string,vehicle:string,proof:string){
 return fixtureMilestone(session,buyer,provider,vehicle,proof,true);
}

// A dedicated synthetic trip resumes while a reviewer has the decision open.
// Run the real monitor rather than updating the case or mocking the reply.
export function resumeReportingDuringReview(caseId:string){
 requireContinuityBrowser(process.env.PLAYWRIGHT_BASE_URL||'');
 identifiers(caseId);
 targetSql(`begin; set local statement_timeout='15s'; do $$
 declare resumed_at timestamptz; outcome jsonb;
 begin
  if exists(select from public.tracking_continuity_cases where id<>'${caseId}' and recovered_at is null and tracking_ended_at is null)
   or exists(select from public.tracking_continuity_terms t join public.tracking_sessions s on s.id=t.session_id
     join public.provider_shipments p on p.id=s.shipment_id
     where t.state='ACCEPTED' and p.operational_status in('IN_TRANSIT','UNLOADING','ISSUE')
       and s.id<>(select session_id from public.tracking_continuity_cases where id='${caseId}'))
  then raise exception 'ANOTHER_CONTINUITY_CLOCK_ACTIVE';end if;
  insert into public.telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,
    observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
   select g.id,'408:'||c.id,repeat('d',64),d.id,a.id,c.vehicle_id,c.opened_at+interval '1 minute',
      c.opened_at+interval '1 minute',true,9,38,20,'PROTOCOL'
    from public.tracking_continuity_cases c
    join public.telematics_device_assignments a on a.id=c.gps_assignment_id and a.vehicle_id=c.vehicle_id and a.ended_at is null
    join public.telematics_devices d on d.id=a.device_id and d.gateway_device_id=306 and d.active
    join public.telematics_gateways g on g.id=d.gateway_id and g.label='Local continuity browser fixture' and d.label=g.label
    join public.tracking_sessions s on s.id=c.session_id and s.shipment_id=c.shipment_id
    join auth.users u on u.id=s.owner_user_id and u.raw_app_meta_data->>'fixture_source'='loadgistic'
      and u.raw_app_meta_data->>'fixture_key' like 'tracking-owner-%'
    where c.id='${caseId}' and c.review_state='NEEDS_REVIEW' and c.recovered_at is null and c.tracking_ended_at is null
    returning observed_at into strict resumed_at;
  outcome:=public.evaluate_tracking_continuity(resumed_at+interval '1 minute',1);
  if outcome->>'recovered' is distinct from '1' then raise exception 'CONTINUITY_FIXTURE_DID_NOT_RECOVER';end if;
 end$$;commit;`);
}
