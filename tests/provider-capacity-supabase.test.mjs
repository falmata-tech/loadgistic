// Migration043 snapshots are historical. Current no-plan access is exercised in
// provider-access-without-plans.test.mjs and current SQL/owner workflow suites.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

import {projectSupabaseProviderCapacityWorkspace,publishSupabaseProviderCapacity,setSupabaseProviderAssignedVehicleDuty} from '../src/lib/provider-capacity/supabase.js';

test('expired local availability no longer advertises capacity in the owner workspace',()=>{
 const [ended]=projectSupabaseProviderCapacityWorkspace({capacities:[{status:'EMPTY',availability_geometry:'RADIUS',capacity_area_until:'2000-01-01T12:00:00Z'}]}).capacities;
 assert.equal(ended.status,'OFF_DUTY');
 assert.equal(ended.available_percent,null);
 assert.equal(ended.expiry_state,'EXPIRED');
});

const root=path.resolve(import.meta.dirname,'..');
const errorSource=fs.readFileSync(path.join(root,'src/lib/errors.ts'),'utf8');
const {errorMessage}=await import(`data:text/javascript,${encodeURIComponent(ts.transpileModule(errorSource,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText)}`);

test('capacity validation errors explain the required correction without exposing internal details',()=>{
  for(const code of ['INVALID_CAPACITY_INPUT','INVALID_AVAILABILITY_GEOMETRY','CAPACITY_ROUTE_POINTS_REQUIRED','CAPACITY_AREA_BOUNDARY_REQUIRED','DRIVER_REQUIRED_FOR_CAPACITY','INVALID_APPROXIMATE_LOCATION','CAPACITY_DRIVER_LOCATION_REQUIRED','LOCALITY_REQUIRED']){
    assert.notEqual(errorMessage(new Error(code)),'Something went wrong. Please try again.',code);
    assert.doesNotMatch(errorMessage(new Error(code)),new RegExp(code));
  }
  assert.match(errorMessage(new Error('CAPACITY_ROUTE_POINTS_REQUIRED')),/two|route|cities/i);
  assert.match(errorMessage(new Error('CAPACITY_AREA_BOUNDARY_REQUIRED')),/area|cities/i);
  assert.doesNotMatch(errorMessage(new Error('SUPABASE_PROVIDER_CAPACITY_PUBLISH_FAILED')),/SUPABASE|SQL|schema/);
});

test('unexpected capacity database failures retain only safe diagnostic codes',async()=>{
  const originalFetch=globalThis.fetch,originalLog=console.error;
  const originalUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,originalKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const logs=[];
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://capacity-test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';
  console.error=(...values)=>logs.push(values);
  globalThis.fetch=async()=>new Response(JSON.stringify({code:'PGRST202',message:'private database details',details:'sensitive submitted value'}),{status:400,headers:{'Content-Type':'application/json'}});
  try{
    await assert.rejects(()=>publishSupabaseProviderCapacity({id:'test-user'},{vehicleId:'test-vehicle',status:'EMPTY',availabilityGeometry:'ROUTE'}),/SUPABASE_PROVIDER_CAPACITY_PUBLISH_FAILED/);
    assert.deepEqual(logs,[['[provider-capacity]',{operation:'SUPABASE_PROVIDER_CAPACITY_PUBLISH_FAILED',databaseCode:'PGRST202'}]]);
  }finally{
    globalThis.fetch=originalFetch;console.error=originalLog;
    if(originalUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=originalUrl;
    if(originalKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=originalKey;
  }
});

test('driver duty preserves the fleet space recovery without exposing database details',async()=>{
 const previous={fetch:globalThis.fetch,log:console.error,url:process.env.NEXT_PUBLIC_SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY};
 const logs=[];process.env.NEXT_PUBLIC_SUPABASE_URL='https://capacity-test.invalid';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';console.error=(...values)=>logs.push(values);
 globalThis.fetch=async()=>new Response(JSON.stringify({code:'P0001',message:'CAPACITY_AVAILABLE_SPACE_CONFIGURATION_REQUIRED',details:'private database details'}),{status:400,headers:{'Content-Type':'application/json'}});
 try{
  await assert.rejects(()=>setSupabaseProviderAssignedVehicleDuty({id:'test-user'},'test-vehicle',true),error=>error.message==='CAPACITY_AVAILABLE_SPACE_CONFIGURATION_REQUIRED');
  assert.equal(errorMessage(new Error('CAPACITY_AVAILABLE_SPACE_CONFIGURATION_REQUIRED')),'Ask your fleet owner to enter available space before going On Duty.');
  assert.deepEqual(logs,[]);
 }finally{
  globalThis.fetch=previous.fetch;console.error=previous.log;
  if(previous.url===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=previous.url;
  if(previous.key===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=previous.key;
 }
});

test('Draft and additional-truck denials remain actionable rather than becoming an outage',async()=>{
  const previous={fetch:globalThis.fetch,log:console.error,url:process.env.NEXT_PUBLIC_SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY};
  const logs=[];process.env.NEXT_PUBLIC_SUPABASE_URL='https://capacity-test.invalid';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';console.error=(...values)=>logs.push(values);
  try{
    for(const code of ['TRUCK_NOT_LIVE','PROVIDER_VERIFICATION_REQUIRED','CAPACITY_REVIEW_CHANGED']){
      globalThis.fetch=async()=>new Response(JSON.stringify({code:'P0001',message:code,details:'Private submitted details'}),{status:400,headers:{'Content-Type':'application/json'}});
      await assert.rejects(()=>publishSupabaseProviderCapacity({id:'test-user'},{vehicleId:'test-vehicle',status:'EMPTY',availabilityGeometry:'ROUTE'}),error=>error.message===code);
      assert.doesNotMatch(errorMessage(new Error(code)),/Something went wrong|Private submitted|P0001/);
    }
    assert.match(errorMessage(new Error('TRUCK_NOT_LIVE')),/choose Go live/);assert.deepEqual(logs,[]);
  }finally{
    globalThis.fetch=previous.fetch;console.error=previous.log;
    for(const [key,value] of [['NEXT_PUBLIC_SUPABASE_URL',previous.url],['SUPABASE_SERVICE_ROLE_KEY',previous.key]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
});

test('provider Capacity workspace projection keeps only canonical current geometry',()=>{
  const workspace=projectSupabaseProviderCapacityWorkspace({
    vehicles:[{id:'vehicle-1',label:'Courier van',assigned_driver:{id:'driver-1'}}],
    capacities:[{
      id:'capacity-1',vehicle_id:'vehicle-1',status:'PARTIAL',availability_geometry:'ROUTE',
      current_route_points:[
        {place_ref:'place:addis',label:'Addis Ababa, Ethiopia',lat:9.03,lng:38.74},
        {place_ref:'place:adama',label:'Adama, Ethiopia',lat:8.54,lng:39.27}
      ],
      capacity_area_boundary:[{place_ref:'ignored',label:'Ignored',lat:8,lng:39}],
      photo_storage_path:'capacity/private-proof.jpg',updated_at:new Date().toISOString()
    }],
    corridors:[{
      id:'route-1',vehicle_id:'vehicle-1',driver_user_id:'driver-1',geometry:'RADIUS',route_points:[{place_ref:'ignored',label:'Ignored',lat:8,lng:39}],
      area_boundary:[
        {place_ref:'place:a',label:'A',lat:9,lng:38},
        {place_ref:'place:b',label:'B',lat:9.1,lng:38.2},
        {place_ref:'place:c',label:'C',lat:8.9,lng:38.1}
      ]
    }],
    access:{kind:'SELF_MANAGED',can_manage_capacity:true}
  });

  assert.equal(workspace.vehicles.length,1);
  assert.equal(workspace.capacities[0].status,'PARTIAL');
  assert.equal(workspace.capacities[0].current_route_points.length,2);
  assert.deepEqual(workspace.capacities[0].capacity_area_boundary,[]);
  assert.equal(workspace.capacities[0].proof_available,true);
  assert.equal(workspace.capacities[0].expiry_state,'CURRENT');
  assert.equal(workspace.capacities[0].isOwn,true);
  assert.equal(workspace.preferredCoverage[0].geometry,'RADIUS');
  assert.deepEqual(workspace.preferredCoverage[0].route_points,[]);
  assert.equal(workspace.preferredCoverage[0].area_boundary.length,3);
  assert.deepEqual(workspace.access,{kind:'SELF_MANAGED',can_manage_capacity:true});
});
test('space estimates hide legacy Partial50 and expose only a reported value',()=>{
  const partial=available_percent_reported_at=>projectSupabaseProviderCapacityWorkspace({
    capacities:[{id:'signal',vehicle_id:'vehicle',status:'PARTIAL',available_percent:50,available_percent_reported_at}]
  }).capacities[0];
  assert.equal(partial(null).available_percent,null);
  assert.equal(partial(null).available_percent_reported_at,null);
  const reported=partial('2026-10-26T12:00:00Z');
  assert.equal(reported.available_percent,50);
  assert.equal(reported.available_percent_reported_at,'2026-10-26T12:00:00Z');
  const empty=projectSupabaseProviderCapacityWorkspace({
    capacities:[{id:'empty',vehicle_id:'vehicle',status:'EMPTY',available_percent:50}]
  }).capacities[0];
  assert.equal(empty.available_percent,100);
  assert.equal(empty.available_percent_reported_at,null);
});
test('publish command keeps legacy omission, refuses clear and never trusts client provenance',async()=>{
  const previous={fetch:globalThis.fetch,url:process.env.NEXT_PUBLIC_SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY};
  const commands=[];
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://capacity-test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';
  globalThis.fetch=async(_url,init)=>{
    commands.push(JSON.parse(String(init.body)).command);
    return new Response(JSON.stringify('capacity-id'),{status:200,headers:{'Content-Type':'application/json'}});
  };
  try{
    const base={vehicleId:'vehicle',status:'PARTIAL',availabilityGeometry:'ROUTE'};
    await publishSupabaseProviderCapacity({id:'actor'},base);
    await publishSupabaseProviderCapacity({id:'actor'},{...base,availablePercent:40,availablePercentReportedAt:'2000-01-01T00:00:00Z',availablePercentReportedBy:'other-user'});
    assert.equal(Object.hasOwn(commands[0],'available_percent'),false);
    assert.equal(commands[1].available_percent,40);
    assert.equal(Object.hasOwn(commands[1],'available_percent_reported_at'),false);
    assert.equal(Object.hasOwn(commands[1],'available_percent_reported_by'),false);
    for(const availablePercent of [null,'',0,100,40.5,'40.0','040','40x']){
      await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,availablePercent}),/INVALID_AVAILABLE_PERCENT/);
    }
    await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,status:'EMPTY',availablePercent:40}),/INVALID_AVAILABLE_PERCENT/);
    assert.equal(commands.length,2);
    await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,availabilityGeometry:'RADIUS'}),/PLANNED_ROUTE_REQUIRED/);
    await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,journeyStartAt:'2027-02-03T11:00',journeyEndAt:'2027-02-03T10:00'}),/INVALID_CAPACITY_JOURNEY_RANGE/);
    await publishSupabaseProviderCapacity({id:'actor'},{...base,journeyStartAt:'2027-02-03T07:30',journeyEndAt:''});
    assert.equal(commands[2].journey_start_at,'2027-02-03T04:30:00.000Z');
    assert.equal(commands[2].journey_end_at,null);
    assert.equal(Object.hasOwn(commands[0],'journey_start_at'),false);
    await publishSupabaseProviderCapacity({id:'actor'},{...base,pickupSlots:'0',depotStage:'READY',operationsUntil:'2099-01-01'});
    assert.equal(commands[3].pickup_slots,0);
    assert.equal(commands[3].depot_stage,'READY');
    assert.equal(Object.hasOwn(commands[3],'operations_until'),false);
    assert.equal(Object.hasOwn(commands[0],'pickup_slots'),false);
    for(const pickupSlots of ['',-1,51,null,2.2,'03',true,'10.0','10x']){
      await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,pickupSlots}),/INVALID_CAPACITY_INPUT/);
    }
    for(const extra of [{depotStage:'ready'},{depotStage:null},{status:'FULL',pickupSlots:0},{status:'OFF_DUTY',depotStage:'DEPARTED'}]){
      await assert.rejects(()=>publishSupabaseProviderCapacity({id:'actor'},{...base,...extra}),/INVALID_CAPACITY_INPUT/);
    }
    assert.equal(commands.length,4);
  }finally{
    globalThis.fetch=previous.fetch;
    for(const [key,value] of [['NEXT_PUBLIC_SUPABASE_URL',previous.url],['SUPABASE_SERVICE_ROLE_KEY',previous.key]]) {
      if(value===undefined)delete process.env[key];else process.env[key]=value;
    }
  }
});
test('provider workspace returns each authorized current pair without inheriting legacy or stale routes',()=>{
 const route=(id,vehicle_id,driver_user_id)=>({id,vehicle_id,driver_user_id,geometry:'ROUTE'});
 const workspace=projectSupabaseProviderCapacityWorkspace({vehicles:[{id:'one',assigned_driver:{id:'driver-one'}},{id:'two',assigned_driver:{id:'driver-two'}}],corridors:[route('legacy'),route('first','one','driver-one'),route('old','one','driver-two'),route('second','two','driver-two'),route('foreign','other','driver-one')]});
 assert.deepEqual(workspace.preferredCoverage.map(signal=>signal.id),['first','second']);
});

test('historical migration043 repeats its original scope, subscription and permission checks',()=>{
  const migration=fs.readFileSync(path.join(root,'supabase','migrations','043_provider_capacity_runtime.sql'),'utf8');
  assert.match(migration,/profile\.active[\s\S]*profile\.role in \('TRANSPORTER','DRIVER'\)/i);
  assert.match(migration,/subscription\.status='SPONSORED'[\s\S]*subscription\.status in \('TRIAL','ACTIVE'\)/i);
  assert.match(migration,/assignment\.driver_user_id=actor_user_id[\s\S]*assignment\.active/i);
  assert.match(migration,/actor\.is_company_driver and not actor\.can_manage_capacity/i);
  assert.match(migration,/provider_capacity_place_points\(command->'current_route_places',2,5/i);
  assert.match(migration,/provider_capacity_place_points\(command->'capacity_area_boundary_places',3,5/i);
  assert.match(migration,/update public\.capacities set expires_at=timestamp_value[\s\S]*insert into public\.capacities[\s\S]*insert into public\.audit_logs/i);
  assert.match(migration,/revoke all on function public\.provider_capacity_workspace\(uuid\) from public,anon,authenticated/i);
  assert.match(migration,/revoke all on function public\.publish_provider_capacity\(uuid,jsonb\) from public,anon,authenticated/i);
  assert.match(migration,/grant execute on function public\.provider_capacity_workspace\(uuid\) to service_role/i);
  assert.match(migration,/grant execute on function public\.publish_provider_capacity\(uuid,jsonb\) to service_role/i);
});

test('active provider Capacity pages and routes use the application port, not SQLite',()=>{
  const pages=[
    'src/components/provider-home.tsx',
    'src/components/provider-fleet-workspace.tsx',
    'src/app/app/fleet/[id]/page.tsx'
  ];
  for(const relative of pages){
    const source=fs.readFileSync(path.join(root,relative),'utf8');
    assert.match(source,/getProviderCapacityWorkspace/);
  }
  const home=fs.readFileSync(path.join(root,'src/app/app/home/page.tsx'),'utf8');
  assert.match(home,/ProviderHome/);

  const routes=[
    'src/app/api/capacity/route.ts',
    'src/app/api/capacity/location/route.ts',
    'src/app/api/capacity/duty/route.ts',
    'src/app/api/capacity/corridors/route.ts'
  ];
  for(const relative of routes){
    const source=fs.readFileSync(path.join(root,relative),'utf8');
    assert.match(source,/lib\/provider-capacity\.js/);
    assert.doesNotMatch(source,/lib\/repository\.js/);
  }
  const publishRoute=fs.readFileSync(path.join(root,'src','app','api','capacity','route.ts'),'utf8');
  assert.doesNotMatch(publishRoute,/storePrivateUpload|removePrivateUpload/);
  assert.match(publishRoute,/CARGO_PHOTO_CAPTURE_REQUIRED/);

  const application=fs.readFileSync(path.join(root,'src','lib','provider-capacity.js'),'utf8');
  assert.match(application,/provider-capacity\/supabase\.js/);
  assert.doesNotMatch(application,/DATA_BACKEND|repository\.js|catch\s*\(/);
});

test('focused edits preserve Driver fixes and regular service replacements remain atomic and private',()=>{
  const migration=fs.readFileSync(path.join(root,'supabase/migrations/077_focused_capacity_editing.sql'),'utf8');
  assert.match(migration,/PRESERVE_DRIVER/);
  assert.match(migration,/perform public\.remove_provider_regular_capacity\(actor_user_id,target_route_id\);\s+return public\.add_provider_regular_capacity\(actor_user_id,command\)/);
  assert.match(migration,/revoke all on function public\.replace_provider_regular_capacity\(uuid,uuid,jsonb\) from public,anon,authenticated/);
  const editor=fs.readFileSync(path.join(root,'src/components/capacity-signal-editor.tsx'),'utf8');
  assert.match(editor,/name="acceptsMultiPick" value=\{multiPick\?'on':''\}/);
  assert.match(editor,/name="acceptsMultiDrop" value=\{multiDrop\?'on':''\}/);
  assert.match(editor,/captured\?'DEVICE_OBSCURED':'PRESERVE_DRIVER'/);
});

test('a work area cannot be mixed with a hidden journey or a custom boundary',async()=>{
 const {localCapacityFields}=await import('../src/lib/local-availability.js');
 const fields={status:'EMPTY',availabilityGeometry:'RADIUS',capacityAreaCenterPlaceRef:'builtin:addis ababa',workRadiusKm:'5',capacityAreaHours:'2'};
 assert.deepEqual(localCapacityFields(fields),{capacity_area_center_place_ref:'builtin:addis ababa',work_radius_km:5,capacity_area_hours:2});
 for(const change of [{workRadiusKm:'100'},{capacityAreaHours:24},{currentRoutePlaces:[{}]},{capacityAreaBoundaryPlaces:[{}]},
  {journeyStartAt:'2027-06-15T04:00:00Z'},{journeyEndAt:'2027-06-15T04:00:00Z'}]){
  assert.throws(()=>localCapacityFields({...fields,...change}),/INVALID_LOCAL_AVAILABILITY/);
 }
 assert.throws(()=>localCapacityFields({...fields,capacityAreaCenterPlaceRef:' '}),/LOCALITY_REQUIRED/);
 assert.deepEqual(localCapacityFields({...fields,status:'OFF_DUTY'}),{});
});
