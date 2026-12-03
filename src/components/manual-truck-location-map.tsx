'use client';
import React from 'react';
import {MapContainer,useMap,useMapEvents} from 'react-leaflet';
import {MapPointMarker} from './map-marker-callout-leaflet';
import {useTranslation} from './localization';
import {BaseMapTiles} from './base-map-tiles';
type Point={lat:number;lng:number};
function Pick({onChange}:{onChange:(point:Point)=>void}){useMapEvents({click:event=>onChange({lat:event.latlng.lat,lng:((event.latlng.lng+180)%360+360)%360-180})});return null;}
function RevealPoint({point}:{point:Point|null}){const map=useMap();React.useEffect(()=>{if(point&&!map.getBounds().contains([point.lat,point.lng]))map.setView([point.lat,point.lng],10,{animate:false});},[map,point]);return null;}
export function ManualTruckLocationMap({point,initialCenter=null,onChange}:{point:Point|null;initialCenter?:Point|null;onChange:(point:Point)=>void}){
 const center=point||initialCenter;
 const {t}=useTranslation();
 return <div style={{height:260,border:'1px solid #cbd5e1',borderRadius:10,overflow:'hidden'}}><MapContainer style={{height:'100%'}} center={center?[center.lat,center.lng]:[0,0]} zoom={center?10:2} minZoom={2} maxZoom={18} scrollWheelZoom={false}><BaseMapTiles/><RevealPoint point={point}/><Pick onChange={onChange}/>{point?<MapPointMarker position={[point.lat,point.lng]} radius={8} fill="#925212" label={t('Location')} interactive={false}/>:null}</MapContainer></div>;
}
