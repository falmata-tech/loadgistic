import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as catalogue from '../src/lib/vehicle-configurations.ts';
import {CAPACITY_FILTER_CHOICES,canonicalCapacityFilters} from '../src/lib/capacity-filter-values.js';
const couriers=['Courier motorcycle','Courier car'];
test('both courier vehicles have their own artwork and are fixed-body choices in the shared catalog',()=>{
 const names=catalogue.VEHICLE_CONFIGURATIONS.map(item=>item.name);
 assert.equal(names.length,15);
 assert.equal(new Set(names).size,names.length);
 assert.deepEqual(names.slice(0,3),[...couriers,'Cargo van']);
 assert.deepEqual(CAPACITY_FILTER_CHOICES.vehicleCategory,names);
 for(const name of couriers){
  const image='/vehicle-configurations/'+name.toLowerCase().replace(' ','-')+'.jpg';
  assert.equal(catalogue.vehicleConfigurationImage(name),image);
  assert.ok(existsSync('public'+image));
  assert.equal(catalogue.isTractorTrailerConfiguration(name),false);
  assert.equal(catalogue.isTrailerVehicleConfiguration(name),false);
 }
 assert.deepEqual(catalogue.TRACTOR_TRAILER_CONFIGURATIONS.map(item=>item.name),['Tractor + Dry Van Trailer']);
});
test('freight multi-filters compose with source, status and legacy API load choices without accepting aliases',()=>{
 assert.deepEqual(canonicalCapacityFilters({vehicleCategory:[...couriers,'Pickup truck','Cargo van','Pickup truck'],status:['EMPTY','PARTIAL'],loadType:'PTL',locationSource:'MOBILE,GPS'}),{vehicleCategory:'Cargo van,Courier car,Courier motorcycle,Pickup truck',status:'EMPTY,PARTIAL',loadType:'PTL',stopOption:'',freshness:'',locationSource:'GPS,MOBILE',minAvailablePercent:''});
 for(const name of ['Motorcycle','Courier Car','Courier bicycle','Tractor + Container Trailer','Tractor + Heavy Equipment Trailer','Courier car,Unknown'])assert.throws(()=>canonicalCapacityFilters({vehicleCategory:name}),/INVALID_CAPACITY_FILTER/);
});
test('courier types and cargo vans have localized vehicle labels',()=>{
 for(const locale of ['am','om','so']){
  const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  for(const key of [...couriers,'Cargo van','Cargo vans'])assert.ok(messages[key]&&messages[key]!==key);
 }
});
