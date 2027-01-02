"use client";


import {Text,useTranslation} from '@/components/localization';
import React from 'react';
import {Map as KeyMapIcon} from 'lucide-react';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import inspector from './capacity-map-inspector.module.css';
import { Circle, MapContainer, Tooltip, useMap } from 'react-leaflet';
import {MapZoomControls} from './map-zoom-controls';
import L from 'leaflet';
import {capacityVehicleIcon} from './capacity-vehicle-icon';
import {MapCalloutMarker,MapPointMarker} from './map-marker-callout-leaflet';
import { BaseMapTiles } from '@/components/base-map-tiles';
import {capacityLocationRadiusPaint,capacityMapColors,capacityStatusPresentation} from '@/lib/capacity-status-presentation';
import {RouteStops} from './route-stops';
import {capacityPositionSource,capacityPositionSourceLabel} from '@/lib/location-source.js';
import {CapacityRouteKey} from './capacity-route-key';
import {capacityLeafletPaint} from '@/lib/capacity-route-style.js';
import {OffsetSignalPolyline,SignalInspectionCamera,useSelectableCircle,type SignalPath} from '@/components/offset-signal-polyline';
import {LocalOfferCircle} from './local-offer-circle';
import type {CapacityMapSignal,CapacityLocationMapProps} from './capacity-location-map';

type Point={lat:number;lng:number};type PlacePoint=Point&{label:string};type RegularSignal={id:string;geometry:'ROUTE'|'RADIUS';route_points:PlacePoint[];area_boundary:PlacePoint[];area_center_lat?:number;area_center_lng?:number;area_center_label?:string};

function Bounds({center,local,radiusKm,routePoints,regularSignals,controlsAboveMap}:{center:Point|null;local:CapacityLocationMapProps["local"];radiusKm:number;routePoints:PlacePoint[];regularSignals:RegularSignal[];controlsAboveMap:boolean}){
 const map=useMap();
 // Map inputs are rebuilt as the reader opens. Keep the same camera when
 // only visibility or status changes, including background refreshes.
 const geometry=JSON.stringify([center?.lat,center?.lng,radiusKm,local?.lat,local?.lng,local?.km,routePoints.map(p=>[p.lat,p.lng]),regularSignals.map(signal=>(signal.geometry==='RADIUS'?signal.area_boundary:signal.route_points).map(p=>[p.lat,p.lng]))]);
 React.useEffect(()=>{
  const bounds=center?L.latLng(center.lat,center.lng).toBounds(Math.max(radiusKm,5)*2200):L.latLngBounds([]);
  if(local)bounds.extend(L.latLng(local.lat,local.lng).toBounds(local.km*2200));
  routePoints.forEach(point=>bounds.extend([point.lat,point.lng]));
  regularSignals.forEach(signal=>(signal.geometry==='RADIUS'?signal.area_boundary:signal.route_points).forEach(point=>bounds.extend([point.lat,point.lng])));
  if(!bounds.isValid())return;
  function fit(){
   const {x:width,y:height}=map.getSize();
   if(!width||!height)return;
   const railWidth=Number.parseFloat(getComputedStyle(map.getContainer()).getPropertyValue('--signal-rail-width'))||0;
   // The fleet editor puts its controls outside the map on phones. Reserving
   // desktop overlay space there used to leave just 12px for the entire route.
   const compact=matchMedia('(max-width:760px)').matches;
   const left=controlsAboveMap?22:compact?Math.min(62,width*.2):54;
   const right=controlsAboveMap?railWidth+22:compact?23:Math.min(244,width*.35);
   // The driver's marker sits above its coordinate. Leave space for
   // both the raised toolbar and marker, even after a phone rotates.
   const shallow=controlsAboveMap&&height<200;
   const top=controlsAboveMap?Math.min(112,height*.7):Math.min(66,height*.25);
   const bottom=Math.min(controlsAboveMap?82:compact?64:96,height*(shallow ? .17 : .29));
   map.fitBounds(bounds,{paddingTopLeft:[left,top],paddingBottomRight:[right,bottom],maxZoom:11,animate:false});
  }
  fit();
  map.on('resize',fit);
  return ()=>{map.off('resize',fit);};
 },[controlsAboveMap,map,geometry]);
 return null;
}

function ResizeMap(){const map=useMap();React.useEffect(()=>{const host=map.getContainer().parentElement;if(!host||typeof ResizeObserver==='undefined')return;let frame=0;const resize=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(()=>map.invalidateSize({animate:false,pan:true}));};const observer=new ResizeObserver(resize);observer.observe(host);resize();return()=>{observer.disconnect();window.cancelAnimationFrame(frame);};},[map]);return null;}

// Keep the same key and accessible sheet as Dispatch. Opening the key must
// not remount the Leaflet map or change its current zoom and selection.
function CapacityLocationKey({children}:{children:React.ReactNode}){
  const [open,setOpen]=React.useState(false);
  const {t}=useTranslation();
  return <>
    <button className={inspector.mapKeyButton} data-map-key type="button" aria-label={t("Map key")} title={t("Map key")} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <KeyMapIcon size={18} aria-hidden="true"/><span><Text message="Map key"/></span>
    </button>
    {open&&<TrackingDetailDialog title="Map key" closeLabel="Close" onClose={()=>setOpen(false)}>
      <div className={`public-map-legend ${inspector.legendPalette}`}>
        <div className="public-map-legend-items">{children}</div>
      </div>
    </TrackingDetailDialog>}
  </>;
}

function mapInspection(label:string,open:()=>void):L.LeafletEventHandlerFnMap{
  return {
    add:event=>event.target.getElement?.()?.setAttribute('aria-label',label),
    click:event=>{L.DomEvent.stopPropagation(event);open();},
    dblclick:event=>{L.DomEvent.stopPropagation(event);L.DomEvent.preventDefault(event.originalEvent);},
  };
}

// On a short screen the space above the coordinate belongs to the tools.
// Point sideways into the map and keep the actual approximate fix unchanged.
function DriverVehicleMarker({position,art,status,label,onClick}:{
  position:[number,number];art:ReturnType<typeof capacityVehicleIcon>;status:string;label:string;onClick?:()=>void;
}){
  const map=useMap();
  const [,setRevision]=React.useState(0);
  React.useEffect(()=>{
    const redraw=()=>setRevision((value:number)=>value+1);
    map.on('moveend resize',redraw);
    return ()=>{map.off('moveend resize',redraw);};
  },[map]);
  const {x:width,y:height}=map.getSize();
  const point=map.latLngToContainerPoint(position);
  const diameter=height<270?54:width<540?62:70;
  const side=point.y<diameter+86||height<270;
  const spread:[number,number]=side?[point.x<width/2?32:-32,0]:[0,0];
  return <MapCalloutMarker preview position={position} size={[diameter,diameter]} faceSize={[diameter-8,diameter-8]}
    spread={spread} className={art.className+' '+status+' capacity-setting-truck-marker'} html={art.html}
    label={label} onClick={onClick}>
    <Tooltip direction="auto" offset={[0,-8]}>{label}</Tooltip>
  </MapCalloutMarker>;
}

function VehicleLocationRadius({center,radiusKm,onSelect}:{center:Point;radiusKm:number;onSelect?:()=>void}){
 const {t}=useTranslation();
 const target=useSelectableCircle(onSelect?mapInspection(t('Approximate vehicle location'),onSelect):undefined);
 return <Circle {...target} center={[center.lat,center.lng]} radius={radiusKm*1000} className="capacity-location-radius" pathOptions={capacityLocationRadiusPaint}>
  <Tooltip className="capacity-route-tooltip location"><Text message="Approximate vehicle location"/><br/><Text message="Within {distance} km · not an exact position" values={{distance:radiusKm}}/></Tooltip>
 </Circle>;
}

export function CapacityLocationMapLeaflet({center=null,local,source,exampleSource,simulated=false,radiusKm,vehicle,
  routePoints=[],regularSignals=[],additionalRoutes=[],availabilityStatus='EMPTY',showLegend=true,
  showTruckLabel=true,controlsAboveMap=false,focusedSignal,focusedPreferredId,onSelectSignal}:CapacityLocationMapProps){
  const {t}=useTranslation();
  const select=(signal:CapacityMapSignal,label:string,preferredId?:string)=>onSelectSignal
    ?mapInspection(t(label),()=>preferredId?onSelectSignal(signal,preferredId):onSelectSignal(signal)):undefined;
  const availability=availabilityStatus==='PARTIAL'||availabilityStatus==='FULL'||availabilityStatus==='OFF_DUTY'?availabilityStatus:'EMPTY';
  const capacityColor=capacityStatusPresentation[availability].color;
  const sourcePosition={source,exampleSource,simulated,latitude:center?.lat,longitude:center?.lng};
  const device=capacityPositionSource(sourcePosition),sourceLabel=capacityPositionSourceLabel(sourcePosition);
  const space=availability==='OFF_DUTY'?null:vehicle?.space??null;
  const art=vehicle?capacityVehicleIcon({configuration:vehicle.configuration,source:device,space}):null;
  const spaceLabel=space===null?'':t('Available space: {percent}%',{percent:space});
  const markerLabel=[t('Approximate vehicle location'),sourceLabel&&t(sourceLabel),spaceLabel,vehicle?.updated].filter(Boolean).join(' · ');
  const currentTooltipClass='capacity-route-tooltip current';
  const currentPath:SignalPath|undefined=routePoints.length>=2?{positions:routePoints.map(point=>[point.lat,point.lng]),closed:false,offset:-6}:undefined;
  const nextPaths:SignalPath[]=additionalRoutes.map((r,i)=>({positions:r.route_points.map(p=>[p.lat,p.lng]),closed:false,offset:i%2?-18:6}));
  const allPaths=currentPath?[currentPath,...nextPaths]:nextPaths;
  const plannedRouteCount=additionalRoutes.filter(route=>route.kind==='leg').length;
  const preferredPaths:SignalPath[]=regularSignals.map(signal=>{
    const closed=signal.geometry==='RADIUS';
    return {positions:(closed?signal.area_boundary:signal.route_points).map(point=>[point.lat,point.lng]),closed,offset:closed?12:6};
  });
  // A signal can open an empty editor on first use. Preserve the overview
  // when there is no saved geometry for that choice.
  const focus=focusedSignal==='LOCATION'?center&&focusedSignal:
    focusedSignal==='CAPACITY'?(local||currentPath)&&focusedSignal:
    focusedSignal==='PLANNED'?plannedRouteCount>0&&focusedSignal:
    focusedSignal==='RECURRING'?regularSignals.length>0&&focusedSignal:null;
  const showLocation=center&&(!focus||focus==='LOCATION');
  const activePaths=focus==='CAPACITY'&&currentPath?[currentPath]:
    focus==='PLANNED'?nextPaths.filter((_,index)=>additionalRoutes[index].kind==='leg'):
    focus==='RECURRING'?preferredPaths.filter((_,i)=>!focusedPreferredId||regularSignals[i].id===focusedPreferredId):[];
  const oneLane=activePaths.length===1;
  const mapCenter=center||local||routePoints[0]||regularSignals.flatMap(signal=>signal.geometry==='RADIUS'?signal.area_boundary:signal.route_points)[0]||{lat:9.03,lng:38.74};
  return <div className="capacity-location-map" data-focused-signal={focus||undefined} aria-label={center?t('Approximate vehicle location within {distance} km',{distance:radiusKm}):t('Capacity coverage')}>
    <MapContainer zoomControl={false} center={[mapCenter.lat,mapCenter.lng]} zoom={8} minZoom={2} maxZoom={13} scrollWheelZoom={false} dragging>
      <BaseMapTiles/>
      <MapZoomControls position={controlsAboveMap?'bottomright':'topleft'}/>
      <ResizeMap/>
      <Bounds local={local} controlsAboveMap={controlsAboveMap} center={center} radiusKm={radiusKm} routePoints={[...routePoints,...additionalRoutes.flatMap(r=>r.route_points)]} regularSignals={regularSignals}/>
      {focus&&<SignalInspectionCamera paths={activePaths} location={focus==='CAPACITY'&&local?{center:[local.lat,local.lng],radiusKm:local.km}:focus==='LOCATION'&&center?{center:[center.lat,center.lng],radiusKm}:undefined}/>}
      {local&&(!focus||focus==='CAPACITY')?<LocalOfferCircle offer={local} events={select('CAPACITY','Local availability')}/>:null}
      {center&&showLocation?<VehicleLocationRadius center={center} radiusKm={radiusKm} onSelect={onSelectSignal?()=>onSelectSignal('LOCATION'):undefined}/>:null}
      {(!focus||focus==='CAPACITY')&&routePoints.length>=2?<OffsetSignalPolyline compactStroke={controlsAboveMap} eventHandlers={select('CAPACITY','Current route')} offset={oneLane?0:-6} positions={routePoints.map(point=>[point.lat,point.lng])} pathOptions={{className:'capacity-setting-current-route',...capacityLeafletPaint('current',0,oneLane),opacity:1}}><Tooltip className={currentTooltipClass}><Text message="Current route"/><br/><RouteStops labels={routePoints.map(point=>point.label)} kind="current"/></Tooltip></OffsetSignalPolyline>:null}
      {nextPaths.map((path,i)=>{
        const r=additionalRoutes[i],planned=r.kind==='leg';
        if(focus&&(focus!=='PLANNED'||!planned))return null;
        const routeIndex=additionalRoutes.slice(0,i).filter(route=>(route.kind==='leg')===planned).length;
        return <OffsetSignalPolyline compactStroke={controlsAboveMap} key={r.id} eventHandlers={planned?select('PLANNED','Planned route'):undefined}
          positions={path.positions} offset={oneLane?0:path.offset} avoid={allPaths.slice(0,i+(currentPath?1:0))}
          pathOptions={capacityLeafletPaint(planned?'leg':'regular',routeIndex,oneLane)}>
          <Tooltip><Text message={planned?'Planned route':'Preferred route'}/><br/>
            <RouteStops labels={r.route_points.map(p=>p.label)} kind={planned?'leg':'regular'} routeIndex={routeIndex}/>
            {planned?<><br/><Text message={r.inquiries?'Open to freight inquiries':'Route information only'}/></>:null}
          </Tooltip>
        </OffsetSignalPolyline>;
      })}
      {(!focus||focus==='RECURRING')&&regularSignals.map((signal,index)=>{
        if(focus&&focusedPreferredId&&signal.id!==focusedPreferredId)return null;
        const path=preferredPaths[index];
        if(path.positions.length<(path.closed?3:2))return null;
        const avoid=focus?preferredPaths.slice(0,index):[...allPaths,...preferredPaths.slice(0,index)];
        const routeIndex=preferredPaths.slice(0,index).filter(p=>p.closed===path.closed).length+(path.closed?0:additionalRoutes.length-plannedRouteCount);
        return <OffsetSignalPolyline compactStroke={controlsAboveMap} key={signal.id} eventHandlers={select('RECURRING',path.closed?'Preferred area':'Preferred route',signal.id)} avoid={avoid} {...path} offset={oneLane?0:path.offset} pathOptions={{className:path.closed?'capacity-setting-corridor-area':'capacity-setting-corridor-route',...capacityLeafletPaint(path.closed?'area':'regular',routeIndex,oneLane),fill:oneLane&&path.closed,fillOpacity:.09}}>
          <Tooltip className="capacity-route-tooltip regular">
            <Text message={path.closed?'Preferred area':'Preferred route'}/><br/>
            {path.closed?<>{signal.area_center_label}<ul className="signal-area-places">{signal.area_boundary.map((point,index)=><li key={index}>{point.label}</li>)}</ul></>:<RouteStops labels={signal.route_points.map(point=>point.label)} kind="regular" routeIndex={routeIndex}/>}
          </Tooltip>
        </OffsetSignalPolyline>;
      })}
      {center&&showLocation&&art?<DriverVehicleMarker position={[center.lat,center.lng]} art={art}
        status={availability==='OFF_DUTY'?'unavailable':availability.toLowerCase()} label={markerLabel}
        onClick={onSelectSignal?()=>onSelectSignal('LOCATION'):undefined}/>
        :center&&showLocation?<MapPointMarker position={[center.lat,center.lng]} radius={9} weight={4} fill={capacityMapColors.location} halo={capacityColor} className="capacity-setting-truck-marker" onClick={onSelectSignal?()=>onSelectSignal('LOCATION'):undefined} device={device} label={[t('Approximate vehicle location'),sourceLabel&&t(sourceLabel)].filter(Boolean).join(' · ')}>{showTruckLabel?<Tooltip className="capacity-setting-truck-label" permanent direction="top" offset={[0,-9]}>{sourceLabel?<Text message={sourceLabel}/>:<Text message="Vehicle area"/>}</Tooltip>:<Tooltip direction="top" offset={[0,-9]}><Text message={sourceLabel||"Approximate vehicle location"}/></Tooltip>}</MapPointMarker>:null}
    </MapContainer>
    {showLegend&&<CapacityLocationKey>
      {center&&<>
        {availability!=='OFF_DUTY'&&<span className={`${availability.toLowerCase()}-status`}>
          {spaceLabel||<Text message={availability==='PARTIAL'?'Partly loaded':availability==='EMPTY'?'Empty vehicle':'Full'}/>}
        </span>}
        <span className="privacy"><Text message="Approximate location radius"/></span>
      </>}
      {local&&<span className="privacy"><Text message="Local availability"/></span>}
      {routePoints.length>=2&&<CapacityRouteKey kind="current"/>}
      {plannedRouteCount>0&&<CapacityRouteKey kind="leg"/>}
      {(regularSignals.some(signal=>signal.geometry==='ROUTE')||additionalRoutes.some(route=>route.kind!=='leg'))&&<CapacityRouteKey kind="regular"/>}
      {regularSignals.some(signal=>signal.geometry==='RADIUS')&&<span className="preferred-area" style={{'--capacity-selected-preferred':capacityLeafletPaint('area').color} as React.CSSProperties}><Text message="Preferred area"/></span>}
    </CapacityLocationKey>}
  </div>;
}
