import {reconcileCapacityMapWindow} from '../../../../src/lib/capacity-map-loading.js';
export {currentCapacitySelection} from '../../../../src/lib/capacity-map-loading.js';

export type CapacityRefreshResult<T>={key:string;items:T[];loading:boolean;error:string};
export type CapacityRefreshUpdate<T>={phase:'page'|'complete';items:T[]}|{phase:'failed'|'denied';error:string};
type MapSignal={id:string;exclusiveToWorkspace?:boolean;dedicatedUntil?:string};

/** Keep the map in place while a previously confirmed exclusive claim is rechecked. */
export function pauseCapacityRefreshResult<T extends MapSignal>(previous:CapacityRefreshResult<T>|null):CapacityRefreshResult<T>|null{
 if(!previous?.items.some(item=>item.exclusiveToWorkspace===true||item.dedicatedUntil))return previous;
 return {...previous,items:previous.items.map(item=>item.exclusiveToWorkspace===true||item.dedicatedUntil
  ?{...item,exclusiveToWorkspace:undefined,dedicatedUntil:undefined}:item)};
}

/** Result updates are bound to one actor/audience/filter permission scope. */
export function capacityRefreshResult<T extends MapSignal>(previous:CapacityRefreshResult<T>|null,key:string,update:CapacityRefreshUpdate<T>):CapacityRefreshResult<T>{
 if('items' in update)return {key,items:reconcileCapacityMapWindow(previous?.key===key?previous.items:[],update.items,null,update.phase==='complete'),loading:update.phase==='page',error:''};
 const lastKnown=previous?.key===key?pauseCapacityRefreshResult(previous):null;
 return {key,items:update.phase==='denied'?[]:lastKnown?.items||[],loading:false,error:update.error};
}
