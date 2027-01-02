import {profileVehicleNumber} from '../src/lib/vehicle-number.js';
import {phoneInstallationProof} from '../src/lib/phone-location-contract.js';
import {locationSourceKind} from '../src/lib/location-source.js';
import {capacityLocationSource,selectedCapacityLocation} from '../src/lib/capacity-location-selection.js';
import {capacityLoadPreference} from '../src/lib/capacity-load-preferences.js';
import {isValidCoordinate} from '../src/lib/location-privacy.js';
import { mobileCatalogPlace } from '../src/lib/mobile/place-projection.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
const regularSource=readFileSync('src/lib/mobile/regular-contract.ts','utf8').replace("import { z } from 'zod';",'').replace("import { mobileCatalogPlace } from './place-projection.js';",'').replaceAll('export ','');
const {regularService}=new Function('z','mobileCatalogPlace',ts.transpile(regularSource)+';return {regularService};')(z,mobileCatalogPlace);
import {DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals} from '../src/lib/capacity-operations.js';
import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,localOffer} from '../src/lib/local-availability.js';
const source = readFileSync(new URL('../src/lib/mobile/capacity-contract.ts', import.meta.url), 'utf8').replace("import { z } from 'zod';", '').replace("import { mobileCatalogPlace } from './place-projection.js';", '').replace("import { capacityLoadPreference } from '../capacity-load-preferences.js';", '').replace("import {isValidCoordinate} from '../location-privacy.js';", '').replace("import {regularService} from './regular-contract';",'').replace("import {capacityLocationSource,selectedCapacityLocation} from '../capacity-location-selection.js';",'').replace("import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,localOffer} from '../local-availability.js';",'').replace("import {phoneInstallationProof} from '../phone-location-contract.js';",'').replace("import {locationSourceKind} from '../location-source.js';",'').replace("import {profileVehicleNumber} from '../vehicle-number.js';",'').replace("import {DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals} from '../capacity-operations.js';",'').replaceAll('export ', '');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
const { capacityCommand, projectMobileCapacity } = new Function('DEPOT_STAGES','MAX_PICKUP_SLOTS','operationSignals','LOCAL_OFFER_HOURS','LOCAL_WORK_RADII','localOffer','phoneInstallationProof','locationSourceKind','capacityLocationSource','selectedCapacityLocation','z', 'mobileCatalogPlace', 'capacityLoadPreference', 'isValidCoordinate','regularService','profileVehicleNumber', compiled + '; return { capacityCommand, projectMobileCapacity };')(DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals,LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,localOffer,phoneInstallationProof,locationSourceKind,capacityLocationSource,selectedCapacityLocation,z,mobileCatalogPlace,capacityLoadPreference,isValidCoordinate,regularService,profileVehicleNumber);
const id = '00000000-0000-4000-8000-000000000001';
test('signed-in mobile capacity projects a canonical vehicle number and keeps the registration fallback',()=>{
 const projected=projectMobileCapacity({vehicles:[
  {id,platform_number:'lg-trk-f0102',plate:'B1234'},
  {id:'older',plate:'C5678'},
  {id:'legacy',platform_number:'unexpected-value',plate:'D9012'},
 ]},'driver','DRIVER');
 assert.deepEqual(projected.vehicles.map(({platformNumber,plate})=>[platformNumber,plate]),[
  ['LG-VEH-F0102','B1234'],['','C5678'],['','D9012'],
 ]);
});
test('new capacity fixes cap at20 while an actual historical40-km point remains40',()=>{
 const command={action:'LOCATION',vehicleId:id,approximateLat:9,approximateLng:38,locationPrecisionKm:20};
 assert.equal(capacityCommand.safeParse(command).success,true);assert.equal(capacityCommand.safeParse({...command,locationPrecisionKm:40}).success,false);
 const result=projectMobileCapacity({vehicles:[{id,driver_location:{lat:9,lng:38,radius:40,updatedAt:'2026-10-10T12:00:00Z'}}],capacities:[]},'driver','DRIVER');
 assert.equal(result.vehicles[0].location.radius,40);assert.deepEqual(result.vehicles[0].location.coordinate,[38,9]);
});
test('published examples identify only the recorded device and always retain the demo flag',()=>{
 for(const source of ['GPS','MOBILE',null,'MANUAL_ADMIN','TELEMATICS']){
  const report={vehicle_id:id,location_source:'EXAMPLE',example_location_source:source,
    location_lat:9,location_lng:38,location_precision_km:3,location_updated_at:'2026-12-25T08:00:00Z'};
  const actor={id,location_selection:{source:'GPS'}};
  const projected=projectMobileCapacity({vehicles:[actor],capacities:[report]},'driver','DRIVER').vehicles[0];
  assert.equal(projected.publishedLocationSource,['MOBILE','GPS'].includes(source)?source:'EXAMPLE');
  assert.equal(projected.locationIsDemo,true);
  const fresh={...actor,location_selection:{source:'MOBILE'},driver_location:{lat:9,lng:39,radius:3,updatedAt:'2026-12-25T09:00:00Z'}};
  const live=projectMobileCapacity({vehicles:[fresh],capacities:[report]},'driver','DRIVER').vehicles[0];
  assert.equal(live.publishedLocationSource,'MOBILE');
  assert.equal(live.locationIsDemo,false);
 }
});
test('published source and demo label follow the chosen fix rather than a pending source',()=>{
 const at='2026-10-18T10:00:00Z',later='2026-10-18T11:00:00Z';
 const vehicle={id,cargo_configuration:'Mini Box Truck',location_selection:{source:'MOBILE',selectedAt:at},driver_location:{lat:9,lng:38,radius:10,updatedAt:later,location_is_demo:false,installationId:'PRIVATE_INSTALLATION',secret:'PRIVATE_SECRET'}};
 const old={vehicle_id:id,location_lat:8,location_lng:39,location_precision_km:20,location_updated_at:at,location_source:'MANUAL_ADMIN',location_is_demo:true};
 let item=projectMobileCapacity({vehicles:[vehicle],capacities:[old]},'driver','DRIVER').vehicles[0];
 assert.equal(item.publishedLocationSource,'MOBILE');assert.equal(item.locationIsDemo,false);assert.equal(item.configuration,'Mini Box Truck');assert.deepEqual(item.location.coordinate,[38,9]);
 item=projectMobileCapacity({vehicles:[{...vehicle,location_selection:{source:'GPS'}}],capacities:[old]},'driver','DRIVER').vehicles[0];
 assert.equal(item.publishedLocationSource,null);assert.equal(item.locationIsDemo,false);assert.equal(item.location,null);
 item=projectMobileCapacity({vehicles:[vehicle],capacities:[]},'driver','DRIVER').vehicles[0];assert.equal(item.publishedLocationSource,'MOBILE');
 assert.equal(JSON.stringify(item).includes('PRIVATE_'),false);
});
test('native location commands reject spoofed actors, invalid locations and precise radii', () => {
 const value = { action: 'LOCATION', vehicleId: id, approximateLat: 9, approximateLng: 38, locationPrecisionKm: 20 };
 assert.equal(capacityCommand.safeParse(value).success, true);
 for (const extra of [{ actor_user_id: id }, { approximateLat: 91 }, { approximateLng: null }, { locationPrecisionKm: 0 }, { locationPrecisionKm: 2 }, { approximateLat: Infinity }]) assert.equal(capacityCommand.safeParse({ ...value, ...extra }).success, false);
});
test('native workspace never exposes proof paths or grants owner device-location authority', () => {
 const data = { access: { can_manage_capacity: true }, vehicles: [{ id, assigned_driver: { id: 'driver', name: 'Driver' }, driver_location: { lat: 9, lng: 38, radius: 20, area: 'Around city', updatedAt: '2026-10-15T12:00:00Z' } }], capacities: [{ vehicle_id: id, status: 'EMPTY', photo_storage_path: 'secret-path', location_lat: 9, location_lng: 38 }] };
 const owner = projectMobileCapacity(data, 'owner', 'TRANSPORTER');
 assert.equal(owner.canPublish, true); assert.equal(owner.vehicles[0].canLocate, false);
 const ownDriver = projectMobileCapacity(data, 'driver', 'DRIVER'); assert.equal(ownDriver.vehicles[0].canLocate, true);
 assert.deepEqual(ownDriver.vehicles[0].location.coordinate,[38,9]);
 const json = JSON.stringify(ownDriver); for (const key of ['secret-path', 'location_lat', 'location_lng', '"lat"', '"lng"']) assert.equal(json.includes(key), false);
 assert.equal(projectMobileCapacity({ ...data, access: { can_manage_capacity: false } }, 'driver', 'DRIVER').canPublish, false);
});

test('native capacity retains inherited preferred route identity and the paired preferred area separately',()=>{
 const stops=[{place_ref:'origin',label:'Origin',lat:9,lng:38},{place_ref:'destination',label:'Destination',lat:8,lng:39}];
 const boundary=[...stops,{place_ref:'third',label:'Third',lat:10,lng:40}];
 const truck=projectMobileCapacity({vehicles:[{id,assigned_driver:{id:'driver'}}],preferredCoverage:[
  {id:'area-id',vehicle_id:id,driver_user_id:'driver',geometry:'RADIUS',area_boundary:boundary,storage_path:'private-file'},
  {id:'other-area',vehicle_id:id,driver_user_id:'former-driver',geometry:'RADIUS',area_boundary:boundary},
 ],capacities:[{vehicle_id:id,
  planned_legs:[{route_id:'planned-id',route_points:stops}],fleet_corridors:[
   {id:'legacy-route',route_points:stops,storage_path:'private-file'},
  ]}]},'driver','DRIVER').vehicles[0];
 const details=truck.current.mapRoutes;
 assert.deepEqual(details.map(({id,kind,geometry,places})=>[id,kind,geometry,places.map(place=>place.placeRef)]),[
  ['planned-id','leg','ROUTE',['origin','destination']],
  ['legacy-route','preferred','ROUTE',['origin','destination']],
 ]);
 assert.deepEqual(truck.regularServices.map(item=>[item.id,item.geometry,item.boundary[2].coordinate]),[['area-id','RADIUS',[40,10]]]);
 assert.ok(!JSON.stringify(truck).includes('private-'));
});
test('only the assigned driver receives the saved Phone report radius',()=>{
 const vehicle={id,assigned_driver:{id:'driver'},location_selection:{source:'MOBILE',precisionKm:3}};
 const radiusFor=(viewer,role)=>projectMobileCapacity({vehicles:[vehicle]},viewer,role).vehicles[0].selectedLocationPrecisionKm;
 assert.equal(radiusFor('driver','DRIVER'),3);
 assert.equal(radiusFor('owner','TRANSPORTER'),undefined);
 vehicle.location_selection.precisionKm=40;
 assert.equal(radiusFor('driver','DRIVER'),20);
 vehicle.location_selection.source='GPS';
 assert.equal(radiusFor('driver','DRIVER'),undefined);
});
test('legacy Manual history keeps deliberate Phone recovery without manual write capability',()=>{
 const base={id,assigned_driver:{id:'driver',name:'Driver'},location_selection:{source:'MANUAL',selectedAt:'2026-10-18T12:00:00Z'},driver_location:{lat:9,lng:38,radius:10,updatedAt:'2026-10-18T11:00:00Z'}};
 const capacity={vehicle_id:id,location_lat:9.1,location_lng:38.1,location_precision_km:10,location_updated_at:'2026-10-18T12:00:00Z',location_source:'MANUAL_ADMIN'};
 const manual=projectMobileCapacity({vehicles:[base],capacities:[capacity]},'driver','DRIVER').vehicles[0];
 assert.equal(manual.selectedLocationSource,null);assert.equal(manual.canLocate,false);assert.equal(manual.location,null);
 assert.equal(Object.hasOwn(manual,'canSetManualLocation'),false);assert.equal(manual.canSetPhoneLocation,true);
 assert.equal(manual.canLocate||manual.canSetPhoneLocation,true,'Driver Home must keep deliberate Phone recovery reachable');
 const phone=projectMobileCapacity({vehicles:[{...base,location_selection:{source:'MOBILE',selectedAt:'2026-10-18T13:00:00Z'}}],capacities:[capacity]},'driver','DRIVER').vehicles[0];
 assert.equal(phone.selectedLocationSource,'MOBILE');assert.equal(phone.canLocate,true);
 assert.equal(Object.hasOwn(phone,'canSetManualLocation'),false);assert.equal(phone.canSetPhoneLocation,true);assert.equal(phone.location,null);
 const provider=projectMobileCapacity({vehicles:[base],capacities:[capacity]},'owner','TRANSPORTER').vehicles[0];
 const formerDriver=projectMobileCapacity({vehicles:[base],capacities:[capacity]},'other','DRIVER').vehicles[0];
 for(const viewer of [provider,formerDriver]){assert.equal(viewer.canLocate,false);assert.equal(Object.hasOwn(viewer,'canSetManualLocation'),false);assert.equal(viewer.canSetPhoneLocation,false);}
 const selfDrivingOwner=projectMobileCapacity({vehicles:[{...base,assigned_driver:{id:'owner',name:'Owner'}}],capacities:[capacity]},'owner','TRANSPORTER').vehicles[0];
 assert.equal(Object.hasOwn(selfDrivingOwner,'canSetManualLocation'),false);assert.equal(selfDrivingOwner.canSetPhoneLocation,true);
});
test('saved approximate map coordinates validate presence, bounds and privacy radius',()=>{
 const project=driver_location=>projectMobileCapacity({vehicles:[{id,driver_location}]},'driver','DRIVER').vehicles[0].location;
 const saved={lat:9,lng:38,radius:20,updatedAt:'2026-10-15T12:00:00Z',area:'Around city'};
 assert.deepEqual(project(saved).coordinate,[38,9]);
 for(const change of [{lat:null},{lng:null},{lat:NaN},{lng:Infinity},{lat:91},{lng:-181},{radius:0},{radius:2}]) assert.equal(project({...saved,...change}).coordinate,null);
 assert.deepEqual(projectMobileCapacity({vehicles:[{id}],capacities:[{vehicle_id:id,location_source:'DEVICE_OBSCURED',location_lat:9,location_lng:38,location_precision_km:20,location_updated_at:saved.updatedAt}]},'driver','DRIVER').vehicles[0].location.coordinate,[38,9]);
});
test('capacity publication defaults private and never accepts direct device coordinates or actor fields', () => {
 const value = { action: 'PUBLISH', vehicleId: id, status: 'EMPTY', acceptedLoads: 'FTL', availabilityGeometry: 'ROUTE', currentRoutePlaces: [{ placeRef: 'place-a' }, { placeRef: 'place-b' }], capacityAreaCenterPlaceRef: '', capacityAreaBoundaryPlaces: [], acceptsMultiPick: false, acceptsMultiDrop: false };
 assert.equal(capacityCommand.parse(value).visibility, 'PRIVATE');
 for(const depotStage of DEPOT_STAGES){
  assert.equal(capacityCommand.parse({...value,depotStage,pickupSlots:0}).pickupSlots,0);
 }
 assert.equal(capacityCommand.parse({...value,status:'PARTIAL',pickupSlots:50}).pickupSlots,50);
 for(const extra of [{pickupSlots:'2'},{pickupSlots:1.5},{pickupSlots:51},{depotStage:'UNKNOWN'},
   {depotStage:'DEPARTED',status:'FULL'},{pickupSlots:0,status:'OFF_DUTY'},{operationsUntil:'2099-01-01'}]){
   assert.equal(capacityCommand.safeParse({...value,...extra}).success,false);
 }
 assert.equal(capacityCommand.parse({...value,status:'PARTIAL',availablePercent:40}).availablePercent,40);
 assert.equal(capacityCommand.parse({...value,status:'PARTIAL'}).availablePercent,undefined);
 for(const availablePercent of [null,0,100,40.5,'40']) assert.equal(
  capacityCommand.safeParse({...value,status:'PARTIAL',availablePercent}).success,false
 );
 assert.equal(capacityCommand.safeParse({...value,status:'PARTIAL',availablePercent:0}).error.issues[0].path[0],
  'availablePercent');
 assert.equal(capacityCommand.safeParse({...value,availablePercent:40}).success,false);
 for (const extra of [{ locationSource: 'DEVICE_OBSCURED' }, { approximateLat: 9 }, { actorId: id }, { visibility: 'UNKNOWN' }]) assert.equal(capacityCommand.safeParse({ ...value, ...extra }).success, false);
});
test('native current capacity never presents historical Partial50 as a report',()=>{
 const vehicle={id},partial={vehicle_id:id,status:'PARTIAL',available_percent:50};
 const current=capacity=>projectMobileCapacity({vehicles:[vehicle],capacities:[capacity]},'driver','DRIVER').vehicles[0].current;
 assert.equal(current(partial).availablePercent,null);
 assert.equal(current(partial).availablePercentReportedAt,'');
 assert.equal(current({...partial,available_percent_reported_at:'2026-10-26T12:00:00Z'}).availablePercent,50);
 assert.equal(current({...partial,status:'EMPTY',available_percent_reported_at:null}).availablePercent,100);
});
test('truck regular editor data stays with the selected current-driver pair',()=>{
 const drivers=['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'];
 const second='00000000-0000-4000-8000-000000000004';
 const signal=(name,vehicle_id,driver_user_id)=>({id:name,vehicle_id,driver_user_id,geometry:'ROUTE',route_points:[]});
 const projected=projectMobileCapacity({vehicles:[{id,assigned_driver:{id:drivers[0],name:'First'}},{id:second,assigned_driver:{id:drivers[1],name:'Second'}}],preferredCoverage:[signal('legacy'),signal('first',id,drivers[0]),signal('stale',id,drivers[1]),signal('second',second,drivers[1])]},'owner','TRANSPORTER');
 assert.equal(projected.vehicles[0].driverId,drivers[0]);assert.deepEqual(projected.vehicles[0].regularServices.map(item=>item.id),['first']);
 assert.deepEqual(projected.vehicles[1].regularServices.map(item=>item.id),['second']);
});

test('private restricted Driver workspace projects only planned-leg schedule and reserved-space facts',()=>{
 const starts='2026-12-09T10:30:00.123456+03:00',ends='2026-12-09T14:30:00+03:00',spaceUpdatedAt='2026-12-07T10:01:00Z';
 const stops=[{place_ref:'origin',label:'Origin',lat:9,lng:38},{place_ref:'destination',label:'Destination',lat:8,lng:39}];
 const data={access:{can_manage_capacity:false},vehicles:[{id,assigned_driver:{id:'driver'}}],capacities:[{vehicle_id:id,status:'PARTIAL',planned_legs:[
  {route_id:'first',route_points:stops,starts,ends,reserved:25,inquiries:true,space_updated_at:spaceUpdatedAt,customer_id:'PRIVATE_CUSTOMER',cargo:'PRIVATE_CARGO',secret:'PRIVATE_SECRET'},
  {route_id:'legacy-second',route_points:stops,starts:ends,ends:'2026-12-10T14:30:00Z',reserved:100,inquiries:false},
 ],fleet_corridors:[{id:'preferred',route_points:stops,starts,ends,reserved:25,inquiries:true,space_updated_at:spaceUpdatedAt}]}]};
 const projected=projectMobileCapacity(data,'driver','DRIVER');assert.equal(projected.canPublish,false);
 const routes=projected.vehicles[0].current.mapRoutes;
 assert.deepEqual(routes[0],{id:'first',kind:'leg',geometry:'ROUTE',places:stops.map(mobileCatalogPlace),starts,ends,reserved:25,inquiries:true,spaceUpdatedAt});
 assert.equal(routes.length,2);assert.ok(!routes.some(route=>route.id==='legacy-second'));
 assert.deepEqual(routes[1],{id:'preferred',kind:'preferred',geometry:'ROUTE',places:stops.map(mobileCatalogPlace)});
 const serialized=JSON.stringify(projected);for(const secret of ['PRIVATE_','customer_id','cargo','space_updated_at'])assert.equal(serialized.includes(secret),false);
});

test('private planned-leg scalar projection rejects coercion, impossible dates and unknown metadata',()=>{
 const current=leg=>projectMobileCapacity({vehicles:[{id}],capacities:[{vehicle_id:id,planned_legs:[leg]}]},'driver','DRIVER').vehicles[0].current.mapRoutes[0];
 for(const value of [undefined,null,'','infinity','2026-02-30T10:00:00Z','2026-13-01T10:00:00Z','2026-12-07','2026-12-07T24:00:00Z','2026-12-07T12:00:60Z','2026-12-07T10:00:00+15:00','2026-12-07T10:00:00','0000-01-01T00:00:00Z',NaN,Infinity,{},[]]){
  const route=current({starts:value,ends:value,space_updated_at:value});assert.equal(route.starts,null,String(value));assert.equal(route.ends,null,String(value));assert.equal(route.spaceUpdatedAt,null,String(value));
 }
 for(const value of ['2024-02-29T10:00:00Z','2026-12-07T10:00:00.123456+03:00','2026-12-07T10:00:00-04:30']){
  const route=current({starts:value,ends:value,space_updated_at:value});assert.equal(route.starts,value);assert.equal(route.ends,value);assert.equal(route.spaceUpdatedAt,value);
 }
 for(const reserved of [undefined,null,'25',NaN,Infinity,-1,101,25.5,{},[]])assert.equal(current({reserved}).reserved,null);
 for(const reserved of [0,25,100])assert.equal(current({reserved}).reserved,reserved);
 for(const inquiries of [undefined,null,'true','false',1,{},[]])assert.equal(current({inquiries}).inquiries,false);
 assert.equal(current({inquiries:true}).inquiries,true);assert.equal(current({inquiries:false}).inquiries,false);
});

test('serialized additive private route metadata is accepted by the existing response reader without changing legacy geometry',async()=>{
 const responseSource=readFileSync('apps/mobile/src/api/response.ts','utf8').replaceAll('export ','');
 const {readApiResponse}=new Function(ts.transpile(responseSource)+';return {readApiResponse};')();
 const data=projectMobileCapacity({access:{can_manage_capacity:false},vehicles:[{id}],capacities:[{vehicle_id:id,planned_legs:[{route_id:'plan',starts:'2026-12-09T10:00:00Z',ends:'2026-12-09T14:00:00Z',reserved:25,inquiries:false,route_points:[{place_ref:'a',label:'A',lat:9,lng:38},{place_ref:'b',label:'B',lat:8,lng:39}]}]}]},'driver','DRIVER');
 const decoded=await readApiResponse(Response.json(data));
 assert.equal(decoded.canPublish,false);const route=decoded.vehicles[0].current.mapRoutes[0];
 assert.deepEqual({kind:route.kind,places:route.places},{kind:'leg',places:[mobileCatalogPlace({place_ref:'a',label:'A',lat:9,lng:38}),mobileCatalogPlace({place_ref:'b',label:'B',lat:8,lng:39})]});
 assert.equal(route.reserved,25);assert.equal(route.starts,'2026-12-09T10:00:00Z');
});

test('read-only planned-leg facts cannot be round-tripped into a location command',()=>{
 const command={action:'LOCATION',vehicleId:id,approximateLat:9,approximateLng:38,locationPrecisionKm:20};
 assert.equal(capacityCommand.safeParse(command).success,true);
 for(const field of [{starts:'2026-12-09T10:00:00Z'},{ends:'2026-12-09T14:00:00Z'},{reserved:25},{inquiries:true},{spaceUpdatedAt:'2026-12-07T10:00:00Z'},{mapRoutes:[{kind:'leg',reserved:25}]}])assert.equal(capacityCommand.safeParse({...command,...field}).success,false);
});

test('mobile capacity accepts a named work area, never a supplied device coordinate or duration outside a shift',()=>{
 const shift={action:'PUBLISH',vehicleId:id,status:'EMPTY',acceptedLoads:'BOTH',acceptsMultiPick:false,
  acceptsMultiDrop:true,currentRoutePlaces:[],availabilityGeometry:'RADIUS',capacityAreaCenterPlaceRef:'builtin:addis ababa',
  workRadiusKm:10,capacityAreaHours:2};
 assert.equal(capacityCommand.safeParse(shift).success,true);
 for(const patch of [{workRadiusKm:2},{workRadiusKm:-1},{capacityAreaHours:24},{capacityAreaHours:0},
   {approximateLat:9.1},{capacityAreaCenterLat:9.02},{capacityAreaUntil:'2027-06-15T04:00:00.000Z'}]){
  assert.equal(capacityCommand.safeParse({...shift,...patch}).success,false);
 }
 const until='2099-01-01T04:00:00.000Z';
 const current=projectMobileCapacity({vehicles:[{id}],capacities:[{vehicle_id:id,status:'EMPTY',
  availability_geometry:'RADIUS',capacity_area_center_place_ref:'builtin:addis ababa',capacity_area_center_label:'Addis Ababa',
  capacity_area_center_lat:9.03,capacity_area_center_lng:38.74,capacity_area_until:until,work_radius_km:10}]},id,'TRANSPORTER').vehicles[0].current;
 assert.equal(current.capacityAreaUntil,until);assert.equal(current.workRadiusKm,10);
 assert.deepEqual(current.areaCenter.coordinate,[38.74,9.03]);assert.deepEqual(current.route,[]);
});

test('native vehicle detail receives optional operational signals only from a live available report',()=>{
 const end=new Date(Date.now()+60000).toISOString();
 const read=extra=>projectMobileCapacity({vehicles:[{id}],capacities:[{
   id:'report',vehicle_id:id,status:'EMPTY',pickup_slots:0,depot_stage:'TO_DEPOT',operations_until:end,...extra},
 ]},id,'DRIVER').vehicles[0].current;
 assert.equal(read({}).pickupSlots,0);
 assert.equal(read({}).depotStage,'TO_DEPOT');
 assert.equal(read({}).operationsUntil,end);
 for (const extra of [{status:'FULL'},{operations_until:null},{operations_until:'2020-01-01T01:00:00Z'},{matched_preferred:true}]){
   assert.equal(Object.hasOwn(read(extra),'operationsUntil'),false);
 }
});
