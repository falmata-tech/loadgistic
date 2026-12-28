"use client";

import React from 'react';
import L from 'leaflet';
import {Polygon,Polyline,useMap,useMapEvents} from 'react-leaflet';
import {nearestSignalPathIndex,offsetSignalPath,signalLaneDisplay} from '@/lib/map-signal-offset';

export type SignalPath={positions:[number,number][];closed:boolean;offset:number};

function isSignalLoop({positions,closed}:Pick<SignalPath,'positions'|'closed'>){
  if(closed)return true;
  const first=positions[0],last=positions.at(-1);
  return Boolean(first&&last&&first[0]===last[0]&&first[1]===last[1]);
}

type HitPath={points:{x:number;y:number}[];closed?:boolean};
type SignalHit={read:()=>HitPath;activate:(event:L.LeafletMouseEvent)=>void};
type MapSignalTargets={paths:Set<SignalHit>;select:(event:L.LeafletMouseEvent)=>void;readTouch:(event:TouchEvent)=>void;touch?:{clientX:number;clientY:number;time:number}};
const signalTargets=new WeakMap<L.Map,MapSignalTargets>();

function resolveSignalClick(map:L.Map,event:L.LeafletMouseEvent){
  const registry=signalTargets.get(map);
  if(!registry)return undefined;
  const original=event.originalEvent as PointerEvent&{sourceCapabilities?:{firesTouchEvents?:boolean}};
  const touch=registry.touch;
  const touched=touch&&performance.now()-touch.time<1000&&(original.pointerType==='touch'||original.sourceCapabilities?.firesTouchEvents);
  // A touch click can be retargeted to another SVG stroke. Use the original
  // touch so a nearby wide location outline doesn't take a route's tap.
  const point=touched?map.mouseEventToContainerPoint({clientX:touch.clientX,clientY:touch.clientY} as MouseEvent):event.containerPoint;
  const candidates=[...registry.paths];
  const index=nearestSignalPathIndex(point,candidates.map(candidate=>candidate.read()));
  return candidates[index];
}

function registerSignalHit(map:L.Map,hit:SignalHit){
  let registry=signalTargets.get(map);
  if(!registry){
    const paths=new Set<SignalHit>();
    const select=(event:L.LeafletMouseEvent)=>{
      const target=event.originalEvent.target;
      if(target instanceof Element&&target.closest('.leaflet-interactive,.leaflet-control,.leaflet-popup,.leaflet-tooltip'))return;
      resolveSignalClick(map,event)?.activate(event);
    };
    const readTouch=(event:TouchEvent)=>{
      const touch=event.changedTouches[0],current=signalTargets.get(map);
      if(touch&&current)current.touch={clientX:touch.clientX,clientY:touch.clientY,time:performance.now()};
    };
    registry={paths,select,readTouch};
    signalTargets.set(map,registry);
    map.on('click',select);
    map.getContainer().addEventListener('touchend',readTouch,{capture:true,passive:true});
  }
  const {paths,select,readTouch}=registry;
  paths.add(hit);
  return ()=>{
    paths.delete(hit);
    if(paths.size)return;
    map.off('click',select);
    map.getContainer().removeEventListener('touchend',readTouch,true);
    signalTargets.delete(map);
  };
}

function useSignalTarget(map:L.Map,events:L.LeafletEventHandlerFnMap|undefined,read:(layer:L.Path)=>HitPath){
  const active=React.useRef(null as (()=>void)|null);
  const current=React.useRef({events,read});
  current.current={events,read};
  const clickable=Boolean(events?.click);
  const ref=React.useCallback((layer:L.Path|null)=>{
    active.current?.();
    active.current=layer&&clickable?registerSignalHit(map,{
      read:()=>current.current.read(layer),
      activate:event=>current.current.events?.click?.(event),
    }):null;
  },[map,clickable]);
  // Keyboard selection must activate the exact focused lane, never a nearby
  // stroke. Read the current callback so a refreshed report cannot leave a
  // detached keyboard action pointing at an old vehicle or permission.
  const eventHandlers=clickable?{...events,add:(event:L.LeafletEvent)=>{
    events?.add?.(event);
    const element=event.target.getElement?.() as SVGElement|undefined;
    if(!element||element.dataset.capacitySignalBound)return;
    element.setAttribute('role','button');
    element.setAttribute('tabindex','0');
    element.dataset.capacitySignalBound='true';
    element.addEventListener('keydown',(key:KeyboardEvent)=>{
      if(key.key!=='Enter'&&key.key!==' ')return;
      key.preventDefault();key.stopPropagation();
      if(!key.repeat)current.current.events?.click?.({...event,originalEvent:key} as unknown as L.LeafletMouseEvent);
    });
  },click:(event:L.LeafletMouseEvent)=>{
    const selected=resolveSignalClick(map,event);
    if(selected)selected.activate(event);
    else current.current.events?.click?.(event);
  }}:events;
  return {ref,eventHandlers};
}

export function useSelectableCircle(events?:L.LeafletEventHandlerFnMap){
  const map=useMap();
  return useSignalTarget(map,events,layer=>{
    const bounds=layer.getElement()?.getBoundingClientRect();
    if(!bounds?.width||!bounds.height)return {points:[]};
    const first=map.mouseEventToContainerPoint({clientX:bounds.left,clientY:bounds.top} as MouseEvent);
    const last=map.mouseEventToContainerPoint({clientX:bounds.right,clientY:bounds.bottom} as MouseEvent);
    const width=last.x-first.x,height=last.y-first.y;
    return {closed:true,points:Array.from({length:96},(_,index)=>{
      const angle=index*Math.PI/48;
      return {x:first.x+width*(1+Math.cos(angle))/2,y:first.y+height*(1+Math.sin(angle))/2};
    })};
  });
}

// Share the actual rendered lane with selected-vehicle placement, including
// opposite-direction trips and closed preferred areas.
export function signalPositions(map:L.Map,{positions,offset,closed}:SignalPath,avoid?:SignalPath|SignalPath[]):[number,number][]{
  if(!offset||positions.length<2)return positions;
  const loop=isSignalLoop({positions,closed});
  const display=signalLaneDisplay(map.getZoom(),offset,loop,256);
  const {zoom,limit}=display;
  const pixels=positions.map(position=>map.project(position,zoom));
  const references: {x:number;y:number}[][]=[];
  for(const path of Array.isArray(avoid)?avoid:avoid?[avoid]:[]){
    const referenceLoop=isSignalLoop(path);
    const lane=signalLaneDisplay(map.getZoom(),path.offset,referenceLoop,256);
    const reference=offsetSignalPath(path.positions.map(position=>map.project(position,zoom)),referenceLoop?Math.sign(lane.offset)*12:lane.offset,referenceLoop,references,lane.limit);
    if(path.closed&&reference.length)reference.push({...reference[0]});
    references.push(reference);
  }
  return offsetSignalPath(pixels,loop?Math.sign(display.offset)*12:display.offset,loop,references,limit).map(pixel=>{
    const latLng=map.unproject(L.point(pixel.x,pixel.y),zoom);
    return [latLng.lat,latLng.lng] as [number,number];
  });
}

export function OffsetSignalPolyline({positions,offset,closed=false,avoid,eventHandlers,pathOptions,children,compactStroke=false}:{positions:[number,number][];offset:number;closed?:boolean;avoid?:SignalPath|SignalPath[];eventHandlers?:L.LeafletEventHandlerFnMap;pathOptions:L.PathOptions;children?:React.ReactNode;compactStroke?:boolean}){
  const map=useMap();
  const [revision,setRevision]=React.useState(0);
  useMapEvents({zoomend:()=>setRevision((value:number)=>value+1),resize:()=>setRevision((value:number)=>value+1)});
  React.useEffect(()=>{setRevision((value:number)=>value+1);},[map]);
  const shifted:[number,number][]=React.useMemo(()=>signalPositions(map,{positions,offset,closed},avoid),[map,offset,positions,closed,avoid,revision]);
  const target=useSignalTarget(map,eventHandlers,()=>({closed,points:shifted.map(position=>map.latLngToContainerPoint(position))}));
  // Leaflet reads className when creating the SVG. React Leaflet applies
  // pathOptions via setStyle after mount, too late for the first hit target.
  if(closed)return <Polygon {...target} positions={shifted} className={pathOptions.className} pathOptions={pathOptions}>{children}</Polygon>;
  // At zoom 8 a fitted phone route pair is only ~6px apart before Leaflet
  // rounds its diagonal endpoints. Keep a gap without moving the lanes.
  const compact=compactStroke&&map.getSize().x<=530&&map.getZoom()<=8;
  const paint=compact?{...pathOptions,weight:Math.max(2,(pathOptions.weight??3)/2)}:pathOptions;
  return <Polyline {...target} positions={shifted} className={pathOptions.className} pathOptions={paint}>{children}</Polyline>;
}

// While the inspector is open, a route that was off screen or underneath
// the sheet needs its own framing. Keep the reader's zoom on readable
// strokes. Restore the overview exactly when leaving the inspection.
export function SignalInspectionCamera({paths,location}:{paths:SignalPath[];location?:{center:[number,number];radiusKm:number}}){
  const map=useMap();
  const coordinates=JSON.stringify([paths.map(path=>path.positions),location]);
  React.useLayoutEffect(()=>{
    const bounds=location?L.latLng(...location.center).toBounds(location.radiusKm*2200):L.latLngBounds([]);
    for(const path of paths)for(const position of path.positions)bounds.extend(position);
    if(!bounds.isValid())return;
    let previous:{center:L.LatLng;zoom:number}|undefined;
    // Allow the bottom sheet to be laid out before measuring its overlap.
    const frame=requestAnimationFrame(()=>{
      const container=map.getContainer();
      const box=container.getBoundingClientRect();
      const surface=container.closest('.public-capacity-map, .capacity-summary-console, [data-driver-signal-preview]');
      const sheet=surface?.querySelector('dialog.capacity-info-card[open], dialog[data-signal-review][open]');
      const {x:width,y:height}=map.getSize();
      const covered=sheet?Math.max(0,box.bottom-sheet.getBoundingClientRect().top):0;
      const top=Math.min(66,height*.24);
      const bottom=Math.min(Math.max(30,covered+18),height*.8-top);
      const start=map.latLngToContainerPoint(bounds.getNorthWest());
      const end=map.latLngToContainerPoint(bounds.getSouthEast());
      const visibleWidth=Math.min(width-12,end.x)-Math.max(12,start.x);
      const visibleHeight=Math.min(height-bottom,end.y)-Math.max(top,start.y);
      // A short route can fit but look solid if it spans only one dash.
      // Leave room for two full dash cycles when the viewport permits.
      const readableSpan=Math.min(88,(width-48)/2,(height-top-bottom)/2);
      const fits=start.x>=12&&start.y>=top&&end.x<=width-12&&end.y<=height-bottom
        &&(location?Math.min(visibleWidth,visibleHeight)>=86:Math.max(visibleWidth,visibleHeight)>=readableSpan);
      if(fits)return;
      if(width<=60||height<=top+bottom+16)return;
      previous={center:map.getCenter(),zoom:map.getZoom()};
      map.fitBounds(bounds,{paddingTopLeft:[24,top],paddingBottomRight:[24,bottom],maxZoom:13,animate:false});
    });
    return()=>{
      cancelAnimationFrame(frame);
      if(previous&&map.getContainer().isConnected){
        // At the same zoom Leaflet otherwise pans by truncated whole pixels.
        // Rebuild the view from the saved center so opening several signals
        // on an odd-height phone map does not accumulate rounding errors.
        const restore={animate:false,reset:true};
        map.setView(previous.center,previous.zoom,restore);
      }
    };
    // Data refreshes replace object references. Only a change in the
    // coordinates being inspected should disturb the user's camera.
  },[map,coordinates]);
  return null;
}
