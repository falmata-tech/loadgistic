"use client";

import dynamic from 'next/dynamic';
import {SurfaceSkeleton} from './loading-state';

const CapacityLocationMapLeaflet=dynamic(()=>import('./capacity-location-map-leaflet').then(module=>module.CapacityLocationMapLeaflet),{ssr:false,loading:()=> <SurfaceSkeleton kind="map" className="capacity-location-map loading-map" label="Loading map"/>});
type Point={lat:number;lng:number};
type PlacePoint=Point&{place_ref?:string;label:string};
type RegularSignal={id:string;geometry:'ROUTE'|'RADIUS';route_points:PlacePoint[];area_boundary:PlacePoint[];area_center_lat?:number;area_center_lng?:number;area_center_label?:string};
export type CapacityMapSignal='CAPACITY'|'LOCATION'|'RECURRING'|'PLANNED';

export type CapacityLocationMapProps = {
  center?:Point|null;
  local?:import("@/lib/local-availability.js").LocalOffer|null;
  source?:unknown;
  exampleSource?:unknown;
  simulated?:boolean;
  radiusKm:number;
  routePoints?:PlacePoint[];
  additionalRoutes?:import('@/lib/trip-plan').OwnerRoute[];
  regularSignals?:RegularSignal[];
  availabilityStatus?:string;
  vehicle?:{configuration:string;space:number|null;updated?:string};
  showLegend?:boolean;
  showTruckLabel?:boolean;
  controlsAboveMap?:boolean;
  focusedSignal?:CapacityMapSignal|null;
  focusedPreferredId?:string;
  onSelectSignal?:(signal:CapacityMapSignal,preferredId?:string)=>void;
};

export function CapacityLocationMap(props:CapacityLocationMapProps){
  return <CapacityLocationMapLeaflet {...props}/>;
}
