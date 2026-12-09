"use client";

import dynamic from 'next/dynamic';
import {SurfaceSkeleton} from './loading-state';

const CapacityLocationMapLeaflet=dynamic(()=>import('./capacity-location-map-leaflet').then(module=>module.CapacityLocationMapLeaflet),{ssr:false,loading:()=> <SurfaceSkeleton kind="map" className="capacity-location-map loading-map" label="Loading capacity map"/>});
type Point={lat:number;lng:number};
type PlacePoint=Point&{place_ref?:string;label:string};
type RegularSignal={id:string;geometry:'ROUTE'|'RADIUS';route_points:PlacePoint[];area_boundary:PlacePoint[];area_center_lat?:number;area_center_lng?:number;area_center_label?:string};
export type CapacityMapSignal='CAPACITY'|'LOCATION'|'RECURRING'|'PLANNED';

export function CapacityLocationMap({center=null,source,exampleSource,simulated=false,radiusKm,routePoints=[],regularSignals=[],additionalRoutes=[],availabilityStatus='EMPTY',showLegend=true,showTruckLabel=true,controlsAboveMap=false,onSelectSignal}:{center?:Point|null;source?:unknown;exampleSource?:unknown;simulated?:boolean;radiusKm:number;routePoints?:PlacePoint[];additionalRoutes?:import('@/lib/trip-plan').OwnerRoute[];regularSignals?:RegularSignal[];availabilityStatus?:string;showLegend?:boolean;showTruckLabel?:boolean;controlsAboveMap?:boolean;onSelectSignal?:(signal:CapacityMapSignal)=>void}){
  return <CapacityLocationMapLeaflet additionalRoutes={additionalRoutes} source={source} exampleSource={exampleSource} simulated={simulated} center={center} radiusKm={radiusKm} routePoints={routePoints} regularSignals={regularSignals} availabilityStatus={availabilityStatus} showLegend={showLegend} showTruckLabel={showTruckLabel} controlsAboveMap={controlsAboveMap} onSelectSignal={onSelectSignal}/>;
}
