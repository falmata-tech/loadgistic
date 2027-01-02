import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as id} from 'node:crypto';
import {assignmentShift,fleetTimeInput} from '../src/lib/fleet-shifts.ts';
import {
  assignmentHref,groupReservations,initialPlan,liveBoard,planCommand,readBoard,shiftConflict,timeProblem,
} from '../src/lib/fleet-shift-model.ts';

const now=Date.parse('2099-01-02T20:57:00Z'),at=minutes=>new Date(now+minutes*60000).toISOString();
const team=id(),vehicles=['West','North'].map((transporter,i)=>({
  vehicleId:id(),agreementId:id(),number:'LG-VEH-O0'+(i+1),transporter,until:at(i?300:600),
}));
const board={workspaceId:team,vehicleId:null,vehicles,shifts:[],canPlan:true};
const [first,second]=vehicles;
const assignment={id:id(),batchId:id(),vehicleId:first.vehicleId,number:first.number,team:'Freight team',operation:'TERMINAL',
  startsAt:at(3),endsAt:at(63),point:'Gate A',priority:'NORMAL',target:null,note:'Check in',canReply:false,
  reply:'',revision:1,status:'SENT'};
const active={...board,shifts:[assignment]};
const draft={...initialPlan(now),agreements:vehicles.map(item=>item.agreementId),point:' Gate B ',operation:'LOCAL',target:'3',urgent:true};

test('the team can plan a single shift for multiple transporters across EAT midnight',()=>{
  const group={id:id(),vehicleIds:[second.vehicleId,id(),first.vehicleId]};
  assert.deepEqual(groupReservations(vehicles,group),draft.agreements);
  assert.equal(draft.starts,'2099-01-03T00:00');
  assert.deepEqual(planCommand(board,draft,now).command,{
    action:'PLAN',agreementIds:draft.agreements,operation:'LOCAL',priority:'URGENT',point:'Gate B',note:'',
    startsAt:at(3),endsAt:at(243),target:3,
  });
  for(const operation of ['TERMINAL','GENERAL']){
    assert.equal(planCommand(board,{...draft,operation},now).command.target,null);
  }
  for(const invalid of ['0','-2','1.2','51','A']){
    assert.ok(planCommand(board,{...draft,target:invalid},now).error);
  }
});

test('one expired or replaced agreement or conflict prevents the whole submission',()=>{
  assert.equal(planCommand(board,{...draft,ends:fleetTimeInput(Date.parse(at(301)))},now).error,timeProblem);
  assert.equal(planCommand(board,{...draft,ends:fleetTimeInput(Date.parse(at(300)))},now).command.endsAt,at(300));
  assert.ok(planCommand(board,{...draft,agreements:[first.agreementId,first.agreementId]},now).error);
  assert.equal(planCommand({...board,vehicles:[first,{...second,agreementId:id()}]},draft,now).error,shiftConflict);
  assert.ok(planCommand(active,draft,now).error);
  assert.ok(planCommand(active,{...draft,starts:fleetTimeInput(Date.parse(at(63)))},now).command);
  assert.ok(planCommand(active,{...draft,agreements:[second.agreementId]},now).command);
  assert.ok(planCommand({...board,canPlan:false},draft,now).error);
  assert.deepEqual(liveBoard(active,Date.parse(at(300))),{...board,vehicles:[first]});
});

test('scoped boards reject an authorized response for another vehicle, workspace or role',()=>{
  const vehicleId=first.vehicleId;
  const driver={workspaceId:null,vehicleId,canPlan:false,vehicles:[],shifts:[{...assignment,canReply:true}]};
  const result=data=>({ok:true,data});
  assert.deepEqual(readBoard(result(driver),{vehicleId}),driver);
  assert.equal(readBoard(result(driver),{vehicleId:second.vehicleId}),null);
  assert.equal(readBoard(result(active),{vehicleId}),null);
  assert.equal(readBoard(result(active),{workspaceId:id()}),null);
  assert.equal(readBoard(result({...active,shifts:driver.shifts}),{workspaceId:team}),null);
  assert.equal(readBoard({ok:false,data:active},{workspaceId:team}),null);
});

test('assignment comes only from the chosen plan. Its private details never enter the URL',()=>{
  const {vehicleId}=first,shiftId=assignment.id;
  assert.equal(assignmentShift(active,team,vehicleId,shiftId,now),assignment);
  for(const [current,workspace,vehicle,shift,time] of [
    [null,team,vehicleId,shiftId],[active,id(),vehicleId,shiftId],[active,team,vehicleId,id()],
    [active,team,second.vehicleId,shiftId],[{...active,canPlan:false},team,vehicleId,shiftId],
    [active,team,vehicleId,shiftId,Date.parse(assignment.endsAt)],
    [{...active,vehicles:[{...first,until:at(59)}]},team,vehicleId,shiftId],
  ])assert.equal(assignmentShift(current,workspace,vehicle,shift,time??now),null);
  for(const native of [true,false]){
    const url=new URL(assignmentHref(active,vehicleId,shiftId,native),'https://example.test');
    assert.equal(url.pathname,native?'/business-tracking':'/app/business/tracking');
    assert.deepEqual(Object.fromEntries(url.searchParams),{workspace:team,vehicleId,vehicle:first.number,shiftId});
    assert.equal(assignmentHref(active,second.vehicleId,shiftId,native),'');
    assert.equal(assignmentHref(board,vehicleId,shiftId,native),'');
  }
});
