import test from 'node:test';
import assert from 'node:assert/strict';
import {markerLocation,locationRing,signalPaths} from '../src/map/capacity-geometry.ts';
import {parseCapacityPage} from '../src/api/public-capacity.ts';
test('hidden current geometry cannot produce a location bubble, truck coordinate or ring',()=>{
 const item=parseCapacityPage({items:[{id:'private-only',status:'EMPTY',assigned_driver_first_name:'Driver',current_signal_geometry_visible:false,location_lat:9,location_lng:38,location_precision_km:20,recurring_corridors:[{geometry:'ROUTE',route_points:[{lat:9,lng:38,label:'A'},{lat:10,lng:39,label:'B'}]}]}],hasMore:false}).items[0];
 assert.equal(markerLocation(item),null);assert.deepEqual(locationRing(item),[]);assert.deepEqual(signalPaths(item,8).map(p=>p.kind),['regular']);
});

test('one plan keeps its direction and optional dates and rejects ambiguous extra plans',()=>{
 const a={lat:9,lng:38,label:'A'},b={lat:10,lng:39,label:'B'},c={lat:10.5,lng:41,label:'C'};
 const raw={id:'private',status:'PARTIAL',assigned_driver_first_name:'Driver',availability_geometry:'ROUTE',current_route_points:[a,b],
  planned_legs:[{route_points:[b,a],starts:null,ends:null,inquiries:true},{route_points:[c,b],starts:'2027-01-01T08:00:00Z',ends:'2027-01-02T09:00:00Z',inquiries:false}]};
 const read=row=>parseCapacityPage({items:[row],hasMore:false},true).items[0];
 assert.deepEqual(parseCapacityPage({items:[raw],hasMore:false}).items[0].plannedLegs,[]);
 assert.deepEqual(read(raw).plannedLegs,[]);
 const item=read({...raw,planned_legs:[raw.planned_legs[0]]}),paths=signalPaths(item,12);
 const scheduled=read({...raw,planned_legs:[raw.planned_legs[1]]});
 assert.ok(scheduled.plannedLegs[0].starts);
 assert.deepEqual(paths.map(p=>p.kind),['current','leg']);
 assert.deepEqual(item.plannedLegs.map(l=>l.points.map(p=>p.label)),[['B','A']]);
 assert.deepEqual([item,scheduled].map(i=>i.plannedLegs[0].inquiries),[true,false]);
 assert.notDeepEqual(paths[0].points,[...paths[1].points].reverse());
 assert.deepEqual(signalPaths(read({...raw,current_signal_geometry_visible:false}),12),[]);
});

test('a planned-route match preserves the current Full marker and independent reserved estimates',async()=>{
 const {plannedSpaceSummary,availableSpacePercent,routeReportTime}=await import('../../../src/lib/capacity-space-estimate.js');
 const a={lat:9,lng:38,label:'A'},b={lat:10,lng:39,label:'B'};
 const ids=Array.from({length:4},(_,i)=>'aa000000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
 const stamp='2026-12-02T13:45:00.123456+00:00';
 const raw={id:'private',status:'FULL',assigned_driver_first_name:'Driver',availability_geometry:'ROUTE',current_route_id:ids[0],current_route_points:[a,b],
  matched_routes:[ids[2],'current','unrecognized',null],planned_legs:[0,100,null].map((reserved,i)=>({route_id:ids[i+1],route_points:[b,a],reserved,space_updated_at:reserved===null?null:stamp}))};
 for(const [i,leg] of raw.planned_legs.entries()){
 const one={...raw,planned_legs:[leg],matched_routes:[ids[i+1],'current','unrecognized',null]};
 const page={items:[one],hasMore:false};
 assert.deepEqual(parseCapacityPage(page).items,[]);
 const [preview]=parseCapacityPage({items:[{...one,account_is_demo:true,example_itinerary:true}],hasMore:false}).items;
 assert.equal(preview.status,'FULL');assert.deepEqual(preview.plannedLegs.map(leg=>leg.reserved),[leg.reserved]);
 assert.deepEqual(preview.matchedRoutes,[ids[i+1],'current']);
 const [truck]=parseCapacityPage(page,true).items;
 assert.equal(truck.currentRouteId,ids[0]);assert.deepEqual(truck.matchedRoutes,[ids[i+1],'current']);
 assert.equal(availableSpacePercent(truck.status,truck.availablePercent,truck.availablePercentReportedAt),0);
 assert.deepEqual(truck.plannedLegs.map(leg=>[leg.routeId,leg.reserved,leg.spaceUpdatedAt]),[[ids[i+1],leg.reserved,leg.space_updated_at||'']]);
 }
 const describe=(message,values={})=>message.replace(/\{(\w+)\}/g,(_,key)=>values[key]);
 assert.deepEqual([0,35,100,null,undefined,101,-1,'0'].map(reserved=>plannedSpaceSummary(reserved,describe)),[
  'Estimated space available: 100%','Estimated space available: 65%','Estimated space available: 0%',...Array(5).fill('Future space estimate not reported')]);
 assert.ok(routeReportTime(stamp,'en'));assert.equal(routeReportTime(null,'en'),'');
 const [hidden]=parseCapacityPage({hasMore:false,items:[{...raw,current_signal_geometry_visible:false}]},true).items;
 assert.deepEqual([hidden.currentRouteId,hidden.matchedRoutes,hidden.plannedLegs],['',[],[]]);
});
