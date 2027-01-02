import assert from 'node:assert/strict';
import test from 'node:test';
import {stopInput,routeStopError,readStopPin,formatStopWindow,stopInRange} from '../src/api/tracking-stop-draft.ts';
import {trackingSessionCreate} from '../../../src/lib/tracking-sessions/contracts.ts';

const city={placeRef:'addis',label:'Addis Ababa',coordinate:[38.75,9.03]};
const pin={label:'Dispatch gate',latitude:9.033,longitude:38.751,saveAs:'PICKUP'};
const saved={id:'de0c9a2b-f374-4f81-9a2f-3a140f94131d',...pin,placeRef:city.placeRef,placeLabel:city.label};
const create=(route,pickupDate='')=>trackingSessionCreate.safeParse({
 workspaceId:'16000000-0000-4000-8000-000000000002',clientRequestId:'16000000-0000-4000-8000-000000000003',
 cargoDescription:'Coffee',pickupDate,deliveryDate:'2027-01-15',route
});
test('only send a saved stop ID or pin, never UI state or another stop’s instructions',()=>{
 assert.deepEqual(stopInput(city),{placeRef:'addis'});
 assert.deepEqual(stopInput({...city,saved,instructions:'  Gate 1  '}),{placeRef:'addis',savedStopId:saved.id,instructions:'Gate 1'});
 assert.deepEqual(stopInput({...city,pin}),{placeRef:'addis',pin});
});
test('same city requires different pins unless returning via another city',()=>{
 const a=stopInput({...city,pin}),b=stopInput({...city,pin:{...pin,latitude:9.034}});
 assert.equal(create([a,b]).success,true);
 assert.equal(create([a,a]).success,false);
 assert.equal(create([a,stopInput(city)]).success,false);
 assert.equal(create([stopInput(city),{placeRef:'holeta'},stopInput(city)]).success,true);
});
test('EAT windows render midnight and noon and reject half or overnight ranges',()=>{
 const a=stopInput({...city,windowStart:'00:00',windowEnd:'12:00'});
 assert.equal(formatStopWindow(a),'12:00 AM – 12:00 PM');
 const day='2027-01-15';
 assert.equal(create([a,{placeRef:'holeta'}],day).success,true);
 assert.equal(create([{...a,windowStart:'13:00'},{placeRef:'holeta'}],day).success,false);
 assert.equal(create([{...a,windowEnd:undefined},{placeRef:'holeta'}],day).success,false);
});
test('map uses longitude-first positions within the city limit',()=>{
 assert.deepEqual(readStopPin(pin),[38.751,9.033]);
 assert.equal(readStopPin({latitude:null,longitude:null}),null);
 assert.equal(stopInRange(city.coordinate,[38.8,9.2]),true);
 assert.equal(stopInRange(city.coordinate,[38.75,9.5]),false);
 assert.equal(stopInRange(city.coordinate,[9.033,38.751]),false);
});

test('same-day windows compare the latest start across all earlier stops and allow later travel dates',()=>{
 const pickup={...city,windowStart:'10:45',windowEnd:'12:00'};
 const delivery={placeRef:'holeta',windowStart:'08:00',windowEnd:'10:45'};
 const day='2027-01-15',middle={placeRef:'menagesha'};
 assert.equal(routeStopError([pickup,middle,delivery],day,day),'Choose a later time for the next stop.');
 assert.equal(routeStopError([pickup,{...delivery,windowEnd:'10:46'}],day,day),'');
 assert.equal(routeStopError([pickup,delivery],day,'2027-01-16'),'');
 assert.equal(routeStopError([pickup,delivery],'',day),'Choose a pickup date for the pickup window.');
 assert.equal(routeStopError([city,delivery],'',day),'');
 assert.equal(create([stopInput(pickup),delivery]).success,false);
 assert.equal(create([stopInput(city),delivery]).success,true);
});
test('explain repeated cities specifically and keep return journeys valid',()=>{
 const hint='For stops in the same city, drop a different pin at each stop.';
 assert.equal(routeStopError([city,{...city,saved}],'',''),hint);
 assert.equal(routeStopError([{...city,pin},city],'',''),hint);
 assert.equal(routeStopError([city,{placeRef:'holeta'},city],'',''),'');
 assert.equal(routeStopError([{placeRef:''},{placeRef:''}],'',''),'');
});
