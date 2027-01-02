import type {FleetMapVehicle} from '../../../../src/lib/fleet-map.js';
import type {TripPlace} from '../../../../src/lib/trip-plan';
import {externalDestination} from './public-content.ts';

export type FleetMapCoordinate=[number,number];
type FleetLocation={coordinate:FleetMapCoordinate;radiusKm:number;area:string;updatedAt:string;source:'GPS'|'MOBILE'|'EXAMPLE'|null;exampleSource?:'GPS'|'MOBILE'};
export type FleetMapRoute={id?:string;localArea?:import('../../../../src/lib/local-availability.js').LocalOffer;kind:'current'|'planned'|'preferred';geometry:'ROUTE'|'RADIUS';stops:{coordinate:FleetMapCoordinate;label:string}[];starts?:string|null;ends?:string|null;reserved?:number|null};
export type FleetMapItem=Partial<import('../../../../src/lib/capacity-operations.js').OperationSignals>&{
 id:string;title:string;number:string;configuration:string;driver:string;driverId:string;phone:string;
 privateVehicle?:boolean;status:string|null;availablePercent:number|null;availablePercentReportedAt:string;
 locationSource?:'GPS'|'MOBILE'|null;location:FleetLocation|null;routes:FleetMapRoute[];canStartTracking:boolean;
};

function validCoordinate([longitude,latitude]:FleetMapCoordinate){
 return Number.isFinite(longitude)&&Math.abs(longitude)<=180&&Number.isFinite(latitude)&&Math.abs(latitude)<=90;
}
function mapRoute(kind:FleetMapRoute['kind'],geometry:FleetMapRoute['geometry'],points:TripPlace[],window?:Pick<FleetMapRoute,'id'|'starts'|'ends'|'reserved'>):FleetMapRoute[]{
 const minimum=geometry==='RADIUS'?3:2;
 if(points.length<minimum||!points.every(point=>point.label&&validCoordinate([point.lng,point.lat])))return [];
 return [{kind,geometry,stops:points.map(point=>({coordinate:[point.lng,point.lat],label:point.label})),...window}];
}

export function fleetMapItem(vehicle:FleetMapVehicle):FleetMapItem{
 const {id,label,number,configuration,driver,capacity,location,canStartTracking}=vehicle;
 const routes:FleetMapRoute[]=[...(capacity?[
  ...(capacity.localArea?[{kind:'current' as const,geometry:'RADIUS' as const,localArea:capacity.localArea,stops:[]}]:[]),
  ...(capacity.currentRoute?mapRoute('current','ROUTE',capacity.currentRoute.points,{id:capacity.currentRoute.id,starts:capacity.currentRoute.starts,ends:capacity.currentRoute.ends}):[]),
  ...capacity.plannedRoutes.flatMap(route=>mapRoute('planned','ROUTE',route.route_points,{id:route.route_id,starts:route.starts,ends:route.ends,reserved:route.reserved})),
 ]:[]),...(vehicle.preferredCoverage??capacity?.preferredCoverage??[]).flatMap(route=>mapRoute('preferred',route.geometry,route.geometry==='ROUTE'?route.route_points:route.area_boundary,{id:route.id}))];
 const publishedLocation=location&&validCoordinate(location.coordinate)&&Number.isFinite(location.radiusKm)&&location.radiusKm>0?
  {coordinate:location.coordinate,area:location.area,radiusKm:location.radiusKm,updatedAt:location.updatedAt,source:location.simulated?'EXAMPLE' as const:location.source,
   ...(location.simulated&&location.source?{exampleSource:location.source}:{})}:null;
 return {id,title:label,number,configuration,driver:driver?.name||'',driverId:driver?.id||'',phone:driver?.phone?externalDestination(`tel:${driver.phone}`)?.slice(4)||'':'',canStartTracking,
  privateVehicle:vehicle.publicationState==='LIVE'&&vehicle.externallyShareable===false,
  ...(capacity?.operationsUntil?{operationsUntil:capacity.operationsUntil,pickupSlots:capacity.pickupSlots,depotStage:capacity.depotStage}:{}),
  locationSource:vehicle.locationSource,location:publishedLocation,routes,status:capacity?.status??null,availablePercent:capacity?.availablePercent??null,availablePercentReportedAt:capacity?.availablePercentReportedAt??''};
}
