import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
 groupReservations,liveShiftBoard,newShift,readShiftBoard,shiftPath,planCommand,shiftSessionKey,
} from '../src/api/fleet-shifts.ts';

const shiftPlan=(draft,board,now)=>planCommand(board,draft,now);
const now=Date.parse('2027-01-01T20:55:00Z');
const until='2027-01-03T16:00:00Z',workspaceId=randomUUID();
const vehicles=['LG-VEH-M01','LG-VEH-M02'].map(number=>({number,vehicleId:randomUUID(),agreementId:randomUUID(),transporter:'Test fleet',until}));
const [first,second]=vehicles;
const shift={id:randomUUID(),batchId:randomUUID(),vehicleId:first.vehicleId,number:first.number,team:'Test team',
 startsAt:'2027-01-01T21:00:00.000Z',endsAt:'2027-01-02T01:00:00.000Z',operation:'LOCAL',priority:'NORMAL',target:7,
 point:'Main gate',note:'',status:'SENT',reply:'',revision:1,canReply:false};
const board={workspaceId,canPlan:true,vehicleId:null,vehicles,shifts:[shift]};

test('shift reader requires an active account and only accepts the requested roster',()=>{
 const scope={workspaceId},vehicle={vehicleId:first.vehicleId};
 const membership={id:workspaceId,membershipRevision:1,permissions:{tracking:true,capacity:true}};
 const user={id:randomUUID(),role:'CUSTOMER',selectedBusinessWorkspace:membership};
 const actor={user,state:'ACTIVE'};
 assert.equal(shiftSessionKey(null,scope),'');
 assert.equal(shiftSessionKey({...actor,state:'INACTIVE'},scope),'');
 assert.equal(shiftSessionKey(actor,{workspaceId:randomUUID()}),'');
 assert.equal(shiftSessionKey(actor,vehicle),'');
 assert.equal(shiftSessionKey({...actor,user:{...user,platformRole:'DRIVER'}},vehicle),'');
 assert.equal(shiftSessionKey({...actor,user:{id:user.id,role:'DRIVER'}},scope),'');
 for(const role of ['TRANSPORTER','DRIVER'])assert.ok(shiftSessionKey({...actor,user:{id:user.id,role}},vehicle));
 const key=shiftSessionKey(actor,scope);
 assert.ok(key);
 membership.membershipRevision++;
 assert.notEqual(shiftSessionKey(actor,scope),key);
 membership.permissions.tracking=false;
 assert.equal(shiftSessionKey(actor,scope),'');
 assert.equal(shiftPath(scope),'/api/fleet-shifts?workspaceId='+workspaceId);
 assert.equal(shiftPath(vehicle),'/api/fleet-shifts?vehicleId='+first.vehicleId);
 const read=(data,target=scope)=>readShiftBoard({ok:true,data},target);
 assert.deepEqual(read(board),board);
 assert.equal(read(board,vehicle),null);
 assert.equal(read({...board,workspaceId:randomUUID()}),null);
 assert.equal(read({...board,shifts:[{...shift,canReply:true}]}),null);
 const own={workspaceId:null,canPlan:false,...vehicle,vehicles:[],shifts:[{...shift,canReply:true}]};
 assert.deepEqual(read(own,vehicle),own);
 assert.equal(read({...own,vehicles},vehicle),null);
 assert.equal(read({...own,shifts:[{...shift,vehicleId:second.vehicleId}]},vehicle),null);
 assert.equal(read({...own,canPlan:true},vehicle),null);
});

test('group plans intersect reservations, use East Africa time across midnight and scope pickup goals',()=>{
 const ids=groupReservations(vehicles,{vehicleIds:[first.vehicleId,randomUUID(),second.vehicleId]});
 assert.deepEqual(ids,vehicles.map(row=>row.agreementId));
 const ready={...board,shifts:[]};
 const draft={...newShift(ids,now),point:'  Main gate ',operation:'LOCAL',target:'7'};
 assert.equal(draft.starts,'2027-01-02T00:00');
 const {command}=shiftPlan(draft,ready,now);
 assert.deepEqual(command,{action:'PLAN',agreementIds:ids,operation:'LOCAL',point:'Main gate',priority:'NORMAL',note:'',target:7,
  startsAt:shift.startsAt,endsAt:shift.endsAt});
 for(const operation of ['GENERAL','TERMINAL'])assert.equal(shiftPlan({...draft,operation},ready,now).command.target,null);
 for(const target of ['0','-2','1.5','51'])assert.match(shiftPlan({...draft,target},ready,now).error,/1 to 50/);
 assert.equal(shiftPlan({...draft,target:''},ready,now).command.target,null);
 for(const end of ['2027-01-02T00:00','2027-01-03T00:01','2027-01-32T00:00'])
  assert.match(shiftPlan({...draft,ends:end},ready,now).error,/24 hours/);
 assert.ok(shiftPlan({...draft,ends:'2027-01-03T00:00'},ready,now).command);
 assert.match(shiftPlan(draft,{...ready,vehicles:[first,{...second,until:shift.startsAt}]},now).error,/24 hours/);
 assert.match(shiftPlan(draft,{...ready,vehicles:[first]},now).error,/changed/);
 assert.match(shiftPlan(draft,{...ready,canPlan:false},now).error,/cannot/);
 assert.match(shiftPlan(draft,board,now).error,/already/);
 assert.ok(shiftPlan({...draft,agreements:[second.agreementId]},board,now).command);
 assert.ok(shiftPlan({...draft,starts:'2027-01-02T04:00',ends:'2027-01-02T04:30'},board,now).command);
});

test('arrived deadlines hide expired work and agreements even while a response is delayed',()=>{
 assert.deepEqual(liveShiftBoard(board,now),{vehicles,shifts:[shift],deadline:Date.parse(shift.endsAt)});
 assert.deepEqual(liveShiftBoard(board,Date.parse(shift.endsAt)).shifts,[]);
 assert.deepEqual(liveShiftBoard(board,Date.parse(until)).vehicles,[]);
 const revoked={...board,vehicles:[second]};
 assert.deepEqual(liveShiftBoard(revoked,now).shifts,[]);
 const driver={workspaceId:null,vehicleId:first.vehicleId,vehicles:[],shifts:[shift]};
 assert.deepEqual(liveShiftBoard(driver,now).shifts,[shift]);
 assert.deepEqual(liveShiftBoard(driver,Date.parse(shift.endsAt)).shifts,[]);
});
