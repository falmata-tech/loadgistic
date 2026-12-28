import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSupabaseProviderCapacityWorkspace} from '../src/lib/provider-capacity/supabase.js';
import {driverPreferredCoverage,ownerMapRoutes} from '../src/lib/trip-plan.ts';

const a={place_ref:'a',label:'Addis Ababa',lat:9.03,lng:38.74};
const b={place_ref:'b',label:'Adama',lat:8.54,lng:39.27};
const c={place_ref:'c',label:'Bishoftu',lat:8.75,lng:38.98};
const pair={id:'pair',vehicle_id:'van',driver_user_id:'driver',geometry:'ROUTE',route_points:[a,b]};
const fleet={id:'fleet',route_points:[a,c,b]};

test('Driver Home combines the authorized pair and fleet corridors without changing editor or map inputs',()=>{
 const workspace=projectSupabaseProviderCapacityWorkspace({
  vehicles:[{id:'van',assigned_driver:{id:'driver'}}],
  corridors:[{...pair,id:'former',driver_user_id:'other'},pair,{...pair,id:'unrelated',vehicle_id:'other'}],
  capacities:[{id:'capacity',vehicle_id:'van',status:'EMPTY',planned_legs:[{route_id:'future',route_points:[c,a]}],
   fleet_corridors:[fleet,{id:'reverse',route_points:[b,a]},{id:'other',route_points:[b,c]}]}],
 });
 const current=workspace.capacities[0],before=structuredClone(workspace);
 const displayed=driverPreferredCoverage(workspace.preferredCoverage,current);
 assert.deepEqual(displayed,[
  {id:'pair',geometry:'ROUTE',route_points:[a,b],area_boundary:[],editable:true},
  {id:'fleet',geometry:'ROUTE',route_points:[a,c,b],area_boundary:[],editable:false},
  {id:'other',geometry:'ROUTE',route_points:[b,c],area_boundary:[],editable:false},
 ]);
 assert.deepEqual(workspace,before);
 assert.deepEqual(workspace.preferredCoverage.map(row=>row.id),['pair']);
 assert.deepEqual(ownerMapRoutes(current).map(row=>row.id),['future','fleet','reverse','other']);
});

test('inherited-only routes stay read-only even when a record contains extra fields or rounded points',()=>{
 const points=[{label:'First',lat:9,lng:39},{label:'Second',lat:9,lng:39}];
 const inherited={id:'shared',editable:true,storage_path:'private',route_points:points.map(p=>({...p,contact:'hidden'}))};
 const displayed=driverPreferredCoverage([],{fleet_corridors:[inherited,
  {id:'duplicate',route_points:[...points].reverse()},{...fleet,id:'shared'},fleet]});
 assert.deepEqual(displayed,[
  {id:'shared',geometry:'ROUTE',route_points:points.map(p=>({place_ref:'',...p})),area_boundary:[],editable:false},
  {id:'fleet',geometry:'ROUTE',route_points:[a,c,b],area_boundary:[],editable:false},
 ]);
});

test('area boundaries keep their orientation and do not duplicate a rotated or reversed copy',()=>{
 const area={...pair,geometry:'RADIUS',area_boundary:[b,a,c]};
 const displayed=driverPreferredCoverage([area],{fleet_corridors:[
  {...area,id:'rotated',area_boundary:[a,c,b]},
  {...area,id:'reverse',area_boundary:[c,a,b]},
  {...area,id:'fleet-area',area_boundary:[a,b,{...c,place_ref:'d',label:'Other',lng:40}]},
  fleet,
 ]});
 assert.deepEqual(displayed.map(row=>[row.id,row.editable]),[['pair',true],['fleet-area',false],['fleet',false]]);
 assert.deepEqual(displayed[0].area_boundary,[b,a,c]);
 assert.deepEqual(displayed[0].route_points,[]);
});

test('invalid stops never turn a broken route into a shortcut and ambiguous rows never grant edit access',()=>{
 const current={vehicle_id:'van',driver_user_id:'driver',fleet_corridors:[null,{}, {...fleet,id:''},
  {id:'missing',route_points:[a]},{id:'broken',route_points:[a,null,b]},
  {id:'empty',route_points:[a,{...b,label:'  '}]},{id:'invalid',geometry:'OTHER',route_points:[a,b]},
  {id:'outside',route_points:[a,{...b,lng:181}]},{id:'nan',route_points:[a,{...b,lat:NaN}]},
  {id:'short',geometry:'RADIUS',area_boundary:[a,b]}]};
 assert.deepEqual(driverPreferredCoverage([{...pair,driver_user_id:'previous'},{...pair,vehicle_id:'other'}],current),[]);
 assert.deepEqual(driverPreferredCoverage([],null),[]);
 assert.equal(driverPreferredCoverage([pair],null)[0].editable,true);
 const ambiguous=driverPreferredCoverage([pair,{...pair,id:'unexpected',route_points:[b,c]}],current);
 assert.equal(ambiguous.length,2);
 assert.ok(ambiguous.every(item=>!item.editable));
});
