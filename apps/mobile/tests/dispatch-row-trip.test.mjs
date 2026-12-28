import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchRowTrip} from '../../../src/lib/dispatch-row-trip.ts';
import {parseCapacityPage} from '../src/api/public-capacity.ts';

const routeId='00000000-0000-4000-8000-000000000001';
const a={lat:9,lng:38,label:'A'}, b={lat:10,lng:39,label:'B'}, c={lat:11,lng:40,label:'C'};
const vehicle={
 id:'vehicle',assigned_driver_first_name:'Driver',status:'PARTIAL',available_percent:30,
 available_percent_reported_at:'2026-12-23T00:00:00Z',availability_geometry:'ROUTE',
 current_route_points:[a,b],matched_routes:[routeId],
 planned_legs:[{route_id:routeId,route_points:[b,c],reserved:25}]
};

function trip(values={},member=true){
 const [item]=parseCapacityPage({items:[{...vehicle,...values}],hasMore:false},member).items;
 const {kind,points,percent}=dispatchRowTrip(item);
 return {kind,cities:points.map(p=>p.label),percent};
}

test('Dispatch uses the trip matched by the API for private and example rows',()=>{
 const planned={kind:'planned',cities:['B','C'],percent:75};
 assert.deepEqual(trip(),planned);
 assert.deepEqual(trip({example_itinerary:true,account_is_demo:true},false),planned);
 assert.deepEqual(trip({matched_routes:[routeId,'current']}),{kind:'current',cities:['A','B'],percent:30});
 assert.deepEqual(trip({planned_legs:[]}),{kind:'planned',cities:[],percent:null});
 assert.deepEqual(trip({planned_legs:[{...vehicle.planned_legs[0],reserved:null}]}),{...planned,percent:null});
});

test('a stale planned match never revives hidden or preferred-only Capacity details',()=>{
 assert.deepEqual(trip({matched_preferred:true}),{kind:'preferred',cities:[],percent:null});
 assert.deepEqual(trip({current_signal_geometry_visible:false}),{kind:'hidden',cities:[],percent:null});
});
