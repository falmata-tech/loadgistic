"use client";

import React from 'react';
import L from 'leaflet';
import {Marker,Polygon,Polyline,useMap,useMapEvents} from 'react-leaflet';
import {routeBadgePoint,capacityRouteStyle} from '@/lib/capacity-route-style.js';
import {offsetSignalPath,signalLaneDisplay} from '@/lib/map-signal-offset';

export type SignalPath={positions:[number,number][];closed:boolean;offset:number};

export function OffsetSignalPolyline({positions,offset,closed=false,avoid,eventHandlers,pathOptions,children,legIndex}:{legIndex?:number;positions:[number,number][];offset:number;closed?:boolean;avoid?:SignalPath|SignalPath[];eventHandlers?:L.LeafletEventHandlerFnMap;pathOptions:L.PathOptions;children?:React.ReactNode}){
  const map=useMap();
  const [revision,setRevision]=React.useState(0);
  useMapEvents({zoomend:()=>setRevision((value:number)=>value+1),resize:()=>setRevision((value:number)=>value+1)});
  React.useEffect(()=>{setRevision((value:number)=>value+1);},[map]);
  const shifted=React.useMemo(()=>{
    if(!offset||positions.length<2)return positions;
    const loop=closed||(positions[0][0]===positions.at(-1)![0]&&positions[0][1]===positions.at(-1)![1]);
    const display=signalLaneDisplay(map.getZoom(),offset,loop,256);
    const {zoom,limit}=display;
    const pixels=positions.map(position=>map.project(position,zoom));
    const references: {x:number;y:number}[][]=[];
    for(const path of Array.isArray(avoid)?avoid:avoid?[avoid]:[]){
      const lane=signalLaneDisplay(map.getZoom(),path.offset,path.closed,256);
      const reference=offsetSignalPath(path.positions.map(position=>map.project(position,zoom)),lane.offset,path.closed,references,lane.limit);
      if(path.closed&&reference.length)reference.push({...reference[0]});
      references.push(reference);
    }
    return offsetSignalPath(pixels,loop?Math.sign(display.offset)*12:display.offset,loop,references,limit).map(pixel=>{
      const latLng=map.unproject(L.point(pixel.x,pixel.y),zoom);
      return [latLng.lat,latLng.lng] as [number,number];
    });
  },[map,offset,positions,closed,avoid,revision]);
  if(closed)return <Polygon positions={shifted} eventHandlers={eventHandlers} pathOptions={pathOptions}>{children}</Polygon>;
  const line=<Polyline positions={shifted} eventHandlers={eventHandlers} pathOptions={pathOptions}>{children}</Polyline>;
  if(legIndex===undefined)return line;
  const zoom=map.getZoom(),p=routeBadgePoint(shifted.map((v:[number,number])=>{const pixel=map.project(v,zoom);return [pixel.x,pixel.y];}),legIndex);
  if(!p)return line;
  const style=capacityRouteStyle('leg',legIndex);
  const icon=L.divIcon({className:'capacity-route-badge',html:`<span class="capacity-route-index" style="--route-color:${style.color}">${style.number}</span>`,iconSize:[20,20],iconAnchor:[10,10]});
  return <>{line}<Marker interactive={false} keyboard={false} position={map.unproject(L.point(...p),zoom)} icon={icon}/></>;
}
