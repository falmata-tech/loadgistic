"use client";


import {Text,useTranslation} from '@/components/localization';
import React from 'react';
import { Circle, MapContainer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import {MapPointMarker} from './map-marker-callout-leaflet';
import { BaseMapTiles } from '@/components/base-map-tiles';
import {capacityMapColors,capacityStatusPresentation} from '@/lib/capacity-status-presentation';
import {RouteStops} from './route-stops';
import {capacityPositionSource,capacityPositionSourceLabel} from '@/lib/location-source.js';
import {CapacityRouteKey} from './capacity-route-key';
import {capacityLeafletPaint} from '@/lib/capacity-route-style.js';
import {OffsetSignalPolyline,type SignalPath} from '@/components/offset-signal-polyline';

type Point={lat:number;lng:number};type PlacePoint=Point&{label:string};type RegularSignal={id:string;geometry:'ROUTE'|'RADIUS';route_points:PlacePoint[];area_boundary:PlacePoint[];area_center_lat?:number;area_center_lng?:number;area_center_label?:string};

function Bounds({center,radiusKm,routePoints,regularSignals}:{center:Point|null;radiusKm:number;routePoints:PlacePoint[];regularSignals:RegularSignal[]}){
 const map=useMap();
 React.useEffect(()=>{
  const bounds=center?L.latLng(center.lat,center.lng).toBounds(Math.max(radiusKm,5)*2200):L.latLngBounds([]);
  routePoints.forEach(point=>bounds.extend([point.lat,point.lng]));
  regularSignals.forEach(signal=>(signal.geometry==='RADIUS'?signal.area_boundary:signal.route_points).forEach(point=>bounds.extend([point.lat,point.lng])));
  if(!bounds.isValid())return;
  const compact=map.getSize().x<=760;
  map.fitBounds(bounds,{paddingTopLeft:[compact?16:24,compact?88:76],paddingBottomRight:[compact?76:116,compact?112:94],maxZoom:11,animate:false});
 },[center?.lat,center?.lng,map,radiusKm,regularSignals,routePoints]);
 return null;
}

function ResizeMap(){const map=useMap();React.useEffect(()=>{const host=map.getContainer().parentElement;if(!host||typeof ResizeObserver==='undefined')return;let frame=0;const resize=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(()=>map.invalidateSize({animate:false,pan:true}));};const observer=new ResizeObserver(resize);observer.observe(host);resize();return()=>{observer.disconnect();window.cancelAnimationFrame(frame);};},[map]);return null;}

export function CapacityLocationMapLeaflet({center=null,source,exampleSource,simulated=false,radiusKm,routePoints=[],regularSignals=[],additionalRoutes=[],availabilityStatus='EMPTY',showLegend=true,showTruckLabel=true}:{center?:Point|null;source?:unknown;exampleSource?:unknown;simulated?:boolean;radiusKm:number;routePoints?:PlacePoint[];additionalRoutes?:import('@/lib/trip-plan').OwnerRoute[];regularSignals?:RegularSignal[];availabilityStatus?:string;showLegend?:boolean;showTruckLabel?:boolean}){
  const {t}=useTranslation();
  const capacityColor=capacityStatusPresentation[availabilityStatus==='PARTIAL'?'PARTIAL':availabilityStatus==='OFF_DUTY'?'OFF_DUTY':'EMPTY'].color;
  const sourcePosition={source,exampleSource,simulated,latitude:center?.lat,longitude:center?.lng};
  const device=capacityPositionSource(sourcePosition),sourceLabel=capacityPositionSourceLabel(sourcePosition);
  const currentTooltipClass='capacity-route-tooltip current';
  const currentPath:SignalPath|undefined=routePoints.length>=2?{positions:routePoints.map(point=>[point.lat,point.lng]),closed:false,offset:-6}:undefined;
  const nextPaths:SignalPath[]=additionalRoutes.map((r,i)=>({positions:r.route_points.map(p=>[p.lat,p.lng]),closed:false,offset:i%2?-18:6}));
  const allPaths=currentPath?[currentPath,...nextPaths]:nextPaths;
  const mapCenter=center||routePoints[0]||regularSignals.flatMap(signal=>signal.geometry==='RADIUS'?signal.area_boundary:signal.route_points)[0]||{lat:9.03,lng:38.74};
  return <div className="capacity-location-map" aria-label={center?t('Approximate vehicle location within {distance} km',{distance:radiusKm}):t('Capacity coverage')}>
    <MapContainer center={[mapCenter.lat,mapCenter.lng]} zoom={8} minZoom={2} maxZoom={13} scrollWheelZoom={false} dragging>
      <BaseMapTiles/>
      <ResizeMap/>
      <Bounds center={center} radiusKm={radiusKm} routePoints={[...routePoints,...additionalRoutes.flatMap(r=>r.route_points)]} regularSignals={regularSignals}/>
      {center?<Circle center={[center.lat,center.lng]} radius={radiusKm*1000} pathOptions={{color:capacityMapColors.location,weight:7,fill:false,dashArray:'7 7'}}><Tooltip className="capacity-route-tooltip location"><Text message="Approximate vehicle location"/><br/><Text message="Within {distance} km · not an exact position" values={{distance:radiusKm}}/></Tooltip></Circle>:null}
      {routePoints.length>=2?<OffsetSignalPolyline offset={-6} positions={routePoints.map(point=>[point.lat,point.lng])} pathOptions={{className:'capacity-setting-current-route',...capacityLeafletPaint('current'),opacity:1}}><Tooltip className={currentTooltipClass}><Text message="Current route"/><br/><RouteStops labels={routePoints.map(point=>point.label)} kind="current"/></Tooltip></OffsetSignalPolyline>:null}
      {nextPaths.map((path,i)=>{const r=additionalRoutes[i],legIndex=r.kind==='leg'?additionalRoutes.slice(0,i).filter(route=>route.kind==='leg').length:undefined;return <OffsetSignalPolyline key={r.id} legIndex={legIndex} positions={path.positions} offset={path.offset} avoid={allPaths.slice(0,i+(currentPath?1:0))} pathOptions={{...capacityLeafletPaint(r.kind==='leg'?'leg':'regular',legIndex)}}><Tooltip><Text message={r.kind==='leg'?'Planned route':'Preferred route'}/>{legIndex===undefined?'':' '+(legIndex+1)}<br/><RouteStops labels={r.route_points.map(p=>p.label)} kind={r.kind==='leg'?'leg':'regular'} routeIndex={legIndex}/>{r.kind==='leg'?<><br/><Text message={r.inquiries?'Open to freight inquiries':'Route information only'}/></>:null}</Tooltip></OffsetSignalPolyline>;})}
      {regularSignals.map(signal=>signal.geometry==='RADIUS'?<OffsetSignalPolyline key={signal.id} avoid={allPaths} closed offset={12} positions={signal.area_boundary.map(point=>[point.lat,point.lng])} pathOptions={{className:'capacity-setting-corridor-area',...capacityLeafletPaint('regular'),fill:false}}><Tooltip className="capacity-route-tooltip regular"><Text message="Preferred area"/><br/>{signal.area_center_label}<ul className="signal-area-places">{signal.area_boundary.map((point,index)=><li key={index}>{point.label}</li>)}</ul></Tooltip></OffsetSignalPolyline>:<OffsetSignalPolyline key={signal.id} avoid={allPaths} offset={6} positions={signal.route_points.map(point=>[point.lat,point.lng])} pathOptions={{className:'capacity-setting-corridor-route',...capacityLeafletPaint('regular')}}><Tooltip className="capacity-route-tooltip regular"><Text message="Preferred route"/><br/><RouteStops labels={signal.route_points.map(point=>point.label)} kind="regular"/></Tooltip></OffsetSignalPolyline>)}
      {center?<MapPointMarker position={[center.lat,center.lng]} radius={9} weight={4} fill={capacityMapColors.location} halo={capacityColor} className="capacity-setting-truck-marker" device={device} label={[t('Approximate vehicle location'),sourceLabel&&t(sourceLabel)].filter(Boolean).join(' · ')}>{showTruckLabel?<Tooltip className="capacity-setting-truck-label" permanent direction="top" offset={[0,-9]}>{sourceLabel?<Text message={sourceLabel}/>:<Text message="Vehicle area"/>}</Tooltip>:<Tooltip direction="top" offset={[0,-9]}><Text message="Approximate vehicle location"/></Tooltip>}</MapPointMarker>:null}
    </MapContainer>
    {showLegend?<div className="capacity-map-key">{center?<>{availabilityStatus!=='OFF_DUTY'?<span><i className={`truck ${availabilityStatus==='PARTIAL'?'partial-truck':'empty-truck'}`}/>{availabilityStatus==='PARTIAL'?<Text message="Partial"/>:<Text message="Empty"/>}<Text message=" vehicle marker"/></span>:null}<span><i/><Text message="Approximate location radius"/></span></>:null}{routePoints.length>=2?<CapacityRouteKey kind="current"/>:null}{additionalRoutes.filter(r=>r.kind==='leg').map((r,i)=><CapacityRouteKey key={r.id} kind="leg" index={i}/>)}{(regularSignals.some(signal=>signal.geometry==='ROUTE')||additionalRoutes.some(route=>route.kind!=='leg'))?<CapacityRouteKey kind="regular"/>:null}{regularSignals.some(signal=>signal.geometry==='RADIUS')?<span><i className="corridor"/><Text message="Preferred area"/></span>:null}</div>:null}
  </div>;
}
