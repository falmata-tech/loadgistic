"use client";


import {MapPointMarker} from './map-marker-callout-leaflet';
import {Text,useTranslation} from '@/components/localization';
import React from 'react';
import { MapContainer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { MapPin, Navigation } from 'lucide-react';
import { BaseMapTiles } from '@/components/base-map-tiles';

type Point={lat:number;lng:number};

function MapCenter({center}:{center:Point}) {
  const map=useMap();
  React.useEffect(()=>{map.setView([center.lat,center.lng],12);},[center,map]);
  return null;
}

function PointCapture({mode,onPoint}:{mode:'pickup'|'dropoff';onPoint:(point:Point)=>void}) {
  useMapEvents({click(event){onPoint({lat:event.latlng.lat,lng:event.latlng.lng});}});
  return null;
}

export function LeafletLocalLoadMapPicker({center}:{center?:Point|null}) {
  const {t}=useTranslation();
  const mapCenter=center||{lat:9.03,lng:38.74};
  const [mode,setMode]=React.useState('pickup' as 'pickup'|'dropoff');
  const [pickup,setPickup]=React.useState(null as Point|null);
  const [dropoff,setDropoff]=React.useState(null as Point|null);
  const [currentPoint,setCurrentPoint]=React.useState(null as Point|null);
  const [locationStatus,setLocationStatus]=React.useState('idle' as 'idle'|'locating'|'ready'|'error');
  function capture(point:Point){
    if(mode==='pickup'){setPickup(point);setMode('dropoff');}
    else setDropoff(point);
  }
  function useCurrentLocation(){
    if(!navigator.geolocation){setLocationStatus('error');return;}
    setLocationStatus('locating');
    navigator.geolocation.getCurrentPosition(position=>{
      const point={lat:position.coords.latitude,lng:position.coords.longitude};
      if(point.lat<3||point.lat>15||point.lng<32||point.lng>49){setLocationStatus('error');return;}
      setCurrentPoint(point);
      capture(point);
      setLocationStatus('ready');
    },()=>setLocationStatus('error'),{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
  }
  return <div className="local-pin-picker">
    <div className="local-pin-toolbar">
      <div className="segmented-control">
        <label><input type="radio" checked={mode==='pickup'} onChange={()=>setMode('pickup')}/><span><Navigation aria-hidden="true"/><Text message="Pickup pin"/></span></label>
        <label><input type="radio" checked={mode==='dropoff'} onChange={()=>setMode('dropoff')}/><span><MapPin aria-hidden="true"/><Text message="Drop-off pin"/></span></label>
      </div>
      <button type="button" className="button secondary small icon-button-label" onClick={useCurrentLocation} disabled={locationStatus==='locating'}><Navigation aria-hidden="true"/>{locationStatus==='locating'?<Text message="Finding location..."/>:`Use my location for ${mode==='pickup'?'pickup':'drop-off'}`}</button>
      <span className="meta"><Text message="Optional and private. Tap the map or use your current location for the selected pin."/></span>
    </div>
    <div className="local-pin-map">
      <MapContainer center={[mapCenter.lat,mapCenter.lng]} zoom={12} minZoom={7} maxZoom={18} scrollWheelZoom>
        <BaseMapTiles/>
        <MapCenter center={currentPoint||mapCenter}/>
        <PointCapture mode={mode} onPoint={capture}/>
        {pickup?<MapPointMarker position={[pickup.lat,pickup.lng]} radius={9} fill="#155eef" label={t('Pickup')} interactive={false}><Tooltip permanent direction="top"><Text message="Pickup"/></Tooltip></MapPointMarker>:null}
        {dropoff?<MapPointMarker position={[dropoff.lat,dropoff.lng]} radius={9} fill="#c45116" label={t('Drop-off')} interactive={false}><Tooltip permanent direction="top"><Text message="Drop-off"/></Tooltip></MapPointMarker>:null}
      </MapContainer>
    </div>
    {locationStatus==='error'?<p className="alert warning"><Text message="Current location was unavailable. You can still place the selected pin on the map."/></p>:null}
    <input type="hidden" name="pickupLat" value={pickup?.lat??''}/>
    <input type="hidden" name="pickupLng" value={pickup?.lng??''}/>
    <input type="hidden" name="dropoffLat" value={dropoff?.lat??''}/>
    <input type="hidden" name="dropoffLng" value={dropoff?.lng??''}/>
  </div>;
}
