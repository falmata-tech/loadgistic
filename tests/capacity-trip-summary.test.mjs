import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityTripSummary} from '../src/lib/capacity-trip-summary.js';

const t=(message,values={})=>message.replace(/\{(\w+)\}/g,(_,key)=>values[key]);
const points=[{label:'Alpha, Country A'},{label:'Bravo, Country A'}];
const base={current:false,number:2,points,starts:'2026-12-05T06:00:00Z',ends:'2026-12-05T12:00:00Z',locale:'en',t};
test('each trip keeps its own clock, direction and space estimate',context=>{
 context.mock.timers.enable({apis:['Date'],now:new Date('2026-07-06T12:00:00Z')});
 const future=capacityTripSummary({...base,space:65});
 assert.equal(future.title,'Planned route 2');assert.equal(future.endpoints,'Alpha → Bravo');
 assert.match(future.when,/^Saturday, December 5(?: at |, )9:00 AM → 3:00 PM EAT$/);
 assert.match(capacityTripSummary({...base,ends:'2026-12-05T22:00:00Z'}).when,/^Saturday, December 5(?: at |, )9:00 AM → Sunday, December 6(?: at |, )1:00 AM EAT$/);
 assert.equal(future.space,'Estimated space available: 35%');
 assert.equal(capacityTripSummary({...base,current:true,space:65}).space,'Available space: 65%');
 assert.equal(capacityTripSummary({...base,space:100}).space,'Estimated space available: 0%');
 assert.equal(capacityTripSummary({...base,space:0}).space,'Estimated space available: 100%');
 assert.equal(capacityTripSummary({...base,space:null}).space,'Future space estimate not reported');
 for(const value of [undefined,-1,101,NaN,'0'])assert.equal(capacityTripSummary({...base,space:value}).space,'Future space estimate not reported');
 for(const value of [0,65,100])assert.doesNotMatch(capacityTripSummary({...base,space:value}).space,/reserved|booked|loaded/i,'a future estimate must not claim a confirmed booking or loaded freight');
 assert.equal(capacityTripSummary({...base,starts:null,ends:null,space:null}).when,'Dates not provided');
 assert.equal(capacityTripSummary({...base,points:[{label:'Alpha, Country A'},{label:'Alpha, Country B'}],space:null}).endpoints,'Alpha, Country A → Alpha, Country B');
});

test('a route with only one optional time shows that saved time instead of claiming dates are missing',context=>{
 context.mock.timers.enable({apis:['Date'],now:new Date('2026-07-06T12:00:00Z')});
 const departure=capacityTripSummary({...base,ends:null,space:null});
 assert.match(departure.when,/^Departs Saturday, December 5(?: at |, )9:00 AM EAT$/);
 const arrival=capacityTripSummary({...base,starts:null,space:null});
 assert.match(arrival.when,/^Arrives Saturday, December 5(?: at |, )3:00 PM EAT$/);
 assert.equal(capacityTripSummary({...base,starts:null,ends:null,space:null}).when,'Dates not provided');
});
