import {DEPOT_STAGE_LABELS, MAX_PICKUP_SLOTS} from './capacity-operations.js';

// One report can serve several groups. A group chooses a question, never an
// answer. Only the explicit visitor preview may use the fictional roster.
const shortStage = {
  TO_DEPOT:'On the way', WAITING:'Waiting', READY:'Ready', DEPARTED:'Left depot',
};

function exampleFacts(row, group) {
  if (row.account_is_demo!==true || typeof row.platform_number!=='string' || !row.platform_number || !['express','depot'].includes(group)) return null;
  // Stable across map moves and refreshes. A missing report is intentional.
  let seed=0;
  for (const c of row.platform_number) seed=(seed*31+c.charCodeAt(0))%997;
  return {pickup_slots:[2,0,3,0,undefined,4][seed%6],
    depot_stage:['READY','TO_DEPOT','WAITING','DEPARTED',undefined,'WAITING'][seed%6]};
}

export function dispatchSignal(item,exampleGroup='',now=Date.now()) {
  if (!item || item.dispatch_unavailable || item.map_position_only || item.matched_preferred ||
    item.current_signal_geometry_visible===false ||
    (item.matched_routes?.length && !item.matched_routes.includes('current')) ||
    (item.status!==undefined && !['EMPTY','PARTIAL'].includes(item.status))) return null;
  const preview=exampleGroup?exampleFacts(item,exampleGroup):null;
  const operation=preview?(exampleGroup==='express'?'LOCAL':'TERMINAL'):item.dispatch_operation;
  if (operation!=='LOCAL' && operation!=='TERMINAL') return null;
  const until=Date.parse(item.operations_until);
  const offerActive=!item.capacity_area_until || Date.parse(item.capacity_area_until)>now;
  const valid=offerActive && (preview || (!item.capacity_confirmation_needed && until>now));
  const data=valid?(preview||item):{};
  const end=preview?null:Math.min(until,item.capacity_area_until?Date.parse(item.capacity_area_until):Infinity);
  if (operation==='LOCAL') {
    const count=data.pickup_slots;
    if (!Number.isInteger(count) || count<0 || count>MAX_PICKUP_SLOTS) {
      return {kind:'pickup',label:'Pickup slots not reported',compact:'Not reported',reported:false,until:null};
    }
    return {kind:'pickup',label:'Pickup slots: {count}',compact:'Pickup slots: {count}',
      reported:true,values:{count},until:end,code:count===0?'closed':'open'};
  }
  const stage=data.depot_stage;
  if (typeof stage!=='string'||!Object.hasOwn(shortStage,stage)) {
    return {kind:'depot',label:'Depot status not reported',compact:'Not reported',reported:false,until:null};
  }
  return {kind:'depot',label:DEPOT_STAGE_LABELS[stage],compact:shortStage[stage],code:stage,reported:true,until:end};
}

// Summarize only the visible, authorized result set. One vehicle can match
// multiple routes. Missing information never counts as "ready" or zero.
export function dispatchCohort(items,group='',now=Date.now()){
  const seen=new Set(),counts=new Map();
  let kind=null;
  for (const item of items) {
    const id=item.vehicle_id||item.id;
    const signal=dispatchSignal(item,group,now);
    if(!id || !signal || seen.has(id))continue;
    if(kind && kind!==signal.kind)return null;
    kind=signal.kind;
    seen.add(id);
    const code=signal.code||'unknown';
    counts.set(code,(counts.get(code)||0)+1);
  }
  if(!kind||!seen.size)return null;
  const order=kind==='pickup'?['open','closed','unknown']:['READY','WAITING','TO_DEPOT','DEPARTED','unknown'];
  const labels={...shortStage,open:'Taking pickups',closed:'No more pickups',unknown:'Not reported'};
  return {kind,total:seen.size,choices:order.filter(code=>counts.has(code))
    .map(code=>({code,label:labels[code],count:counts.get(code)}))};
}
