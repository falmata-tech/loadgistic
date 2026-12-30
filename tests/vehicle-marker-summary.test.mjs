import test from 'node:test';
import assert from 'node:assert/strict';
import {vehicleMarkerSummary} from '../src/lib/vehicle-marker-summary.js';

const t=(message,fields={})=>message.replace(/\{(\w+)\}/g,(_,field)=>fields[field]);
const journey=[{label:'Adama, Ethiopia'},{label:'Awash, Ethiopia'}];
const corridor=[{label:'Holeta, Ethiopia'},{label:'Sebeta, Ethiopia'}];
const live={
  vehicle_make:'Isuzu',vehicle_model:'NQR',provider_name:'Adama Freight',platform_number:'LG-VEH-001',
  cargo_configuration:'Box truck',availability_geometry:'ROUTE',current_route_points:journey,
  status:'PARTIAL',available_percent:45,available_percent_reported_at:'2026-12-01T12:00:00Z',
  capacity_updated_label:'Capacity updated today',location_updated_label:'Location updated 2 days ago',
  location_lat:9,location_lng:39,location_source:'MOBILE',account_is_demo:true,
  recurring_corridors:[{geometry:'ROUTE',route_points:corridor}],
};
test('the vehicle, space and route agree with the spoken label and each report keeps its own age',()=>{
  const preview=vehicleMarkerSummary(live,t);
  assert.equal(preview.title,'Isuzu NQR');
  assert.equal(preview.subtitle,'LG-VEH-001 · Box truck');
  assert.equal(preview.example,'vehicle');
  assert.equal(preview.space.route,'Adama → Awash');
  assert.equal(preview.space.percent,45);
  assert.equal(preview.space.preferred,'Preferred route');
  assert.deepEqual(preview.freshness,{capacity:'Today',location:'2d ago',source:'Driver’s phone',phone:true});
  assert.match(preview.label,/Current route · Adama → Awash · Available space: 45%/);
  assert.equal(preview.label.split('LG-VEH-001').length,2);
});
test('preferred matches expose no current shipment, availability, location or future signals',()=>{
  const preview=vehicleMarkerSummary({...live,matched_preferred:true,planned_legs:[{route_points:journey}]},t);
  assert.equal(preview.detail,'Preferred route · Holeta ↔ Sebeta');
  assert.doesNotMatch(JSON.stringify(preview),/Awash|45%|Current|Planned|phone|Today|freshness|space/);
});
test('future or hidden journeys do not invent present travel or reveal position sources',()=>{
  const planned=vehicleMarkerSummary({...live,current_route_points:[],planned_legs:[{route_points:journey}]},t);
  assert.equal(planned.space.planned,'Planned route');
  assert.doesNotMatch(planned.label,/Current route|Awash/);
  const hidden=vehicleMarkerSummary({...live,current_signal_geometry_visible:false,planned_legs:[{route_points:journey}]},t);
  assert.doesNotMatch(hidden.label,/Awash|Current route|Planned route|phone/);
  assert.equal(hidden.freshness.location,undefined);
});
test('unavailable fleet vehicles never appear empty or quote a space estimate',()=>{
  for(const [fleet_state,detail] of [['DRAFT','Draft'],['OFF_DUTY','Off Duty'],['UNREPORTED','No capacity published yet']]){
    const preview=vehicleMarkerSummary({...live,status:'EMPTY',fleet_state},t,true);
    assert.equal(preview.detail,detail);
    assert.equal(preview.space,undefined);
    assert.doesNotMatch(preview.label,/100%|Available space|Current route/);
  }
});
test('unknown space, zero space and reports awaiting confirmation are distinct',()=>{
  const unknown=vehicleMarkerSummary({...live,available_percent_reported_at:null},t);
  assert.equal(unknown.space.percent,null);
  assert.match(unknown.label,/not reported/);
  const full=vehicleMarkerSummary({...live,status:'FULL'},t);
  assert.equal(full.space.percent,0);
  const older=vehicleMarkerSummary({...live,capacity_confirmation_needed:true},t);
  assert.equal(older.space.confirmation,true);
  assert.match(older.label,/needs confirmation/);
});
