import {capacityJourneyInput,capacityJourneyTime} from './capacity-journey.js';

export const MAX_UPCOMING_ROUTES=1;
export const ROUTE_LIMIT_MESSAGE='You can save one planned route. Start or remove it before adding another.';
export const PLANNED_DEPARTURE_MESSAGE='Set the planned departure at or after the current route’s expected arrival.';
export function tripTimestamp(value:string|null|undefined){
 try{return Date.parse(capacityJourneyTime(value));}catch{return NaN;}
}
export type TripPlace={place_ref:string;label:string;lng:number;lat:number};
export type TripLeg={route_id?:string;reserved?:number|null;space_updated_at?:string|null;route_points:TripPlace[];starts:string|null;ends:string|null;inquiries:boolean};
export type OwnerRoute={id:string;kind:'leg'|'preferred';route_points:TripPlace[];inquiries?:boolean};
export function ownerMapRoutes(current?:{planned_legs?:TripLeg[];fleet_corridors?:{id:string;route_points:TripPlace[]}[]}|null):OwnerRoute[]{
 return [...(current?.planned_legs||[]).map((leg,i)=>({id:'leg-'+i,kind:'leg' as const,route_points:leg.route_points,inquiries:leg.inquiries})),
  ...(current?.fleet_corridors||[]).map(r=>({...r,kind:'preferred' as const}))];
}
export type TripPlan={current_id?:string;current_ends_at?:string|null;assignment:string;revision:number;primary:TripPlace[];legs:TripLeg[];needsPlanReview?:boolean};
export type TripLegInput={route_id?:string;reserved?:number|null;confirm_estimate?:boolean;points:{placeRef:string}[];starts:string;ends:string;inquiries:boolean};
export function tripLegInput(leg:TripLeg):TripLegInput{
 return {route_id:leg.route_id,reserved:leg.reserved??null,points:leg.route_points.map(p=>({placeRef:p.place_ref})),starts:leg.starts||'',ends:leg.ends||'',inquiries:leg.inquiries};
}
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
