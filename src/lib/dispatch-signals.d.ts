import type {ExampleDispatchGroup} from './dispatch-examples.js';
export type DispatchSignalRow={
  dispatch_operation?:string|null; depot_stage?:string|null; pickup_slots?:number|null;
  operations_until?:string|null; capacity_area_until?:string|null; capacity_confirmation_needed?:boolean;
  dispatch_unavailable?:boolean; current_signal_geometry_visible?:boolean; map_position_only?:boolean;
  matched_routes?:string[]; matched_preferred?:boolean; status?:string; account_is_demo?:boolean;
  platform_number?:string; vehicle_id?:string; id?:string;
};
export type DispatchSignal={
  kind:'pickup'|'depot'; label:string; compact:string; reported:boolean;
  code?:string; until:number|null; values?:{count:number};
};
export function dispatchSignal(item:DispatchSignalRow,exampleGroup?:ExampleDispatchGroup,now?:number):DispatchSignal|null;
export function dispatchCohort(items:readonly DispatchSignalRow[],group?:ExampleDispatchGroup,now?:number):
 {kind:'pickup'|'depot';total:number;choices:{code:string;label:string;count:number}[]}|null;
