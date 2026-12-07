import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityTripSummary} from '../src/lib/capacity-trip-summary.js';

const t=(message,values={})=>message.replace(/\{(\w+)\}/g,(_,key)=>values[key]);
const points=[{label:'Alpha, Country A'},{label:'Bravo, Country A'}];
const base={current:false,number:2,points,starts:'2026-12-05T06:00:00Z',ends:'2026-12-05T12:00:00Z',locale:'en',t};
test('each trip keeps its own clock, direction and space estimate',context=>{
 context.mock.timers.enable({apis:['Date'],now:new Date('2026-07-06T12:00:00Z')});
 const future=capacityTripSummary({...base,space:65});
 assert.equal(future.title,'Scheduled trip 2');assert.equal(future.endpoints,'Alpha → Bravo');
 assert.match(future.when,/^Saturday, December 5(?: at |, )9:00 AM → 3:00 PM EAT$/);
 assert.match(capacityTripSummary({...base,ends:'2026-12-05T22:00:00Z'}).when,/^Saturday, December 5(?: at |, )9:00 AM → Sunday, December 6(?: at |, )1:00 AM EAT$/);
 assert.equal(future.space,'About 65% reserved · 35% expected free');
 assert.equal(capacityTripSummary({...base,current:true,space:65}).space,'Available space: 65%');
 assert.equal(capacityTripSummary({...base,space:100}).space,'About 100% reserved · 0% expected free');
 assert.equal(capacityTripSummary({...base,space:0}).space,'About 0% reserved · 100% expected free');
 assert.equal(capacityTripSummary({...base,space:null}).space,'Reserved space not reported');
 assert.equal(capacityTripSummary({...base,starts:null,ends:null,space:null}).when,'Dates not provided');
 assert.equal(capacityTripSummary({...base,points:[{label:'Alpha, Country A'},{label:'Alpha, Country B'}],space:null}).endpoints,'Alpha, Country A → Alpha, Country B');
});
