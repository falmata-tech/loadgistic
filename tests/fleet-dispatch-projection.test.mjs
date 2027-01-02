import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {z} from 'zod';
import {canManageProviderVehicles,canManageProviderFleet} from '../src/lib/fleet.js';
import {capacityLocationSource,selectedCapacityLocation} from '../src/lib/capacity-location-selection.js';
import {fleetRosterFilters} from '../src/lib/fleet-roster.js';
import {fleetMapRefreshResult,projectFleetMap} from '../src/lib/fleet-map.js';
import {readOwnerFleetMap} from '../src/lib/fleet-map-server.js';

const owner={id:'owner',role:'TRANSPORTER',organization_id:'fleet',owns_provider_account:true,can_manage_fleet:true};
const independent={id:'independent',role:'DRIVER',driver_kind:'INDEPENDENT',provider_profile_id:'owner-profile',owns_provider_account:true,can_manage_fleet:true};
const employee={id:'employee',role:'DRIVER',driver_kind:'COMPANY',organization_id:'fleet',owns_provider_account:true,can_manage_fleet:true};
const broker={id:'broker',role:'SHIPPER',organization_id:'unrelated',owns_provider_account:true,can_manage_fleet:true};
const delegated={...owner,owns_provider_account:false};
const first='2026-12-06T12:00:00Z',second='2026-12-06T13:00:00Z',third='2026-12-06T14:00:00Z';
const stops=[{place_ref:'builtin:addis ababa',label:'Addis Ababa',lat:9.03,lng:38.74,internal:'photo coordinate'},
 {place_ref:'builtin:adama',label:'Adama',lat:8.54,lng:39.27}];
const area=[...stops,{place_ref:'builtin:sebeta',label:'Sebeta',lat:8.91,lng:38.62}];
const baseVehicle={id:'vehicle',make:'Isuzu',model:'NPR',cargo_configuration:'Medium Box Truck',platform_number:'LG-VEH-0012',
 plate:'P-1234',publication_status:'LIVE',assigned_driver:{id:'driver',name:'Test driver',email:'private@fixture.invalid',phone:'+251900000000'}};
const baseCapacity={id:'capacity',vehicle_id:'vehicle',driver_user_id:'driver',status:'PARTIAL',availability_geometry:'ROUTE',
 current_route_points:stops,current_route_id:'current',updated_at:second,available_percent:48,available_percent_reported_at:first,
 photo_storage_path:'private object',capture_lat:9,tracking_device_id:'private tracker',used_by:['private other party']};
const current=(extra={})=>projectFleetMap({vehicles:[baseVehicle],capacities:[{...baseCapacity,...extra}]})[0];

test('fleet map retains current and its single upcoming route, preferred area and approximate source without unrelated metadata',()=>{
 const [item]=projectFleetMap({
  vehicles:[{...baseVehicle,driver_location:{lat:9.02,lng:38.75,radius:3,updatedAt:third},
   location_selection:{source:'GPS',selectedAt:second}}],
  capacities:[{...baseCapacity,location_lat:8.95,location_lng:38.72,location_precision_km:20,location_updated_at:first,
   location_area:'Near Addis Ababa',location_source:'TELEMATICS',
   planned_legs:[{route_id:'next',route_points:[...stops].reverse(),reserved:25,starts:'2026-12-07T08:00:00Z'}]}],
  preferredCoverage:[{id:'area',vehicle_id:'vehicle',driver_user_id:'driver',geometry:'RADIUS',area_boundary:area},
   {id:'former-driver-route',vehicle_id:'vehicle',driver_user_id:'previous',geometry:'ROUTE',route_points:stops}]
 });
 assert.equal(item.number,'LG-VEH-0012');
 assert.equal(item.plate,'P-1234');
 assert.equal(item.locationSource,'GPS');
 assert.deepEqual(item.driver,{id:'driver',name:'Test driver',phone:'+251900000000'});
 assert.deepEqual(item.location,{coordinate:[38.72,8.95],area:'Near Addis Ababa',radiusKm:20,updatedAt:first,source:'GPS',simulated:false});
 assert.equal(item.capacity.currentRoute.id,'current');
 assert.equal(item.capacity.availablePercent,48);
 assert.deepEqual(item.capacity.plannedRoutes.map(route=>[route.route_id,route.reserved]),[['next',25]]);
 assert.equal('needsPlanReview' in item.capacity,false);
 assert.deepEqual(item.preferredCoverage.map(route=>[route.id,route.geometry,route.area_boundary.length]),[['area','RADIUS',3]]);
 for(const forbidden of ['private object','private tracker','private other party','private@fixture.invalid','capture_lat','photo coordinate'])
  assert.ok(!JSON.stringify(item).includes(forbidden),forbidden);
});

test('fleet map cannot use route stops as a location and checks source selection independently of capacity age',()=>{
 assert.equal(current().location,null);
 const workspace={
  vehicles:[{...baseVehicle,location_selection:{source:'MOBILE',selectedAt:second},
   driver_location:{lat:9.02,lng:38.75,radius:5,area:'Addis area',updatedAt:first}}],
  capacities:[{...baseCapacity,location_source:'EXAMPLE',example_location_source:'GPS',location_is_demo:true,
   location_lat:8.95,location_lng:38.72,location_precision_km:20,location_area:'Example area',location_updated_at:first}]
 };
 const waiting=projectFleetMap(workspace)[0];
 assert.equal(waiting.locationSource,'MOBILE');
 assert.equal(fleetMapRefreshResult(200,{actorId:'owner',items:[waiting]},'owner').items[0].locationSource,'MOBILE');
 assert.deepEqual(waiting.location,{coordinate:[38.72,8.95],area:'Example area',radiusKm:20,updatedAt:first,source:'GPS',simulated:true});
 workspace.vehicles[0].driver_location.updatedAt=third;
 const position=projectFleetMap(workspace)[0].location;
 assert.deepEqual(position,{coordinate:[38.75,9.02],area:'Addis area',radiusKm:5,updatedAt:third,source:'MOBILE',simulated:false});
 workspace.vehicles[0].location_selection.source=null;
 assert.equal(projectFleetMap(workspace)[0].location,null);
 assert.equal(projectFleetMap(workspace)[0].locationSource,null);
 const [newDevice]=projectFleetMap({vehicles:[{...baseVehicle,location_selection:{source:'GPS',deviceId:'private tracker'}}]});
 assert.equal(newDevice.locationSource,'GPS');
 assert.equal(newDevice.location,null);
 assert.equal(JSON.stringify(newDevice).includes('private tracker'),false);
 assert.equal(current({available_percent_reported_at:null}).capacity.availablePercent,null);
 assert.equal(current({available_percent:100}).capacity.availablePercent,null);
});

test('fleet map handles Draft, retired, off-duty, missing drivers, changed pairs and blank capacity reports',()=>{
 const stale={...baseCapacity,driver_user_id:'previous',location_source:'TELEMATICS',
  location_lat:8.95,location_lng:38.72,location_precision_km:20,location_updated_at:first};
 const rows=projectFleetMap({vehicles:[
  {...baseVehicle,id:'draft',publication_status:'DRAFT'},
  {...baseVehicle,id:'retired',active:false},
  {...baseVehicle,id:'unassigned',assigned_driver:null},
  {...baseVehicle,id:'empty-report'},
  {...baseVehicle,id:'reassigned'},
  {...baseVehicle,id:'off'},
 ],capacities:[
  {...baseCapacity,vehicle_id:'draft'}, {...baseCapacity,vehicle_id:'unassigned'},
  {...stale,vehicle_id:'reassigned'}, {...baseCapacity,vehicle_id:'off',status:'OFF_DUTY'}
 ],access:{can_manage_tracking:false}});
 const byId=Object.fromEntries(rows.map(row=>[row.id,row]));
 assert.equal(byId.retired,undefined);
 for(const id of ['draft','empty-report','unassigned','reassigned'])assert.equal(byId[id].capacity,null,id);
 for(const id of ['draft','empty-report','unassigned','reassigned','off'])assert.equal(byId[id].canStartTracking,false,id);
 assert.equal(byId.unassigned.driver,null);
 assert.equal(byId.reassigned.location,null);
 assert.equal(byId.off.capacity.status,'OFF_DUTY');
 assert.equal(byId.off.capacity.currentRoute,null);
 assert.equal(current().canStartTracking,true);
});

test('owner-only fleet lookup scopes and batches contact reads to assigned drivers',async()=>{
 const requested=[];
 const client={from(table){assert.equal(table,'profiles');return {
  select(fields){assert.equal(fields,'id,phone');return {
   async in(column,ids){assert.equal(column,'id');requested.push(ids);return {data:[
    ...ids.map(id=>({id,phone:typeof id==='string'?'+251900000001':null,email:'private@fixture.invalid'})),
    {id:'outside-authorized-fleet',phone:'+251900000002'}
   ]};}
  };}
 };}};
 const workspace={vehicles:Array.from({length:102},(_,i)=>({...baseVehicle,id:'truck-'+i,
  assigned_driver:{id:'driver-'+i,name:'Assigned driver'}})),capacities:[]};
 for(const actor of [null,broker,employee,delegated,{...owner,active:false}]){
  await assert.rejects(()=>readOwnerFleetMap(actor,workspace,client),/FORBIDDEN/);
 }
 assert.deepEqual(requested,[]);
 const items=await readOwnerFleetMap(owner,workspace,client);
 assert.deepEqual(requested.map(ids=>ids.length),[100,2]);
 assert.equal(items.length,102);
 assert.equal(items[0].driver.phone,'+251900000001');
 assert.ok(items.every(item=>item.driver.phone!=='+251900000002'));
 assert.ok(!JSON.stringify(items).includes('private@fixture.invalid'));
 assert.deepEqual(await readOwnerFleetMap(independent,{vehicles:[],capacities:[]},client),[]);
});

function routeHarness(file,ports){
 const parsed=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 assert.equal(parsed.parseDiagnostics.length,0,file);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const exports={};
 new Function('exports',...Object.keys(ports),outputText)(exports,...Object.values(ports));
 return exports;
}

test('web fleet-map endpoint denies other roles before workspace reads and never caches authorized rows',async()=>{
 let actor=null,reads=0;
 const route=routeHarness('src/app/api/fleet/map/route.ts',{
  getCurrentUser:async()=>actor,canManageProviderVehicles,
  getProviderCapacityWorkspace:async currentActor=>{assert.equal(currentActor,actor);reads++;return {vehicles:[baseVehicle],capacities:[baseCapacity]};},
  readOwnerFleetMap:async(currentActor,workspace)=>{assert.equal(currentActor,actor);return projectFleetMap(workspace);}
 });
 for(const [role,status] of [[null,401],[employee,403],[broker,403],[delegated,403],[owner,200],[independent,200]]){
  actor=role;
  const response=await route.GET();
  assert.equal(response.status,status);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  const result=await response.json();
  if(status===200){assert.equal(result.actorId,role.id);assert.equal(result.items[0].id,'vehicle');}
  else{assert.equal(result.actorId,undefined);assert.equal(result.items,undefined);}
 }
 assert.equal(reads,2);
});

test('the owner map preserves the sharing decision on refresh without sending verification records',()=>{
 for(const externallyShareable of [false,true]){
  const [item]=projectFleetMap({vehicles:[{...baseVehicle,authority:{externallyShareable,ownership:{note:'private evidence'}}}]});
  const result=fleetMapRefreshResult(200,{actorId:owner.id,items:[item]},owner.id);
  assert.equal(item.publicationState,'LIVE');
  assert.equal(result.items[0].externallyShareable,externallyShareable);
  assert.equal('authority' in item,false);
  assert.ok(!JSON.stringify(item).includes('private evidence'));
 }
});

test('fleet refresh validates nested geometry and ignores a different actor before reading the fleet',()=>{
 const item=current({planned_legs:[{route_id:'next',route_points:stops}],location_source:'TELEMATICS',location_lat:8.95,location_lng:38.72,
  location_precision_km:20,location_updated_at:first});
 const ready=fleetMapRefreshResult(200,{actorId:owner.id,items:[item]},owner.id);
 assert.equal(ready.kind,'ready');assert.deepEqual(ready.items[0],item);
 for(const invalid of [null,{...item,preferredCoverage:null},{...item,driver:{id:'driver'}},{...item,location:{...item.location,coordinate:[9]}},
  {...item,capacity:{...item.capacity,currentRoute:{...item.capacity.currentRoute,points:[null]}}},
  {...item,capacity:{...item.capacity,plannedRoutes:[{...item.capacity.plannedRoutes[0],route_points:[{...stops[0],lat:99}]}]}}]){
  assert.deepEqual(fleetMapRefreshResult(200,{actorId:owner.id,items:[invalid]},owner.id),{kind:'unavailable'});
 }
 assert.deepEqual(fleetMapRefreshResult(200,{actorId:independent.id,items:[null]},owner.id),{kind:'denied'});
 assert.deepEqual(fleetMapRefreshResult(401,null,owner.id),{kind:'denied'});
 assert.deepEqual(fleetMapRefreshResult(200,{items:[]},owner.id),{kind:'unavailable'});
 assert.deepEqual(fleetMapRefreshResult(200,{actorId:owner.id,items:[]},owner.id),{kind:'ready',items:[]});
});

test('mobile fleet API includes Dispatch only for exact owners and keeps ordinary assignment reads separate',async()=>{
 let actor=null,maps=0,vehicles=[baseVehicle];
 const object=new Proxy(()=>object,{get:()=>()=>object});
 const route=routeHarness('src/app/api/mobile/fleet/route.ts',{
  z:new Proxy({},{get:()=>()=>object}),
  mobileActor:async()=>{if(!actor)throw new Error('AUTH_REQUIRED');return actor;},
  mobileFailure:error=>Response.json({error:error.message},{status:401,headers:{'Cache-Control':'private, no-store'}}),
  mobileJson:data=>Response.json(data,{headers:{'Cache-Control':'private, no-store'}}),
  getProviderCapacityWorkspace:async()=>({vehicles,capacities:[baseCapacity]}),
  canManageProviderVehicles,canManageProviderFleet,retiredVehiclePage:async()=>({items:[],page:1,pageCount:1}),
  pendingFleetInvitations:async()=>[],getFleetDriverPage:async()=>({items:[],page:1,pageCount:1}),
  getProviderPublication:async()=>null,VEHICLE_CONFIGURATIONS:[],profileVehicleNumber:value=>value,vehicleConfigurationImage:()=>null,
  readOwnerFleetMap:async(currentActor,workspace)=>{assert.equal(currentActor,actor);maps++;return projectFleetMap(workspace);}
 });
 for(const [role,dispatchCount] of [[employee,0],[broker,0],[delegated,0],[owner,1],[independent,1]]){
  actor=role;
  const response=await route.GET(new Request('http://localhost:3100/api/mobile/fleet'));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  const body=await response.json();
  assert.equal(body.dispatch.length,dispatchCount);
  assert.equal('driverId' in body.vehicles[0],false);
 }
 actor=null;
 assert.equal((await route.GET(new Request('http://localhost:3100/api/mobile/fleet'))).status,401);
 assert.equal(maps,2);
 const read=async()=>await (await route.GET(new Request('http://localhost:3100/api/mobile/fleet?retiredPage=2'))).json();
 actor={...independent,provider_operating_model:'SELF_MANAGED_DRIVER'};
 vehicles=[{...baseVehicle,publication_status:'DRAFT',assigned_driver:null}];
 let fleet=await read();
 assert.equal(fleet.singleTruck,true);
 assert.equal(fleet.canAddTruck,false);
 assert.equal(fleet.canManage,true);
 vehicles=[];
 assert.equal((await read()).canAddTruck,true);
 actor={...independent,provider_operating_model:'OWNER_OPERATOR'};
 vehicles=[baseVehicle];
 fleet=await read();
 assert.equal(fleet.singleTruck,false);
 assert.equal(fleet.canAddTruck,true);
});

test('focused mobile fleet pages read only the requested fleet task',async()=>{
 let actor={...independent,provider_operating_model:'SELF_MANAGED_DRIVER'},removed=false;
 const calls=[],truckId='11111111-1111-4111-8111-111111111111',driverId='22222222-2222-4222-8222-222222222222';
 const fleet={vehicles:[{...baseVehicle,id:truckId,assigned_driver:{id:driverId,name:'Driver'},
  location_selection:{source:'GPS',selectedAt:second},driver_location:{updatedAt:third}}],
  capacities:[{...baseCapacity,vehicle_id:truckId,driver_user_id:driverId,location_updated_at:first}]};
 const driver={id:driverId,name:'Driver',assigned_vehicle_id:truckId,assigned_vehicles:'Owned Isuzu'};
 class MobileError extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code;}}
 const route=routeHarness('src/app/api/mobile/fleet/route.ts',{
  z,MobileError,capacityLocationSource,selectedCapacityLocation,mobileActor:async()=>actor,mobileFailure:error=>Response.json({error:error.message},{status:error.status??500}),
  mobileJson:data=>Response.json(data,{headers:{'Cache-Control':'private, no-store'}}),fleetRosterFilters,
  getProviderCapacityWorkspace:async()=>{calls.push(['workspace']);return fleet;},
  getFleetVehiclePage:async(currentActor,options)=>{assert.equal(currentActor,actor);calls.push(['vehicles',options]);return {items:fleet.vehicles,capacities:fleet.capacities,page:options.page,pageCount:4,total:44,activeTotal:81};},
  getFleetDriverPage:async(currentActor,options)=>{assert.equal(currentActor,actor);calls.push(['drivers',options]);return {items:[driver],page:options.page,pageCount:3};},
  getFleetDriver:async(currentActor,id)=>{assert.equal(currentActor,actor);calls.push(['driver',id]);if(removed)throw Error('NOT_FOUND');return driver;},
  pendingFleetInvitations:async()=>{calls.push(['invitations']);return [];},
  retiredVehiclePage:async(currentActor,page,size)=>{assert.equal(currentActor,actor);calls.push(['retired',page,size]);return {items:[{id:truckId,model:'Retired NPR'}],page,pageCount:2};},
  readOwnerFleetMap:async()=>{calls.push(['map']);return [];},
  canManageProviderVehicles,canManageProviderFleet,VEHICLE_CONFIGURATIONS:[],profileVehicleNumber:value=>value,vehicleConfigurationImage:()=>null,
 });
 const request=params=>route.GET(new Request(`http://localhost:3100/api/mobile/fleet?${params}`));
 const read=async params=>{const response=await request(params);assert.equal(response.status,200,params);assert.equal(response.headers.get('Cache-Control'),'private, no-store');return response.json();};
 const page=await read('view=vehicles&truckPage=2&vehicleQuery=Isuzu&publication=LIVE&space=REPORTED');
 assert.deepEqual(calls.splice(0),[['vehicles',{page:2,pageSize:12,filters:{query:'Isuzu',publication:'LIVE',space:'REPORTED'}}],['retired',1,1]]);
 assert.deepEqual({page:page.vehiclePage,pages:page.vehiclePageCount,activeTotal:page.activeTotal,canAdd:page.canAddTruck},{page:2,pages:4,activeTotal:81,canAdd:false});
 assert.equal('driverId' in page.vehicles[0],false);assert.equal(page.vehicles[0].capacityStatus,'PARTIAL');assert.equal(page.dispatch,undefined);
 assert.equal(page.hasRetiredVehicles,true);assert.deepEqual(page.retired,[]);

 const choices=await read('view=choices&truckPage=3&vehicleQuery=NPR&publication=DRAFT');
 assert.deepEqual(calls.splice(0),[['vehicles',{page:3,pageSize:10,filters:{query:'NPR',publication:'',space:''},optionsOnly:true}]]);
 assert.deepEqual(choices.choices,[{id:truckId,make:'Isuzu',model:'NPR',platformNumber:'LG-VEH-0012',plate:'P-1234'}]);
 const roster=await read('view=drivers&driverPage=3');
 assert.deepEqual(calls.splice(0),[['drivers',{page:3,pageSize:10}],['invitations']]);
 assert.deepEqual(roster.vehicles,[]);assert.equal(roster.drivers[0].assignedVehicle,undefined);
 const detail=await read(`view=driver&id=${driverId}`);
 assert.deepEqual(calls.splice(0),[['driver',driverId]]);assert.equal(detail.drivers[0].assignedVehicle,'Owned Isuzu');
 removed=true;
 assert.deepEqual((await read(`view=driver&id=${driverId}`)).drivers,[]);
 assert.deepEqual(calls.splice(0),[['driver',driverId]]);
 const vehicleDetail=async()=> (await read(`view=vehicle&id=${truckId}`)).vehicles[0];
 const vehicle=await vehicleDetail();
 assert.equal(vehicle.driverId,driverId);assert.equal(vehicle.locationSource,'GPS');
 assert.equal(vehicle.locationUpdatedAt,first,'a newer phone or capacity update cannot refresh GPS');
 assert.deepEqual(calls.splice(0),[['vehicles',{vehicleId:truckId,page:1,pageSize:1,filters:{query:'',publication:'',space:''}}]]);
 fleet.vehicles[0].location_selection.source='MOBILE';
 assert.equal((await vehicleDetail()).locationUpdatedAt,third);
 fleet.vehicles[0].location_selection.source=null;
 fleet.vehicles[0].assigned_driver=null;
 const empty=await vehicleDetail();
 assert.equal(empty.driverId,null);assert.equal(empty.locationSource,null);assert.equal(empty.locationUpdatedAt,null);
 assert.deepEqual(calls.splice(0).map(([op])=>op),['vehicles','vehicles']);
 const retired=await read('view=archive&retiredPage=2');
 assert.deepEqual(calls.splice(0),[['vehicles',{page:1,pageSize:1,filters:{query:'',publication:'',space:''},optionsOnly:true}],['retired',2,undefined]]);
 assert.equal(retired.retiredPage,2);assert.deepEqual(retired.vehicles,[]);
 await read('view=devices');assert.deepEqual(calls.splice(0),[]);
 await read('view=map');assert.deepEqual(calls.splice(0),[['workspace'],['retired',1,1],['map']]);
 assert.equal((await request('view=vehicle&id=invalid')).status,400);assert.deepEqual(calls.splice(0),[]);
 for(actor of [employee,broker,delegated])assert.equal((await request(`view=vehicle&id=${truckId}`)).status,403);
 actor=employee;
 for(const view of ['vehicles','map','archive','drivers','driver','vehicle','devices','choices'])assert.equal((await request(`view=${view}`)).status,403);
 assert.deepEqual(calls,[]);
});

test('private fleet map keeps live readiness, including zero, across refresh, and drops expired readings',()=>{
 const now=Date.now(),until=new Date(now+60000).toISOString();
 const project=extra=>projectFleetMap({vehicles:[baseVehicle],capacities:[
  {...baseCapacity,pickup_slots:0,depot_stage:'READY',operations_until:until,...extra},
 ]})[0];
 const live=project({});
 const refreshed=fleetMapRefreshResult(200,{actorId:owner.id,items:[live]},owner.id);
 assert.equal(refreshed.kind,'ready');
 for (const {capacity} of [live,...refreshed.items]){
  assert.equal(capacity.pickupSlots,0);
  assert.equal(capacity.depotStage,'READY');
  assert.equal(capacity.operationsUntil,until);
 }
 for(const extra of [{status:'OFF_DUTY'},{status:'FULL'},{operations_until:new Date(now-1).toISOString()},{operations_until:null}]){
  assert.equal(Object.hasOwn(project(extra).capacity,'pickupSlots'),false);
 }
});
