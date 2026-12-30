import {availableSpacePercent} from './capacity-space-estimate.js';

type Stop={label?:string};
type PlannedLeg={routeId?:string;points?:Stop[];reserved?:number|null};
type DispatchTrip={
  matchedPreferred?:boolean;
  currentVisible:boolean;
  matchedRoutes?:string[];
  plannedLegs?:PlannedLeg[];
  currentPoints?:Stop[];
  status?:string;
  availablePercent?:number|null;
  availablePercentReportedAt?:string|null;
};
type Summary={kind:'preferred'|'hidden'|'planned'|'current';percent:number|null;points:Stop[]};

// The pin describes the vehicle now. The list compares the trip that qualified
// for the search. Keep current first when both trips matched, and never borrow
// a current percentage when a matched leg is missing or has no estimate.
export function dispatchRowTrip(item:DispatchTrip):Summary {
  if(item.matchedPreferred)return {kind:'preferred',percent:null,points:[]};
  if(!item.currentVisible)return {kind:'hidden',percent:null,points:[]};
  const matches=item.matchedRoutes;
  if(matches?.length&&!matches.includes('current')){
    const planned=item.plannedLegs?.[0];
    const leg=planned?.routeId&&matches.includes(planned.routeId)?planned:null;
    const reserved=leg?.reserved;
    const percent=typeof reserved==='number'&&Number.isInteger(reserved)&&reserved>=0&&reserved<=100
      ?100-reserved:null;
    return {kind:'planned',percent,points:leg?.points||[]};
  }
  return {kind:'current',points:item.currentPoints||[],
    percent:availableSpacePercent(item.status,item.availablePercent,item.availablePercentReportedAt)};
}
