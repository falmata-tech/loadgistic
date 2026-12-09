'use client';
import React from 'react';
import L from 'leaflet';
import {Marker,Tooltip,useMap,useMapEvents} from 'react-leaflet';
import {locationSourceSvg} from '@/lib/location-source.js';
import {markerCallout} from '@/lib/map-marker-callout.js';

type Pair=[number,number];
type Placement=ReturnType<typeof markerCallout>;

// Render only application-owned artwork in html. Pass public names through React or Leaflet's title.
export function leafletCalloutIcon({className,html,size,placement,tipColor}:{className:string;html:string;size:Pair;placement:Placement;tipColor?:string}){
 const {anchor,tip,offset}=placement;
 const points=[tip.wingA,tip.end,tip.wingB].map(point=>point.join(',')).join(' ');
 const color=tipColor&&/^#[0-9a-f]{3,8}$/i.test(tipColor)?';--pin-color:'+tipColor:'';
 const tab=`<svg class="map-pin-tip" style="width:${size[0]}px;height:${size[1]}px${color}" aria-hidden="true" focusable="false"><polygon points="${points}"/></svg>`;
 return L.divIcon({className:className+' map-marker-callout',html:tab+html,iconSize:size,iconAnchor:[anchor[0],anchor[1]],tooltipAnchor:[offset[0],offset[1]],popupAnchor:[offset[0],offset[1]-size[1]/2]});
}

export function leafletMarkerPlacement(map:L.Map,position:Pair,size:Pair,spread:Pair=[0,0],faceSize:Pair=size,offset?:Pair,shape:'round'|'rect'='round',cornerRadius=0){
 const pixel=map.latLngToContainerPoint(position),frame=map.getSize();
 return markerCallout({size,point:[pixel.x,pixel.y],viewport:[frame.x,frame.y],spread,faceSize,offset,shape,cornerRadius});
}

export function MapCalloutMarker({position,size,className,html,label,spread,faceSize,offset,shape,cornerRadius,tipColor,children,interactive=false,onClick}:{position:Pair;size:Pair;className:string;html:string;label:string;spread?:Pair;faceSize?:Pair;offset?:Pair;shape?:'round'|'rect';cornerRadius?:number;tipColor?:string;children?:React.ReactNode;interactive?:boolean;onClick?:()=>void}){
 const map=useMap();
 const [,setRevision]=React.useState(0);
 const update=()=>setRevision((previous:number)=>previous+1);
 useMapEvents({moveend:update,zoomend:update,resize:update});
 const placement=leafletMarkerPlacement(map,position,size,spread,faceSize,offset,shape,cornerRadius);
 const [dx,dy]=placement.offset;
 const icon=React.useMemo(()=>leafletCalloutIcon({size,html,className,placement,tipColor}),[className,html,tipColor,shape,cornerRadius,size[0],size[1],faceSize?.[0],faceSize?.[1],dx,dy]);
 let contents=children;
 const tooltip=React.isValidElement(children)?children as React.ReactElement<L.TooltipOptions>:null;
 if(tooltip&&tooltip.type===Tooltip&&tooltip.props.permanent){
  const horizontal=Math.abs(dx)>Math.abs(dy);
  const direction=horizontal?(dx<0?'left':'right'):(dy<0?'top':'bottom');
  const offset:Pair=horizontal?[Math.sign(dx)*size[0]/2,0]:[0,Math.sign(dy)*size[1]/2];
  contents=React.cloneElement(tooltip,{direction,offset});
 }
 return <Marker position={position} icon={icon} title={label} alt={label} keyboard={Boolean(onClick)} interactive={interactive||Boolean(onClick)} eventHandlers={onClick?{click:onClick,keydown:(event:L.LeafletKeyboardEvent)=>{
  const key=event.originalEvent;
  if(!key.repeat&&(key.key==='Enter'||key.key===' ')){L.DomEvent.stop(key);onClick();}
 }}:undefined}>{contents}</Marker>;
}

// Dots, date labels and truck pictures all use the same screen-space anchor.
export function MapPointMarker({position,radius,fill,stroke='#fff',weight=3,halo,device,className='',label,children,spread,interactive=true,onClick}:{position:Pair;radius:number;fill:string;stroke?:string;weight?:number;halo?:string;device?:'GPS'|'MOBILE'|null;className?:string;label:string;children?:React.ReactNode;spread?:Pair;interactive?:boolean;onClick?:()=>void}){
 const outer=halo?radius+8:radius+weight/2;
 const diameter=2*outer;
 const ring=halo?`<circle class="capacity-setting-truck-marker-halo" cx="${outer}" cy="${outer}" r="${outer-2}" fill="#fff" stroke="${halo}" stroke-width="4"/>`:'';
 const symbol=device?`<svg data-source="${device}" x="${outer-7}" y="${outer-7}" width="14" height="14" color="white" aria-hidden="true">${locationSourceSvg(device)}</svg>`:'';
 const html=`<svg class="map-point-art" width="${diameter}" height="${diameter}" aria-hidden="true">${ring}<circle class="${className}" cx="${outer}" cy="${outer}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>${symbol}</svg>`;
 return <MapCalloutMarker position={position} size={[diameter,diameter]} className="map-point-callout" html={html} label={label} spread={spread} tipColor={halo||(stroke==='#fff'?fill:stroke)} interactive={interactive} onClick={onClick}>{children}</MapCalloutMarker>;
}
