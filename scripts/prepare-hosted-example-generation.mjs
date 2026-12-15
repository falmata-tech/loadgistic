// Offline release compiler. Each command prints SQL or a reviewed JSON plan.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {hostedExampleInventory,hostedExampleSnapshot} from './prepare-hosted-example-network.mjs';
import {canonicalVehicleNumber} from '../src/lib/vehicle-number.js';
import {freightExampleReplacement,freightExampleReplacementSql} from './freight-vehicle-catalog.mjs';
import {buildExampleNetworkGeneration} from './example-network-generation.mjs';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const standard=new Map(hostedExampleInventory.map(item=>[item.key,item]));
const privateKeys=['review-fleet','review-independent'];
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>quote(JSON.stringify(value))+'::jsonb';
const sqlFile=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const statuses=new Set(['PARTIAL','FULL','EMPTY','OFF_DUTY']);
const reportColumns=('availability_geometry movement_scope current_route_points_json origin destination current_route_origin current_route_destination corridor origin_place_ref current_origin_place_ref origin_lat current_origin_lat origin_lng current_origin_lng destination_place_ref current_destination_place_ref destination_lat current_destination_lat destination_lng current_destination_lng local_place_ref local_place_label local_center_lat local_center_lng local_radius_km work_radius_km capacity_area_center_place_ref capacity_area_center_label capacity_area_center_lat capacity_area_center_lng capacity_area_boundary_json route_instance_id updated_at expires_at location_lat location_lng location_updated_at location_area location_place_ref location_source example_location_source available_percent_reported_at travel_date current_route_date journey_start_at journey_end_at available_again_date').split(' ');
const fields=reportColumns.map(quote).join(',');
const catalogFields='platform_number make model label category cargo_configuration trailer_interchangeable supported_trailer_configurations'.split(' ');
const catalogProjection=alias=>'jsonb_build_object('+catalogFields.map(k=>quote(k)+','+alias+'.'+k).join(',')+')';
const stateDigest=sql=>"encode(extensions.digest(("+sql+")::text,'sha256'),'hex')";

function requireValue(condition,code){if(!condition)throw Error(code);}
function privateBindings(receipt){
 const {members,trucks}=receipt?.rows?.length===1?receipt.rows[0]:{};
 requireValue(Array.isArray(members)&&members.length===1&&members[0].role==='OWNER'&&uuid.test(members[0].workspace_id)&&uuid.test(members[0].user_id)
  &&Array.isArray(trucks)&&trucks.length===2,'EXACT_PRIVATE_REVIEW_RECEIPT_REQUIRED');
 const result=trucks.map(t=>{
  const company=uuid.test(t.organization_id);
  requireValue(company?t.provider_profile_id===null:t.organization_id===null&&uuid.test(t.provider_profile_id),'INVALID_REVIEW_PROVIDER');
  for(const id of [t.vehicle_id,t.controller_id,t.driver_id,t.assignment_id])requireValue(uuid.test(id),'INVALID_REVIEW_BINDING');
  requireValue(t.provider_can_publish===true&&Number(t.published_pages)===1,'REVIEW_PUBLICATION_CHANGED');
  if(!company)requireValue(t.driver_id===t.controller_id&&t.driver_id===members[0].user_id,'REVIEW_INDEPENDENT_OWNER_CHANGED');
  return {key:privateKeys[company?0:1],vehicle:t.vehicle_id,organization:t.organization_id,profile:t.provider_profile_id,
   owner:t.controller_id,driver:t.driver_id,assignment:t.assignment_id,broker:members[0].workspace_id,brokerOwner:members[0].user_id};
 });
 requireValue(new Set(result.map(r=>r.key)).size===2&&new Set(result.map(r=>r.vehicle)).size===2,'REVIEW_BINDING_DUPLICATED');
 return result;
}

const bindingSql=bindings=>`select r.key,v.id vehicle_id,v.organization_id,v.provider_profile_id profile_id,r.key owner_key,
 true has_profile_page,c.id report_id,c.updated_at,coalesce(c.market_status,c.status::text) status,v.active,v.publication_status,
 c.updated_by reporter_id,case when c.updated_by in (r.owner,r.driver) then r.key end reporter_key,
 r.driver driver_id,r.key driver_key,a.id assignment_id,r.owner owner_id,
 (c.availability_geometry='ROUTE' and jsonb_array_length(coalesce(c.current_route_points_json,'[]'))>=2) usable
 from jsonb_to_recordset(${json(bindings)}) r(key text,vehicle uuid,organization uuid,profile uuid,owner uuid,driver uuid,assignment uuid,broker uuid,"brokerOwner" uuid)
 join public.business_workspaces w on w.id=r.broker and w.active and w.kind='BROKER' and w.review_workspace
 join public.business_workspace_members m on m.workspace_id=w.id and m.role='OWNER' and m.active and m.user_id=r."brokerOwner"
 join public.vehicles v on v.id=r.vehicle and (v.organization_id,v.provider_profile_id) is not distinct from (r.organization,r.profile)
 join public.driver_vehicle_assignments a on a.id=r.assignment and a.driver_user_id=r.driver and a.vehicle_id=v.id and a.active
 join lateral(select c.* from public.capacities c where c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1)c
 on (c.provider_organization_id,c.provider_profile_id) is not distinct from (r.organization,r.profile)
 where public.business_vehicle_review_scope(v.id) and public.native_review_account_allowed(r.driver) and public.native_review_account_allowed(r.owner)
 and public.native_review_account_allowed(r."brokerOwner") and public.capacity_active_driver_id(v.id)=r.driver
 and public.private_capacity_actor_controls_vehicle(r.owner,v.id) and public.capacity_sharing_mode(v.id)='PRIVATE'
 and exists(select 1 from public.app_review_accounts x where x.enabled and x.user_id=r.owner and
 ((r.organization is not null and x.organization_id=r.organization and exists(select 1 from public.organization_members om where om.organization_id=r.organization and om.user_id=r.owner and om.membership_role='OWNER'))
 or (r.profile is not null and x.provider_profile_id=r.profile and exists(select 1 from public.provider_profiles pp where pp.id=r.profile and pp.user_id=r.owner))))`;

function projection(bindings){
 return `with candidates as materialized (
 select s.*,'STANDARD' audience from (${hostedExampleSnapshot}) s where not public.business_vehicle_review_scope(s.vehicle_id)
 union all select r.*,'PRIVATE_REVIEW' audience from (${bindingSql(bindings)}) r)
 select b.*, c.available_percent,c.location_precision_km,c.visibility::text report_visibility,public.capacity_sharing_mode(b.vehicle_id) sharing_mode,
 ${catalogProjection('v')} as catalog,c.location_source::text as location_source,c.movement_scope as movement_scope,
 (select coalesce(jsonb_agg(pt->>'place_ref' order by n),'[]'::jsonb) from jsonb_array_elements(coalesce(c.current_route_points_json,'[]')) with ordinality p(pt,n)) as current_stops,
 case when b.audience='PRIVATE_REVIEW' then (select val from jsonb_array_elements(${json(bindings)}) val where val->>'key'=b.key) end as review_binding
 from candidates b join public.capacities c on c.id=b.report_id join public.vehicles v on v.id=b.vehicle_id`;
}

export function inspectHostedGeneration(reviewerReceipt){
 return "begin read only;\nset local statement_timeout='30s';\n"+projection(privateBindings(reviewerReceipt))+" order by key;\nrollback;\n";
}
function validate(row){
 requireValue(row&&uuid.test(row.vehicle_id)&&uuid.test(row.owner_id)&&uuid.test(row.report_id)&&uuid.test(row.reporter_id)
  &&statuses.has(row.status)&&typeof row.active==='boolean'&&Number.isFinite(Date.parse(row.updated_at)),'EXAMPLE_REPORT_INPUT_CHANGED '+row?.key);
 requireValue(row.catalog&&catalogFields.every(k=>Object.hasOwn(row.catalog,k))&&(typeof row.catalog.platform_number==='string'&&row.catalog.platform_number.length>0||row.audience==='PRIVATE_REVIEW'&&row.catalog.platform_number===null)&&Array.isArray(row.catalog.supported_trailer_configurations),'EXAMPLE_CATALOG_RECEIPT_REQUIRED '+row.key);
 const assigned=uuid.test(row.assignment_id)&&uuid.test(row.driver_id);
 requireValue(assigned||!row.active&&row.status==='OFF_DUTY'&&row.assignment_id===null&&row.driver_id===null,'EXAMPLE_DRIVER_INPUT_CHANGED '+row.key);
 requireValue((row.reporter_id===row.owner_id&&row.reporter_key===row.owner_key)||(row.reporter_id===row.driver_id&&row.reporter_key===row.driver_key),
  'EXAMPLE_REPORTER_CHANGED '+row.key);
 requireValue(['PUBLIC','BOTH','PRIVATE'].includes(row.sharing_mode),'EXAMPLE_AUDIENCE_MISSING '+row.key);
 const original=standard.get(row.key);
 if(original){
  const originalOwner=row.organization_id===original.organization&&row.profile_id===original.profile&&row.owner_key===original.owner;
  const independent=row.organization_id===null&&uuid.test(row.profile_id)&&row.owner_key===original.driver&&(!assigned||row.owner_id===row.driver_id);
  requireValue(row.audience==='STANDARD'&&row.vehicle_id===original.vehicle&&(originalOwner||independent)
   &&(!assigned||row.driver_key===original.driver)&&(!assigned||row.owner_key!==row.driver_key||row.owner_id===row.driver_id),'EXAMPLE_STANDARD_BINDING_CHANGED '+row.key);
 }else{
  const r=row.review_binding;
  requireValue(privateKeys.includes(row.key)&&r?.key===row.key&&row.audience==='PRIVATE_REVIEW'&&row.sharing_mode==='PRIVATE'
   &&r.vehicle===row.vehicle_id&&r.owner===row.owner_id&&r.driver===row.driver_id&&r.assignment===row.assignment_id
   &&r.organization===row.organization_id&&r.profile===row.profile_id&&uuid.test(r.broker)&&uuid.test(r.brokerOwner),'EXAMPLE_REVIEW_BINDING_CHANGED');
 }
}
export function planHostedGeneration(rows,asOf,releaseId){
 requireValue(Array.isArray(rows)&&rows.length===standard.size+2&&new Set(rows.map(r=>r.key)).size===rows.length
  &&new Set(rows.map(r=>r.vehicle_id)).size===rows.length,'COMPLETE_EXAMPLE_INVENTORY_REQUIRED');
 rows.forEach(validate);
 const reviewers=rows.filter(r=>r.audience==='PRIVATE_REVIEW');
 requireValue(reviewers.length===2&&reviewers[0].review_binding.broker===reviewers[1].review_binding.broker
  &&reviewers[0].review_binding.brokerOwner===reviewers[1].review_binding.brokerOwner,'EXAMPLE_REVIEW_WORKSPACE_CHANGED');
 const generated=buildExampleNetworkGeneration({asOf,releaseId,inventory:rows});
 const targets=new Map(generated.vehicles.map(v=>[v.vehicle,v]));
 const entries=rows.map(row=>{
  const scenario=targets.get(row.key);
  // The read-only pre-migration receipts keep their original values. Bind the
  // expected post-293 number to the same UUID, including previously unnumbered review vehicles.
  const catalog={...row.catalog,platform_number:canonicalVehicleNumber(row.catalog.platform_number)||'LG-VEH-'+row.vehicle_id.replaceAll('-','').toUpperCase()};
  const active=row.active&&row.publication_status==='LIVE';
  if(active)requireValue(scenario&&Array.isArray(scenario.plans)&&scenario.plans.length===(row.status==='OFF_DUTY'?0:1)&&(row.status==='OFF_DUTY'?scenario.current===null:scenario.current?.status===row.status),'EXAMPLE_SCENARIO_MISSING '+row.key);
  const replacement=row.audience==='STANDARD'&&active?freightExampleReplacement({key:row.key,vehicle_id:row.vehicle_id,...catalog}):null;
  const catalogChange=replacement&&Object.entries(replacement.expected).every(([k,v])=>JSON.stringify(row.catalog[k])===JSON.stringify(v))
   ?{key:row.key,vehicle_id:row.vehicle_id,organization_id:row.organization_id,provider_profile_id:row.profile_id,
     platform_number:catalog.platform_number,controller_id:row.owner_id,...replacement}:null;
  const entry={...scenario,vehicle:row.key,preview:scenario?.preview===true&&active&&row.audience==='STANDARD'&&['BOTH','PUBLIC'].includes(row.sharing_mode),
   audience:row.audience,active:row.active,publication_status:row.publication_status,skip:!active,catalog,catalogChange,status:row.status,ids:{vehicle:row.vehicle_id,owner:row.owner_id,driver:row.driver_id,
    organization:row.organization_id,profile:row.profile_id,report:row.report_id},assignment_id:row.assignment_id,
   actor_keys:{owner:row.owner_key,driver:row.driver_key,reporter:row.reporter_key},reporter_id:row.reporter_id,
   observed_at:row.updated_at,sharing_mode:row.sharing_mode,available_percent:row.available_percent,precision:row.location_precision_km,
   report_visibility:row.report_visibility,review_binding:row.review_binding};
  return entry;
 });
 return {version:generated.version,asOf:generated.asOf,releaseId:generated.releaseId,entries};
}

function scopesFor(plan){return plan.entries.filter(e=>e.audience==='PRIVATE_REVIEW').map(e=>e.review_binding);}

// Report evidence and route history only. Private proof paths, contacts, OTPs,
// recipients, device tokens and customers' identity/keys never enter a receipt.
function stateProjection(plan,{baseline=false}={}){
 const extras=baseline?"null::jsonb as trip,null::jsonb as preview":`
  (select to_jsonb(tp) from public.vehicle_trip_plans tp where tp.assignment_id=b.assignment_id) as trip,
  (select to_jsonb(ep) from public.example_capacity_route_previews ep where ep.vehicle_id=b.vehicle_id) as preview`;
 const protection=baseline?'null::text':stateDigest(`jsonb_build_object(
 'permission',b.sharing_mode,'visibility',b.report_visibility,'precision',b.location_precision_km,
 'simulator_scope',(select jsonb_build_array(control.enabled,t.target_key,t.scenario_paused_at)
   from public.demo_world_targets t cross join public.demo_world_control control where t.vehicle_id=b.vehicle_id and control.id=1),
 'listing',(select jsonb_agg(jsonb_build_array(cp.id,cp.published,cp.directory_listed) order by cp.id) from public.company_pages cp
 where (cp.organization_id,cp.provider_profile_id) is not distinct from (b.organization_id,b.profile_id)),
 'sharing',(select to_jsonb(vs) from public.vehicle_capacity_sharing vs where vs.vehicle_id=b.vehicle_id),
 'location_custody',jsonb_build_object(
  'phone',(select jsonb_agg(jsonb_build_array(pb.id,pb.installation_id,pb.actor_user_id,pb.revision,pb.expires_at,pb.revoked_at) order by pb.id)
   from public.phone_location_bindings pb where pb.vehicle_id=b.vehicle_id),
  'gps',(select jsonb_agg(to_jsonb(ga) order by ga.id) from public.telematics_device_assignments ga where ga.vehicle_id=b.vehicle_id),
  'selection',(select to_jsonb(ls) from public.telematics_location_sources ls where ls.vehicle_id=b.vehicle_id)),
 -- Stop if a newer real observation arrives after capture, including an
 -- observation not yet reflected in the saved capacity report. Re-capture;
 -- never copy an older frozen position over the newer authoritative one.
 'location_observations',jsonb_build_object(
  'phone',(select ${stateDigest('to_jsonb(dl)')} from public.vehicle_driver_locations dl where dl.vehicle_id=b.vehicle_id),
  'gps',(select ${stateDigest('to_jsonb(gp)')} from public.telematics_positions gp where gp.vehicle_id=b.vehicle_id
   order by gp.observed_at desc,gp.received_at desc,gp.id desc limit 1)),
 'business_grants',(select jsonb_agg(to_jsonb(g) order by g.id) from public.business_capacity_grants g where g.vehicle_id=b.vehicle_id),
 'account_grants',(select jsonb_agg(to_jsonb(g) order by g.id) from public.account_capacity_grants g where g.vehicle_id=b.vehicle_id),
 'requests',(select jsonb_agg(jsonb_build_array(q.id,q.route_id,q.status) order by q.id) from public.cargo_space_photo_requests q where q.vehicle_id=b.vehicle_id),
 'reviews',(select jsonb_agg(to_jsonb(task) order by task.requested_at) from public.capacity_review_tasks task where task.vehicle_id=b.vehicle_id),
 'photos',(select jsonb_agg(jsonb_build_array(p.id,p.route_id,p.state,p.received_at,p.camera_captured_at) order by p.id) from public.cargo_space_photos p where p.vehicle_id=b.vehicle_id))`);
 return `with bound as materialized (${projection(scopesFor(plan))})
 select b.key,b.audience,b.vehicle_id,b.organization_id,b.profile_id,b.owner_id,b.owner_key,b.driver_id,b.driver_key,b.assignment_id,
 b.report_id,b.reporter_id,b.reporter_key,b.active,b.publication_status,b.catalog,b.status,b.updated_at,b.available_percent,b.report_visibility,b.sharing_mode,b.location_precision_km,
 (select jsonb_object_agg(j.key,j.value) from jsonb_each(to_jsonb(c)) j where j.key in (${fields})) as report,
 ${stateDigest('to_jsonb(c)')} as report_digest,${protection} as protected_digest,${extras}
 from bound b join public.capacities c on c.id=b.report_id`;
}
export function captureHostedGeneration(plan,{baseline=false}={}){
 return `begin read only;
set local statement_timeout='45s';
select ${quote(plan.releaseId)} as generation_key,${quote(plan.asOf)} as anchor,${baseline?'true':'false'} as baseline,c.*
from (${stateProjection(plan,{baseline})}) c order by key;
rollback;
`;
}
function checkedBefore(plan,receipt){
 const rows=receipt?.rows;
 requireValue(Array.isArray(rows)&&rows.length===plan.entries.length&&new Set(rows.map(r=>r.key)).size===rows.length,'COMPLETE_PROTECTED_BEFORE_RECEIPT_REQUIRED');
 const byKey=new Map(rows.map(r=>[r.key,r]));
 return plan.entries.map(entry=>{
  const r=byKey.get(entry.vehicle),id=entry.ids;
  requireValue(r&&r.baseline===false&&r.generation_key===plan.releaseId&&r.anchor===plan.asOf&&r.audience===entry.audience&&
   r.vehicle_id===id.vehicle&&r.organization_id===id.organization&&r.profile_id===id.profile&&r.owner_id===id.owner&&r.driver_id===id.driver&&
   r.assignment_id===entry.assignment_id&&r.report_id===id.report&&r.reporter_id===entry.reporter_id&&Date.parse(r.updated_at)===Date.parse(entry.observed_at)
   &&r.active===entry.active&&r.publication_status===entry.publication_status&&catalogFields.every(k=>JSON.stringify(r.catalog?.[k])===JSON.stringify(entry.catalog[k]))&&r.status===entry.status&&r.sharing_mode===entry.sharing_mode&&r.available_percent===entry.available_percent&&
   /^[a-f0-9]{64}$/.test(r.report_digest)&&/^[a-f0-9]{64}$/.test(r.protected_digest)&&r.report&&Object.keys(r.report).every(k=>reportColumns.includes(k)),
   'BEFORE_RECEIPT_SCOPE_CHANGED '+entry.vehicle);
  requireValue(r.trip===null||(r.trip.assignment_id===r.assignment_id&&Number.isInteger(r.trip.revision)&&Array.isArray(r.trip.legs)&&r.trip.legs.length<=2),'LEGACY_TRIP_REQUIRES_RECOVERY_REVIEW '+entry.vehicle);
  requireValue(r.preview===null||(r.preview.vehicle_id===id.vehicle&&r.preview.assignment_id===r.assignment_id&&r.preview.driver_id===id.driver),'UNBOUND_EXAMPLE_PREVIEW '+entry.vehicle);
  return {...entry,before:r,intent:digest([plan.version,plan.asOf,plan.releaseId,entry])};
 });
}
// Capture and execute this release after the complete transition through 363.
// Earlier packets remain in protected release receipts; never broaden this guard.
const requiredSchema=363;
const hashState=alias=>stateDigest(`jsonb_build_array(${alias}.report_digest,${alias}.protected_digest,${alias}.catalog,${alias}.trip,${alias}.preview)`);
const scopeCompare=(alias,entry)=>`(${alias}.vehicle_id,${alias}.organization_id,${alias}.profile_id,${alias}.owner_id,${alias}.driver_id,${alias}.assignment_id,${alias}.audience,${alias}.active,${alias}.publication_status::text,${alias}.status,${alias}.sharing_mode,${alias}.report_visibility,${alias}.available_percent,${alias}.location_precision_km)
 is not distinct from ((${entry}#>>'{ids,vehicle}')::uuid,(${entry}#>>'{ids,organization}')::uuid,(${entry}#>>'{ids,profile}')::uuid,(${entry}#>>'{ids,owner}')::uuid,
 (${entry}#>>'{ids,driver}')::uuid,(${entry}->>'assignment_id')::uuid,${entry}->>'audience',(${entry}#>>'{before,active}')::boolean,${entry}#>>'{before,publication_status}',${entry}->>'status',${entry}->>'sharing_mode',${entry}->>'report_visibility',(${entry}->>'available_percent')::numeric,(${entry}->>'precision')::numeric)`;
function setup(plan,before){
 const entries=checkedBefore(plan,before);
 return `begin isolation level serializable;
set local statement_timeout='120s';
set local lock_timeout='5s';
set local time zone 'UTC';
set local search_path=pg_catalog,public,extensions,pg_temp;
select pg_advisory_xact_lock(hashtextextended('loadgistic-hosted-example-generations',0));
-- Use the same leading lock as the simulator claim and execution commands.
select id as simulator_control from public.demo_world_control where id=1 for update;
do $schema$ begin
 if (select max(version)::integer from supabase_migrations.schema_migrations) is distinct from ${requiredSchema} then raise exception 'EXAMPLE_GENERATION_SCHEMA_CHANGED';end if;
end $schema$;
create temporary table release_examples(entry jsonb not null) on commit drop;
insert into release_examples select * from jsonb_array_elements(${json(entries)});
create temporary table release_outbound on commit drop as
 select relname,n_tup_ins,n_tup_upd,n_tup_del from pg_stat_xact_user_tables where schemaname in('public','auth') and relname in
 ('native_push_outbox','email_deliveries','access_email_deliveries','provider_tracking_email_otps','shared_capacity_email_otps','business_workspace_invitations','fleet_driver_invitations','user_policy_acceptances','users',
  'vehicle_driver_locations','telematics_positions','phone_location_bindings','telematics_device_assignments','telematics_location_sources');
select count(*) as locked_vehicles from (select v.id from public.vehicles v join release_examples e on v.id=(e.entry#>>'{ids,vehicle}')::uuid order by v.id for update of v) locked;
create temporary view release_live as ${stateProjection(plan)};
create temporary table release_old on commit drop as select * from release_live;
${sqlFile('./example-network-trip.sql')}
${sqlFile('./example-network-generation.sql')}
${freightExampleReplacementSql()}
create temporary table release_work on commit drop as
 select e.entry,o.*,pg_temp.example_generation_report_id(o.vehicle_id,${quote(plan.releaseId)}) generated,
 journal.details as journal,revoked.id is not null as generation_reverted
 from release_examples e left join release_old o on o.key=e.entry->>'vehicle'
 left join lateral(select a.details from public.audit_logs a where a.entity_id=o.vehicle_id and a.entity_type='vehicle'
 and a.action='HOSTED_EXAMPLE_GENERATION_VERIFIED' and a.details->>'generation_key'=${quote(plan.releaseId)} order by a.created_at desc limit 1) journal on true
 left join lateral(select a.id from public.audit_logs a where a.entity_id=o.vehicle_id and a.entity_type='vehicle'
 and a.action='HOSTED_EXAMPLE_GENERATION_REVERTED' and a.details->>'generation_key'=${quote(plan.releaseId)} limit 1) revoked on true;
do $bind$ begin
 if (select count(*) from release_work)<>${entries.length} or exists(select 1 from release_work w
 where w.key is null or w.generation_reverted or not(${scopeCompare('w','w.entry')})
 or w.protected_digest is distinct from w.entry#>>'{before,protected_digest}'
 or not exists(select 1 from public.capacities previous where previous.id=(w.entry#>>'{ids,report}')::uuid and previous.vehicle_id=w.vehicle_id
 and ${stateDigest('to_jsonb(previous)')}=w.entry#>>'{before,report_digest}')
 or case when w.journal is null then
     w.report_id is distinct from (w.entry#>>'{ids,report}')::uuid or w.updated_at is distinct from (w.entry->>'observed_at')::timestamptz
     or w.catalog is distinct from w.entry#>'{before,catalog}'
     or w.report_digest is distinct from w.entry#>>'{before,report_digest}' or coalesce(w.trip,'null') is distinct from w.entry#>'{before,trip}'
     or coalesce(w.preview,'null') is distinct from w.entry#>'{before,preview}' or exists(select 1 from public.capacities generated where generated.id=w.generated)
    else w.journal->>'intent' is distinct from w.entry->>'intent' or w.journal->>'post_digest' is distinct from ${hashState('w')}
      or w.report_id is distinct from w.generated end)
 then raise exception 'EXAMPLE_GENERATION_CAS_FAILED';end if;
end $bind$;`;
}
const afterGuards=`set constraints all immediate;
do $outbound$ begin
 if exists(select relname,n_tup_ins,n_tup_upd,n_tup_del from pg_stat_xact_user_tables where schemaname in ('public','auth') and relname in(select relname from release_outbound)
 except select * from release_outbound) then raise exception 'EXAMPLE_GENERATION_EXTERNAL_SIDE_EFFECT';end if;
end $outbound$;`;
function privateGuard(alias){
 return `public.business_vehicle_review_scope(${alias}.vehicle_id) and public.native_review_account_allowed(${alias}.owner_id)
 and public.native_review_account_allowed(${alias}.driver_id) and public.capacity_sharing_mode(${alias}.vehicle_id)='PRIVATE'
 and not public.directory_account_visible(case when ${alias}.organization_id is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end,coalesce(${alias}.organization_id,${alias}.profile_id))
 and not exists(select 1 from public.example_market_vehicle_ids() public_example where public_example.vehicle_id=${alias}.vehicle_id)
 and not exists(select 1 from public.example_capacity_route_previews prv where prv.vehicle_id=${alias}.vehicle_id)`;
}
// Check the exact route sequence and estimate for each stored leg rather than
// independently matching a stop, date and percentage across different routes.
const stopsOf=(points)=>`(select jsonb_agg(point->>'place_ref' order by seq) from jsonb_array_elements(${points}) with ordinality refs(point,seq))`;
function routePostconditions(anchor){
 return `(a.status<>'OFF_DUTY' and (
   not public.usable_planned_route(a.report->>'availability_geometry',a.report->'current_route_points_json')
   or ${stopsOf("a.report->'current_route_points_json'")} is distinct from case
     when public.usable_planned_route(w.entry#>>'{before,report,availability_geometry}',w.entry#>'{before,report,current_route_points_json}')
     then ${stopsOf("w.entry#>'{before,report,current_route_points_json}'")} else w.entry#>'{current,stops}' end
   or (a.report->>'travel_date')::date is distinct from ${anchor}::date
   or (a.report->>'current_route_date')::date is distinct from ${anchor}::date
   or (a.report->>'journey_start_at')::timestamptz is distinct from a.updated_at-interval '1 hour'
   or (a.report->>'journey_end_at')::timestamptz is distinct from a.updated_at+interval '3 hours'
   or (a.status='PARTIAL' and (a.report->>'available_percent_reported_at')::timestamptz is distinct from a.updated_at)
   or case when a.report->>'location_source'='EXAMPLE' and (a.report->>'location_updated_at')::timestamptz=a.updated_at then
      (a.report->>'example_location_source' is distinct from w.entry->>'exampleLocationSource') or (a.report->'location_lat',a.report->'location_lng',a.report->'location_place_ref') is distinct from
      (a.report#>'{current_route_points_json,0,lat}',a.report#>'{current_route_points_json,0,lng}',a.report#>'{current_route_points_json,0,place_ref}')
      else (a.report->'example_location_source',a.report->'location_source',a.report->'location_lat',a.report->'location_lng',a.report->'location_updated_at') is distinct from
      (w.entry#>'{before,report,example_location_source}',w.entry#>'{before,report,location_source}',w.entry#>'{before,report,location_lat}',w.entry#>'{before,report,location_lng}',w.entry#>'{before,report,location_updated_at}') end))
   or exists(select 1 from jsonb_array_elements(w.entry->'plans') with ordinality desired(leg,n)
    left join lateral(select a.trip->'legs'->(n::int-1) saved) actual on true
    where ${stopsOf("saved->'route_points'")} is distinct from leg->'stops'
     or (saved->>'starts')::timestamptz is distinct from (${anchor}::date+(leg->>'day')::int+make_time((leg->>'departureHour')::integer,0,0)) at time zone 'UTC'
     or (saved->>'ends')::timestamptz is distinct from (${anchor}::date+(leg->>'day')::int+make_time((leg->>'arrivalHour')::integer,0,0)) at time zone 'UTC'
     or saved->'reserved' is distinct from leg->'reserved' or saved->'inquiries' is distinct from leg->'inquiries'
     or ((saved->>'space_updated_at') is null and leg->>'reserved' is not null)
     or (w.journal is null and leg->>'reserved' is not null and (saved->>'space_updated_at')::timestamptz<transaction_timestamp()))
   or (w.entry->'preview'='true'::jsonb and public.capacity_public_policy_allows(a.vehicle_id) and a.report_visibility='OPEN' and (
     a.preview is null or a.preview->'plan_revision' is distinct from a.trip->'revision' or
     jsonb_array_length(a.preview->'legs') is distinct from jsonb_array_length(a.trip->'legs') or
     exists(select 1 from jsonb_array_elements(a.preview->'legs') with ordinality sample(leg,n)
       where leg->>'route_id' is distinct from a.trip#>>array['legs',(n-1)::text,'route_id']
        or leg->'reserved' is distinct from a.trip#>array['legs',(n-1)::text,'reserved']
        or leg->'starts' is distinct from a.trip#>array['legs',(n-1)::text,'starts']
        or leg->'ends' is distinct from a.trip#>array['legs',(n-1)::text,'ends'])
    ))`;
}
export function hostedGenerationSql(plan,before,{commit=false,restore=false}={}){
 const prefix=setup(plan,before),key=quote(plan.releaseId),anchor=quote(plan.asOf);
 const operations=restore?`
-- The exact protected snapshot can contain pre-limit plans. Hold the table
-- lock through the scoped restore and re-enable its guard before commit.
alter table public.vehicle_trip_plans disable trigger check_upcoming_route_limit;
do $revert$ declare w record;prev jsonb;begin
 for w in select * from release_work order by key loop
  if (w.entry->>'skip')::boolean then continue;end if;
  if w.journal is null then raise exception 'VERIFIED_GENERATION_REQUIRED';end if;
  delete from public.capacities c where c.id=w.generated and c.vehicle_id=w.vehicle_id;
  if not found then raise exception 'GENERATED_REPORT_MISSING';end if;
  prev:=w.entry#>'{before,trip}';
  if prev='null'::jsonb then delete from public.vehicle_trip_plans where assignment_id=w.assignment_id;
  else insert into public.vehicle_trip_plans select (jsonb_populate_record(null::public.vehicle_trip_plans,prev)).*
    on conflict(assignment_id) do update set legs=excluded.legs,revision=excluded.revision;end if;
  prev:=w.entry#>'{before,preview}';
  if prev='null'::jsonb then delete from public.example_capacity_route_previews where vehicle_id=w.vehicle_id;
  else insert into public.example_capacity_route_previews select (jsonb_populate_record(null::public.example_capacity_route_previews,prev)).*
    on conflict(vehicle_id) do update set organization_id=excluded.organization_id,provider_profile_id=excluded.provider_profile_id,
    assignment_id=excluded.assignment_id,driver_id=excluded.driver_id,plan_revision=excluded.plan_revision,legs=excluded.legs;end if;
 end loop;
end $revert$;
set constraints public.retire_route_photos_after_plan immediate;
alter table public.vehicle_trip_plans enable trigger check_upcoming_route_limit;`:`
do $apply$ declare w record;new_report uuid;begin
 for w in select * from release_work order by key loop
  if (w.entry->>'skip')::boolean or w.journal is not null then continue;end if;
  if w.audience='STANDARD' then
   perform pg_temp.apply_example_network_generation(w.entry,${anchor}::timestamptz,${key},w.assignment_id,w.report_id);
  else
   if w.entry->'preview'<>'false'::jsonb or not(${privateGuard('w')}) then raise exception 'PRIVATE_REVIEW_BOUNDARY_CHANGED';end if;
   new_report:=pg_temp.write_example_current_report(w.entry||jsonb_build_object('generation_key',${key}),${anchor}::timestamptz,w.report_id);
   if new_report is distinct from w.generated then raise exception 'REVIEW_GENERATED_REPORT_CHANGED';end if;
   if jsonb_array_length(w.entry->'plans')>0 then
    perform pg_temp.write_example_network_trip(w.entry||jsonb_build_object('confirm_estimate',true),${anchor}::date,w.assignment_id,new_report);
   end if;
  end if;
 end loop;
end $apply$;`;
 return `${prefix}
select pg_temp.replace_example_freight_vehicles(coalesce(jsonb_agg(entry->'catalogChange'),'[]'),${restore?'true':'false'}) as catalog_action
from release_work where entry->>'catalogChange' is not null and ${restore?'journal is not null':'journal is null'};
${restore?'':`
do $qualification$ declare blocked integer;begin
 select count(*) into blocked from release_work w
 where not(w.entry->>'skip')::boolean and w.journal is null and w.status in('EMPTY','PARTIAL')
   and not (public.provider_vehicle_discovery_allows(w.vehicle_id)
     or (w.audience='STANDARD' and loadgistic_identity.example_fleet_preview_allows(w.vehicle_id)));
 if blocked>0 then raise exception 'EXAMPLE_PUBLICATION_REQUIRED (% managed vehicles)',blocked;end if;
end $qualification$;`}
${operations}
${afterGuards}
create temporary table release_after on commit drop as select * from release_live;
do $verify$ begin
 if (select count(*) from release_after)<>(select count(*) from release_work) or exists(
 select 1 from release_work w left join release_after a on a.key=w.key
 where a.key is null or not(${scopeCompare('a','w.entry')}) or a.protected_digest is distinct from w.protected_digest
 or not exists(select 1 from public.capacities p where p.id=(w.entry#>>'{ids,report}')::uuid and ${stateDigest('to_jsonb(p)')}=w.entry#>>'{before,report_digest}')
 or (a.audience='PRIVATE_REVIEW' and not(${privateGuard('a')})) or
 case when ${restore?'true':'false'} or (w.entry->>'skip')::boolean then a.report_id is distinct from (w.entry#>>'{ids,report}')::uuid
      or a.catalog is distinct from w.entry#>'{before,catalog}' or a.report_digest is distinct from w.entry#>>'{before,report_digest}' or coalesce(a.trip,'null') is distinct from w.entry#>'{before,trip}'
      or coalesce(a.preview,'null') is distinct from w.entry#>'{before,preview}'
 else a.catalog is distinct from (w.entry->'catalog'||coalesce(nullif(w.entry#>'{catalogChange,next}','null'),'{}'))
    or a.report_id is distinct from w.generated or a.reporter_id is distinct from pg_temp.example_capacity_author(a.driver_id,a.owner_id,a.vehicle_id) or a.updated_at is distinct from greatest(${anchor}::timestamptz,(w.entry->>'observed_at')::timestamptz+interval '1 microsecond')
    or (a.report->>'expires_at')::timestamptz is distinct from
       case when a.status in('EMPTY','PARTIAL') then 'infinity'::timestamptz else a.updated_at+interval '24 hours' end
    or coalesce(jsonb_array_length(a.trip->'legs'),0) is distinct from jsonb_array_length(w.entry->'plans')
    or (${routePostconditions(anchor)})
    or (w.journal is not null and w.journal->>'post_digest' is distinct from ${hashState('a')}) end)
 then raise exception 'EXAMPLE_GENERATION_POSTCONDITION';end if;
end $verify$;
insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 select null,${quote(restore?'HOSTED_EXAMPLE_GENERATION_REVERTED':'HOSTED_EXAMPLE_GENERATION_VERIFIED')},'vehicle',a.vehicle_id,
 jsonb_build_object('generation_key',${key},'anchor',${anchor},'previous_report',w.entry#>>'{ids,report}','generated_report',w.generated,'intent',w.entry->>'intent','post_digest',${hashState('a')})
 from release_after a join release_work w using(key) where not(w.entry->>'skip')::boolean and ${restore?'w.journal is not null':'w.journal is null'};
select count(*) as scoped,count(*) filter(where audience='PRIVATE_REVIEW') as private_reviewers,
 count(*) filter(where (entry->>'skip')::boolean) as protected_inactive,
 count(*) filter(where journal is not null) as previously_verified from release_work;
${commit?'commit':'rollback'};\n`;
}

// Independent post-commit readback. A missing, changed or unconfirmed vehicle
// appears as verified=false for that key. This can use a read-only DB credential.
export function verifyHostedGeneration(plan,before,{restored=false}={}){
 const entries=checkedBefore(plan,before).map(e=>({key:e.vehicle,report:e.ids.report,skip:e.skip,preview:e.preview,intent:e.intent,
  original:e.before.report_digest,protected:e.before.protected_digest,trip:e.before.trip,sample:e.before.preview,
  catalog:e.catalog,desired:e.catalogChange?{...e.catalog,...e.catalogChange.next}:e.catalog}));
 return `begin read only;
set local statement_timeout='60s';
with expected as materialized(select e from jsonb_array_elements(${json(entries)}) e),actual as materialized(${stateProjection(plan)}),
visible as materialized(select * from public.authored_example_route_snapshots()),
rows as(select expected.e,a.*,v.legs as visible_legs,original.retained,journal.details as receipt,
 exists(select 1 from public.audit_logs x where x.entity_id=a.vehicle_id and x.action='HOSTED_EXAMPLE_GENERATION_REVERTED'
 and x.details->>'generation_key'=${quote(plan.releaseId)}) as reverted from expected
 left join actual a on a.key=e->>'key' left join visible v on v.vehicle_id=a.vehicle_id
 left join lateral(select ${stateDigest('to_jsonb(c)')} as retained from public.capacities c where c.vehicle_id=a.vehicle_id and c.id=(e->>'report')::uuid) original on true
 left join lateral(select x.details from public.audit_logs x where x.entity_id=a.vehicle_id and x.action='HOSTED_EXAMPLE_GENERATION_VERIFIED' and
 x.details->>'generation_key'=${quote(plan.releaseId)} order by x.created_at desc limit 1) journal on true)
select e->>'key' as key,audience,report_id,status,jsonb_array_length(coalesce(trip->'legs','[]')) as planned,catalog,
 (visible_legs is not null) preview_visible,coalesce(
  protected_digest=e->>'protected' and retained=e->>'original' and
  (audience<>'PRIVATE_REVIEW' or visible_legs is null and ${privateGuard('r')}) and
  case when (e->>'skip')::bool or ${restored?'true':'false'} then
   ((e->>'skip')::bool or reverted) and report_id=(e->>'report')::uuid and report_digest=e->>'original'
   and catalog=e->'catalog' and coalesce(trip,'null')=e->'trip' and coalesce(preview,'null')=e->'sample'
   else not reverted and receipt->>'intent'=e->>'intent' and receipt->>'post_digest'=${hashState('r')}
   and receipt->>'generated_report'=report_id::text and catalog=e->'desired' and (e->>'preview'='true' or visible_legs is null)
  end,false) as verified
from rows r order by e->>'key';rollback;
`;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [command,file,asOf,releaseId,beforeFile,...extra]=process.argv.slice(2);
 requireValue(!extra.length&&file,'GENERATION_ARGUMENTS_REQUIRED');
 const receipt=JSON.parse(readFileSync(file,'utf8'));
 if(command==='inspect'&&!asOf&&!releaseId&&!beforeFile)process.stdout.write(inspectHostedGeneration(receipt));
 else{
  const plan=planHostedGeneration(receipt.rows,asOf,releaseId);
  if(command==='plan'&&!beforeFile)process.stdout.write(JSON.stringify(plan,null,2)+'\n');
  else if(command==='capture'&&(!beforeFile||beforeFile==='baseline'))process.stdout.write(captureHostedGeneration(plan,{baseline:beforeFile==='baseline'}));
  else if(['rehearse','apply','rehearse-restore','restore','verify','verify-restored'].includes(command)&&beforeFile){
   const before=JSON.parse(readFileSync(beforeFile,'utf8'));
   if(command==='verify'||command==='verify-restored')process.stdout.write(verifyHostedGeneration(plan,before,{restored:command==='verify-restored'}));
   else process.stdout.write(hostedGenerationSql(plan,before,{commit:['apply','restore'].includes(command),restore:['restore','rehearse-restore'].includes(command)}));
  }else throw Error('Use inspect REVIEWER_BINDINGS; plan|capture INSPECTION TIMESTAMP RELEASE [baseline]; rehearse|apply|rehearse-restore|restore INSPECTION TIMESTAMP RELEASE BEFORE.');
 }
}
