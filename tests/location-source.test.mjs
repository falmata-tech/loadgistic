import test from 'node:test';
import assert from 'node:assert/strict';
import {locationSourceKind,locationSourceLabel,locationSourceColor,locationSourceSvg,capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel} from '../src/lib/location-source.js';
import {approximateLocationPlace} from '../src/lib/place-labels.js';
test('published provenance distinguishes GPS and driver phone without relabeling retired sources',()=>{
  assert.equal(locationSourceKind('TELEMATICS'),'GPS');
  assert.equal(locationSourceKind('DEVICE_OBSCURED'),'MOBILE');
  for(const retired of ['MANUAL','MANUAL_ADMIN']){assert.equal(locationSourceKind(retired),null);assert.equal(locationSourceLabel(retired),'');assert.equal(locationSourceSvg(retired),'');}
  assert.equal(locationSourceColor('GPS'),locationSourceColor('MOBILE'));
  assert.notEqual(locationSourceLabel('GPS'),locationSourceLabel('MOBILE'));
  assert.notEqual(locationSourceSvg('GPS'),locationSourceSvg('MOBILE'));
});
test('unknown or requested sources do not invent a verified GPS origin or markup',()=>{
  for(const value of [null,undefined,'PRESERVE_DRIVER','GPS_PENDING','',{},'<img onerror=alert(1)>']){
    assert.equal(locationSourceKind(value),null);
    assert.equal(locationSourceLabel(value),'');
    assert.equal(locationSourceSvg(value),'');
  }
});
test('only an attributed and visible fix can produce a capacity device badge',()=>{
 const base={latitude:9,longitude:38,visible:true};
 for(const [source,expected,label] of [['TELEMATICS','GPS','GPS device'],['DEVICE_OBSCURED','MOBILE','Driver’s phone'],['MOBILE','MOBILE','Driver’s phone']]){
  const fix={...base,source};assert.equal(capacityPositionSource(fix),expected);assert.equal(capacityPositionSourceLabel(fix),label);
  for(const patch of [{visible:false},{latitude:null},{longitude:''},{latitude:100},{longitude:Infinity}]){
   assert.equal(capacityPositionSource({...fix,...patch}),null);assert.equal(capacityPositionSourceLabel({...fix,...patch}),'');
  }
 }
 for(const [exampleSource,label] of [['GPS','Simulated GPS device'],['MOBILE','Simulated driver phone']]){
  const example=capacityReportPosition({location_source:'EXAMPLE',example_location_source:exampleSource,location_lat:9,location_lng:38,location_is_last_reported:true,location_is_demo:true});
  assert.equal(capacityPositionSource(example),exampleSource);assert.equal(capacityPositionSourceLabel(example),label);
  for(const source of [null,'MANUAL','PRESERVE_DRIVER','UNKNOWN'])assert.equal(capacityPositionSource({...example,source}),null);
 }
 assert.equal(capacityPositionSource({...base,source:'EXAMPLE'}),null);
 assert.equal(capacityPositionSourceLabel({...base,source:'GPS',simulated:true}),'Simulated GPS device');
});

test('capacity location names keep catalog spelling and omit generic area labels',()=>{
 assert.equal(approximateLocationPlace(' Around  Bahir Dar, Ethiopia '),'Bahir Dar, Ethiopia');
 assert.equal(approximateLocationPlace('Semera, Ethiopia'),'Semera, Ethiopia');
 for(const area of [null,undefined,{},'','Around','Around current device area','Approximate location','Approximate area','Demo location']){
  assert.equal(approximateLocationPlace(area),'');
 }
});
