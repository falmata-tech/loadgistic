import test from 'node:test';
import assert from 'node:assert/strict';
import {VEHICLE_CONFIGURATIONS,vehicleConfigurationImage} from '../../../src/lib/vehicle-configurations.ts';
import {discoveryParams,filterCount,changeSpace,changeAvailability,parseDiscovery,peopleSearchFilters,profileTruckFilters,initialCapacityIdentity,initialPrivateCapacityFilters} from '../src/api/discovery.ts';
import { parseCapacityPage,loadCapacity,loadSharedCapacity } from '../src/api/public-capacity.ts';
import {loadAccountCapacity,loadBusinessCapacity} from '../src/api/business-workspaces.ts';
import { markerLocation,project,signalPaths,separateMarkers } from '../src/map/capacity-geometry.ts';
const raw={id:'truck1',status:'EMPTY',assigned_driver_first_name:'Driver',location_lat:null,location_lng:null,availability_geometry:'ROUTE',current_route_points:[{lat:9,lng:38,label:'A'},{lat:10,lng:39,label:'B'}],recurring_corridors:[{geometry:'ROUTE',route_points:[{lat:8,lng:39,label:'C'},{lat:10,lng:39,label:'B'},{lat:9,lng:38,label:'A'}]}]};
const parse=row=>parseCapacityPage({items:[row],hasMore:false}).items[0];
test('courier vehicles keep the same pictures and filter keys from Discovery to Dispatch',async()=>{
 const catalog=parseDiscovery({configurations:VEHICLE_CONFIGURATIONS,items:[],total:0,page:1,hasMore:false}).configurations;
 const couriers=catalog.filter(item=>item.name.startsWith('Courier '));
 assert.deepEqual(couriers,[
  {name:'Courier motorcycle',image:'/vehicle-configurations/courier-motorcycle.jpg'},
  {name:'Courier car',image:'/vehicle-configurations/courier-car.jpg'},
 ]);
 for(const {name,image} of couriers)assert.equal(vehicleConfigurationImage(name),image);
 const filters={vehicleCategory:couriers.map(item=>item.name).join(',')};
 const expected='Courier car,Courier motorcycle';
 assert.equal(discoveryParams('',filters).get('vehicleCategory'),expected);
 await loadSharedCapacity('',new AbortController().signal,()=>{},async path=>{
  assert.equal(new URL(path,'https://loadgistic.com').searchParams.get('vehicleCategory'),expected);
  return {items:[],hasMore:false,nextCursor:null};
 },filters);
});
test('location source is one canonical multi-filter group on public and private maps',async()=>{
 const filters={locationSource:'MOBILE,GPS,MOBILE',vehicleCategory:'Pickup truck,Cargo van'};
 const urls=[];const response=async url=>{urls.push(String(url));return Response.json({items:[],hasMore:false,nextCursor:null});};
 await loadCapacity('https://loadgistic.com','',new AbortController().signal,()=>{},response,filters);
 await loadSharedCapacity('',new AbortController().signal,()=>{},async path=>{urls.push('https://loadgistic.com'+path);return {items:[],hasMore:false,nextCursor:null};},filters);
 assert.equal(urls.length,2);for(const url of urls){const params=new URL(url).searchParams;assert.equal(params.get('locationSource'),'GPS,MOBILE');assert.equal(params.get('vehicleCategory'),'Cargo van,Pickup truck');assert.equal(params.getAll('locationSource').length,1);}
 assert.equal(filterCount({locationSource:'GPS,MANUAL,MOBILE'}),1);
 assert.equal(discoveryParams('',{locationSource:''}).has('locationSource'),false);
 assert.equal(discoveryParams('Provider',{locationSource:'GPS'},1).get('exampleLocations'),'1');
 assert.equal(peopleSearchFilters({...filters,provider:'selected',truck:'selected-truck'}).locationSource,filters.locationSource);
 for(const invalid of ['GPS_DEVICE','GPS,OTHER','GPS,',Array(34).fill('MOBILE').join(',')])assert.throws(()=>discoveryParams('',{locationSource:invalid}),/INVALID_CAPACITY_FILTER/);
 assert.equal(filters.locationSource,'MOBILE,GPS,MOBILE','Encoding never mutates the draft');
});
test('reported free-space threshold reaches public and private Capacity queries',async()=>{
 const filters={status:'PARTIAL',minAvailablePercent:'50'};
 const urls=[],signal=new AbortController().signal,page={items:[],hasMore:false,nextCursor:null};
 await loadCapacity('https://loadgistic.com','',signal,()=>{},async url=>{urls.push(String(url));return Response.json(page);},filters);
 await loadSharedCapacity('',signal,()=>{},async path=>{urls.push(path);return page;},filters);
 await loadAccountCapacity(signal,()=>{},async path=>{urls.push(path);return page;},filters);
 await loadBusinessCapacity('synthetic-workspace',signal,()=>{},async path=>{urls.push(path);return page;},filters);
 assert.equal(urls.length,4);
 for(const url of urls){const params=new URL(url,'https://loadgistic.com').searchParams;assert.equal(params.get('minAvailablePercent'),'50');assert.equal(params.get('status'),'PARTIAL');}
 assert.equal(filterCount(filters),2);
 assert.equal(discoveryParams('',{minAvailablePercent:''}).has('minAvailablePercent'),false);
});
test('cargo photos are filterable only inside a shared business workspace',async()=>{
 const filters={photoPresent:'true',photoMaxAgeHours:'24'};
 const urls=[],signal=new AbortController().signal,page={items:[],hasMore:false,nextCursor:null};
 await loadCapacity('https://loadgistic.com','',signal,()=>{},async url=>{urls.push(String(url));return Response.json(page);},filters);
 await loadSharedCapacity('',signal,()=>{},async path=>{urls.push(path);return page;},filters);
 await loadAccountCapacity(signal,()=>{},async path=>{urls.push(path);return page;},filters);
 await loadBusinessCapacity('synthetic-workspace',signal,()=>{},async path=>{urls.push(path);return page;},filters);
 assert.equal(urls.length,4);
 for(const url of urls.slice(0,3)){const params=new URL(url,'https://loadgistic.com').searchParams;assert.equal(params.has('photoPresent'),false);assert.equal(params.has('photoMaxAgeHours'),false);}
 const privateParams=new URL(urls[3],'https://loadgistic.com').searchParams;
 assert.equal(privateParams.get('photoPresent'),'true');assert.equal(privateParams.get('photoMaxAgeHours'),'24');
 assert.equal(filterCount(filters),1);
});
test('native truck filters encode identically across public/private map pagination',async()=>{
 const filters={vehicleCategory:'Tractor + Dry Van Trailer',truckCityPlaceRef:'city',truckCityLabel:'Private local display label',truckLocationRadiusKm:'50',ownerDocs:'IDENTITY,BUSINESS_LICENSE'};
 const urls=[];await loadCapacity('https://loadgistic.com','A&B',new AbortController().signal,()=>{},async url=>{urls.push(url);return Response.json({items:[],hasMore:false});},filters);
 await loadSharedCapacity('A&B',new AbortController().signal,()=>{},async path=>{urls.push('https://loadgistic.com'+path);return {items:[],hasMore:false};},filters);
 const publicUrl=new URL(urls[0]),legacyUrl=new URL(urls[1]);
 assert.equal(publicUrl.searchParams.get('exampleLocations'),'1');publicUrl.searchParams.delete('exampleLocations');
 assert.equal(publicUrl.search,legacyUrl.search);assert.equal(new URL(urls[0]).searchParams.get('vehicleCategory'),filters.vehicleCategory);assert.equal(new URL(urls[0]).searchParams.has('truckCityLabel'),false);
 assert.equal(filterCount(filters),3);assert.equal(discoveryParams('',{}).toString(),'');
});
test('area place and radius reach public, shared, account and business maps without serializing display text',async()=>{
 const filters={currentAreaPlaceRef:'ethiopia-adama',currentAreaLabel:'Private display text',currentAreaRadiusKm:'50',status:'PARTIAL'};
 const paths=[],signal=new AbortController().signal,page={items:[],hasMore:false,nextCursor:null};
 await loadCapacity('https://loadgistic.com','',signal,()=>{},async url=>{paths.push(String(url));return Response.json(page);},filters);
 await loadSharedCapacity('',signal,()=>{},async path=>{paths.push(path);return page;},filters);
 await loadAccountCapacity(signal,()=>{},async path=>{paths.push(path);return page;},filters);
 await loadBusinessCapacity('synthetic-workspace',signal,()=>{},async path=>{paths.push(path);return page;},filters);
 assert.equal(paths.length,4);
 for(const path of paths){const query=new URL(path,'https://loadgistic.com').searchParams;
  assert.equal(query.get('currentAreaPlaceRef'),'ethiopia-adama');assert.equal(query.get('currentAreaRadiusKm'),'50');
  assert.equal(query.getAll('currentAreaPlaceRef').length,1);assert.equal(query.has('currentAreaLabel'),false);
  assert.equal(query.get('status'),'PARTIAL');
 }
 assert.equal(filterCount(filters),2);
 assert.equal(discoveryParams('',{}).has('currentAreaPlaceRef'),false);
});

test('a preferred Dispatch result places its marker on the matched corridor without showing the current trip',()=>{
 const shielded={...raw,matched_preferred:true,current_signal_geometry_visible:false,location_lat:9.4,location_lng:39.1,location_source:'GPS',planned_legs:[{route_id:'private',route_points:raw.current_route_points}]};
 const vehicle=parseCapacityPage({items:[shielded],hasMore:false},true).items[0];
 assert.equal(vehicle.matchedPreferred,true);
 assert.equal(vehicle.currentVisible,false);
 assert.equal(vehicle.latitude,null);
 assert.equal(vehicle.longitude,null);
 assert.deepEqual(vehicle.currentPoints,[]);
 assert.deepEqual(vehicle.plannedLegs,[]);
 const marker=markerLocation(vehicle);assert.ok(marker);
 assert.notDeepEqual(marker,[39.1,9.4]);
 assert.ok(signalPaths(vehicle,9).every(path=>path.kind==='regular'));
});
test('mutually exclusive load filters cannot accidentally hide all trucks',()=>{
 assert.equal(changeSpace({status:'PARTIAL'},'FTL').status,'');assert.equal(changeAvailability({loadType:'FTL'},'PARTIAL').loadType,'');assert.equal(changeSpace({status:'EMPTY'},'PTL').status,'EMPTY');
});
test('multi-options are canonical and identical for public/private map and people queries',async()=>{
 const filters={vehicleCategory:'Pickup truck,Cargo van,Pickup truck',status:'PARTIAL,EMPTY',loadType:'PTL,FTL',stopOption:'MULTI_PICK,MULTI_DROP',freshness:'UPDATE_NEEDED,FRESH',truckDocs:'VEHICLE_OWNERSHIP,VEHICLE_AUTHORIZATION',originPlaceRef:'city'};
 const urls=[];
 await loadCapacity('https://loadgistic.com','',new AbortController().signal,()=>{},async url=>{urls.push(url);return Response.json({items:[],hasMore:false});},filters);
 await loadSharedCapacity('',new AbortController().signal,()=>{},async path=>{urls.push('https://loadgistic.com'+path);return{items:[],hasMore:false};},filters);
 const publicParams=new URL(urls[0]).searchParams,privateParams=new URL(urls[1]).searchParams;
 assert.equal(publicParams.get('exampleLocations'),'1');publicParams.delete('exampleLocations');
 assert.equal(publicParams.toString(),privateParams.toString());
 assert.equal(publicParams.get('vehicleCategory'),'Cargo van,Pickup truck');assert.equal(publicParams.get('status'),'EMPTY,PARTIAL');
 assert.equal(publicParams.get('loadType'),'FTL,PTL');assert.equal(publicParams.get('stopOption'),'MULTI_DROP,MULTI_PICK');
 assert.equal(publicParams.get('truckDocs'),filters.truckDocs,'document requirements retain every selected type');
 assert.equal(publicParams.getAll('vehicleCategory').length,1);
 assert.equal(discoveryParams('public profile',peopleSearchFilters(filters)).get('vehicleCategory'),publicParams.get('vehicleCategory'));
 assert.equal(filterCount(filters),7);assert.equal(filters.vehicleCategory,'Pickup truck,Cargo van,Pickup truck');
});
test('valid alternative load/occupancy combinations survive changes while invalid values fail closed',()=>{
 assert.equal(changeSpace({status:'EMPTY,PARTIAL'},'FTL').status,'EMPTY,PARTIAL');
 assert.equal(changeAvailability({loadType:'FTL,PTL'},'PARTIAL').loadType,'FTL,PTL');
 assert.equal(changeSpace({status:'PARTIAL'},'FTL,PTL').status,'PARTIAL');
 for(const [key,value]of [['status','EMPTY,OFF_DUTY'],['loadType','FTL,INVALID'],['vehicleCategory','Cargo van,Unknown truck'],['stopOption','MULTI_PICK,'],['freshness','FRESH,'.repeat(33)]])assert.throws(()=>discoveryParams('',{[key]:value}),/INVALID_CAPACITY_FILTER/);
 assert.equal(discoveryParams('',{}).toString(),'');
});
test('people search drops map identity without changing detailed truck filters',()=>{
 const filters={provider:'selected-company',truck:'selected-truck',status:'EMPTY',ownerDocs:'IDENTITY',originPlaceRef:'city'};
 const before=JSON.stringify(filters),people=peopleSearchFilters(filters);
 assert.deepEqual(people,{status:'EMPTY',ownerDocs:'IDENTITY',originPlaceRef:'city'});
 assert.equal(discoveryParams('office city',people).get('q'),'office city');
 assert.equal(discoveryParams('office city',people).has('provider'),false);
 assert.equal(JSON.stringify(filters),before);
});
test('explicit profile-to-map selection combines identity with existing truck filters',()=>{
 const filters={status:'PARTIAL',loadType:'PTL',truckDocs:'VEHICLE_OWNERSHIP',provider:'old',truck:'old-truck'};
 const provider=profileTruckFilters(filters,{kind:'COMPANY',handle:'new-company',capacityId:''});
 assert.deepEqual(provider,{...filters,provider:'new-company',truck:''});
 const another=profileTruckFilters(filters,{handle:'another-provider'});
 assert.deepEqual(another,{...filters,provider:'another-provider',truck:''});
 assert.equal(filters.provider,'old');
});
test('capacity deep links apply only bounded explicit identity and keep text as a draft',()=>{
 const truck='00000000-0000-4000-8000-000000000123';
 assert.deepEqual(initialCapacityIdentity({provider:'published-company',truck,q:'Unsubmitted text',digest:'private'}),{provider:'published-company',truck});
 for(const input of [{provider:'has spaces',truck:'private plate'},{provider:['a','b'],truck:['one']},{provider:'x'.repeat(65),truck:'not-uuid'}])assert.deepEqual(initialCapacityIdentity(input),{provider:'',truck:''});
});
test('capacity geometry excludes invalid coordinates, regular-only fake locations and hidden current signals',()=>{
 const truck=parse(raw);assert.deepEqual(markerLocation(truck),[38.5,9.5]);
 const hidden=parse({...raw,current_signal_geometry_visible:false});assert.equal(markerLocation(hidden),null);assert.equal(signalPaths(hidden,12).some(p=>p.kind==='current'),false);
 const bad=parse({...raw,current_route_points:[{lat:91,lng:1},{lat:null,lng:0},{lat:9,lng:38}]});assert.equal(markerLocation(bad),null);assert.equal(signalPaths(bad,12).some(p=>p.kind==='current'),false);
 assert.throws(()=>parseCapacityPage({items:[],hasMore:false,filterError:'Invalid city'}));
});
test('partially shared reversed route leg has separated lanes without mutating real coordinates',()=>{
 const truck=parse(raw),before=JSON.stringify(truck),paths=signalPaths(truck,12);
 const current=paths.find(p=>p.kind==='current'),regular=paths.find(p=>p.kind==='regular');
 const a=project(current.points[0],12),b=project(current.points.at(-1),12),c=project(regular.points.at(-1),12);
 const distance=Math.abs((b.y-a.y)*c.x-(b.x-a.x)*c.y+b.x*a.y-b.y*a.x)/Math.hypot(b.y-a.y,b.x-a.x);
 assert.ok(distance>=11.9,`shared leg separation ${distance}`);assert.equal(JSON.stringify(truck),before);
});
test('invalid middle points cannot fabricate a shortcut route or reshaped service boundary',()=>{
 const broken=[{lat:9,lng:38},{lat:NaN,lng:39},{lat:10,lng:40},{lat:11,lng:39}];
 for(const geometry of ['ROUTE','RADIUS']){
  const truck=parse({...raw,availability_geometry:geometry,current_route_points:broken,capacity_area_boundary:broken,recurring_corridors:[{geometry,route_points:broken,area_boundary:broken}]});
  assert.equal(markerLocation(truck),null);assert.deepEqual(signalPaths(truck,12),[]);
 }
});
test('legacy Planned area stays hidden while Preferred area remains closed',()=>{
 const ring=[{lat:9,lng:38},{lat:9,lng:39},{lat:10,lng:39},{lat:10,lng:38}],truck=parse({...raw,
  availability_geometry:'RADIUS',capacity_area_boundary:ring,recurring_corridors:[{geometry:'RADIUS',area_boundary:ring}]});
 const paths=signalPaths(truck,12);
 assert.equal(paths.find(path=>path.kind==='current'),undefined);
 const preferred=paths.find(path=>path.kind==='regular').points;
 assert.deepEqual(preferred[0],preferred.at(-1));
});
test('world zoom cannot move route lanes into another country or alter reported geometry',()=>{
 const distanceToPath=(point,path)=>Math.min(...path.slice(1).map((b,i)=>{
  const a=path[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/len)):0;
  return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy);
 }));
 for(const latitude of [-80,0,9,80])for(const geometry of ['ROUTE','RADIUS']){
  const points=[{lat:latitude,lng:38},{lat:latitude+.1,lng:39},{lat:latitude+.4,lng:38.4}],truck=parse({...raw,
   availability_geometry:geometry,current_route_points:points,capacity_area_boundary:points,
   recurring_corridors:[{geometry,route_points:points.toReversed(),area_boundary:points.toReversed()}]});
  const before=JSON.stringify(truck);
  for(const zoom of [0,1,3,5,8,12])for(const path of signalPaths(truck,zoom).filter(p=>p.kind!=='location')){
   const real=(path.kind==='current'?truck.currentPoints:truck.regular[0].points).map(p=>project([p.longitude,p.latitude],12));
   if(geometry==='RADIUS')real.push(real[0]);
   for(const point of path.points){const meters=distanceToPath(project(point,12),real)*40075016.6856/(512*2**12);
    assert.ok(meters<=1000,`${path.kind} ${geometry} zoom ${zoom}: ${Math.round(meters)} metres from source`);}
   if(geometry==='RADIUS')assert.deepEqual(path.points[0],path.points.at(-1));
  }
  assert.equal(JSON.stringify(truck),before);
 }
});
test('all coincident truck markers receive stable individually reachable display positions',()=>{
 const points=Array.from({length:9},(_,i)=>({id:String(i),coordinate:[38,9]}));const offsets=separateMarkers(points,20);assert.deepEqual(offsets,separateMarkers(points.toReversed(),20));
 const values=Object.values(offsets);assert.equal(values.length,9);for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++)assert.ok(Math.hypot(values[i][0]-values[j][0],values[i][1]-values[j][1])>=54);
});
test('profile parsing excludes extra contacts and rejects unconnected truck result shells',()=>{
 const result=parseDiscovery({items:[{key:'a',kind:'COMPANY',title:'Company',description:'',handle:'public',city:'Adama',capacityId:'',matchingTrucks:2,privateEmail:'hidden'}],total:1,page:1,hasMore:false,configurations:[]});assert.equal('privateEmail' in result.items[0],false);
 assert.equal('example' in result.items[0],false);
 for(const example of [true,false]){
  const items=[{...result.items[0],example}];
  assert.equal(parseDiscovery({...result,items}).items[0].example,example);
 }
 assert.throws(()=>parseDiscovery({...result,items:[{...result.items[0],example:'false'}]}));
 assert.throws(()=>parseDiscovery({items:[{kind:'TRUCK'}],total:1,page:1,hasMore:false,configurations:[]}));
 assert.throws(()=>parseDiscovery({items:[{key:'employee',kind:'COMPANY_DRIVER',title:'Employee',description:'',handle:'provider',city:'',capacityId:'private-pair',matchingTrucks:1}],total:1,page:1,hasMore:false,configurations:[]}));
});


test('opening a private map link preserves the same route, estimate, permissions and date predicates on each page',async()=>{
 const raw={view:'private',routeScope:'PLANNED',status:'FULL,PARTIAL',minAvailablePercent:'25',departAfter:'2026-12-05T09:30',arriveBy:'2026-12-06T19:00',ownerDocs:'BUSINESS_LICENSE',driverDocs:'DRIVER_IDENTITY',truckDocs:'VEHICLE_OPERATING_LICENSE',origin:'Saved city',destination:'Another city',destinationPlaceRef:'destination-ref',directionMode:'DIRECT',vehicleCategory:'Cargo van',locationSource:'GPS',stopOption:'MULTI_PICK',freshness:'FRESH',photoPresent:'true',photoMaxAgeHours:'24',loadType:'FTL',actorId:'unrelated'};
 const values=initialPrivateCapacityFilters(raw,true);
 const reads=[];
 await loadBusinessCapacity('synthetic-workspace',new AbortController().signal,()=>{},async path=>{
  reads.push(new URL(path,'http://localhost'));
  return {items:[],hasMore:reads.length===1,nextCursor:reads.length===1?'next':null};
 },values);
 assert.equal(reads.length,2);
 for(const [index,{pathname,searchParams:p}]of reads.entries()){
  assert.equal(pathname,'/api/business-workspaces/synthetic-workspace/capacity');
  for(const field of ['routeScope','minAvailablePercent','ownerDocs','driverDocs','truckDocs','directionMode','vehicleCategory','locationSource','stopOption','freshness','origin','destinationPlaceRef'])assert.equal(p.get(field),raw[field],field);
  assert.equal(p.get('departAfter'),'2026-12-05T06:30:00.000Z');assert.equal(p.get('arriveBy'),'2026-12-06T16:00:00.000Z');assert.equal(p.get('status'),'FULL,PARTIAL');
  assert.equal(p.get('cursor'),index?'next':null);for(const key of ['loadType','actorId','destination','view','photoPresent','photoMaxAgeHours'])assert.equal(p.has(key),false);
 }
 const preview=initialPrivateCapacityFilters(raw,false);assert.equal(preview.photoPresent,undefined);assert.equal(preview.photoMaxAgeHours,undefined);
 const current=initialPrivateCapacityFilters({...raw,routeScope:'CURRENT'},true);
 assert.equal(current.photoPresent,'true');assert.equal(current.photoMaxAgeHours,'24');
 const numbered=initialPrivateCapacityFilters({vehicle:'lg-trk-f0102',origin:'Origin',destination:'Destination',destinationPlaceRef:'dest'},true);
 assert.equal(discoveryParams('',numbered).get('vehicle'),'LG-VEH-F0102');assert.equal(filterCount(numbered),3);
 assert.equal(peopleSearchFilters(numbered).vehicle,undefined);assert.equal(profileTruckFilters(numbered,{handle:'selected'}).vehicle,undefined);
 assert.throws(()=>initialPrivateCapacityFilters({vehicle:'invalid'},true));
 const clear=initialPrivateCapacityFilters({},true);assert.equal(filterCount(clear),0);
 for(const query of [{status:['PARTIAL','FULL']},{routeScope:'CURRENTLY'},{minAvailablePercent:'101'},{nearLat:'92',nearLng:'0'},{nearLng:'0'},{arriveBy:'2026-03-01T12:00',departAfter:'2026-03-02T00:00'},{provider:['two','providers']},{photoMaxAgeHours:'30'}])assert.throws(()=>initialPrivateCapacityFilters(query,true));
});

test('a dispatch group applies on every team capacity page and never escapes to another map or provider',async()=>{
 const dispatchGroup='d1111100-0000-4000-8000-000000000011',filters={dispatchGroup,dispatchGroupName:'Local run',providers:'fleet-a'};
 const calls=[],signal=new AbortController().signal;
 await loadBusinessCapacity('team',signal,()=>{},async path=>{
  calls.push(new URL(path,'https://local.test'));
  return {items:[],hasMore:calls.length===1,nextCursor:calls.length===1?'next':null};
 },filters);
 assert.equal(calls.length,2);
 for(const url of calls){
  assert.equal(url.searchParams.get('dispatchGroup'),dispatchGroup);
  assert.equal(url.searchParams.has('dispatchGroupName'),false);
  assert.equal(url.searchParams.get('providers'),'fleet-a');
 }
 assert.equal(filterCount(filters),2);
 const check=path=>{assert.ok(!path.includes('dispatchGroup'));return {items:[],hasMore:false,nextCursor:null};};
 await loadAccountCapacity(signal,()=>{},async path=>check(path),filters);
 await loadCapacity('https://local.test','',signal,()=>{},async path=>Response.json(check(String(path))),filters);
 await loadSharedCapacity('',signal,()=>{},async path=>check(path),filters);
 assert.equal(profileTruckFilters(filters,{handle:'fleet-b'}).dispatchGroup,undefined);
 const workspace='d1111100-0000-4000-8000-000000000012';
 assert.equal(initialPrivateCapacityFilters({dispatchGroup,workspace},true).dispatchGroup,dispatchGroup);
 assert.throws(()=>initialPrivateCapacityFilters({dispatchGroup},true));
 assert.throws(()=>initialPrivateCapacityFilters({dispatchGroup,workspace},false));
 await assert.rejects(loadBusinessCapacity('team',signal,()=>{},async()=>assert.fail('invalid group did not fail closed'),{dispatchGroup:'not-a-uuid'}));
});
