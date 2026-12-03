'use client';
import React from 'react';
import L from 'leaflet';
import {Marker,Tooltip,useMap,useMapEvents} from 'react-leaflet';
import {markerCallout} from '@/lib/map-marker-callout.js';

type Pair=[number,number];
type Placement=ReturnType<typeof markerCallout>;

// Render only application-owned artwork in html. Pass public names through React or Leaflet's title.
export function leafletCalloutIcon({className,html,size,placement}:{className:string;html:string;size:Pair;placement:Placement}){
 const {anchor,edge,offset}=placement;
 const [x,y]=anchor,[ex,ey]=edge;
 const angle=Math.atan2(y-ey,x-ex)*180/Math.PI;
 const leader=`<svg class="map-marker-leader" width="${size[0]}" height="${size[1]}" style="width:${size[0]}px;height:${size[1]}px" aria-hidden="true"><path class="leader-halo" d="M${ex},${ey} L${x},${y}"/><path class="leader-stem" d="M${ex},${ey} L${x},${y}"/><path class="leader-tip" transform="translate(${x} ${y}) rotate(${angle})" d="M0 0 L-7 -3 L-7 3 Z"/></svg>`;
 return L.divIcon({className:className+' map-marker-callout',html:leader+html,iconSize:size,iconAnchor:[x,y],tooltipAnchor:[offset[0],offset[1]],popupAnchor:[offset[0],offset[1]-size[1]/2]});
}

export function leafletMarkerPlacement(map:L.Map,position:Pair,size:Pair,spread:Pair=[0,0]){
 const pixel=map.latLngToContainerPoint(position),frame=map.getSize();
 return markerCallout({size,point:[pixel.x,pixel.y],viewport:[frame.x,frame.y],spread});
}

export function MapCalloutMarker({position,size,className,html,label,spread,children,interactive=false,onClick}:{position:Pair;size:Pair;className:string;html:string;label:string;spread?:Pair;children?:React.ReactNode;interactive?:boolean;onClick?:()=>void}){
 const map=useMap();
 const [,setRevision]=React.useState(0);
 const update=()=>setRevision((previous:number)=>previous+1);
 useMapEvents({moveend:update,zoomend:update,resize:update});
 const placement=leafletMarkerPlacement(map,position,size,spread);
 const [dx,dy]=placement.offset;
 const icon=React.useMemo(()=>leafletCalloutIcon({size,html,className,placement}),[className,html,size[0],size[1],dx,dy]);
 let contents=children;
 const tooltip=React.isValidElement(children)?children as React.ReactElement<L.TooltipOptions>:null;
 if(tooltip&&tooltip.type===Tooltip&&tooltip.props.permanent){
  const horizontal=Math.abs(dx)>Math.abs(dy);
  const direction=horizontal?(dx<0?'left':'right'):(dy<0?'top':'bottom');
  const offset:Pair=horizontal?[Math.sign(dx)*size[0]/2,0]:[0,Math.sign(dy)*size[1]/2];
  contents=React.cloneElement(tooltip,{direction,offset});
 }
 return <Marker position={position} icon={icon} title={label} alt={label} keyboard={Boolean(onClick)} interactive={interactive||Boolean(onClick)} eventHandlers={onClick?{click:onClick}:undefined}>{contents}</Marker>;
}

// Dots, date labels and truck pictures all use the same screen-space anchor.
export function MapPointMarker({position,radius,fill,stroke='#fff',weight=3,halo,className='',label,children,spread,interactive=true}:{position:Pair;radius:number;fill:string;stroke?:string;weight?:number;halo?:string;className?:string;label:string;children?:React.ReactNode;spread?:Pair;interactive?:boolean}){
 const outer=halo?radius+8:radius+weight/2;
 const diameter=2*outer;
 const ring=halo?`<circle class="capacity-setting-truck-marker-halo" cx="${outer}" cy="${outer}" r="${outer-2}" fill="#fff" stroke="${halo}" stroke-width="4"/>`:'';
 const html=`<svg class="map-point-art" width="${diameter}" height="${diameter}" aria-hidden="true">${ring}<circle class="${className}" cx="${outer}" cy="${outer}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/></svg>`;
 return <MapCalloutMarker position={position} size={[diameter,diameter]} className="map-point-callout" html={html} label={label} spread={spread} interactive={interactive}>{children}</MapCalloutMarker>;
}
