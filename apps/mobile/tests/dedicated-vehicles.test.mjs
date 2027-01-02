import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {agreementCommand,readVehicles,workHoursSource} from '../src/api/dedicated-vehicles.ts';
import {phoneConsentChange,readPhoneConsent} from '../src/api/phone-consent.ts';
import {agreementChange} from '../../../src/lib/vehicle-agreements.ts';

const id=randomUUID(),vehicleId=randomUUID();
const vehicle={vehicleId,number:'LG-VEH-F23',agreement:null};
const agreement={id,status:'ACTIVE',days:7,expiresAt:'2027-01-07T00:00:00Z'};
test('a dedicated vehicle proposal must be reviewed from the other side',()=>{
 assert.deepEqual(agreementCommand(vehicle,'PROPOSE',7),{action:'PROPOSE',vehicleId,days:7});
 for(const [status,actions] of [['ACTIVE',['END']],['INCOMING',['ACCEPT','DECLINE']],['OUTGOING',['CANCEL']]]){
  for(const action of ['PROPOSE','ACCEPT','DECLINE','CANCEL','END']){
   assert.deepEqual(agreementCommand({...vehicle,agreement:{...agreement,status}},action,1),
    actions.includes(action)?{action,agreementId:id}:null);
  }
 }
});
test('malformed, mixed, and repeated vehicle choices fail closed',()=>{
 const data={total:1,page:1,pageCount:1,items:[{...vehicle,agreement}]};
 assert.deepEqual(readVehicles(data,1),data);
 for(const bad of [{...data,page:2},{...data,items:[vehicle,vehicle]},
  {...data,items:[{...vehicle,agreement:{...agreement,days:20}}]},
  {...data,items:[{...vehicle,agreement:{...agreement,status:'CANCELLED'}}]}])
  assert.equal(readVehicles(bad,1),null);
});

test('optional GPS shifts require a tracker, an enabled feature and acceptance of the precise offer',()=>{
 const gps={schedule:'WEEKDAYS',start:'23:30',end:'01:00',minutes:60};
 const eligible={...vehicle,gpsReady:true,gpsEnabled:true};
 assert.deepEqual(agreementCommand(eligible,'PROPOSE',1),{action:'PROPOSE',vehicleId,days:1});
 assert.equal(agreementCommand({...eligible,gpsReady:false},'PROPOSE',1,gps),null);
 assert.equal(agreementCommand({...eligible,gpsEnabled:false},'PROPOSE',1,gps),null);
 assert.equal(agreementCommand(eligible,'PROPOSE',1,{...gps,end:'00:30'}),null);
 assert.deepEqual(agreementCommand(eligible,'PROPOSE',1,gps),{action:'PROPOSE',vehicleId,days:1,gps});
 const incoming={...eligible,agreement:{...agreement,status:'INCOMING',gps}};
 assert.deepEqual(agreementCommand(incoming,'ACCEPT',1,{...gps,minutes:30}),{action:'ACCEPT',agreementId:id,gps});
 assert.equal(agreementCommand({...incoming,gpsReady:false},'ACCEPT',1),null);
 assert.deepEqual(agreementCommand({...incoming,gpsReady:false},'DECLINE',1),{action:'DECLINE',agreementId:id});
});

test('a phone shift requires explicit availability and can never become a hardware shift on acceptance',()=>{
 const gps={schedule:'WEEKDAYS',start:'08:00',end:'17:00',minutes:60};
 const phone=workHoursSource(gps,'PHONE');
 assert.deepEqual(phone,{...gps,source:'PHONE'});
 assert.deepEqual(workHoursSource(phone,'GPS'),gps);
 const eligible={...vehicle,phoneReady:true,gpsEnabled:true};
 const propose=agreementCommand(eligible,'PROPOSE',7,phone);
 assert.deepEqual(propose,{action:'PROPOSE',vehicleId,days:7,gps:phone});
 assert.ok(agreementChange.safeParse(propose).success);
 for(const update of [{phoneReady:false,gpsReady:true},{gpsEnabled:false}])
  assert.equal(agreementCommand({...eligible,...update},'PROPOSE',7,phone),null);
 assert.equal(agreementCommand(eligible,'PROPOSE',7,gps),null);
 const incoming={...eligible,agreement:{...agreement,status:'INCOMING',gps:phone}};
 assert.deepEqual(agreementCommand(incoming,'ACCEPT',7,gps),{action:'ACCEPT',agreementId:id,gps:phone});
 assert.equal(agreementCommand({...incoming,phoneReady:false,gpsReady:true},'ACCEPT',7),null);
 assert.deepEqual(agreementCommand({...incoming,phoneReady:false},'DECLINE',7),{action:'DECLINE',agreementId:id});
});

test('only recorded interruptions can request review, including after recovery or a stopped shift',()=>{
 const gps={schedule:'DAILY',start:'22:00',end:'03:00',minutes:60,source:'PHONE'};
 const gpsCase={id:randomUUID(),deadline:'2026-12-29T12:00:00Z',state:'RECORDED',recovered:true};
 const row={...vehicle,phoneReady:false,agreement:{...agreement,gps,gpsCase,gpsStatus:'STOPPED'}};
 const data={items:[row],page:1,total:1,pageCount:1};
 assert.deepEqual(readVehicles(data,1),data);
 const report=agreementCommand(row,'REPORT',7);
 assert.deepEqual(report,{action:'REPORT',agreementId:id,caseId:gpsCase.id});
 assert.ok(agreementChange.safeParse(report).success);
 for(const state of ['OPEN','RESOLVED','ESCALATED']){
  assert.equal(agreementCommand({...row,agreement:{...row.agreement,gpsCase:{...gpsCase,state}}},'REPORT',7),null);
 }
 for(const update of [{status:'INCOMING'},{gpsCase:undefined},{gps:undefined}])
  assert.equal(agreementCommand({...row,agreement:{...row.agreement,...update}},'REPORT',7),null);
});

test('driver opt-in requires the current revision. Turning off remains available without a ready phone',()=>{
 const available={revision:id,available:true,enabled:false};
 assert.deepEqual(phoneConsentChange(available,true),{enabled:true,revision:id});
 assert.equal(phoneConsentChange({...available,available:false},true),null);
 assert.equal(phoneConsentChange(available,false),null);
 assert.deepEqual(phoneConsentChange({...available,available:false,enabled:true},false),{enabled:false,revision:id});
 for(const bad of [null,{...available,revision:null},{...available,revision:'missing'},
  {...available,available:false,enabled:true,revision:null},{...available,location:[1,1]}]){
  assert.equal(readPhoneConsent(bad),null);
  assert.equal(phoneConsentChange(bad,true),null);
 }
});
