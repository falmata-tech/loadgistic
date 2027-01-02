import {capacityJourneyInput,capacityJourneyTime} from './capacity-journey.js';
import {isValidCoordinate} from './location-privacy.js';

export const MAX_UPCOMING_ROUTES=1;
export const ROUTE_LIMIT_MESSAGE='You can save one planned route. Start or remove it before adding another.';
export const PLANNED_DEPARTURE_MESSAGE='Set the planned departure at or after the current route’s expected arrival.';
export function tripTimestamp(value:string|null|undefined){
 // PostgreSQL can return microseconds. JS timers only use milliseconds.
 // Normalize saved timestamps with an explicit zone, leaving form validation strict.
 const time=typeof value==='string'?value.replace(/(\.\d{3})\d{1,3}(?=Z$|[+-]\d{2}:\d{2}$)/,'$1'):value;
 try{return Date.parse(capacityJourneyTime(time));}catch{return NaN;}
}
export type TripPlace={place_ref:string;label:string;lng:number;lat:number};
export type TripLeg={route_id?:string;reserved?:number|null;space_updated_at?:string|null;route_points:TripPlace[];starts:string|null;ends:string|null;inquiries:boolean};
export type OwnerRoute={id:string;kind:'leg'|'preferred';route_points:TripPlace[];inquiries?:boolean};
export function ownerMapRoutes(current?:{planned_legs?:TripLeg[];fleet_corridors?:{id:string;route_points:TripPlace[]}[]}|null):OwnerRoute[]{
 const leg=current?.planned_legs?.[0];
 return [...(leg?[{id:leg.route_id||'planned',kind:'leg' as const,route_points:leg.route_points,inquiries:leg.inquiries}]:[]),
  ...(current?.fleet_corridors||[]).map(r=>({...r,kind:'preferred' as const}))];
}

type SavedPlace=Omit<TripPlace,'place_ref'>&{place_ref?:string};
type SavedCoverage={id:string;geometry?:'ROUTE'|'RADIUS';route_points?:SavedPlace[];area_boundary?:SavedPlace[]};
type PairCoverage=SavedCoverage&{vehicle_id:string;driver_user_id:string};
type DriverCoverage={id:string;geometry:'ROUTE'|'RADIUS';route_points:TripPlace[];area_boundary:TripPlace[];editable:boolean};

function coverageKey(geometry:DriverCoverage['geometry'],places:string[]){
 // A two-way route can be saved in either direction. An area can also
 // start at any boundary town. Keep the displayed order exactly as saved.
 const directions=[places,[...places].reverse()];
 const orders=geometry==='ROUTE'?directions:directions.flatMap(order=>order.map((_,i)=>[...order.slice(i),...order.slice(0,i)]));
 return geometry+':'+orders.map(order=>JSON.stringify(order)).sort()[0];
}

/** Read only the selected assignment's already scoped signals and capacity.
 * Only the pair record can enter its editor, subject to the caller's role.
 * Fleet corridors remain read-only even when there is no pair record. */
export function driverPreferredCoverage(regularSignals:readonly PairCoverage[],current?:{
 vehicle_id?:string;driver_user_id?:string;fleet_corridors?:SavedCoverage[];
}|null):DriverCoverage[]{
 const result:DriverCoverage[]=[],ids=new Set<string>(),shapes=new Set<string>();
 function append(item:SavedCoverage,editable:boolean){
  if(typeof item?.id!=='string'||!item.id.trim()||ids.has(item.id))return;
  const geometry=item.geometry??'ROUTE';
  if(geometry!=='ROUTE'&&geometry!=='RADIUS')return;
  const area=geometry==='RADIUS',saved=area?item.area_boundary:item.route_points;
  if(!Array.isArray(saved)||saved.length<(area?3:2))return;
  const points:TripPlace[]=[];
  for(const point of saved){
   if(typeof point?.label!=='string'||!point.label.trim()||!isValidCoordinate(point.lat,point.lng))return;
   points.push({place_ref:typeof point.place_ref==='string'?point.place_ref:'',label:point.label,lat:point.lat,lng:point.lng});
  }
  // Older saved map points may carry only labels and rounded coordinates.
  const keys=[coverageKey(geometry,points.map(p=>JSON.stringify([p.label,p.lat,p.lng])))];
  if(points.every(p=>p.place_ref))keys.push(coverageKey(geometry,points.map(p=>p.place_ref)));
  if(keys.some(key=>shapes.has(key)))return;
  ids.add(item.id);
  for(const key of keys)shapes.add(key);
  result.push({id:item.id,geometry,route_points:area?[]:points,area_boundary:area?points:[],editable});
 }
 const pair=regularSignals.filter(item=>item?.vehicle_id&&item.driver_user_id
  &&(!current?.vehicle_id||item.vehicle_id===current.vehicle_id)
  &&(!current?.driver_user_id||item.driver_user_id===current.driver_user_id));
 for(const item of pair)append(item,pair.length===1);
 if(Array.isArray(current?.fleet_corridors))for(const item of current.fleet_corridors)append(item,false);
 return result;
}

export type TripPlan={current_id?:string;current_ends_at?:string|null;assignment:string;revision:number;primary:TripPlace[];legs:TripLeg[]};
export const validSpaceEstimate=(text:string)=>/^(100|[1-9]?[0-9])$/.test(text);
export function plannedTripScheduleError(starts:string,ends:string,currentEndsAt?:string|null){
 if(!starts&&!ends)return '';
 if(!starts||!ends||capacityJourneyInput(starts)!==starts||capacityJourneyInput(ends)!==ends)return 'Enter a valid journey date and time.';
 if(ends<=starts)return 'Journey arrival must be after departure.';
 return tripTimestamp(starts)<tripTimestamp(currentEndsAt)?PLANNED_DEPARTURE_MESSAGE:'';
}
export function startTripCommand(plan:TripPlan,routeId:string,free:string,loadType:string){
 return {action:'START',assignment:plan.assignment,revision:plan.revision,current_id:plan.current_id??null,route_id:routeId,available_percent:Number(free),
  ...(free==='100'?{accepted_loads:loadType}:{})};
}
export const tripPlanPath=(vehicle:string)=>'/api/mobile/capacity/trip-plan?vehicle='+encodeURIComponent(vehicle);
