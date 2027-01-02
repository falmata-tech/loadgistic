import type {TripLeg,TripPlace} from './trip-plan';
export type FleetMapCoverage={id:string;geometry:'ROUTE'|'RADIUS';route_points:TripPlace[];area_boundary:TripPlace[]};
export type FleetMapVehicle={
 id:string;label:string;number:string;plate?:string;configuration:string;publicationState:string;externallyShareable?:boolean;
 driver:{id:string;name:string;phone:string|null}|null;canStartTracking:boolean;reportedSpace?:boolean;
 locationSource?:'GPS'|'MOBILE'|null;
 location:{coordinate:[number,number];area:string;radiusKm:number;updatedAt:string;source:'GPS'|'MOBILE'|null;simulated:boolean}|null;
 capacity:{id:string;status:'EMPTY'|'PARTIAL'|'FULL'|'OFF_DUTY';availablePercent:number|null;availablePercentReportedAt:string|null;updatedAt:string|null;
  acceptsMultiPick:boolean;acceptsMultiDrop:boolean;acceptsFullLoad:boolean;acceptsPartialLoad:boolean;
  pickupSlots?:number;depotStage?:import('./capacity-operations.js').DepotStage;operationsUntil?:string;
  localArea?:import('./local-availability.js').LocalOffer;
  currentRoute:{id:string;points:TripPlace[];starts:string|null;ends:string|null}|null;
  plannedRoutes:TripLeg[];preferredCoverage:FleetMapCoverage[];proofAvailable:boolean;
 }|null;
 preferredCoverage:FleetMapCoverage[];
};
export function projectFleetMap(workspace:unknown):FleetMapVehicle[];
export function fleetMapRefreshResult(status:number,body:unknown,actorId:string):{kind:'ready';items:FleetMapVehicle[]}|{kind:'denied'}|{kind:'unavailable'};
