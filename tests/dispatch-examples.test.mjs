import test from 'node:test';
import assert from 'node:assert/strict';
import {exampleDispatchGroups,previewAssignmentCheck,filterExampleDispatchGroup,
  isExampleDispatchGroup,matchesExampleDispatchGroup} from '../src/lib/dispatch-examples.js';
import {VEHICLE_CONFIGURATIONS} from '../src/lib/vehicle-configurations.ts';

test('Dispatch examples match on mobile and web, with overlapping shortlists and an unrestricted all view',()=>{
 const configurations=VEHICLE_CONFIGURATIONS.map(row=>row.name);
 const web=configurations.map(cargo_configuration=>({cargo_configuration}));
 const native=configurations.map(configuration=>({configuration}));
 assert.deepEqual(exampleDispatchGroups.map(row=>row.id),['','express','freight','depot']);
 for(const {id} of exampleDispatchGroups){
  assert.equal(isExampleDispatchGroup(id),true);
  const selected=filterExampleDispatchGroup(web,id).map(row=>row.cargo_configuration);
  assert.deepEqual(filterExampleDispatchGroup(native,id).map(row=>row.configuration),selected);
  assert.ok(selected.includes('Cargo van'));
  if(id==='express')assert.deepEqual(selected,['Courier motorcycle','Courier car','Cargo van']);
  if(id==='freight')assert.deepEqual(selected,configurations.filter(name=>!name.startsWith('Courier')));
  if(id==='depot')assert.deepEqual(selected,['Cargo van','Mini Box Truck','Light Box Truck','Medium Box Truck','Tractor + Dry Van Trailer']);
  if(!id)assert.deepEqual(selected,configurations);
 }
 for(const bad of ['EXPRESS','courier',undefined,null,['express'],'11111111-1111-4111-8111-111111111111']){
  assert.equal(isExampleDispatchGroup(bad),false);
  assert.equal(matchesExampleDispatchGroup(bad,'Cargo van'),false);
 }
});

test('assignment guidance uses the selected group and vehicle without inferring a booking',()=>{
  assert.match(previewAssignmentCheck('express'),/parcel size/);
  assert.match(previewAssignmentCheck('depot','SHARED'),/handover/);
  assert.match(previewAssignmentCheck('freight','SHARED'),/remaining space/);
  assert.match(previewAssignmentCheck('freight','EXCLUSIVE'),/full route/);
  assert.match(previewAssignmentCheck('depot','EXCLUSIVE',true),/full-load availability/);
  assert.equal(previewAssignmentCheck(''),'Check space and pickup time.');
});
