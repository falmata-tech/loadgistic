"use client";


import {Text,Localized,useTranslation} from '@/components/localization';
import React from 'react';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { isTrailerVehicleConfiguration, vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { BaseMapTiles } from '@/components/base-map-tiles';
import { buildCapacityMarkerGroups } from '@/lib/capacity-map-clustering';
import {capacityMarkerFanLayout} from '@/lib/capacity-marker-fan.js';
import {OffsetSignalPolyline as OffsetPolyline,type SignalPath} from '@/components/offset-signal-polyline';
import {areaCamera} from '@/lib/workspace-area-navigation.js';
import {worldCapacityViewport} from '@/lib/capacity-viewport';
import {capacityVehicleIdentity} from '@/lib/capacity-map-loading.js';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '@/lib/map-initial-camera.js';
import {locationSourceLabel,locationSourceSvg,locationSourceColor} from '@/lib/location-source.js';
import {localizedUpdateLabel} from '@/lib/i18n/update-label.js';
import {capacityCoverageLabel} from '@/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from './capacity-coverage-indicators';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import {availableSpacePercent,emptyTruckloadLabel} from '@/lib/capacity-space-estimate.js';
import {capacityMapColors} from '@/lib/capacity-status-presentation';
import {locationRadiusMinimumZoom} from '@/lib/map-signal-offset';
import {LocateFixed,Truck} from 'lucide-react';

type Point={lat:number;lng:number};
type PlacePoint={place_ref:string;label:string;lat:number;lng:number};
type Signal={location_source?:string;location_is_demo?:boolean;available_percent?:number|null;available_percent_reported_at?:string|null;accepts_full_load?:boolean|number;accepts_partial_load?:boolean|number;id:string;vehicle_id?:string;provider_name:string;platform_number?:string;status:string;cargo_configuration?:string;availability_geometry?:string|null;current_signal_geometry_visible?:boolean;location_lat?:number;location_lng?:number;location_precision_km?:number;work_radius_km?:number;location_updated_at?:string|null;capacity_updated_label?:string;capacity_confirmation_needed?:boolean;location_updated_label?:string;location_is_last_reported?:boolean;capacity_area_center_label?:string;capacity_area_center_lat?:number;capacity_area_center_lng?:number;capacity_area_boundary?:PlacePoint[];current_route_points?:PlacePoint[];recurring_corridors?:any[]};
type MapSignalInfo={id:string;accent:'truck'|'location'|'empty'|'partial'|'regular';label:string;title:string;primary:string;detail:string};
const NO_OWN_SIGNALS:string[]=[];

function hasCoordinate(value:unknown){return value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));}

function SelectedLocationRadius({center,radiusKm,events}:{center:[number,number];radiusKm:number;events:L.LeafletEventHandlerFnMap}){
  const map=useMap();
  const [zoom,setZoom]=React.useState(()=>map.getZoom());
  useMapEvents({zoomend:()=>setZoom(map.getZoom())});
  if(zoom<locationRadiusMinimumZoom(center[0],radiusKm,256))return null;
  const color=capacityMapColors.selectedLocation;
  return <>
    <Circle center={center} radius={radiusKm*1000} eventHandlers={events} pathOptions={{className:'map-location-privacy-circle map-interactive-signal',color,weight:12,opacity:0,fill:false}}/>
    <Circle center={center} radius={radiusKm*1000} interactive={false} pathOptions={{className:'map-location-radius',color,weight:2,opacity:.8,fill:true,fillColor:color,fillOpacity:.09}}/>
  </>;
}

function ResizeMap(){
  const map=useMap();
  React.useEffect(()=>{
    const host=map.getContainer().parentElement;
    if(!host||typeof ResizeObserver==='undefined')return;
    let frame=0;
    const resize=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(()=>map.invalidateSize({animate:false,pan:false}));};
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    resize();
    return()=>{observer.disconnect();window.cancelAnimationFrame(frame);};
  },[map]);
  return null;
}

function capacityViewport(map:L.Map){
  const bounds=map.getBounds().pad(0.1);
  return worldCapacityViewport([bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()]);
}

function ProgressiveCapacityLoader({onExplore}:{onExplore?:(bounds:number[])=>void}){
  const map=useMap();
  const explore=React.useRef(onExplore);
  const timer=React.useRef(0);
  React.useEffect(()=>{explore.current=onExplore;},[onExplore]);
  const schedule=React.useCallback(()=>{
    window.clearTimeout(timer.current);
    if(!explore.current)return;
    timer.current=window.setTimeout(()=>{
      explore.current?.(capacityViewport(map));
    },350);
  },[map]);
  useMapEvents({moveend:schedule,resize:schedule});
  React.useEffect(()=>{schedule();return()=>window.clearTimeout(timer.current);},[schedule]);
  return null;
}

function restoredPublicCamera(enabled:boolean){
 if(!enabled)return null;
 try{
  if(sessionStorage.getItem('loadgistic:market-camera-return')!=='1')return null;
  sessionStorage.removeItem('loadgistic:market-camera-return');
  return areaCamera(JSON.parse(sessionStorage.getItem('loadgistic:market-camera')||'null'));
 }catch{return null;}
}
function RememberPublicCamera({enabled,selectedId}:{enabled:boolean;selectedId:string|null}){
 const map=useMap();
 useMapEvents({moveend:()=>{
  if(!enabled||selectedId)return;
  const center=map.getCenter(),lng=((center.lng+180)%360+360)%360-180;
  const camera=areaCamera({lat:center.lat,lng,zoom:map.getZoom()});
  if(camera)try{sessionStorage.setItem('loadgistic:market-camera',JSON.stringify(camera));}catch{}
 }});
 return null;
}

function Bounds({items,viewer,selectedId,keepItemsInView,restored=false}:{items:Signal[];viewer:Point|null;selectedId:string|null;keepItemsInView:boolean;restored?:boolean}){
  const map=useMap();
  const fittedInitial=React.useRef(restored);
  const fittedSelected=React.useRef('');
  const fittedViewer=React.useRef('');
  const previousView=React.useRef(null as {center:L.LatLng;zoom:number}|null);
  const pendingRestore=React.useRef(null as {center:L.LatLng;zoom:number}|null);
  const zoomInFlight=React.useRef(false);
  const restoreFrame=React.useRef(0);
  React.useEffect(()=>()=>cancelAnimationFrame(restoreFrame.current),[]);
  useMapEvents({
    zoomstart:()=>{zoomInFlight.current=true;},
    zoomend:()=>{
      zoomInFlight.current=false;
      const previous=pendingRestore.current;
      if(previous){pendingRestore.current=null;map.setView(previous.center,previous.zoom,{animate:false});}
    }
  });
  React.useEffect(()=>{
    if(!selectedId){
      fittedSelected.current='';
      if(previousView.current){
        const previous=previousView.current;previousView.current=null;
        fittedInitial.current=true;
        map.stop();pendingRestore.current=previous;
        // A zoom click may be queued for the next animation frame, or already
        // animating. Neither is cancelled by stop(). Let it start, then restore
        // after zoomend; without a zoom, restore on the next frame.
        cancelAnimationFrame(restoreFrame.current);
        restoreFrame.current=requestAnimationFrame(()=>{
          const pending=pendingRestore.current;
          if(pending&&!zoomInFlight.current){pendingRestore.current=null;map.setView(pending.center,pending.zoom,{animate:false});}
        });
        return;
      }
    }
    const selected=items.find(item=>item.id===selectedId);
    if(selected){
      if(pendingRestore.current&&!previousView.current)previousView.current=pendingRestore.current;
      pendingRestore.current=null;
      if(!previousView.current)previousView.current={center:map.getCenter(),zoom:map.getZoom()};
      const selectedIdentity=capacityVehicleIdentity(selected)||selected.id;
      if(fittedSelected.current!==selectedIdentity){
        const selectedBounds=L.latLngBounds([]);
        if(selected.current_signal_geometry_visible!==false){
          if(hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng))selectedBounds.extend(L.latLng(Number(selected.location_lat),Number(selected.location_lng)).toBounds((Number(selected.location_precision_km)||20)*2200));
          (selected.current_route_points||[]).forEach(point=>selectedBounds.extend([point.lat,point.lng]));
          (selected.capacity_area_boundary||[]).forEach(point=>selectedBounds.extend([point.lat,point.lng]));
        }
        (selected.recurring_corridors||[]).slice(0,1).forEach(signal=>(signal.geometry==='RADIUS'?signal.area_boundary||[]:signal.route_points||[]).forEach((point:PlacePoint)=>selectedBounds.extend([point.lat,point.lng])));
        if(selectedBounds.isValid()){fittedSelected.current=selectedIdentity;map.fitBounds(selectedBounds,{paddingTopLeft:[58,125],paddingBottomRight:[130,60],maxZoom:12,animate:false});}
      }
      return;
    }
    const viewerKey=viewer?`${viewer.lat.toFixed(4)}:${viewer.lng.toFixed(4)}`:'';
    if(viewer){
      if(fittedViewer.current!==viewerKey){
        fittedViewer.current=viewerKey;
        if(keepItemsInView){
          const filteredBounds=L.latLngBounds([[viewer.lat,viewer.lng]]);
          for(const item of items)if(hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng))filteredBounds.extend([Number(item.location_lat),Number(item.location_lng)]);
          map.fitBounds(filteredBounds,{padding:[36,36],maxZoom:9,animate:false});
        }else map.fitBounds(L.latLng(viewer.lat,viewer.lng).toBounds(100_000),{padding:[28,28],maxZoom:9,animate:false});
      }
      return;
    }
    if(fittedInitial.current)return;
    const locations=items.map(item=>markerPoint(item)).filter((point):point is [number,number]=>Boolean(point))
      .map(([latitude,longitude])=>({latitude,longitude}));
    if(locations.length){
      const camera=initialCapacityCamera(locations);
      fittedInitial.current=true;
      map.setView([camera.latitude,camera.longitude],camera.zoom,{animate:false});
    }
  },[items,keepItemsInView,map,selectedId,viewer]);
  return null;
}

function truckMarker(item:Signal,selected=false,zoom=10,visualOffset:[number,number]=[0,0],t:(text:string)=>string=text=>text,isOwn=false,spread=false){
  const partial=item.status==='PARTIAL';
  const statusClass=partial?'partial':'empty';
  const trailerConfiguration=isTrailerVehicleConfiguration(item.cargo_configuration);
  const image=vehicleConfigurationImage(item.cargo_configuration);
  const size:[number,number]=selected?[104,120]:zoom<=6?[64,75]:zoom<=8?[72,84]:[88,102];
  const source=hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng)?locationSourceLabel(item.location_source):'';
  const escaped=source?t(source).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!)):'';
  const badge=source?`<span class="capacity-marker-source" style="color:${locationSourceColor(item.location_source)}" title="${escaped}">${locationSourceSvg(item.location_source)}</span>`:'';
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const space=percent===null?'':`<span class="vehicle-marker-space" aria-hidden="true">${percent}%</span>`;
  return L.divIcon({className:`capacity-truck-map-marker vehicle-image-marker ${statusClass}${trailerConfiguration?' trailer-configuration':''}${selected?' selected':''}${isOwn?' own-vehicle':''}${spread?' spread':''}`,html:`<span class="vehicle-marker-image"><span class="vehicle-marker-content"><img src="${image}" alt=""/></span>${badge}${space}${isOwn?'<span class="own-vehicle-mark" aria-hidden="true">★</span>':''}</span>`,iconSize:size,iconAnchor:[size[0]/2-visualOffset[0],size[1]-visualOffset[1]]});
}

function truckMarkerAccessibleLabel(item:Signal,t:(text:string,values?:{percent:number})=>string=text=>text,isOwn=false){
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const load=emptyTruckloadLabel(percent,capacityLoadPreference(item.status,item.accepts_full_load,item.accepts_partial_load));
  const source=hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng)?locationSourceLabel(item.location_source):'';
  return [isOwn?t('Your vehicle'):'',t(item.cargo_configuration||'Vehicle'),percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent}),load?t(load):'',item.provider_name,source?t(source):'',hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng)&&item.location_is_demo===true?t('Demo location'):''].filter(Boolean).join(' · ');
}

function labelTruckMarker(marker:L.Marker|null,label:string){
  if(!marker)return;
  const apply=()=>marker.getElement()?.setAttribute('aria-label',label);
  if(marker.getElement())apply();
  else marker.once('add',apply);
}

function TruckMarkerPreview({item,isOwn}:{item:Signal;isOwn:boolean}){
  const {t}=useTranslation();
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const load=emptyTruckloadLabel(percent,capacityLoadPreference(item.status,item.accepts_full_load,item.accepts_partial_load));
  const visible=item.current_signal_geometry_visible!==false;
  const planned=visible?capacityCoverageLabel('planned',item.availability_geometry,item.availability_geometry==='ROUTE'?item.current_route_points:item.capacity_area_boundary):null;
  const regular=item.recurring_corridors?.[0];
  const preferred=capacityCoverageLabel('preferred',regular?.geometry,regular?.geometry==='ROUTE'?regular.route_points:regular?.area_boundary);
  return <div className="capacity-marker-preview">
    <div className="capacity-marker-preview-heading">
      <strong>{t(item.cargo_configuration||'Vehicle')}</strong>
      <span>{isOwn?<Text message="Your vehicle"/>:item.provider_name}</span>
    </div>
    <div className="capacity-marker-preview-space">
      {percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}
    </div>
    {load?<span className="capacity-marker-preview-load"><Text message={load}/></span>:null}
    <CapacityCoverageIndicators planned={planned} preferred={preferred}/>
    <div className="capacity-marker-preview-context">
      <span>{localizedUpdateLabel(item.capacity_updated_label,t)}</span>
      {visible?<span>{localizedUpdateLabel(item.location_updated_label,t,'location')}{item.location_is_demo===true?<> · <Text message="Demo location"/></>:null}</span>:null}
      {item.capacity_confirmation_needed?<span className="capacity-marker-preview-confirm"><Text message="Call to confirm availability"/></span>:null}
    </div>
  </div>;
}

function routePointAtFraction(points:PlacePoint[],fraction:number):[number,number]|null{
  if(points.length<2)return null;
  const lengths=points.slice(1).map((point,index)=>L.latLng(points[index].lat,points[index].lng).distanceTo(L.latLng(point.lat,point.lng)));
  const total=lengths.reduce((sum,length)=>sum+length,0);
  if(!total)return [points[0].lat,points[0].lng];
  let remaining=total*Math.max(0,Math.min(1,fraction));
  for(let index=0;index<lengths.length;index+=1){
    if(remaining<=lengths[index]){const ratio=remaining/lengths[index];return [points[index].lat+(points[index+1].lat-points[index].lat)*ratio,points[index].lng+(points[index+1].lng-points[index].lng)*ratio];}
    remaining-=lengths[index];
  }
  return [points.at(-1)!.lat,points.at(-1)!.lng];
}

function routeMidpoint(points:PlacePoint[]):[number,number]|null{return routePointAtFraction(points,.5);}

function markerPoint(item:Signal):[number,number]|null{
  if(item.current_signal_geometry_visible!==false&&hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng))return [Number(item.location_lat),Number(item.location_lng)];
  if(item.current_signal_geometry_visible!==false&&item.availability_geometry==='ROUTE'&&(item.current_route_points||[]).length>=2)return routeMidpoint(item.current_route_points||[]);
  return null;
}

function markerActivation(activate:()=>void){
  return {click:(event:L.LeafletMouseEvent)=>{L.DomEvent.stop(event.originalEvent);activate();},keydown:(event:L.LeafletKeyboardEvent)=>{
    if(event.originalEvent.key==='Enter'||event.originalEvent.key===' '){
      L.DomEvent.stop(event.originalEvent);activate();
    }
  }};
}

function CapacityMarkers({items,ownSignalIds,selectedId,onSelect,onDeselect}:{items:Signal[];ownSignalIds:Set<string>;selectedId:string|null;onSelect:(id:string)=>void;onDeselect:()=>void}){
  const {t}=useTranslation();
  const map=useMap();
  const [revision,setRevision]=React.useState(0);
  const [fan,setFan]=React.useState(null as string|null);
  useMapEvents({zoomstart:()=>setFan(null),movestart:()=>setFan(null),click:event=>{
    const target=event.originalEvent?.target;
    if(target instanceof Element&&target.closest('.capacity-map-cluster,.capacity-truck-map-marker'))return;
    setFan(null);
  },zoomend:()=>setRevision((value:number)=>value+1),moveend:()=>setRevision((value:number)=>value+1)});
  React.useEffect(()=>setFan(null),[selectedId]);
  React.useEffect(()=>{if(!fan)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setFan(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[fan]);
  const selected=items.find(item=>item.id===selectedId);
  const zoom=map.getZoom();
  type MarkerGroup={key:string;status:'EMPTY'|'PARTIAL';memberIds:string[];anchor:{lat:number;lng:number};visualOffset:{x:number;y:number}};
  const clusteredGroups:MarkerGroup[]=React.useMemo(()=>{
    if(selected)return [] as MarkerGroup[];
    const entries=items.flatMap(item=>{
      const point=markerPoint(item);
      if(!point)return [];
      const pixel=map.project(point,zoom);
      return[{id:item.id,status:item.status,lat:point[0],lng:point[1],x:pixel.x,y:pixel.y}];
    });
    return [...buildCapacityMarkerGroups(entries.filter(entry=>!ownSignalIds.has(entry.id)),zoom),...buildCapacityMarkerGroups(entries.filter(entry=>ownSignalIds.has(entry.id)),zoom)] as MarkerGroup[];
  },[items,map,ownSignalIds,selected,zoom]) as MarkerGroup[];
  React.useEffect(()=>{
    if(fan&&!clusteredGroups.some(group=>group.key===fan))setFan(null);
  },[clusteredGroups,fan]);
  const groups:MarkerGroup[]=React.useMemo(()=>{
    const renderBounds=map.getBounds().pad(.35);
    return clusteredGroups.filter(group=>renderBounds.contains([group.anchor.lat,group.anchor.lng]));
  },[clusteredGroups,map,revision]) as MarkerGroup[];
  const itemById:Map<string,Signal>=React.useMemo(()=>new Map(items.map(item=>[item.id,item])),[items]) as Map<string,Signal>;
  const singleMarker=(item:Signal,key:string,position:[number,number],visualOffset:[number,number],spread=false)=>{
    const isOwn=ownSignalIds.has(item.id),accessibleLabel=truckMarkerAccessibleLabel(item,t,isOwn);
    const previewOffset:[number,number]=[visualOffset[0],(zoom<=6?-84:-98)+visualOffset[1]];
    const events={
      ...markerActivation(()=>{setFan(null);onSelect(item.id);}),
      tooltipopen:({tooltip}:L.TooltipEvent)=>{
        const element=tooltip.getElement(),anchor=tooltip.getLatLng();
        if(!element||!anchor)return;
        // The React content can arrive after Leaflet first positions the tooltip.
        const observer=new ResizeObserver(()=>{
          const point=map.latLngToContainerPoint(anchor);
          const size=map.getSize();
          const {offsetWidth:width,offsetHeight:height}=element;
          const margin=8;
          const centerX=Math.max(width/2+margin,Math.min(point.x+previewOffset[0],size.x-width/2-margin));
          const below=point.y+previewOffset[1]-height<margin;
          tooltip.options.direction=below?'bottom':'top';
          const y=below?Math.max(margin,Math.min(point.y+visualOffset[1]+12,size.y-height-margin)):point.y+previewOffset[1];
          tooltip.options.offset=L.point(centerX-point.x,y-point.y);
          tooltip.update();
        });
        observer.observe(element);
        tooltip.once('remove',()=>observer.disconnect());
      },
    };
    return <Marker key={key} position={position} icon={truckMarker(item,false,zoom,visualOffset,t,isOwn,spread)} zIndexOffset={isOwn?1000:0} ref={(marker:L.Marker|null)=>labelTruckMarker(marker,accessibleLabel)} eventHandlers={events}>
      <Tooltip direction="top" offset={previewOffset} opacity={1} className={`capacity-marker-tooltip vehicle-preview ${item.status==='PARTIAL'?'partial':'empty'}`}>
        <TruckMarkerPreview item={item} isOwn={isOwn}/>
      </Tooltip>
    </Marker>;
  };
  if(selected){
    const point=markerPoint(selected);
    const exitIcon=L.divIcon({className:'capacity-truck-exit',html:'<span aria-hidden="true">×</span>',iconSize:[44,44],iconAnchor:[-27,110]});
    return point?<><Marker position={point} icon={truckMarker(selected,true,10,[0,0],t,ownSignalIds.has(selected.id))} eventHandlers={markerActivation(()=>onSelect(selected.id))} zIndexOffset={2000} ref={(marker:L.Marker|null)=>labelTruckMarker(marker,truckMarkerAccessibleLabel(selected,t,ownSignalIds.has(selected.id)))}/><Marker position={point} icon={exitIcon} eventHandlers={markerActivation(onDeselect)} zIndexOffset={2100} title={t('Back to map')} alt={t('Back to map')}/></>:null;
  }
  return <>{groups.map(group=>{
    const groupItems=group.memberIds.map(id=>itemById.get(id)).filter((item):item is Signal=>Boolean(item));
    const groupPoint:[number,number]=[group.anchor.lat,group.anchor.lng];
    const visualOffset:[number,number]=[group.visualOffset.x,group.visualOffset.y];
    if(groupItems.length===1)return singleMarker(groupItems[0],group.key,groupPoint,visualOffset);
    if(fan===group.key){
      const anchor=map.latLngToContainerPoint(groupPoint),size=map.getSize();
      const layout=capacityMarkerFanLayout(groupItems.map(item=>item.id),{x:anchor.x,y:anchor.y},{width:size.x,height:size.y,top:68,bottom:24},{width:88,height:102,anchorY:1});
      if(layout)return <React.Fragment key={group.key}>{layout.map(({id,offset}:{id:string;offset:[number,number]})=>{
        const item=itemById.get(id),point=item&&markerPoint(item);if(!item||!point)return null;
        const actual=map.latLngToContainerPoint(point),display=L.point(anchor.x+offset[0],anchor.y+offset[1]);
        const shifted:[number,number]=[display.x-actual.x,display.y-actual.y];
        return <React.Fragment key={id}><Polyline positions={[point,map.containerPointToLatLng(display)]} className="capacity-fan-connector" pathOptions={{color:'#526875',weight:2,dashArray:'3 4',opacity:.8,interactive:false}}/>{singleMarker(item,`fan:${id}`,point,shifted,true)}</React.Fragment>;
      })}</React.Fragment>;
    }
    const statusLabel=group.status==='PARTIAL'?'Partial':'Empty';
    const statusClass=group.status==='PARTIAL'?'partial':'empty';
    const isOwn=groupItems.some(item=>ownSignalIds.has(item.id));
    const icon=L.divIcon({className:`capacity-map-cluster ${statusClass}${isOwn?' own-vehicle':''}`,html:`<span>${groupItems.length}</span><small>${String(t(statusLabel)).replace(/[&<>]/g,(char:string)=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;' } as Record<string,string>)[char])}</small>${isOwn?'<b class="own-vehicle-mark" aria-hidden="true">★</b>':''}`,iconSize:[58,58],iconAnchor:[29-visualOffset[0],29-visualOffset[1]]});
    const countLabel=`${isOwn?t('Your vehicles')+' · ':''}${t(group.status==='PARTIAL'?'{count} vehicles with shared space':'{count} empty vehicles',{count:groupItems.length})}`;
    const anchorPixel=map.latLngToContainerPoint(groupPoint);
    const colocated=groupItems.every(item=>{const point=markerPoint(item);return point&&map.latLngToContainerPoint(point).distanceTo(anchorPixel)<=3;});
    const canFan=groupItems.length<=4&&(zoom>=15||colocated);
    return <Marker key={group.key} position={groupPoint} icon={icon} zIndexOffset={isOwn?1000:0} title={countLabel} eventHandlers={markerActivation(()=>{if(canFan)setFan(group.key);else if(zoom<15)map.setView(groupPoint,Math.min(15,zoom+2),{animate:false});})}>
      <Tooltip direction="top" offset={visualOffset} className={`capacity-marker-tooltip ${statusClass}`}>{countLabel}{zoom<15&&!canFan?<><br/><Text message="Zoom in to separate nearby vehicles"/></>:null}</Tooltip>
      {zoom>=15&&!canFan?<Popup className={`capacity-cluster-picker ${statusClass}`} minWidth={Math.min(220,Math.max(160,map.getSize().x-54))} maxWidth={Math.min(280,Math.max(160,map.getSize().x-54))} autoPan autoPanPaddingTopLeft={L.point(12,76)} autoPanPaddingBottomRight={L.point(12,24)}>
        <div className="capacity-cluster-picker-content" role="group" aria-label={countLabel} style={{width:Math.min(194,Math.max(136,map.getSize().x-80))}}>
          <strong>{countLabel}</strong>
          <div style={{maxHeight:Math.min(136,Math.max(88,map.getSize().y-180))}}>{groupItems.map(item=><button key={item.id} type="button" onClick={()=>onSelect(item.id)}><b>{t(item.cargo_configuration||'Vehicle')}</b><small>{item.provider_name}{ownSignalIds.has(item.id)?` · ${t('Your vehicle')}`:''}</small></button>)}</div>
        </div>
      </Popup>:null}
    </Marker>;
  })}</>;
}

function SignalDetails({info,selected}:{info:MapSignalInfo;selected:Signal}){
  const {t}=useTranslation();
  const regular=info.accent==='regular';
  const signal=regular?selected.recurring_corridors?.[0]:null;
  const area=regular?signal?.geometry==='RADIUS':selected.availability_geometry==='RADIUS';
  const points:PlacePoint[]=regular?(area?signal?.area_boundary:signal?.route_points)||[]:(area?selected.capacity_area_boundary:selected.current_route_points)||[];
  if(info.accent==='location')return <article className="map-signal-details"><strong className="signal-summary"><Text message="Within {distance} km" values={{distance:selected.location_precision_km||20}}/></strong><p><Text message="Approximate, not live"/></p><p>{locationSourceLabel(selected.location_source)?<Text message={locationSourceLabel(selected.location_source)}/>:null}</p><p className="signal-update">{selected.location_is_demo===true?<><Text message="Demo location"/> · </>:null}{localizedUpdateLabel(selected.location_updated_label,t,'location')}</p></article>;
  const percent=availableSpacePercent(selected.status,selected.available_percent,selected.available_percent_reported_at);
  return <article className="map-signal-details">
    {regular&&!area?<strong className="signal-summary"><Text message="Both directions"/></strong>:null}
    {!regular?<span className="signal-capacity-status">{percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}</span>:null}
    {area?<ul className="signal-area-places">{points.map((point,index)=><li key={index}>{point.label}</li>)}</ul>:regular?<p className="signal-route-summary">{points.map(point=>point.label).join(' ↔ ')}</p>:<ol className="signal-route-stops">{points.map((point,index)=><li key={index}><span className="signal-stop-number" aria-hidden="true">{index+1}</span><span>{point.label}</span>{index<points.length-1?<span className="signal-route-direction" aria-hidden="true">↓</span>:null}</li>)}</ol>}
    <p className="signal-update">{regular?<Text message="Ask about availability"/>:localizedUpdateLabel(selected.capacity_updated_label,t)}</p>
  </article>;
}

function MapInfoModal({accent,label,onClose,children}:{accent:MapSignalInfo['accent'];label:string;onClose:()=>void;children:React.ReactNode}){
  const dialog=React.useRef(null as HTMLDialogElement|null);
  const {t}=useTranslation();
  React.useEffect(()=>{
    const element=dialog.current;if(!element)return;
    const host=element.parentElement!;
    const previousFocus=document.activeElement as HTMLElement|null;
    const place=()=>{
      const box=host.getBoundingClientRect();
      const availableHeight=Math.max(0,window.innerHeight-32);
      const halfMinimum=Math.min(100,availableHeight)/2;
      const centreY=Math.max(16+halfMinimum,Math.min(box.top+box.height/2,window.innerHeight-16-halfMinimum));
      const maxHeight=Math.max(0,2*Math.min(centreY-16,window.innerHeight-16-centreY));
      element.style.left=`${box.left+box.width/2}px`;
      element.style.top=`${centreY}px`;
      element.style.maxHeight=`${maxHeight}px`;
      element.style.width=`${Math.min(accent==='truck'?540:430,box.width-32)}px`;
    };
    place();element.showModal();
    const observer=new ResizeObserver(place);observer.observe(host);
    window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    return()=>{observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);element.close();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});};
  },[]);
  return <dialog ref={dialog} className={`capacity-info-card ${accent}`} style={{'--signal-color':signalColors[accent]} as React.CSSProperties} aria-label={t(label)} onKeyDown={event=>{
    if(event.key!=='Tab')return;
    const targets=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(element=>element.getClientRects().length);
    const first=targets[0],last=targets.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target!==event.currentTarget)return;const box=event.currentTarget.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)onClose();}}>{children}</dialog>;
}

const signalColors={truck:capacityMapColors.selection,location:capacityMapColors.selectedLocation,empty:capacityMapColors.planned,partial:capacityMapColors.planned,regular:capacityMapColors.selectedPreferred};
export function PublicCapacityMapLeaflet({items,ownSignalIds=NO_OWN_SIGNALS,viewer,selectedId,rememberPublicView=false,keepItemsInView=false,onSelect,onDeselect,onExplore,truckDetails}:{items:Signal[];ownSignalIds?:string[];viewer:Point|null;selectedId:string|null;rememberPublicView?:boolean;keepItemsInView?:boolean;onSelect:(id:string)=>void;onDeselect:()=>void;onExplore?:(bounds:number[])=>void;truckDetails?:React.ReactNode}){
  const ownIds=React.useMemo(()=>new Set(ownSignalIds),[ownSignalIds]);
  const {t}=useTranslation();
  const [restoredView]=React.useState(()=>restoredPublicCamera(rememberPublicView));
  const selected=items.find(item=>item.id===selectedId)||null;
  const selectedIdentity=selected?(capacityVehicleIdentity(selected)||selected.id):null;
  const [pinnedInfo,setPinnedInfo]=React.useState(null as MapSignalInfo|null);
  const lastSignalClick=React.useRef(null as {time:number;x:number;y:number}|null);
  const [legendOpen,setLegendOpen]=React.useState(false);
  React.useEffect(()=>{setPinnedInfo(null);},[selectedIdentity]);
  const availabilityAccent:'empty'|'partial'=selected?.status==='PARTIAL'?'partial':'empty';
  const locationInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false?{id:`${selectedIdentity}:location`,accent:'location',label:selected.location_is_last_reported?'Last reported approximate location':'Approximate location',title:selected.location_is_last_reported?'Last reported vehicle area':'Where the vehicle may be',primary:t('Within {distance} km · {update}',{distance:selected.location_precision_km||20,update:localizedUpdateLabel(selected.location_updated_label,t,'location')}),detail:t('The transporter chose this location accuracy. This is not an exact or live position.')}:null;
  const radiusInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false?{id:`${selectedIdentity}:area`,accent:availabilityAccent,label:'Planned area',title:'Planned area',primary:t('{center} · {count} boundary cities · {update}',{center:selected.capacity_area_center_label||t('Selected center'),count:selected.capacity_area_boundary?.length||0,update:localizedUpdateLabel(selected.capacity_updated_label,t)}),detail:t('The outlined area shows where this vehicle can serve. Confirm its location, availability and cargo fit.')}:null;
  const routeInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false?{id:`${selectedIdentity}:route`,accent:availabilityAccent,label:'Planned route',title:'Planned route',primary:t('{route} · {update}',{route:(selected.current_route_points||[]).map(point=>point.label).join(' → '),update:localizedUpdateLabel(selected.capacity_updated_label,t)}),detail:t('This route is the vehicle’s last published capacity signal. Confirm pickup, delivery, timing and cargo fit.')}:null;
  const regularInfos:MapSignalInfo[]=(selected?.recurring_corridors||[]).slice(0,1).map(signal=>signal.geometry==='RADIUS'?{id:`${selectedIdentity}:regular:${signal.id}`,accent:'regular' as const,label:'Preferred area',title:signal.area_center_label||'Preferred area',primary:(signal.area_boundary||[]).map((point:PlacePoint)=>point.label).join(' · '),detail:'Ask about availability.'}:{id:`${selectedIdentity}:regular:${signal.id}`,accent:'regular' as const,label:'Preferred route',title:'Preferred route',primary:(signal.route_points||[]).map((point:PlacePoint)=>point.label).join(' ↔ '),detail:'Ask about availability.'});
  const signalEvents=(info:MapSignalInfo)=>({
    click:(event:any)=>{
      L.DomEvent.stopPropagation(event);
      const pointer=event.originalEvent.changedTouches?.[0]||event.originalEvent.touches?.[0]||event.originalEvent;
      if(Number.isFinite(pointer.clientX)&&Number.isFinite(pointer.clientY))lastSignalClick.current={time:performance.now(),x:pointer.clientX,y:pointer.clientY};
      setPinnedInfo(info);
    },
    // Adjacent touch inspections can be recognized as a double tap by Leaflet.
    // Consume that gesture on the signal, preserving background double-tap zoom.
    dblclick:(event:any)=>{L.DomEvent.stopPropagation(event);L.DomEvent.preventDefault(event.originalEvent);},
    add:(event:any)=>{
      const layer=event.target;
      const element=layer.getElement?.();
      if(!element)return;
      element.setAttribute('role','button');
      element.setAttribute('tabindex','0');
      element.setAttribute('aria-label',t('{label}: {summary}. {detail}',{label:t(info.label),summary:info.primary,detail:info.detail}));
      if(element.dataset.capacitySignalBound)return;
      element.dataset.capacitySignalBound='true';
      element.addEventListener('keydown',(keyboardEvent:KeyboardEvent)=>{if(keyboardEvent.key==='Enter'||keyboardEvent.key===' '){keyboardEvent.preventDefault();setPinnedInfo(info);}});
    }
  });
  const currentPoints=selected?.availability_geometry==='ROUTE'?selected.current_route_points:selected&&(selected.status==='EMPTY'||selected.status==='PARTIAL')?selected.capacity_area_boundary:undefined;
  const currentClosed=selected?.availability_geometry==='RADIUS'||Boolean(currentPoints?.length&&currentPoints[0].lat===currentPoints.at(-1)?.lat&&currentPoints[0].lng===currentPoints.at(-1)?.lng);
  const currentPath:SignalPath|undefined=selected?.current_signal_geometry_visible!==false&&currentPoints&&currentPoints.length>=2?{positions:currentPoints.map(point=>[point.lat,point.lng]),closed:currentClosed,offset:currentClosed?-12:-6}:undefined;
  const truckInfo:MapSignalInfo|null=selected?{id:`${selectedIdentity}:truck`,accent:'truck',label:'Vehicle details',title:'Vehicle details',primary:'',detail:''}:null;
  const infoChoices:MapSignalInfo[]=[];
  if(truckInfo)infoChoices.push(truckInfo);
  if(locationInfo&&selected&&hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng))infoChoices.push(locationInfo);
  if(currentPath&&currentPath.positions.length>=(currentPath.closed?3:2))infoChoices.push((selected?.availability_geometry==='RADIUS'?radiusInfo:routeInfo)!);
  (selected?.recurring_corridors||[]).slice(0,1).forEach((signal,index)=>{const closed=signal.geometry==='RADIUS',points=closed?signal.area_boundary:signal.route_points;if(points?.length>=(closed?3:2))infoChoices.push(regularInfos[index]);});
  const shortLabel=(info:MapSignalInfo)=>info.accent==='truck'?'Vehicle and driver':info.accent==='location'?'Approximate location':info.label;
  const activeInfo:MapSignalInfo|null=pinnedInfo&&selected?infoChoices.find(info=>info.id===pinnedInfo.id)||null:null;
  return <Localized as="div" copy={["aria-label"]} className="public-capacity-map" aria-label="Map of available vehicles" onClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')&&!target.closest('.map-interactive-signal'))lastSignalClick.current=null;
  }} onDoubleClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const last=lastSignalClick.current;
    if(!last||performance.now()-last.time>600||Math.hypot(event.clientX-last.x,event.clientY-last.y)>24)return;
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')){event.preventDefault();event.stopPropagation();lastSignalClick.current=null;}
  }} onKeyDown={(event:React.KeyboardEvent<HTMLDivElement>)=>{if(event.key==='Escape'&&activeInfo){event.stopPropagation();setPinnedInfo(null);}}}>
    <MapContainer center={restoredView?[restoredView.lat,restoredView.lng]:[DEFAULT_CAPACITY_CAMERA.latitude,DEFAULT_CAPACITY_CAMERA.longitude]} zoom={restoredView?.zoom||DEFAULT_CAPACITY_CAMERA.zoom} minZoom={2} maxZoom={15} scrollWheelZoom>
      <BaseMapTiles/>
      <ResizeMap/>
      <ProgressiveCapacityLoader onExplore={onExplore}/>
      <RememberPublicCamera enabled={rememberPublicView} selectedId={selectedId}/><Bounds restored={Boolean(restoredView)} items={items} viewer={viewer} selectedId={selectedId} keepItemsInView={keepItemsInView}/>
      {viewer?<CircleMarker center={[viewer.lat,viewer.lng]} radius={8} pathOptions={{className:'public-viewer-location-marker',color:'#fff',fillColor:'#1a73e8',fillOpacity:1,weight:3}}><Tooltip direction="top" offset={[0,-10]} opacity={1} className="capacity-location-tooltip"><Text message="Your location"/></Tooltip></CircleMarker>:null}
      {items.filter(item=>item.id===selectedId).map(item=><React.Fragment key={item.id}>
        {locationInfo&&hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng)?<SelectedLocationRadius center={[Number(item.location_lat),Number(item.location_lng)]} radiusKm={Number(item.location_precision_km)||20} events={signalEvents(locationInfo)}/>:null}
        {radiusInfo&&(item.status==='EMPTY'||item.status==='PARTIAL')&&item.availability_geometry==='RADIUS'&&(item.capacity_area_boundary||[]).length>=3?<OffsetPolyline closed offset={-12} positions={(item.capacity_area_boundary||[]).map(point=>[point.lat,point.lng])} eventHandlers={signalEvents(radiusInfo)} pathOptions={{className:`map-service-area map-interactive-signal capacity-${availabilityAccent}`,color:capacityMapColors.planned,weight:9,fill:false}}/>:null}
        {routeInfo&&item.availability_geometry==='ROUTE'&&(item.current_route_points||[]).length>=2?<OffsetPolyline positions={(item.current_route_points||[]).map(point=>[point.lat,point.lng])} offset={-6} eventHandlers={signalEvents(routeInfo)} pathOptions={{className:`map-current-route map-interactive-signal capacity-${availabilityAccent}`,color:capacityMapColors.planned,weight:8,opacity:.95}}/>:null}
        {(item.recurring_corridors||[]).slice(0,1).map((signal,index)=>{const info=regularInfos[index];if(!info)return null;if(signal.geometry==='RADIUS'){const points=signal.area_boundary||[];if(points.length<3)return null;return <OffsetPolyline avoid={currentPath} closed offset={12} key={signal.id} positions={points.map((point:PlacePoint)=>[point.lat,point.lng])} eventHandlers={signalEvents(info)} pathOptions={{className:'map-regular-corridor map-interactive-signal',color:signalColors.regular,weight:8,dashArray:'5 9',fill:false}}/>;}const points=signal.route_points||[];if(points.length<2)return null;return <OffsetPolyline avoid={currentPath} key={signal.id} positions={points.map((point:PlacePoint)=>[point.lat,point.lng])} offset={6} eventHandlers={signalEvents(info)} pathOptions={{className:'map-regular-corridor map-interactive-signal',color:signalColors.regular,weight:7,dashArray:'5 9',opacity:.9}}/>;})}
      </React.Fragment>)}
      <CapacityMarkers items={items} ownSignalIds={ownIds} selectedId={selectedId} onDeselect={onDeselect} onSelect={id=>{if(id===selectedId&&truckInfo)setPinnedInfo(truckInfo);else onSelect(id);}}/>

    </MapContainer>
    {selected&&!markerPoint(selected)?<Localized as="button" copy={["aria-label"]} type="button" className="capacity-truck-exit map-selection-exit-fallback" aria-label="Back to map" onClick={onDeselect}>×</Localized>:null}
    {infoChoices.length?<Localized as="div" copy={["aria-label"]} className="map-info-controls" role="group" aria-label="Map details">{infoChoices.map(info=><Localized as="button" copy={["aria-label"]} key={info.id} type="button" className={`map-info-bubble ${info.accent}`} style={{'--signal-color':signalColors[info.accent]} as React.CSSProperties} aria-label={info.accent==='truck'?'Vehicle and driver':info.label} aria-pressed={activeInfo?.id===info.id} onClick={()=>setPinnedInfo(info)}><span><Text message={shortLabel(info)}/></span>{info.accent==='truck'?<Truck aria-hidden="true"/>:info.accent==='location'?<LocateFixed aria-hidden="true"/>:<b aria-hidden="true">…</b>}</Localized>)}</Localized>:null}
    {activeInfo?<MapInfoModal accent={activeInfo.accent} label={activeInfo.label} onClose={()=>setPinnedInfo(null)}>
      <header><strong><Text message={activeInfo.label}/></strong><Localized as="button" copy={["aria-label"]} type="button" aria-label="Close map signal details" onClick={()=>setPinnedInfo(null)}>×</Localized></header>
      <div className="capacity-info-content" tabIndex={0}>{activeInfo.accent==='truck'?truckDetails:<SignalDetails info={activeInfo} selected={selected!}/>}</div>
    </MapInfoModal>:null}


    <details className="public-map-legend" open={legendOpen} onToggle={event=>setLegendOpen(event.currentTarget.open)}><summary><Text message="Map key"/></summary><div className="public-map-legend-items">{ownSignalIds.length?<span className="own-vehicle"><Text message="Your vehicle"/></span>:null}<span className="empty-status"><Text message="Empty"/></span><span className="partial-status"><Text message="Partial"/></span><span className="privacy"><Text message="Approximate location"/></span><span className="radius"><Text message="Planned area"/></span><span className="current-route"><Text message="Planned route"/></span><span className="preferred-area"><Text message="Preferred area"/></span><span className="corridor"><Text message="Preferred route"/></span></div></details>
  </Localized>;
}
