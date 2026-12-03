import assert from 'node:assert/strict';
import test from 'node:test';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import {exampleNetworkManifest} from '../scripts/example-network-fixtures.mjs';
import {ensureIndependentVehicleAssignments} from '../scripts/fixture-market-policy.mjs';
import {pilotUuid} from '../scripts/production-pilot-policy.mjs';
import {inspectHostedExamples,planHostedRelease,hostedRepairSql} from '../scripts/prepare-hosted-example-network.mjs';

const asOf='2026-12-02';
const updatedAt='2026-12-02T06:35:11Z';
const fleet='veh-public-fleet-01-2';
const repairAndTrip='veh-public-fleet-01-6';
const fixture=market.tables;
const fixtures=exampleNetworkManifest();
const actor=key=>pilotUuid('hosted-test-actor/'+key);
function receipt(){
  const pairs=ensureIndependentVehicleAssignments(fixture.vehicles,fixture.provider_profiles,fixture.driver_vehicle_assignments);
  return fixture.vehicles.map(v=>{
    const owner=v.organization_id?fixture.memberships.find(m=>m.organization_id===v.organization_id&&m.membership_role==='OWNER').user_id:
      fixture.provider_profiles.find(p=>p.id===v.provider_profile_id).user_id;
    const pair=pairs.find(a=>a.vehicle_id===v.id&&Number(a.active)===1);
    const c=fixture.capacities.find(row=>row.vehicle_id===v.id);
    return {key:v.id,vehicle_id:pilotUuid(v.id),organization_id:v.organization_id?pilotUuid(v.organization_id):null,
      profile_id:v.provider_profile_id?pilotUuid(v.provider_profile_id):null,owner_key:owner,owner_id:actor(owner),
      report_id:pilotUuid('observed/'+c.id),updated_at:updatedAt,has_profile_page:true,status:c.market_status||c.status,active:true,publication_status:'LIVE',
      reporter_id:actor(c.updated_by),reporter_key:c.updated_by,driver_id:actor(pair.driver_user_id),driver_key:pair.driver_user_id,assignment_id:pilotUuid('assignment/'+v.id),
      usable:!fixtures.repairs.some(repair=>repair.vehicle===v.id)};
  });
}
function changed(rows,key,patch){
  return rows.map(row=>row.key===key?{...row,...patch}:row);
}

test('fresh hosted receipt binds every approved repair and only the four authored itineraries',()=>{
  const rows=receipt();
  assert.equal(rows.length,143);
  const release=planHostedRelease(rows,asOf);
  assert.equal(release.asOf,asOf);
  assert.deepEqual(release.repairs.map(r=>r.vehicle).sort(),fixtures.repairs.map(r=>r.vehicle).sort());
  assert.equal(release.repairs.filter(r=>r.status==='PARTIAL').length,17);
  assert.equal(release.repairs.filter(r=>r.status==='EMPTY').length,13);
  assert.deepEqual(release.operations.map(o=>o.vehicle).sort(),[fleet,'veh-public-owner-05','veh-public-fleet-01-8',repairAndTrip].sort());
  for(const e of [...release.repairs,...release.operations]){
    const row=rows.find(r=>r.key===e.vehicle);
    assert.deepEqual([e.ids.vehicle,e.ids.report,e.ids.organization,e.ids.profile,e.owner_id,e.driver_id,e.reporter_id,e.updated_at],
      [row.vehicle_id,row.report_id,row.organization_id,row.profile_id,row.owner_id,row.driver_id,row.reporter_id,updatedAt]);
  }
  assert.deepEqual(release.operations.filter(e=>e.preview).map(e=>e.vehicle),['veh-public-owner-05']);
  assert.equal(release.operations.flatMap(e=>e.preferred).length,6);
  for(const e of release.operations){
    const scope=rows.filter(row=>row.active&&row.organization_id===e.ids.organization&&row.profile_id===e.ids.profile).map(row=>row.vehicle_id).sort();
    assert.deepEqual([...e.scopeVehicles].sort(),scope);
    assert.ok(e.assignment_id);assert.deepEqual([e.ids.owner,e.ids.driver],[e.owner_id,e.driver_id]);
    for(const plan of e.plans)assert.deepEqual(Object.keys(plan).sort(),['day','inquiries','reserved','stops']);
    for(const localOnly of ['history','viewer','position','currentPhoto','space','current'])assert.ok(!(localOnly in e));
  }
  assert.equal(planHostedRelease(rows.map(r=>({...r,usable:true})),asOf).repairs.length,0);
});

test('the inspected driver may own the formerly fleet-managed vehicle only in the same independent identity',()=>{
  const rows=receipt(),original=rows.find(r=>r.key===repairAndTrip),profileId=pilotUuid('converted/driver-006');
  const moved={organization_id:null,profile_id:profileId,owner_key:original.driver_key,owner_id:original.driver_id};
  const idle=rows.find(r=>r.key==='veh-public-fleet-03-2');
  const parked={...moved,owner_key:idle.driver_key,owner_id:idle.driver_id,driver_id:null,driver_key:null,status:'OFF_DUTY'};
  assert.ok(!planHostedRelease(changed(rows,idle.key,parked),asOf).repairs.some(r=>r.vehicle===idle.key));
  const release=planHostedRelease(changed(rows,repairAndTrip,moved),asOf);
  for(const row of [...release.repairs,...release.operations].filter(e=>e.vehicle===repairAndTrip)){
    assert.equal(row.ids.organization,null);assert.equal(row.ids.profile,profileId);assert.equal(row.owner_id,row.driver_id);
  }
  for(const noLongerSoleOwner of [
    {...moved,owner_key:'user-not-the-assigned-driver'},
    {...moved,owner_id:actor('different-auth-identity')}
  ])assert.throws(()=>planHostedRelease(changed(rows,repairAndTrip,noLongerSoleOwner),asOf),/HOSTED_.*(?:OWNER|SCOPE)_CHANGED/);
});

test('stale report, role, truck, active pairing and malformed receipts cannot produce a release plan',()=>{
  const rows=receipt();
  for(const day of ['', '2026-02-30', '2026-12-02T10:00:00Z'])assert.throws(()=>planHostedRelease(rows,day));
  for(const rowsIn of [null,rows.slice(1),[rows[0],...rows.slice(0,-1)]])assert.throws(()=>planHostedRelease(rowsIn,asOf));
  for(const patch of [
    {reporter_key:'foreign-user'},{report_id:null},{reporter_id:'not-a-uuid'},{driver_id:'not-a-uuid'},
    {vehicle_id:pilotUuid('different-truck')},{owner_id:'not-a-uuid'},{owner_key:'other-provider'},
    {driver_key:'user-public-fleet-driver-005'},{assignment_id:null},{updated_at:'invalid'},{active:false}
  ])assert.throws(()=>planHostedRelease(changed(rows,repairAndTrip,patch),asOf),/HOSTED_/);
});

test('inspection is read-only and requires operator eligibility and a matching latest vehicle report',()=>{
  const sql=inspectHostedExamples();
  assert.match(sql,/^begin read only;/);
  assert.match(sql,/rollback;\s*$/);
  assert.doesNotMatch(sql,/\b(?:update|insert|delete|truncate|commit)\b/i);
  for(const required of [
    "raw_app_meta_data->>'fixture_source'='loadgistic-production-pilot-v1'",
    'v.id=expected.vehicle','driver.id=public.capacity_active_driver_id(v.id)',
    'c.provider_organization_id is not distinct from v.organization_id','c.provider_profile_id is not distinct from v.provider_profile_id',
    'assignment.active','other.user_id<>u.id','order by c.updated_at desc,c.id desc limit 1'
  ])assert.ok(sql.includes(required),required);
});

test('hosted dry run checks each write against a locked live receipt and verifies both readbacks before rollback',()=>{
  const release=planHostedRelease(receipt(),asOf);
  const dry=hostedRepairSql(release),apply=hostedRepairSql(release,true);
  assert.match(dry,/^begin;/);assert.match(dry,/rollback;\s*$/);
  assert.equal(apply,dry.replace(/rollback;\s*$/,'commit;\n'));
  const checkpoints=['HOSTED_EXAMPLE_SCHEMA_CHANGED','for update of v','HOSTED_EXAMPLE_PREFLIGHT_DRIFT','update public.capacities set',
    'HOSTED_EXAMPLE_POSTCONDITION','pg_temp.apply_example_network_corridors(entry','HOSTED_EXAMPLE_DIRECTORY_READBACK','pg_temp.apply_example_network_trip(entry','HOSTED_EXAMPLE_TRIP_POSTCONDITION'];
  let previous=-1;
  for(const token of checkpoints){
    const position=dry.indexOf(token);assert.ok(position>previous,token);previous=position;
  }
  for(const check of ['live.assignment_id','live.report_id,live.owner_id,live.driver_id,live.reporter_id,live.updated_at,live.status',
    'public.capacity_example_account','expected_report is distinct from','and a.driver_user_id=driver and a.active',
    "public.vehicle_trip_workspace(author,v.id,trip||jsonb_build_object('legs',authored))",
    "is distinct from p.entry->'stops'","is distinct from p->'reserved'","is distinct from p->'inquiries'","is distinct from p->'stops'"])
    assert.ok(dry.includes(check),check);
  assert.doesNotMatch(dry,/network-broker@|network-enterprise@|example-network-broker|grant_account_capacity_access|submit_managed_verification|create_tracking_session|cargo_photo_activate|insert into auth\.users|insert into public\.provider_shipments|storage\.objects/i);
});
