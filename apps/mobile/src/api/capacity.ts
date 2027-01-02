import {locationSourceKind} from '../../../../src/lib/location-source.js';
import type {Place} from '../components/place-picker';
import type {Service} from './regular';
export type CapacityMapRoute={id?:string;kind:string;geometry?:'ROUTE'|'RADIUS';places:Place[];starts?:string|null;ends?:string|null;reserved?:number|null;inquiries?:boolean;spaceUpdatedAt?:string|null};
export type CapacitySignal = Partial<import('../../../../src/lib/capacity-operations.js').OperationSignals> & {mapRoutes?:CapacityMapRoute[]; journeyStartAt?:string; journeyEndAt?:string; id:string; status: string; visibility: string; sharingMode: string; exclusiveEmail: string; exclusiveName: string; updatedAt: string; acceptedLoads: string | null; availablePercent: number | null; availablePercentReportedAt: string; availabilityGeometry: 'ROUTE' | 'RADIUS' | null; workRadiusKm?:number; capacityAreaUntil?:string; route: Place[]; boundary: Place[]; areaCenter: Place; acceptsMultiPick: boolean; acceptsMultiDrop: boolean };
export type CapacityTruck = { externallyShareable?:boolean; id: string; label: string; platformNumber?:string; plate: string; driver: string; driverId:string;configuration:string;publishedLocationSource:'GPS'|'MOBILE'|'EXAMPLE'|null;locationIsDemo:boolean;regularServices:Service[];canLocate: boolean;canSetPhoneLocation?:boolean; dutyConfigured: boolean; selectedLocationSource?:'GPS'|'MOBILE'|null; selectedLocationPrecisionKm?:number; location: { area: string; radius: number; updatedAt: string; coordinate: number[] | null } | null; current: CapacitySignal | null };
export type CapacityReview={vehicleId:string;shipmentId:string;eventId:string;requestedAt:string;vehicle:string;ownsVehicle:boolean};
export type CapacityWorkspace = { reviews?:CapacityReview[]; profilePublished: boolean | null; canPublish: boolean; vehicles: CapacityTruck[] };

export function currentCapacityLocation(truck:CapacityTruck):CapacityTruck['location']{
 if(truck.selectedLocationSource!==undefined&&truck.selectedLocationSource!=='GPS'&&truck.selectedLocationSource!=='MOBILE')return null;
 return locationSourceKind(truck.publishedLocationSource)?truck.location:null;
}

export function currentStopLabel(current?:CapacitySignal|null){
 if(!current||!['EMPTY','PARTIAL'].includes(current.status))return null;
 if(current.acceptsMultiPick)return current.acceptsMultiDrop?'Accepts multiple pickups and drops':'Accepts multiple pickups';
 if(current.acceptsMultiDrop)return 'Accepts multiple drops';
 return current.acceptsMultiPick===false&&current.acceptsMultiDrop===false?'No additional stops':null;
}
