import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {hostedExampleInventory} from '../scripts/prepare-hosted-example-network.mjs';
import {inspectHostedGeneration,planHostedGeneration,captureHostedGeneration,hostedGenerationSql} from '../scripts/prepare-hosted-example-generation.mjs';
import {pilotUuid} from '../scripts/production-pilot-policy.mjs';
import {FREIGHT_EXAMPLE_REPLACEMENTS} from '../scripts/freight-vehicle-catalog.mjs';

const anchor='2026-12-02T18:00:00.000Z', release='test-dec02';
const id=key=>pilotUuid('generation-contract/'+key);
const inspectionTime='2026-12-01T06:34:22.000Z';
const privateReceipt={rows:[{members:[{role:'OWNER',workspace_id:id('broker'),user_id:id('private-owner')}],
 trucks:['fleet','independent'].map((key,n)=>({vehicle_id:id(key),organization_id:n?null:id('fleet-org'),provider_profile_id:n?id('private-profile'):null,
  driver_id:id(n?'private-owner':'private-driver'),controller_id:id(n?'private-owner':'private-fleet-manager'),assignment_id:id(key+'-pair'),provider_can_publish:true,published_pages:1}))}]};
const ordinary={label:'Test van',category:'Cargo van',make:'Toyota',model:'Hiace',cargo_configuration:'Cargo van',trailer_interchangeable:false,supported_trailer_configurations:[]};
function inventory(){
 const common={active:true,usable:true,status:'EMPTY',available_percent:100,location_precision_km:20,publication_status:'LIVE',updated_at:inspectionTime};
 const regular=hostedExampleInventory.map(raw=>{
  const freight=FREIGHT_EXAMPLE_REPLACEMENTS.find(e=>e.key===raw.key&&e.vehicle_ids.includes(raw.vehicle));
  return {...common,key:raw.key,vehicle_id:raw.vehicle,organization_id:raw.organization,profile_id:raw.profile,owner_key:raw.owner,owner_id:id(raw.owner),
   driver_key:raw.driver,driver_id:id(raw.driver),assignment_id:id('assignment/'+raw.key),report_id:id('report/'+raw.key),reporter_key:raw.driver,reporter_id:id(raw.driver),
   audience:'STANDARD',sharing_mode:'BOTH',report_visibility:'OPEN',review_binding:null,
   catalog:{...(freight?.expected??ordinary),platform_number:freight?.platform_number??('LG-VEH-TEST-'+raw.key.toUpperCase())}};
 });
 return [...regular,...privateReceipt.rows[0].trucks.map(t=>{
  const key=t.organization_id?'review-fleet':'review-independent';
  const bind={key,vehicle:t.vehicle_id,owner:t.controller_id,driver:t.driver_id,assignment:t.assignment_id,organization:t.organization_id,profile:t.provider_profile_id,
    broker:privateReceipt.rows[0].members[0].workspace_id,brokerOwner:privateReceipt.rows[0].members[0].user_id};
  return {...common,key,vehicle_id:t.vehicle_id,organization_id:t.organization_id,profile_id:t.provider_profile_id,owner_key:key,driver_key:key,reporter_key:key,owner_id:t.controller_id,
    report_id:id('report/'+key),reporter_id:t.driver_id,driver_id:t.driver_id,assignment_id:t.assignment_id,audience:'PRIVATE_REVIEW',review_binding:bind,
    sharing_mode:'PRIVATE',report_visibility:'PRIVATE',catalog:{...ordinary,platform_number:null}};
 })];
}
const planOf=rows=>planHostedGeneration(rows,anchor,release);
function beforeOf(rows){return {rows:rows.map(row=>({...row,catalog:{...row.catalog,platform_number:row.catalog.platform_number?.replace(/^LG-TRK-/,'LG-VEH-')||'LG-VEH-'+row.vehicle_id.replaceAll('-','').toUpperCase()},baseline:false,generation_key:release,anchor,report_digest:'a'.repeat(64),protected_digest:'b'.repeat(64),trip:null,preview:null,report:{current_route_points_json:[]}}))};}
test('recurring plan binds all 143 standard and two different privately isolated reviewer fixtures',()=>{
 const rows=inventory(),[sample,hidden,parked,draft]=rows;
 hidden.sharing_mode='PRIVATE';hidden.report_visibility='PRIVATE';
 Object.assign(parked,{active:false,status:'OFF_DUTY',assignment_id:null,driver_id:null,driver_key:null,reporter_id:parked.owner_id,reporter_key:parked.owner_key});
 draft.publication_status='DRAFT';
 const {entries}=planOf(rows);assert.equal(entries.length,145);
 assert.equal(entries.find(e=>e.vehicle===sample.key).plans.length,1);
 assert.equal(entries.find(e=>e.vehicle===hidden.key).preview,false);
 assert.equal(entries.find(e=>e.vehicle===parked.key).skip,true);
 assert.equal(entries.find(e=>e.vehicle===draft.key).skip,true);
 assert.deepEqual(entries.filter(e=>e.audience==='PRIVATE_REVIEW').map(e=>[e.preview,e.plans.length,e.catalogChange]),[[false,1,null],[false,1,null]]);
 assert.ok(entries.filter(e=>e.audience==='PRIVATE_REVIEW').every(e=>e.catalog.platform_number==='LG-VEH-'+e.ids.vehicle.replaceAll('-','').toUpperCase()));
 assert.ok(entries.filter(e=>e.catalogChange).every(e=>e.catalogChange.controller_id===e.ids.owner&&e.catalogChange.vehicle_id===e.ids.vehicle));
 assert.ok(captureHostedGeneration(planOf(rows)).startsWith('begin read only;'));
 for(const options of [{},{commit:true},{restore:true},{commit:true,restore:true}]){
  const sql=hostedGenerationSql(planOf(rows),beforeOf(rows),options);
  assert.match(sql,/max\(version::integer\) from supabase_migrations\.schema_migrations\) is distinct from 441/);
  assert.match(sql,/select generate_series\(365,441\)::text\s+except select version from supabase_migrations\.schema_migrations\s*\) then raise exception 'EXAMPLE_GENERATION_SCHEMA_CHANGED'/);
  if(!options.restore)assert.match(sql,/w\.audience='STANDARD' and loadgistic_identity\.example_fleet_preview_allows\(w\.vehicle_id\)/);
 }
});
test('the example refresh and its recovery cover every migration since the directory and single-trip changes',()=>{
 const versions=readdirSync(new URL('../supabase/migrations/',import.meta.url))
   .filter(name=>name.endsWith('.sql')).map(name=>Number(name.split('_')[0])).sort((a,b)=>a-b);
 const previousSchema=364,releaseSchema=441;
 assert.deepEqual(versions.filter(version=>version>previousSchema),Array.from({length:releaseSchema-previousSchema},(_,i)=>previousSchema+1+i),
   'Review the release compiler, its recovery guard and the hosted scope when migrations change');
});
test('role, reporter, provenance, audience and complete inventory are required to propose any writes',()=>{
 const rows=inventory(),single=(patch,key=rows[0].key)=>rows.map(r=>r.key===key?{...r,...patch}:r);
 for(const input of [rows.slice(1),[rows[0],...rows.slice(0,-1)],single({owner_key:'other'}),single({vehicle_id:id('other-truck')}),single({assignment_id:null}),
  single({reporter_id:id('other-person')}),single({catalog:null}),single({sharing_mode:'BOTH'},'review-independent'),single({audience:'STANDARD'},'review-fleet')])
  assert.throws(()=>planOf(input));
 const first=rows.find(r=>r.organization_id&&r.audience==='STANDARD');
 const independent=single({organization_id:null,profile_id:id('converted-driver-profile'),owner_key:first.driver_key,owner_id:first.driver_id},first.key);
 assert.equal(planOf(independent).entries.find(e=>e.vehicle===first.key).ids.owner,first.driver_id);
 assert.throws(()=>inspectHostedGeneration({rows:[]}));
 assert.match(inspectHostedGeneration(privateReceipt),/native_review_account_allowed/);
 assert.match(inspectHostedGeneration(privateReceipt),/fixture_source'='loadgistic-production-pilot-v1'/);
});
test('baseline receipts cannot authorize writes and recovery requires exact original state and custody',()=>{
 const rows=inventory(),plan=planOf(rows);
 const receipt=beforeOf(rows);
 for(const patch of [{baseline:true},{protected_digest:null},{catalog:{...rows[0].catalog,model:'Different'}},{owner_id:id('different')},
  {report_id:id('stale')},{report:{secret_photo_path:'private'}},{trip:{assignment_id:rows[0].assignment_id,revision:1,legs:[{},{}]}}]){
  const stale={rows:[{...receipt.rows[0],...patch},...receipt.rows.slice(1)]};assert.throws(()=>hostedGenerationSql(plan,stale));}
 const dry=hostedGenerationSql(plan,receipt),apply=hostedGenerationSql(plan,receipt,{commit:true}),restore=hostedGenerationSql(plan,receipt,{restore:true});
 assert.doesNotMatch(restore,/disable trigger/i);
 assert.equal(apply,dry.replace(/rollback;\s*$/,'commit;\n'));assert.match(restore,/rollback;\s*$/);
 for(const check of ['EXAMPLE_GENERATION_CAS_FAILED','PRIVATE_REVIEW_BOUNDARY_CHANGED','EXAMPLE_GENERATION_EXTERNAL_SIDE_EFFECT','EXAMPLE_GENERATION_POSTCONDITION',
 'EXAMPLE_FREIGHT_OWNER_CHANGED','public.capacity_sharing_mode','set constraints all immediate','original','HOSTED_EXAMPLE_GENERATION_VERIFIED',
 'location_custody','location_observations','vehicle_driver_locations','telematics_positions','phone_location_bindings','telematics_device_assignments','telematics_location_sources'])assert.ok(dry.includes(check),check);
 assert.ok(restore.includes("delete from public.capacities c where c.id=w.generated and c.vehicle_id=w.vehicle_id"));
 assert.ok(restore.includes('HOSTED_EXAMPLE_GENERATION_REVERTED'));
 assert.doesNotMatch(dry,/insert into (?:auth\.users|public\.(?:cargo_space_photos|provider_shipments|user_policy_acceptances|business_capacity_grants))/i);
});

test('old audited vehicle numbers match the same bound vehicle after the prefix migration',()=>{
 const rows=inventory(),row=rows.find(r=>FREIGHT_EXAMPLE_REPLACEMENTS.some(e=>e.key===r.key&&e.vehicle_ids.includes(r.vehicle_id)));
 row.catalog.platform_number=row.catalog.platform_number.replace('LG-VEH-','LG-TRK-');
 const plan=planOf(rows);
 assert.equal(plan.entries.find(e=>e.vehicle===row.key).catalogChange.platform_number,row.catalog.platform_number.replace('LG-TRK-','LG-VEH-'));
 const before=beforeOf(rows);
 assert.doesNotThrow(()=>hostedGenerationSql(plan,before));
 const changed=before.rows.find(r=>r.key===row.key);
 changed.catalog.platform_number+='X';
 assert.throws(()=>hostedGenerationSql(plan,before),/BEFORE_RECEIPT_SCOPE_CHANGED/);
});

test('new device observations invalidate the protected before-image instead of receiving a fresh synthetic timestamp',()=>{
 const rows=inventory(),plan=planOf(rows),capture=captureHostedGeneration(plan),apply=hostedGenerationSql(plan,beforeOf(rows));
 for(const sql of [capture,apply]){
  assert.match(sql,/'location_observations',jsonb_build_object\(/);
  assert.match(sql,/'phone',\(select encode\(extensions\.digest\(\(to_jsonb\(dl\)\)/);
  assert.match(sql,/from public\.vehicle_driver_locations dl where dl\.vehicle_id=b\.vehicle_id/);
  assert.match(sql,/from public\.telematics_positions gp where gp\.vehicle_id=b\.vehicle_id\s+order by gp\.observed_at desc,gp\.received_at desc,gp\.id desc limit 1/);
 }
 assert.match(apply,/w\.protected_digest is distinct from w\.entry#>>'\{before,protected_digest\}'/);
 assert.match(apply,/then raise exception 'EXAMPLE_GENERATION_CAS_FAILED'/);
 assert.doesNotMatch(apply,/\b(?:update|insert into|delete from) public\.(?:vehicle_driver_locations|telematics_positions|phone_location_bindings|telematics_device_assignments|telematics_location_sources)\b/i);
});
