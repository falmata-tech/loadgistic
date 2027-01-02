'use client';
import React from 'react';
import L from 'leaflet';
import {MapContainer,Polyline,Tooltip,useMap,useMapEvents} from 'react-leaflet';
import {BaseMapTiles} from './base-map-tiles';
import {MapZoomControls} from './map-zoom-controls';
import {MapCalloutMarker} from './map-marker-callout-leaflet';
import {deliveryPins,stopOffsets,type RunPin} from '@/lib/tracking-sessions/run-draft';
import {capacityMapColors} from '@/lib/capacity-status-presentation';
import styles from './delivery-runs.module.css';

function FitRun({geometry}:{geometry:string}){
 const map=useMap();
 React.useEffect(()=>{
  const positions=JSON.parse(geometry) as [number,number][];
  const bounds=L.latLngBounds(positions);
  function fit(){
   map.invalidateSize({animate:false,pan:false});
   map.fitBounds(bounds,{animate:false,maxZoom:14,paddingTopLeft:[44,46],paddingBottomRight:[map.getSize().x<400?98:80,59]});
  }
  const observer=new ResizeObserver(fit);observer.observe(map.getContainer());fit();
  return ()=>observer.disconnect();
 },[map,geometry]);
 return null;
}

export default function RunMap({stops,selected,onSelect}:{stops:RunPin[];selected:number;onSelect:(i:number)=>void}){
 const groups=deliveryPins(stops);
 if(!groups.length)return null;
 const points=stops.flatMap(s=>s.point?[[s.point.latitude,s.point.longitude] as [number,number]]:[]);
 return <MapContainer className={styles.map} center={points[0]} zoom={8} minZoom={2} maxZoom={18} zoomControl={false} scrollWheelZoom={false}>
  <BaseMapTiles/><MapZoomControls position="bottomright"/>
  <FitRun geometry={JSON.stringify(points)}/>
  {groups.length>1&&points.length===stops.length&&<Polyline positions={points} interactive={false}
    pathOptions={{color:capacityMapColors.shipmentRoute,dashArray:'7 6',weight:4}}/>}
  <Pins groups={groups} selected={selected} stops={stops} onSelect={onSelect}/>
 </MapContainer>;
}

function Pins({groups,selected,stops,onSelect}:{groups:ReturnType<typeof deliveryPins>;selected:number;stops:RunPin[];onSelect:(i:number)=>void}){
 const [,redraw]=React.useReducer((n:number)=>n+1,0);
 const map=useMapEvents({moveend:()=>redraw(),zoomend:()=>redraw(),resize:()=>redraw()});
 const size=map.getSize();
 const offsets=stopOffsets(groups.map(g=>map.latLngToContainerPoint(g.position)),size.x,size.y);
 return <>{groups.map(({indices,position},i)=>{
   const active=indices.includes(selected);
   const index=active?selected:indices[0];
   const next=indices[(indices.indexOf(selected)+1)%indices.length];
   const label=(index+1)+'. '+stops[index].label;
   // Only sequence numbers enter the icon HTML. User labels go through React.
   return <MapCalloutMarker key={position.join(',')} size={[44,44]} shape="round"
    position={position} label={label} className={active?styles.activePin:styles.pin}
    tipColor={active?capacityMapColors.current:capacityMapColors.location}
    offset={offsets[i]} preview={!L.Browser.touch} onClick={()=>onSelect(next)}
    html={'<span>'+(index+1)+(indices.length>1?'<sup>+'+(indices.length-1)+'</sup>':'')+'</span>'}>
    <Tooltip direction="top">{label}</Tooltip>
   </MapCalloutMarker>;
  })}</>;
}
