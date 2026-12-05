import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityGeographicMatch as match} from '../src/lib/capacity-geographic-match.js';
import {serviceAreaContainsPoint} from '../src/lib/route-matching.js';

const place=(lat,lng)=>({center_lat:lat,center_lng:lng,place_label:'Selected place'});
const a=place(9,38),b=place(9.1,38.1),far=place(14,43);
const route=[{lat:9,lng:38},{lat:9.1,lng:38.1}];
const area=[{lat:8.95,lng:37.95},{lat:9.15,lng:37.95},{lat:9.15,lng:38.15},{lat:8.95,lng:38.15}];
const truck={status:'PARTIAL',availability_geometry:'ROUTE',current_route_points:route,recurring_corridors:[]};
const filters={originRadiusKm:5,destinationRadiusKm:5,currentAreaRadiusKm:5,nearLat:'',nearLng:''};

test('published preferred areas include their boundary without filling a concave gap or assuming proximity',()=>{
 const boundary=[[0,0],[0,2],[2,2],[1,1],[2,0]].map(([lat,lng])=>({lat,lng}));
 assert.equal(serviceAreaContainsPoint({lat:0.5,lng:1},boundary),true);
 assert.equal(serviceAreaContainsPoint({lat:1.5,lng:1.5},boundary),true);
 assert.equal(serviceAreaContainsPoint({lat:1.5,lng:1},boundary),false);
 assert.equal(serviceAreaContainsPoint({lat:-0.001,lng:1},boundary),false);
 assert.equal(serviceAreaContainsPoint({lat:0,lng:0},[...boundary,boundary[0]]),true);
 assert.equal(serviceAreaContainsPoint({lat:0,lng:0},[boundary[0],boundary[2],boundary[1],boundary[4]]),false);
});

test('match reasons distinguish current trips, planned trips and Preferred coverage without substituting a reported point',()=>{
 const current=match(truck,filters,a,b);
 assert.equal(current.matched,true);assert.match(current.label,/^Current route aligns/);assert.deepEqual(current.sources,['Current route']);
 const upcoming={...truck,planned_legs:[{route_id:'upcoming',route_points:route,reserved:40}],matched_routes:['upcoming']};
 const planned=match(upcoming,{...filters,routeScope:'PLANNED',minAvailablePercent:60},a,b);
 assert.equal(planned.matched,true);assert.match(planned.label,/^Planned route aligns/);assert.deepEqual(planned.sources,['Planned route']);
 assert.equal(match(upcoming,{...filters,routeScope:'PLANNED',minAvailablePercent:61},a,b).matched,false);
 const preferred=match({...truck,current_route_points:[],recurring_corridors:[{geometry:'ROUTE',route_points:route}]},filters,a,b);
 assert.deepEqual(preferred,{matched:false,label:null});
 const plannedArea=match({status:'PARTIAL',availability_geometry:'RADIUS',capacity_area_boundary:area},filters,a,b);
 assert.deepEqual(plannedArea,{matched:false,label:null});
 const preferredArea=match({status:'PARTIAL',recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]},filters,a,b);
 assert.deepEqual(preferredArea,{matched:false,label:null});
 assert.deepEqual(match({...truck,current_route_points:[],location_lat:a.center_lat,location_lng:a.center_lng},filters,a,b),{matched:false,label:null});
});

test('Preferred evidence is explicit and may not be inferred from an ordinary private or public result',()=>{
 const areaQuery={...filters,routeScope:'PREFERRED',geometry:'RADIUS'};
 const routeQuery={...filters,routeScope:'PREFERRED',geometry:'ROUTE'};
 const scope={matched_preferred:true,current_signal_geometry_visible:false,recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]};
 assert.deepEqual(match({...scope,matched_preferred:undefined},areaQuery),{matched:false,label:null});
 assert.deepEqual(match(scope,areaQuery),{matched:true,label:null,sources:['Preferred area']});
 assert.deepEqual(match({...scope,recurring_corridors:[{geometry:'ROUTE',route_points:route}]},routeQuery),{matched:true,label:null,sources:['Preferred route']});
 assert.deepEqual(match({...scope,recurring_corridors:[]},areaQuery),{matched:false,label:null});
});

test('private query cannot degrade a failed pair to one matching endpoint or blank proximity',()=>{
  for(const endpoints of [[a,far],[far,b],[far,far]])assert.deepEqual(match(truck,filters,...endpoints),{matched:false,label:null});
  assert.equal(match(truck,filters,a,b).matched,true);
  assert.equal(match(truck,filters,a).matched,true);
  assert.equal(match(truck,filters,null,b).matched,true);
  assert.deepEqual(match(truck,filters),{matched:true,label:null});
});

test('shipment endpoints and independent area filter are conjunctive',()=>{
  const empty={...truck,status:'EMPTY',recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]};
  assert.equal(match(empty,filters,a,b,a).matched,true);
  assert.equal(match(empty,filters,a,b,far).matched,false);
  assert.equal(match(empty,filters,far,b,a).matched,false);
  assert.equal(match(truck,filters,a,b,a).matched,true);
  assert.equal(match(empty,{...filters,geometry:'ROUTE'},a,b,a).matched,true);
});

test('direction, every route segment, and Preferred area exclusion',()=>{
  assert.equal(match(truck,filters,b,a).matched,false);
  assert.equal(match(truck,{...filters,directionMode:'EITHER'},b,a).matched,true);
  const regular={...truck,current_route_points:[],recurring_corridors:[{geometry:'ROUTE',route_points:route}]};
  assert.equal(match(regular,filters,b,a).matched,false);
  const multi={...truck,current_route_points:[{lat:8,lng:37},...route,{lat:10,lng:39}]};
  assert.equal(match(multi,filters,a,b).matched,true);
  const areaTruck={status:'EMPTY',availability_geometry:'RADIUS',capacity_area_boundary:area};
  assert.equal(match(areaTruck,filters,a,b).matched,false);
  assert.equal(match({...areaTruck,status:'PARTIAL'},filters,a,b).matched,false);
  assert.equal(match({...truck,recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]},filters,a,b).matched,true);
  assert.equal(match({...truck,recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]},filters,a,far).matched,false);
});

test('Only Planned capacity qualifies without splitting two endpoints',()=>{
  const distantArea=[{lat:11.95,lng:40.95},{lat:12.15,lng:40.95},{lat:12.15,lng:41.15},{lat:11.95,lng:41.15}];
  const item={...truck,recurring_corridors:[{geometry:'RADIUS',area_boundary:distantArea}]};
  const nearPreferred=place(12,41);
  assert.equal(match(item,filters,a,b).matched,true);
  assert.equal(match(item,filters,nearPreferred,nearPreferred).matched,false);
  assert.equal(match(item,filters,a,nearPreferred).matched,false);
});

const areaQueryRoute=[{lat:9,lng:38},{lat:9,lng:39},{lat:10,lng:39}];
const distantArea=[{lat:11.95,lng:40.95},{lat:12.15,lng:40.95},{lat:12.15,lng:41.15},{lat:11.95,lng:41.15}];
const areaQueryItem=(status,source)=>source==='current'
  ? {status,availability_geometry:'ROUTE',current_signal_geometry_visible:true,current_route_points:areaQueryRoute,capacity_area_boundary:[],recurring_corridors:[]}
  : {status,availability_geometry:'RADIUS',current_signal_geometry_visible:true,current_route_points:[],capacity_area_boundary:distantArea,recurring_corridors:[{geometry:'ROUTE',route_points:areaQueryRoute}]};
const areaQueryPlaces=[
  ['endpoint',place(9,38)],
  ['near endpoint',place(8.97,37.98)],
  ['first segment interior',place(9,38.5)],
  ['later segment interior',place(9.5,39)],
  ['near segment',place(9.03,38.5)]
];

for(const status of ['EMPTY','PARTIAL'])for(const source of ['current','Preferred']){
  for(const [position,queryPlace] of areaQueryPlaces){
    test(`Area query matches ${status} ${source} Route ${position} using the single-endpoint radius`,()=>{
      const item=areaQueryItem(status,source);
      const result=match(item,filters,null,null,queryPlace);
      assert.equal(result.matched,source==='current');
      assert.equal(result.label,match(item,filters,queryPlace).label);
      if(source==='current')assert.match(result.label,/^Current route passes within /);else assert.equal(result.label,null);
    });
  }
  test(`Area query excludes ${status} ${source} Route outside the chosen radius`,()=>{
    const item=areaQueryItem(status,source),outside=place(9.06,38.5);
    assert.deepEqual(match(item,filters,null,null,outside),{matched:false,label:null});
    assert.equal(match(item,{...filters,currentAreaRadiusKm:10},null,null,outside).matched,source==='current');
  });
}

test('Area query cannot expose hidden current Route even when a Preferred route is visible',()=>{
  const hidden={...areaQueryItem('PARTIAL','current'),current_signal_geometry_visible:false};
  assert.deepEqual(match(hidden,filters,null,null,place(9,38)),{matched:false,label:null});
  const preferred={...hidden,recurring_corridors:[{geometry:'ROUTE',route_points:[{lat:12,lng:41},{lat:12,lng:42}]}]};
  assert.deepEqual(match(preferred,filters,null,null,place(9,38)),{matched:false,label:null});
  assert.equal(match(preferred,filters,null,null,place(12,41.5)).matched,false);
});

test('Area query retains explicit legacy geometry constraints on current and Preferred offers',()=>{
  for(const source of ['current','Preferred']){
    const item=areaQueryItem('PARTIAL',source);
    assert.equal(match(item,{...filters,geometry:'ROUTE'},null,null,place(9,38.5)).matched,source==='current');
    assert.deepEqual(match(item,{...filters,geometry:'RADIUS'},null,null,place(9,38.5)),{matched:false,label:null});
  }
  const areaOnly={status:'PARTIAL',availability_geometry:'RADIUS',current_signal_geometry_visible:true,capacity_area_boundary:area,recurring_corridors:[]};
  assert.equal(match(areaOnly,{...filters,geometry:'RADIUS'},null,null,a).matched,false);
  assert.equal(match({...areaOnly,recurring_corridors:[{geometry:'RADIUS',area_boundary:area}]},{...filters,geometry:'RADIUS'},null,null,a).matched,false);
  assert.deepEqual(match(areaOnly,{...filters,geometry:'ROUTE'},null,null,a),{matched:false,label:null});
});

test('a matching Area query cannot rescue paired endpoints split across current and Preferred routes',()=>{
  const item={...areaQueryItem('EMPTY','current'),recurring_corridors:[{geometry:'ROUTE',route_points:[{lat:12,lng:41},{lat:12,lng:42}]}]};
  const nearCurrent=place(9,38),nearPreferred=place(12,41);
  assert.equal(match(item,filters,null,null,nearCurrent).matched,true);
  assert.equal(match(item,filters,null,null,nearPreferred).matched,false);
  assert.deepEqual(match(item,filters,nearCurrent,nearPreferred,nearCurrent),{matched:false,label:null});
  assert.deepEqual(match(item,filters,nearCurrent,nearPreferred,nearPreferred),{matched:false,label:null});
});


test('journey time and both endpoints match the same visible Current route',()=>{
  const window={...filters,departAfter:'2027-02-03T07:30',arriveBy:'2027-02-03T11:00'};
  const dated={...truck,journey_start_at:'2027-02-03T04:30:00Z',journey_end_at:'2027-02-03T08:00:00Z'};
  assert.equal(match(dated,window,a,b).matched,true);
  assert.equal(match(dated,{...window,departAfter:'2027-02-03T07:31'},a,b).matched,false);
  assert.equal(match(dated,{...window,arriveBy:'2027-02-03T10:59'},a,b).matched,false);
  assert.equal(match(truck,window,a,b).matched,false);
  assert.equal(match({...dated,current_signal_geometry_visible:false},window,a,b).matched,false);
  const matchingPreferred={...dated,current_route_points:[{lat:12,lng:41},{lat:12,lng:42}],
    recurring_corridors:[{geometry:'ROUTE',route_points:route}]};
  assert.equal(match(matchingPreferred,filters,a,b).matched,false);
  assert.equal(match(matchingPreferred,window,a,b).matched,false);
});
