"use client";
import {DisplayDate} from '@/components/display-date';
import {capacityMapColors} from '@/lib/capacity-status-presentation';


import {Text,useTranslation} from '@/components/localization';
import React from 'react';
import {Circle,MapContainer,Polyline,Tooltip,useMap} from 'react-leaflet';
import L from 'leaflet';
import { BaseMapTiles } from '@/components/base-map-tiles';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import type {TrackingRoutePoint,TrackingReportedLocation,TrackingPublicTruck} from './tracking-map-data';
import {locationSourceLabel,locationSourceColor,locationSourceSvg} from '@/lib/location-source.js';
import sourceStyles from './location-source-badge.module.css';
import {MapPointMarker,MapCalloutMarker} from './map-marker-callout-leaflet';
import markerStyles from './tracking-location-map.module.css';
import {MapZoomControls} from './map-zoom-controls';

// Only known artwork and normalized published provenance enter this markup.
export function trackingMarkerContent(configuration:string|undefined,source:unknown,t:(value:string)=>string=value=>value){
 const label=locationSourceLabel(source),escaped=label?t(label).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!)):'';
 const badge=label?`<span class="${sourceStyles.badge}" style="color:${locationSourceColor(source)}" title="${escaped}">${locationSourceSvg(source)}</span>`:'';
 return `<span class="${markerStyles.frame}"><img class="${markerStyles.image}" src="${vehicleConfigurationImage(configuration)}" alt=""/>${badge}</span>`;
}

function FitShipment({route,location}:{route:TrackingRoutePoint[];location:TrackingReportedLocation|null}){
  const map=useMap();
  // Polling returns new record objects even when the map geometry is unchanged.
  // Preserve the reader's pan/zoom until a route, position or radius really changes.
  const geometry=JSON.stringify({route:route.map(point=>point.coordinate),location:location?[...location.coordinate,location.radiusKm]:null});
  React.useEffect(()=>{
    const points=JSON.parse(geometry) as {route:[number,number][];location:[number,number,number]|null};
    const fit=()=>{
      map.invalidateSize({animate:false,pan:false});
      const bounds=L.latLngBounds(points.route.map(point=>[point[1],point[0]]));
      if(points.location)bounds.extend(L.latLng(points.location[1],points.location[0]).toBounds(points.location[2]*2000));
      if(bounds.isValid())map.fitBounds(bounds.pad(.12),{animate:false,maxZoom:10,paddingTopLeft:[32,130],paddingBottomRight:[32,110]});
    };
    const host=map.getContainer(),observer=new ResizeObserver(fit);observer.observe(host);fit();
    return()=>observer.disconnect();
  },[geometry,map]);
  return null;
}

export default function TrackingLocationMapLeaflet({route,location,locationLabel,radiusLabel,truck,onTruckClick}:{route:TrackingRoutePoint[];location:TrackingReportedLocation|null;locationLabel:string;radiusLabel:string;truck:TrackingPublicTruck|null;onTruckClick:()=>void}){
  const {t}=useTranslation();
  // Keep the full stop order in the route card. The public map only knows
  // city centers, so one callout represents every visit to that city.
  const cities=route.filter((point,index)=>route.findIndex(row=>row.placeRef===point.placeRef)===index);
  const positions=cities.map(point=>[point.coordinate[1],point.coordinate[0]] as [number,number]);
  const byLongitude=cities.map((_,i)=>i).sort((a,b)=>positions[a][1]-positions[b][1]);
  const west=byLongitude[0],east=byLongitude[byLongitude.length-1];
  const publishedSource=locationSourceLabel(location?.source);
  const markerLabel=[locationLabel,radiusLabel,publishedSource?t(publishedSource):'',location?.demo===true?t('Example location'):''].filter(Boolean).join(' · ');
  const reportedArea=<><strong>{locationLabel}</strong><br/>{radiusLabel}</>;
  const markerTooltip=location?<Tooltip direction="top">{reportedArea}
    {publishedSource?<><br/><Text message={publishedSource}/></>:null}
    {location.demo===true?<><br/><Text message="Example location"/></>:null}
    {location.updatedAt?<><br/><DisplayDate value={location.updatedAt} time/></>:null}
  </Tooltip>:null;
  return <div className="tracking-location-map"><MapContainer center={positions[0]} zoom={7} minZoom={2} maxZoom={13} scrollWheelZoom={false} attributionControl zoomControl={false}>
    <BaseMapTiles/>
    <MapZoomControls position="bottomright"/>
    <FitShipment route={cities} location={location}/>
    {positions.length>1&&<Polyline positions={positions} className="tracking-planned-route" pathOptions={{color:'#155eef',weight:4,dashArray:'9 8'}} interactive={false}/>}
    {cities.map((point,index)=>{
      const visits=route.flatMap((stop,i)=>stop.placeRef===point.placeRef?[i+1]:[]);
      const shared=visits.length>1;
      const last=!shared&&visits[0]===route.length;
      const spread:[number,number]=cities.length===1?[0,1]:index===west?[-3,0]:index===east?[3,0]:[0,1];
      const numbers=visits.join(' · ');
      const label=`${numbers}. ${point.label}`;
      return <MapCalloutMarker key={point.placeRef} position={positions[index]} size={[28+(visits.length-1)*18,28]}
        shape={shared?'rect':'round'} cornerRadius={14}
        className={markerStyles.stop} label={label} interactive spread={spread} tipColor={last?'#f2b01e':'#155eef'}
        html={`<span class="tracking-city-marker ${last?markerStyles.delivery:markerStyles.pickup}">${numbers}</span>`}>
        <Tooltip direction="auto"><span className="tracking-city-label">{label}</span></Tooltip>
      </MapCalloutMarker>;
    })}
    {location?<Circle center={[location.coordinate[1],location.coordinate[0]]} radius={location.radiusKm*1000} className="tracking-approximate-circle" pathOptions={{color:capacityMapColors.location,weight:3,dashArray:'8 7',fillColor:capacityMapColors.location,fillOpacity:.1}}><Tooltip direction="top">{reportedArea}</Tooltip></Circle>:null}
    {location&&!truck&&publishedSource?<MapPointMarker position={[location.coordinate[1],location.coordinate[0]]} radius={6} className="tracking-reported-center" label={markerLabel} fill={capacityMapColors.location} weight={2}>
      {markerTooltip}
    </MapPointMarker>:null}
    {location&&truck?<MapCalloutMarker position={[location.coordinate[1],location.coordinate[0]]} size={[64,64]} className={`tracking-truck-marker ${markerStyles.marker}`} html={trackingMarkerContent(truck.configuration,location.source,t)} label={markerLabel} onClick={onTruckClick}>{markerTooltip}</MapCalloutMarker>:null}
  </MapContainer></div>;
}
