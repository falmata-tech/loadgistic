// Compile an exact corridor-only release from a read-only hosted receipt. Never connect to Supabase here.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {exampleFleetPreferences} from './example-network-fixtures.mjs';
import {hostedExampleInventory,hostedExampleSnapshot} from './prepare-hosted-example-network.mjs';
import {LOADGISTIC_PROJECT} from './lib/security-advisor.mjs';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hash=/^[0-9a-f]{64}$/;
const schema=344;
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>quote(JSON.stringify(value))+'::jsonb';
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const rowDigest=alias=>`encode(extensions.digest(to_jsonb(${alias})::text,'sha256'),'hex')`;
const appliedAction='HOSTED_EXAMPLE_CORRIDOR_VERIFIED';
const restoredAction='HOSTED_EXAMPLE_CORRIDOR_RESTORED';
const preferences=exampleFleetPreferences();
const candidates=hostedExampleInventory.filter(row=>preferences.has(row.key)).map(row=>({
 key:row.key,vehicle:row.vehicle,organization:row.organization,owner:row.owner,preferred:preferences.get(row.key)
}));

function requireValue(value,message){if(!value)throw Error(message);}
function metadata(projectRef,sourceSha,releaseId){
 requireValue(projectRef===LOADGISTIC_PROJECT,'HOSTED_CORRIDOR_PROJECT_REQUIRED');
 requireValue(/^[0-9a-f]{40}$/.test(sourceSha||'')&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(releaseId||''),'HOSTED_CORRIDOR_EXACT_SOURCE_REQUIRED');
 requireValue(candidates.length===preferences.size&&new Set(candidates.map(r=>r.vehicle)).size===candidates.length&&
  candidates.every(r=>uuid.test(r.vehicle)&&uuid.test(r.organization)&&r.owner&&r.preferred.length===1&&r.preferred[0].scope==='TRUCK'),
 'HOSTED_CORRIDOR_FIXTURE_SCOPE_CHANGED');
 return {projectRef,sourceSha,releaseId};
}

function projection(){
 return `with wanted as materialized (
 select * from jsonb_to_recordset(${json(candidates)}) w(key text,vehicle uuid,organization uuid,owner text,preferred jsonb)
 ), inventory as materialized (${hostedExampleSnapshot}), bound as (
 select w.key,w.vehicle,w.preferred,s.owner_id,o.handle,p.id page_id,
 case when s.vehicle_id is null or s.organization_id is distinct from w.organization or s.profile_id is not null
  or s.owner_key is distinct from w.owner then 'FLEET_BINDING_CHANGED'
 when not public.capacity_example_account(w.organization,null) or public.business_vehicle_review_scope(w.vehicle) then 'EXAMPLE_SCOPE_CHANGED'
 when s.active is not true or s.publication_status is distinct from 'LIVE' then 'VEHICLE_UNPUBLISHED'
 when p.id is null or o.handle is null or p.published is not true
  or o.public_visibility is distinct from 'PUBLIC' or o.content_hidden is distinct from false or o.review_workspace is distinct from false
  or o.type is distinct from 'TRANSPORT_COMPANY' or not public.provider_scope_can_publish(w.organization,null) then 'DIRECTORY_UNPUBLISHED'
 end excluded,
 public.provider_capacity_place_points((select jsonb_agg(jsonb_build_object('place_ref',p.stop) order by p.n)
  from jsonb_array_elements_text(w.preferred#>'{0,stops}') with ordinality p(stop,n)),2,5,'HOSTED_CORRIDOR_PLACE_CHANGED') stops
 from wanted w left join inventory s on s.key=w.key and s.vehicle_id=w.vehicle
 left join public.organizations o on o.id=w.organization
 left join public.company_pages p on p.organization_id=o.id and p.provider_profile_id is null
 )
 select b.key,jsonb_build_object('owner',b.owner_id,'handle',b.handle,'page',b.page_id,'excluded',b.excluded,'stops',b.stops,'routes',r.routes) facts
 from bound b left join lateral (
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'revision',r.corridor_revision,'digest',${rowDigest('r')},
  'matches',r.provider_corridor and r.corridor_vehicles=array[b.vehicle] and r.route_points_json=b.stops) order by r.id),'[]'::jsonb) routes
 from public.vehicle_preferred_corridors(b.vehicle) r where b.excluded is null
 ) r on true`;
}

const readOnly='begin read only;\nset local statement_timeout=\'60s\';\n';
export function inspectHostedCorridors(projectRef,sourceSha,releaseId){
 const meta=metadata(projectRef,sourceSha,releaseId);
 return `${readOnly}select ${quote(meta.projectRef)} as project_ref,${quote(meta.sourceSha)} as source_sha,${quote(meta.releaseId)} as release_id,
 (select max(version)::integer from supabase_migrations.schema_migrations) as schema,p.* from (${projection()}) p order by p.key;
rollback;\n`;
}

export function planHostedCorridors(receipt,projectRef,sourceSha,releaseId){
 const meta=metadata(projectRef,sourceSha,releaseId),rows=receipt?.rows;
 requireValue(Array.isArray(rows)&&rows.length===candidates.length&&new Set(rows.map(r=>r.key)).size===rows.length,'HOSTED_CORRIDOR_COMPLETE_RECEIPT_REQUIRED');
 const observedSchema=rows[0]?.schema;
 // Review may start at the exact deployed baseline. Apply and recovery still
 // require this release's complete target ledger, never an intermediate schema.
 requireValue([327,schema].includes(observedSchema),'HOSTED_CORRIDOR_RECEIPT_SCHEMA_REQUIRED');
 const input=new Map(rows.map(row=>[row.key,row]));
 const entries=candidates.map(candidate=>{
  const row=input.get(candidate.key),facts=row?.facts;
  requireValue(row&&row.project_ref===meta.projectRef&&row.source_sha===meta.sourceSha&&row.release_id===meta.releaseId&&row.schema===observedSchema&&
   facts&&facts.stops?.map(p=>p.place_ref).join('|')===candidate.preferred[0].stops.join('|')&&Array.isArray(facts.routes),
  'HOSTED_CORRIDOR_RECEIPT_SCOPE_CHANGED '+candidate.key);
  const {owner,handle,page,excluded,stops,routes}=facts;
  requireValue([null,'FLEET_BINDING_CHANGED','EXAMPLE_SCOPE_CHANGED','VEHICLE_UNPUBLISHED','DIRECTORY_UNPUBLISHED'].includes(excluded)&&
   (excluded!==null||uuid.test(owner)&&uuid.test(page)&&/^[a-z0-9][a-z0-9-]{1,63}$/.test(handle))&&
   new Set(routes.map(r=>r.id)).size===routes.length&&routes.every(r=>uuid.test(r.id)&&hash.test(r.digest)&&
    (r.revision===null||Number.isInteger(r.revision))&&[true,false,null].includes(r.matches))&&routes.filter(r=>r.matches).length<=1,
  'HOSTED_CORRIDOR_INVALID_ROUTE_RECEIPT '+candidate.key);
  const before={owner,handle,page,excluded,stops,routes};
  return {...candidate,facts:before,intent:digest([meta,candidate,before])};
 });
 requireValue(entries.some(e=>e.facts.excluded===null),'HOSTED_CORRIDOR_NO_QUALIFIED_TARGETS');
 return {...meta,schema,observedSchema,entries};
}

function checkPlan(plan){
 const {projectRef,sourceSha,releaseId,entries}=plan;
 const replay=planHostedCorridors({rows:entries.map(e=>({key:e.key,facts:e.facts,
  project_ref:projectRef,source_sha:sourceSha,release_id:releaseId,schema:plan.observedSchema}))},projectRef,sourceSha,releaseId);
 requireValue(digest(plan)===digest(replay),'HOSTED_CORRIDOR_PLAN_CHANGED');
 return replay;
}

function evidence(plan){
 return `with expected as materialized (select e from jsonb_array_elements(${json(plan.entries)}) e),
 live as materialized (${projection()}), data as (
 select e,live.facts,a.receipt,a.receipts,rev.restored
 from expected left join live on live.key=e->>'key'
 left join lateral (select count(*) receipts,(jsonb_agg(log.details)->0) receipt from public.audit_logs log
  where log.entity_type='vehicle' and log.entity_id=(e->>'vehicle')::uuid and log.action=${quote(appliedAction)}
   and log.details->>'release'=${quote(plan.releaseId)}) a on true
 cross join lateral (select exists(select 1 from public.audit_logs log
  where log.entity_type='vehicle' and log.entity_id=(e->>'vehicle')::uuid and log.action=${quote(restoredAction)}
   and log.details->>'release'=${quote(plan.releaseId)}) restored) rev
 ) select *, (facts is not distinct from e->'facts') as at_baseline,
 coalesce(receipts=1 and not restored and receipt->>'intent'=e->>'intent' and
  exists(select 1 from jsonb_array_elements(facts->'routes') r where r->>'id'=receipt->>'route' and r->>'digest'=receipt->>'digest'
   and r->'revision'=receipt->'revision' and r->'matches'='true'::jsonb) and
  jsonb_set(facts,'{routes}',(select coalesce(jsonb_agg(r order by r->>'id'),'[]'::jsonb) from jsonb_array_elements(facts->'routes') r
   where not((receipt->>'created')::boolean and r->>'id'=receipt->>'route'))) = e->'facts',false) as at_proposal
 from data`;
}

const outbound=`('native_push_outbox','email_deliveries','access_email_deliveries','provider_tracking_email_otps',
 'shared_capacity_email_otps','business_workspace_invitations','fleet_driver_invitations','user_policy_acceptances',
 'users','capacities','vehicle_trip_plans','example_capacity_route_previews','vehicles','company_pages','provider_shipments','tracking_sessions','cargo_space_photos',
 'vehicle_driver_locations','telematics_positions','phone_location_bindings','telematics_device_assignments','telematics_location_sources')`;
const publicDirectory=`with handles as materialized (
 select distinct facts->>'handle' handle from corridor_readback where e#>>'{facts,excluded}' is null
 ), directory as materialized (select h.handle,d.page from handles h
 cross join lateral public.transporter_directory_page('',h.handle) d(page))
 select e->>'key' key,visible.route_position from corridor_readback
 left join directory d on d.handle=facts->>'handle'
 left join lateral (
 select min(route.pos) route_position from jsonb_array_elements(d.page->'trucks') v
 cross join lateral jsonb_array_elements(v->'routes') with ordinality route(points,pos)
 where v->>'id'=e->>'vehicle' and route.points=(select jsonb_agg(jsonb_build_object('label',p->>'label',
  'point',jsonb_build_array(p->'lng',p->'lat')) order by n) from jsonb_array_elements(facts->'stops') with ordinality stops(p,n))
 ) visible on true`;
export function hostedCorridorSql(unchecked,{commit=false,restore=false}={}){
 const plan=checkPlan(unchecked),release=quote(plan.releaseId);
 const apply=readFileSync(new URL('./example-network-corridors.sql',import.meta.url),'utf8');
 return `-- Loadgistic project ${plan.projectRef}; exact source ${plan.sourceSha}; corridor release ${plan.releaseId}
-- Execute only against the approved project connection. This packet does not change the schema.
BEGIN ISOLATION LEVEL SERIALIZABLE;
set local statement_timeout='120s';
set local lock_timeout='5s';
set local search_path=pg_catalog,public,extensions,pg_temp;
select pg_advisory_xact_lock(hashtextextended('loadgistic-hosted-example-generations',0));
do $schema$ begin
 if (select max(version)::integer from supabase_migrations.schema_migrations) is distinct from ${schema}
 then raise exception 'HOSTED_CORRIDOR_SCHEMA_CHANGED';end if;
end $schema$;
create temporary view corridor_evidence as ${evidence(plan)};
create temporary view corridor_readback as select * from corridor_evidence;
create temporary view corridor_published as ${publicDirectory};
create temporary table corridor_before on commit drop as select * from corridor_evidence;
create temporary table corridor_outbound on commit drop as
 select relname,n_tup_ins,n_tup_upd,n_tup_del from pg_stat_xact_user_tables where schemaname in ('public','auth') and relname in ${outbound};
do $before$ begin
 if (select count(*) from corridor_before)<>${plan.entries.length} or exists(select 1 from corridor_before
  where ${restore?"case when e#>>'{facts,excluded}' is null then not at_proposal else not at_baseline end":"not at_baseline or receipts<>0 or restored"})
 then raise exception 'HOSTED_CORRIDOR_BASELINE_CHANGED';end if;
end $before$;
${restore?'':apply}
do $commands$ declare w record;route_id uuid;stamp int;fingerprint text;created boolean;begin
 for w in select * from corridor_before where e#>>'{facts,excluded}' is null order by e->>'vehicle' loop
  ${restore?`route_id:=(w.receipt->>'route')::uuid;
  if (w.receipt->>'created')::boolean then
   perform public.manage_transporter_corridor((w.facts->>'owner')::uuid,jsonb_build_object('action','REMOVE',
    'id',route_id,'revision',(w.receipt->>'revision')::integer));
  end if;
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
  values(null,${quote(restoredAction)},'vehicle',(w.e->>'vehicle')::uuid,
   jsonb_build_object('release',${release},'intent',w.e->>'intent','route',route_id));`:
  `route_id:=(pg_temp.apply_example_network_corridors(w.e||jsonb_build_object('vehicle',(w.e->>'key')||'-hosted-'||${release},'ids',jsonb_build_object(
   'vehicle',w.e->>'vehicle','organization',w.e->>'organization','owner',w.facts->>'owner')),
    array[(w.e->>'vehicle')::uuid])#>>'{0,route}')::uuid;
  select r.corridor_revision,${rowDigest('r')} into strict stamp,fingerprint from public.profile_routes r where r.id=route_id;
  select not exists(select 1 from jsonb_array_elements(w.facts->'routes') r where r->>'id'=route_id::text) into created;
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
  values(null,${quote(appliedAction)},'vehicle',(w.e->>'vehicle')::uuid,
   jsonb_build_object('release',${release},'intent',w.e->>'intent','route',route_id,'revision',stamp,'digest',fingerprint,'created',created));`}
 end loop;
end $commands$;
set constraints all immediate;
do $after$ begin
 if exists(select 1 from corridor_evidence where case when e#>>'{facts,excluded}' is null then
   ${restore?'not at_baseline or not restored':'not at_proposal'} else not at_baseline end)
 then raise exception 'HOSTED_CORRIDOR_POSTCONDITION';end if;
 ${restore?'':`if exists(select 1 from corridor_evidence c join corridor_published p on p.key=c.e->>'key'
   where c.e#>>'{facts,excluded}' is null and p.route_position is null)
 then raise exception 'HOSTED_CORRIDOR_PUBLIC_READBACK';end if;`}
 if exists(select relname,n_tup_ins,n_tup_upd,n_tup_del from pg_stat_xact_user_tables
   where schemaname in ('public','auth') and relname in ${outbound} except select * from corridor_outbound)
 then raise exception 'HOSTED_CORRIDOR_EXTERNAL_SIDE_EFFECT';end if;
end $after$;
select e->>'key' as key,e#>>'{facts,excluded}' as excluded,receipt->>'route' as route_id,
 (receipt->>'created')::boolean as created,restored from corridor_evidence order by key;
${commit?'commit':'rollback'};\n`;
}

export function verifyHostedCorridors(unchecked,{restored=false}={}){
 const plan=checkPlan(unchecked);
 return `-- Loadgistic project ${plan.projectRef}; exact source ${plan.sourceSha}; corridor release ${plan.releaseId}
${readOnly}with corridor_readback as materialized (${evidence(plan)}), visible as materialized (${publicDirectory})
select e->>'key' as key,e#>>'{facts,excluded}' as excluded,r.receipt->>'route' as route_id,
 visible.route_position as public_preference_position,
 (select max(version)::integer from supabase_migrations.schema_migrations)=${schema} and
 (case when e#>>'{facts,excluded}' is not null then at_baseline
 else ${restored?'at_baseline and restored':'at_proposal and visible.route_position is not null'} end) as verified
from corridor_readback r left join visible on visible.key=r.e->>'key' order by key;
rollback;\n`;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [command,...args]=process.argv.slice(2);
 const read=file=>JSON.parse(readFileSync(file,'utf8'));
 if(command==='inspect'&&args.length===3)process.stdout.write(inspectHostedCorridors(...args));
 else if(command==='plan'&&args.length===4)process.stdout.write(JSON.stringify(planHostedCorridors(read(args[0]),...args.slice(1)),null,2)+'\n');
 else if(args.length===1&&['rehearse','apply','rehearse-restore','restore','verify','verify-restored'].includes(command)){
  const plan=read(args[0]);
  process.stdout.write(command.startsWith('verify')?verifyHostedCorridors(plan,{restored:command==='verify-restored'}):
   hostedCorridorSql(plan,{commit:['apply','restore'].includes(command),restore:command.endsWith('restore')}));
 }else throw Error('Use inspect PROJECT SOURCE RELEASE; plan RECEIPT PROJECT SOURCE RELEASE; rehearse|apply|rehearse-restore|restore|verify|verify-restored PLAN.');
}
