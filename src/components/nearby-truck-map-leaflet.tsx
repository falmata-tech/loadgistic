"use client";


import {MapPointMarker} from './map-marker-callout-leaflet';
import {Text,useTranslation} from '@/components/localization';
import React from 'react';
import { Circle, MapContainer, Tooltip, useMap } from 'react-leaflet';
import { BaseMapTiles } from '@/components/base-map-tiles';

type Point={lat:number;lng:number};
type TruckArea={id:string;label:string;lat:number;lng:number;radiusKm:number};

function MapCenter({point}:{point:Point}) {
  const map=useMap();
  React.useEffect(()=>{map.setView([point.lat,point.lng],11);},[map,point]);
  return null;
}

export function NearbyTruckMapLeaflet({viewer,trucks}:{viewer:Point;trucks:TruckArea[]}) {
  const {t}=useTranslation();
  return <div className="nearby-truck-map">
    <MapContainer center={[viewer.lat,viewer.lng]} zoom={11} minZoom={6} maxZoom={16} scrollWheelZoom>
      <BaseMapTiles/>
      <MapCenter point={viewer}/>
      <MapPointMarker position={[viewer.lat,viewer.lng]} radius={8} fill="#8a3ffc" label={t('You · private')}><Tooltip permanent direction="top"><Text message="You · private"/></Tooltip></MapPointMarker>
      {trucks.map(truck=><Circle key={truck.id} center={[truck.lat,truck.lng]} radius={truck.radiusKm*1000} pathOptions={{color:'#0b65d8',weight:3,fillColor:'#2f80ed',fillOpacity:.14}}><Tooltip direction="center">{truck.label}<br/><Text message="Approximate current location · "/>{truck.radiusKm}<Text message=" km radius"/></Tooltip></Circle>)}
    </MapContainer>
  </div>;
}
