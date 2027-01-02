import {
  assignmentShift, fleetBoard, fleetCommand, fleetTimeInput, fleetTimeIso, type FleetBoard,
  type FleetShift, type FleetVehicle, type FleetCommand,
} from './fleet-shifts.ts';
import type {DispatchGroup} from './business-workspaces/dispatch-groups';
import {networkTrackingHref} from './tracking-sessions/network-origin.js';

export type ShiftScope = {workspaceId:string; vehicleId?:never}|{workspaceId?:never; vehicleId:string};
export {dispatchWorkflows as shiftOperations} from './business-workspaces/dispatch-groups.ts';
export const shiftStatus = {SENT:'Waiting for reply',READY:'Ready',ISSUE:'Issue reported'} as const;
export const shiftConflict='This shift changed. Refresh and try again.';
export const timeProblem='Choose a shift of up to 24 hours within the selected reservations.';

export function readBoard(body:unknown,scope:ShiftScope):FleetBoard|null {
  if (!body || typeof body!=='object' || !('ok' in body) || body.ok!==true || !('data' in body)) return null;
  const result=fleetBoard.safeParse(body.data);
  if(!result.success)return null;
  const board=result.data;
  return board.workspaceId===(scope.workspaceId??null) && board.vehicleId===(scope.vehicleId??null)?board:null;
}

// Never transfer a selection to a replacement agreement for the same vehicle.
export function liveBoard(board:FleetBoard,now:number):FleetBoard {
  const vehicles=board.vehicles.filter(item=>Date.parse(item.until)>now);
  const enabled=new Set(vehicles.map(item=>item.vehicleId));
  const shifts=board.shifts.filter(item=>Date.parse(item.endsAt)>now&&(board.vehicleId||enabled.has(item.vehicleId)));
  return {...board,vehicles,shifts};
}
export function groupReservations(vehicles:FleetVehicle[],group:DispatchGroup) {
  const members=new Set(group.vehicleIds);
  return vehicles.filter(item=>members.has(item.vehicleId)).map(item=>item.agreementId);
}

export type PlanDraft={
  agreements:string[]; starts:string; ends:string; operation:FleetShift['operation'];
  point:string; urgent:boolean; target:string; note:string;
};
export function initialPlan(now:number):PlanDraft{
  const starts=Math.ceil(now/900000)*900000;
  return {agreements:[],starts:fleetTimeInput(starts),ends:fleetTimeInput(starts+4*3600000),
    operation:'GENERAL',point:'',urgent:false,target:'',note:''};
}
export function planCommand(board:FleetBoard,draft:PlanDraft,now:number):{command:FleetCommand}|{error:string} {
  if(!board.canPlan||!board.workspaceId)return {error:'Your team cannot plan shifts.'};
  const selected=new Set(draft.agreements);
  const vehicles=board.vehicles.filter(row=>selected.has(row.agreementId));
  if(selected.size===0||selected.size>50||selected.size!==draft.agreements.length)return {error:'Select up to 50 vehicles.'};
  if(vehicles.length!==selected.size)return {error:shiftConflict};
  const startsAt=fleetTimeIso(draft.starts),endsAt=fleetTimeIso(draft.ends);
  const start=Date.parse(startsAt),end=Date.parse(endsAt);
  if(!startsAt||!endsAt||start<now-300000||end<=now||end<=start||end-start>86400000||
    vehicles.some(vehicle=>Date.parse(vehicle.until)<end))return {error:timeProblem};
  const ids=new Set(vehicles.map(row=>row.vehicleId));
  if(board.shifts.some(item=>ids.has(item.vehicleId)&&Date.parse(item.startsAt)<end&&Date.parse(item.endsAt)>start))
    return {error:'A selected vehicle already has a shift at this time.'};
  const target=draft.operation==='LOCAL'&&draft.target!==''?Number(draft.target):null;
  if(target!==null&&!/^(?:[1-9]|[1-4]\d|50)$/.test(draft.target))return {error:'Enter a whole number from 1 to 50.'};
  const parsed=fleetCommand.safeParse({
    action:'PLAN',agreementIds:draft.agreements,startsAt,endsAt,operation:draft.operation,
    point:draft.point,priority:draft.urgent?'URGENT':'NORMAL',target,note:draft.note,
  });
  return parsed.success?{command:parsed.data}:{error:'Check the reporting point and instructions.'};
}

export function assignmentHref(board:FleetBoard,vehicleId:string,shiftId:string,native=false){
  if(!board.workspaceId)return '';
  const shift=assignmentShift(board,board.workspaceId,vehicleId,shiftId);
  return shift?networkTrackingHref(native,{workspace:board.workspaceId,vehicle:shift.number,vehicleId,shiftId}):'';
}
