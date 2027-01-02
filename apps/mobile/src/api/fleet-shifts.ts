import type {FleetBoard} from '../../../../src/lib/fleet-shifts.ts';
import {
 initialPlan,liveBoard,type ShiftScope,
} from '../../../../src/lib/fleet-shift-model.ts';
import type {AccountSession} from '../session/contract';

// Keep the web and native planner on the same reservation, timing, conflict
// and assignment rules. Only session scope and wake-up scheduling are native.
export {
 assignmentHref,groupReservations,planCommand,readBoard as readShiftBoard,shiftOperations,shiftStatus as shiftStatuses,
 type PlanDraft as ShiftDraft,type ShiftScope,
} from '../../../../src/lib/fleet-shift-model.ts';

export const shiftPath=(scope:ShiftScope)=>scope.workspaceId
 ?'/api/fleet-shifts?workspaceId='+encodeURIComponent(scope.workspaceId)
 :'/api/fleet-shifts?vehicleId='+encodeURIComponent(scope.vehicleId||'');

export function shiftSessionKey(session:AccountSession|null,scope:ShiftScope){
 if(session?.state!=='ACTIVE')return '';
 const user=session.user,team=user.selectedBusinessWorkspace;
 if(scope.workspaceId){
  if(user.role!=='CUSTOMER'||team?.id!==scope.workspaceId||!team.permissions.capacity||!team.permissions.tracking)return '';
  return [user.id,team.id,team.membershipRevision,user.hideExamples].join(':');
 }
 return scope.vehicleId&&['DRIVER','TRANSPORTER'].includes(user.role)
  ?[user.id,scope.vehicleId,user.hideExamples].join(':'):'';
}

export function liveShiftBoard(board:FleetBoard,now=Date.now()){
 const {vehicles,shifts}=liveBoard(board,now);
 const deadline=Math.min(...vehicles.map(item=>Date.parse(item.until)),
  shifts.reduce((next,row)=>Math.min(next,Date.parse(row.endsAt)),Infinity));
 return {vehicles,shifts,deadline};
}

export function newShift(agreements:string[]=[],now=Date.now()){
 return {...initialPlan(now),agreements};
}
