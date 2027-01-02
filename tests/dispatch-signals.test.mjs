import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchCohort,dispatchSignal} from '../src/lib/dispatch-signals.js';

const now=Date.parse('2027-01-01T08:00:00Z');
const dispatch_operation='LOCAL';
const current={id:'A',vehicle_id:'van',status:'PARTIAL',dispatch_operation,operations_until:'2027-01-01T09:05:00Z',pickup_slots:3,depot_stage:'WAITING'};
const reading=(changes={},group='')=>dispatchSignal({...current,...changes},group,now);

test('one van can take pickups on a depot run without rewriting the freight offer',()=>{
 assert.equal(reading().values.count,3);
 assert.equal(reading({dispatch_operation:'TERMINAL'}).label,'Waiting at depot');
 for(const type of ['SHARED','GENERAL','FULL',undefined])assert.equal(reading({dispatch_operation:type}),null);
 assert.equal(reading({dispatch_operation:'LOCAL'},'depot').kind,'pickup','no guest overlay for private records');
 assert.equal(reading({depot_stage:'__proto__',dispatch_operation:'TERMINAL'}).reported,false);
});

test('no slots, no report and an expired report remain separate facts',()=>{
 assert.equal(reading({pickup_slots:0}).code,'closed');
 assert.equal(reading({pickup_slots:50}).code,'open');
 for(const invalid of [null,undefined,'0',0.1,51,-1,NaN])assert.equal(reading({pickup_slots:invalid}).reported,false);
 for(const changes of [{operations_until:'bad'},{operations_until:null},{operations_until:new Date(now).toISOString()},
   {capacity_area_until:new Date(now).toISOString()},{capacity_confirmation_needed:true}])assert.equal(reading(changes).reported,false);
 for(const changes of [{status:'FULL'},{status:'OFF_DUTY'},{dispatch_unavailable:true},{matched_preferred:true},
    {matched_routes:['planned']},{current_signal_geometry_visible:false},{map_position_only:true}])assert.equal(reading(changes),null);
});

test('a filtered roster counts vehicles once and never sums pickups as if they were commitments',()=>{
 const rows=[current,{...current,id:'other'}, {...current,vehicle_id:'B',pickup_slots:0},
    {...current,vehicle_id:'C',pickup_slots:null},{...current,vehicle_id:'D',dispatch_unavailable:true}];
 const tally=dispatchCohort(rows,'',now);
 assert.equal(tally.total,3);
 assert.deepEqual(tally.choices.map(choice=>[choice.code,choice.count]),[['open',1],['closed',1],['unknown',1]]);
 assert.equal(dispatchCohort([...rows,{...current,vehicle_id:'E',dispatch_operation:'TERMINAL'}],'',now),null);
});

test('the public sample overlay requires a managed example and a visitor group',()=>{
 const row={platform_number:'LG-VEH-O05',status:'EMPTY'};
 assert.equal(dispatchSignal(row,'depot'),null);
 const guest={...row,account_is_demo:true};
 assert.equal(dispatchSignal(guest),null);
 assert.equal(dispatchSignal(guest,'freight'),null);
 assert.equal(dispatchSignal(guest,'express').values.count,3);
 assert.equal(dispatchSignal(guest,'depot').code,'WAITING');
 assert.equal(dispatchSignal({...guest,platform_number:'LG-VEH-F0302'},'express').code,'closed');
 assert.equal(dispatchSignal({...guest,matched_preferred:true},'express'),null);
});
