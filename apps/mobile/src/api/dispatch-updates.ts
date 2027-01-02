import {operationFields,type DepotStage} from '../../../../src/lib/capacity-operations.js';
import {dispatchSignal,type DispatchSignalRow} from '../../../../src/lib/dispatch-signals.js';
import type {ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import type {CapacitySignal} from './public-capacity';

export type DispatchDraft={pickup?:string;depot?:DepotStage};

// Blank means unknown. Zero is an explicit report. Never renew old values
// just because the caller republished unrelated details.
export function dispatchUpdateInput(status:string,draft:DispatchDraft){
 if(status!=='EMPTY'&&status!=='PARTIAL')return {};
 try{
  const fields=operationFields({status,pickupSlots:draft.pickup?.trim()||undefined,depotStage:draft.depot});
  return {
   ...(fields.pickup_slots!==undefined?{pickupSlots:fields.pickup_slots}:{}),
   ...(fields.depot_stage?{depotStage:fields.depot_stage}:{}),
  };
 }catch{return null;}
}

export function dispatchUpdateRow(item:CapacitySignal):DispatchSignalRow{
 return {
  id:item.id,vehicle_id:item.vehicleId,platform_number:item.platformNumber,account_is_demo:item.accountIsDemo,
  status:item.status,matched_routes:item.matchedRoutes,matched_preferred:item.matchedPreferred,
  current_signal_geometry_visible:item.currentVisible,capacity_confirmation_needed:item.capacityConfirmationNeeded,
  capacity_area_until:item.localArea?.until,dispatch_unavailable:item.dispatchUnavailable,map_position_only:item.mapPositionOnly,
  dispatch_operation:item.dispatchOperation,pickup_slots:item.pickupSlots,depot_stage:item.depotStage,
  operations_until:item.operationsUntil,
 };
}

// Use the same clock for filter totals, row labels and their next refresh,
// including a deadline on a vehicle currently hidden by the active filter.
export function dispatchReadings(items:CapacitySignal[],exampleGroup:ExampleDispatchGroup='',now=Date.now()){
 const rows=items.map(dispatchUpdateRow);
 const readings=new Map(rows.map(row=>[row.id,dispatchSignal(row,exampleGroup,now)]));
 let next=Infinity;
 for(const signal of readings.values())if(signal?.until)next=Math.min(next,signal.until);
 return {rows,readings,now,deadline:Number.isFinite(next)?new Date(next).toISOString():undefined};
}
