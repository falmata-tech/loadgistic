"use client";


import {networkTrackingHref} from '@/lib/tracking-sessions/network-origin.js';
import {Text,Localized,useTranslation} from '@/components/localization';
import {leafletMarkerPlacement,leafletCalloutIcon,MapPointMarker} from './map-marker-callout-leaflet';
import {ExampleCargoPhoto} from './example-cargo-photo';
import {PartialLoadWarning} from './partial-load-warning';
import {BusinessCargoSpacePhoto} from './cargo-space-photo-panel';
import React from 'react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Polyline, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { isTrailerVehicleConfiguration, vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { BaseMapTiles } from '@/components/base-map-tiles';
import {MapZoomControls} from './map-zoom-controls';
import {DisclosureSummary} from '@/components/disclosure-summary';
import { buildCapacityMarkerGroups,buildFleetCapacityMarkerGroups } from '@/lib/capacity-map-clustering';
import {capacityHoverPlacement} from '@/lib/capacity-hover-placement.js';
import {capacityClusterCallouts} from '@/lib/capacity-cluster-callouts.js';
import {clusterExpansionOffsets,clusterZoom} from '@/lib/map-cluster-expansion.js';
import {capacityLeafletPaint,capacityRouteStyle} from '@/lib/capacity-route-style.js';
import {RouteStops} from './route-stops';
import {CapacityRouteKey} from '@/components/capacity-route-key';
import {OffsetSignalPolyline as OffsetPolyline,useSelectableCircle,type SignalPath} from '@/components/offset-signal-polyline';
import {areaCamera} from '@/lib/workspace-area-navigation.js';
import {worldCapacityViewport} from '@/lib/capacity-viewport';
import {capacityVehicleIdentity} from '@/lib/capacity-map-loading.js';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '@/lib/map-initial-camera.js';
import {capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel,locationSourceKind,locationSourceSvg,locationSourceColor} from '@/lib/location-source.js';
import {approximateLocationPlace} from '@/lib/place-labels.js';
import {localizedUpdateLabel} from '@/lib/i18n/update-label.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '@/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from './capacity-coverage-indicators';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime} from '@/lib/capacity-space-estimate.js';
import {partialLoadOwnerSummary} from '@/lib/partial-load-owners.js';
import {capacityTripSummary} from '@/lib/capacity-trip-summary.js';
import {capacityLocationRadiusPaint,capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel} from '@/lib/capacity-status-presentation';
import {locationRadiusMinimumZoom} from '@/lib/map-signal-offset';
import {preferredCoverageAnchor} from '@/lib/transporter-directory';
import {ArrowLeft,CalendarClock,ChevronDown,ChevronRight,LocateFixed,Route,ShieldAlert,ShieldCheck,X} from 'lucide-react';
import styles from './capacity-map-inspector.module.css';

type Point={lat:number;lng:number};
type PlacePoint={place_ref:string;label:string;lat:number;lng:number};
type Signal={map_position_only?:boolean;fleet_state?:'OFF_DUTY'|'UNREPORTED'|'DRAFT';matched_preferred?:boolean;accepts_multi_pick?:boolean;accepts_multi_drop?:boolean;contact_phone?:string|null;partial_load_owners?:string;matched_routes?:string[];current_route_id?:string;planned_legs?:import('@/lib/trip-plan').TripLeg[];account_is_demo?:boolean;journey_start_at?:string|null;journey_end_at?:string|null;location_source?:string;example_location_source?:string|null;location_is_demo?:boolean;available_percent?:number|null;available_percent_reported_at?:string|null;accepts_full_load?:boolean|number;accepts_partial_load?:boolean|number;id:string;vehicle_id?:string;provider_name:string;platform_number?:string;status:string;cargo_configuration?:string;availability_geometry?:string|null;current_signal_geometry_visible?:boolean;location_lat?:number;location_lng?:number;location_area?:string|null;location_precision_km?:number;work_radius_km?:number;location_updated_at?:string|null;capacity_updated_label?:string;capacity_confirmation_needed?:boolean;location_updated_label?:string;location_is_last_reported?:boolean;capacity_area_center_label?:string;capacity_area_center_lat?:number;capacity_area_center_lng?:number;capacity_area_boundary?:PlacePoint[];current_route_points?:PlacePoint[];recurring_corridors?:any[]};
type MapSignalInfo={id:string;matches?:boolean;routeIndex?:number;accent:'schedule'|'documents'|'location'|'empty'|'partial'|'regular'|'leg';label:string;title:string;primary:string;detail:string};
const NO_OWN_SIGNALS:string[]=[];

function hasCoordinate(value:unknown){return value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));}

function SelectedLocationRadius({center,radiusKm,events}:{center:[number,number];radiusKm:number;events:L.LeafletEventHandlerFnMap}){
  const map=useMap();
  const target=useSelectableCircle(events);
  const [zoom,setZoom]=React.useState(()=>map.getZoom());
  useMapEvents({zoomend:()=>setZoom(map.getZoom())});
  if(zoom<locationRadiusMinimumZoom(center[0],radiusKm,256))return null;
  const color=capacityMapColors.selectedLocation;
  return <>
    <Circle {...target} center={center} radius={radiusKm*1000} pathOptions={{className:'map-location-privacy-circle map-interactive-signal',color,weight:12,opacity:0,fill:false}}/>
    <Circle center={center} radius={radiusKm*1000} interactive={false} pathOptions={{className:'map-location-radius',...capacityLocationRadiusPaint}}/>
  </>;
}

function ResizeMap(){
  const map=useMap();
  React.useEffect(()=>{
    const host=map.getContainer().parentElement;
    if(!host||typeof ResizeObserver==='undefined')return;
    let frame=0;
    const resize=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(()=>map.invalidateSize({animate:false,pan:true,debounceMoveend:true}));};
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
      // The selected workspace may already occupy a narrower column while
      // Leaflet still has the dimensions of the preceding overview.
      map.invalidateSize({animate:false,pan:true,debounceMoveend:true});
      if(pendingRestore.current&&!previousView.current)previousView.current=pendingRestore.current;
      pendingRestore.current=null;
      if(!previousView.current)previousView.current={center:map.getCenter(),zoom:map.getZoom()};
      const selectedIdentity=capacityVehicleIdentity(selected)||selected.id;
      if(fittedSelected.current!==selectedIdentity){
        const selectedBounds=L.latLngBounds([]);
        if(selected.current_signal_geometry_visible!==false){
          if(hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng))selectedBounds.extend(L.latLng(Number(selected.location_lat),Number(selected.location_lng)).toBounds((Number(selected.location_precision_km)||20)*2200));
          (selected.current_route_points||[]).forEach(point=>selectedBounds.extend([point.lat,point.lng]));
        }
        if(selected.current_signal_geometry_visible!==false)(selected.planned_legs||[]).forEach(leg=>leg.route_points.forEach(p=>selectedBounds.extend([p.lat,p.lng])));
        (selected.recurring_corridors||[]).forEach(signal=>(signal.geometry==='RADIUS'?signal.area_boundary||[]:signal.route_points||[]).forEach((point:PlacePoint)=>selectedBounds.extend([point.lat,point.lng])));
        if(selectedBounds.isValid()){
          const size=map.getSize();
          fittedSelected.current=selectedIdentity;
          map.fitBounds(selectedBounds,{paddingTopLeft:[Math.min(58,size.x*.15),Math.min(125,Math.max(76,size.y*.28))],paddingBottomRight:[Math.min(130,size.x*.36),Math.min(60,size.y*.25)],maxZoom:12,animate:false});
        }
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
      if(keepItemsInView){
        const points=L.latLngBounds(locations.map(({latitude,longitude})=>[latitude,longitude]));
        map.fitBounds(points,{paddingTopLeft:[24,100],paddingBottomRight:[52,19],maxZoom:9,animate:false});
      }else map.setView([camera.latitude,camera.longitude],camera.zoom,{animate:false});
    }
  },[items,keepItemsInView,map,selectedId,viewer]);
  return null;
}

function fleetStateLabel(item:Signal){return item.fleet_state==='DRAFT'?'Draft':item.fleet_state==='UNREPORTED'?'No capacity published yet':item.fleet_state==='OFF_DUTY'?'Off Duty':'';}

function truckMarker(map:L.Map,position:[number,number],item:Signal,selected:boolean,zoom:number,visualOffset:[number,number],t:(text:string)=>string,isOwn:boolean,examplesDisclosed=false,expanded=0){
  const statusClass=item.fleet_state?'unavailable':item.matched_preferred?'preferred':capacityMarkerLabel(item.status).toLowerCase();
  const trailerConfiguration=isTrailerVehicleConfiguration(item.cargo_configuration);
  const image=vehicleConfigurationImage(item.cargo_configuration);
  const frameWidth=map.getSize().x;
  const compactSelection=selected&&frameWidth<=480;
  const selectedSize=compactSelection?76:104;
  const size:[number,number]=selected?[selectedSize,selectedSize]:expanded||zoom<=6?[64,64]:zoom<=8?[72,72]:[88,88];
  const positionSource=capacityReportPosition(item),device=item.matched_preferred?null:capacityPositionSource(positionSource);
  const sourceTitle=device?capacityPositionSourceLabel(positionSource):'';
  const escaped=sourceTitle?t(sourceTitle).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!)):'';
  const badge=device?`<span class="capacity-marker-source" data-source="${device}" style="color:${locationSourceColor(device)}" title="${escaped}">${locationSourceSvg(device)}</span>`:'';
  const percent=item.matched_preferred?null:availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const space=percent===null?'':`<span class="vehicle-marker-space" aria-hidden="true">${percent}%</span>`;
  const number=expanded?`<span class="capacity-map-member-index" data-capacity-member aria-hidden="true">${expanded}</span>`:'';
  const spread:[number,number]=compactSelection?[map.latLngToContainerPoint(position).x<frameWidth/2?32:-32,0]:visualOffset;
  return leafletCalloutIcon({className:`capacity-truck-map-marker vehicle-image-marker ${statusClass}${trailerConfiguration?' trailer-configuration':''}${selected?' selected':''}${isOwn?' own-vehicle':''}`,html:`<span class="vehicle-marker-image"><span class="vehicle-marker-content"><img src="${image}" alt=""/></span>${badge}${space}${number}${isOwn?'<span class="own-vehicle-mark" aria-hidden="true">★</span>':''}</span>`,size,placement:leafletMarkerPlacement(map,position,size,spread,[size[0]-8,size[1]-8],expanded?visualOffset:undefined)});
}

function truckMarkerAccessibleLabel(item:Signal,t:(text:string,values?:{percent:number})=>string=text=>text,isOwn=false,examplesDisclosed=false){
  if(item.matched_preferred)return [t(item.cargo_configuration||'Vehicle'),item.provider_name,t('Preferred coverage')].join(' · ');
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const load=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(item.status,item.accepts_full_load,item.accepts_partial_load));
  const source=capacityPositionSourceLabel(capacityReportPosition(item));
  return [fleetStateLabel(item)?t(fleetStateLabel(item)):'',isOwn?t('Your vehicle'):'',!examplesDisclosed&&item.account_is_demo===true?t('Example vehicle'):'',t(item.cargo_configuration||'Vehicle'),item.matched_routes?.length||item.planned_legs?.length?t('Current route'):'',percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent}),load?t(load):'',item.provider_name,item.location_is_last_reported&&source?t('Last reported area'):'',source?t(source):''].filter(Boolean).join(' · ');
}

function labelCapacityMarker(marker:L.Marker|null,label:string){
  if(!marker)return;
  const apply=()=>{
    const icon=marker.getElement();
    icon?.setAttribute('aria-label',label);
    icon?.removeAttribute('title');
  };
  if(marker.getElement())apply();
  else marker.once('add',apply);
}

function TruckMarkerPreview({item,isOwn,examplesDisclosed}:{item:Signal;isOwn:boolean;examplesDisclosed:boolean}){
  const {t}=useTranslation();
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const load=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(item.status,item.accepts_full_load,item.accepts_partial_load));
  const visible=item.current_signal_geometry_visible!==false;
  const deviceLabel=capacityPositionSourceLabel(capacityReportPosition(item));
  const current=visible?capacityCoverageLabel('current',item.availability_geometry,item.current_route_points):null;
  const plannedCount=visible?item.planned_legs?.filter(leg=>leg.route_points.length>=2).length||0:0;
  const planned=plannedCount?(plannedCount===1?'Planned route':'Planned routes'):null;
  const regular=item.recurring_corridors?.[0];
  const preferred=capacityCoverageLabel('preferred',regular?.geometry,regular?.geometry==='ROUTE'?regular.route_points:regular?.area_boundary);
  return <div className="capacity-marker-preview">
    <div className="capacity-marker-preview-heading">
      <strong>{t(item.cargo_configuration||'Vehicle')}</strong>
      <span>{isOwn?<Text message="Your vehicle"/>:item.provider_name}</span>{fleetStateLabel(item)?<span><Text message={fleetStateLabel(item)}/></span>:null}
      {!examplesDisclosed&&item.account_is_demo===true?<span><Text message="Example vehicle"/></span>:null}
    </div>
    {item.matched_preferred?<CapacityCoverageIndicators planned={null} preferred={preferred}/>:<><div className="capacity-marker-preview-space">
      {current?<><Text message={current}/> · </>:null}
      {percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}
    </div>
    {load?<span className="capacity-marker-preview-load"><Text message={load}/></span>:null}
    <CapacityCoverageIndicators planned={planned} preferred={preferred}/>
    <div className="capacity-marker-preview-context">
      <span>{localizedUpdateLabel(item.capacity_updated_label,t)}</span>
      {visible?<span>{deviceLabel?<><Text message={deviceLabel}/> · </>:null}{localizedUpdateLabel(item.location_updated_label,t,'location')}</span>:null}
      {item.capacity_confirmation_needed?<span className="capacity-marker-preview-confirm"><Text message="Availability needs confirmation"/></span>:null}
    </div></>}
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
  if(item.matched_preferred){
    const coverage=item.recurring_corridors?.[0];
    if(!coverage)return null;
    const points:PlacePoint[]=coverage.geometry==='RADIUS'?coverage.area_boundary||[]:coverage.route_points||[];
    const anchor=preferredCoverageAnchor(coverage.geometry,points.map(({lng,lat})=>[lng,lat]));
    return anchor?[anchor[1],anchor[0]]:null;
  }
  if(item.current_signal_geometry_visible!==false&&hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng))return [Number(item.location_lat),Number(item.location_lng)];
  if(!item.map_position_only&&item.current_signal_geometry_visible!==false&&item.availability_geometry==='ROUTE'&&(item.current_route_points||[]).length>=2)return routeMidpoint(item.current_route_points||[]);
  return null;
}

function markerActivation(activate:()=>void){
  return {click:(event:L.LeafletMouseEvent)=>{L.DomEvent.stop(event.originalEvent);activate();},keydown:(event:L.LeafletKeyboardEvent)=>{
    if(event.originalEvent.key==='Enter'||event.originalEvent.key===' '){
      L.DomEvent.stop(event.originalEvent);activate();
    }
  }};
}

function fitMarkerTooltip(map:L.Map,{target,tooltip}:L.TooltipEvent){
  const element=tooltip.getElement(),marker=(target as L.Marker).getElement();
  if(!element||!marker)return;
  const container=map.getContainer();
  let frame=0;
  const place=()=>{
    frame=0;
    const latLng=tooltip.getLatLng();
    if(!latLng)return;
    const mapBox=container.getBoundingClientRect();
    const mapLeft=mapBox.left+container.clientLeft,mapTop=mapBox.top+container.clientTop;
    const bounds={
      left:Math.max(mapLeft,0)+8,top:Math.max(mapTop,0)+8,
      right:Math.min(mapLeft+container.clientWidth,document.documentElement.clientWidth)-8,
      bottom:Math.min(mapTop+container.clientHeight,document.documentElement.clientHeight)-8,
    };
    if(bounds.right<=bounds.left||bounds.bottom<=bounds.top){element.style.visibility='hidden';return;}
    element.style.visibility='';
    element.style.maxWidth=`${bounds.right-bounds.left}px`;
    element.style.maxHeight=`${bounds.bottom-bounds.top}px`;
    const width=element.offsetWidth,height=element.offsetHeight,markerBox=marker.getBoundingClientRect();
    const placement=capacityHoverPlacement(markerBox,bounds,{width,height});
    if(!placement)return;
    const {direction,left,top}=placement;
    const vertical=direction==='top'||direction==='bottom';
    const cardAnchorX=left+(vertical?width/2:direction==='left'?width:0);
    const cardAnchorY=top+(vertical?direction==='top'?height:0:height/2);
    const point=map.latLngToContainerPoint(latLng);
    const anchor=L.point((target as L.Marker).options.icon?.options.tooltipAnchor||[0,0]);
    tooltip.options.direction=direction;
    tooltip.options.offset=L.point(cardAnchorX-mapLeft-point.x-anchor.x,cardAnchorY-mapTop-point.y-anchor.y);
    const arrowPosition=vertical?(markerBox.left+markerBox.right)/2-left:(markerBox.top+markerBox.bottom)/2-top;
    element.style.setProperty('--capacity-tooltip-arrow',`${Math.max(8,Math.min(arrowPosition,(vertical?width:height)-8))}px`);
    element.style.overflow=element.scrollHeight>element.clientHeight?'hidden':'';
    tooltip.update();
  };
  const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(place);};
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);
  observer?.observe(element);
  observer?.observe(container);
  map.on('move zoomend resize',schedule);
  window.addEventListener('resize',schedule);
  window.addEventListener('scroll',schedule,true);
  tooltip.once('remove',()=>{
    observer?.disconnect();
    window.cancelAnimationFrame(frame);
    map.off('move zoomend resize',schedule);
    window.removeEventListener('resize',schedule);
    window.removeEventListener('scroll',schedule,true);
  });
  place();
}

const MAX_CAPACITY_ZOOM=15;
type MapControlBounds={left:number;right:number;top:number;bottom:number};

function CapacityClusterChoices({countLabel,width,phone,open,onListOpened,children}:{countLabel:string;width:number;phone:boolean;open:boolean;onListOpened:()=>void;children:React.ReactNode}){
  const [list,setList]=React.useState(false);
  React.useEffect(()=>{if(!open)setList(false);},[open]);
  return <div className="capacity-cluster-picker-content" role="group" aria-label={countLabel} style={{width}}>
    <strong>{countLabel}</strong>
    {phone&&!list?<button type="button" className="capacity-cluster-open-list" onClick={event=>{
      event.stopPropagation();
      setList(true);
      requestAnimationFrame(onListOpened);
    }}><Text message="View list"/></button>:children}
  </div>;
}

function CapacityMarkers({items,examplesDisclosed,ownSignalIds,selectedId,onSelect,onDeselect,fleetWorkspace=false}:{fleetWorkspace?:boolean;items:Signal[];examplesDisclosed:boolean;ownSignalIds:Set<string>;selectedId:string|null;onSelect:(id:string)=>void;onDeselect?:()=>void}){
  const {t}=useTranslation();
  const map=useMap();
  const [revision,setRevision]=React.useState(0);
  const [expandedGroup,setExpandedGroup]=React.useState('');
  const [controlBounds,setControlBounds]=React.useState([] as MapControlBounds[]);
  const openPicker=React.useRef(null as L.Popup|null);
  useMapEvents({
    zoomend:()=>setRevision((value:number)=>value+1),
    moveend:()=>setRevision((value:number)=>value+1),
    resize:()=>setRevision((value:number)=>value+1),
    popupopen:({popup})=>{if(popup.options.className?.startsWith('capacity-cluster-picker'))openPicker.current=popup;},
    popupclose:({popup})=>{if(openPicker.current===popup)openPicker.current=null;},
  });
  React.useEffect(()=>{
    const dismiss=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&openPicker.current)map.closePopup(openPicker.current);
    };
    window.addEventListener('keydown',dismiss);
    return()=>window.removeEventListener('keydown',dismiss);
  },[map]);
  const selected=items.find(item=>item.id===selectedId);
  const zoom=map.getZoom();
  const pickerMapSize=map.getSize();
  const shortPicker=pickerMapSize.y<260;
  const phonePicker=pickerMapSize.x<=670;
  const dockPicker=shortPicker||phonePicker;
  // Leave room for the toolbar, attribution and popup chrome. The scrollable
  // list still shows one full touch target on the shortest map.
  const pickerListHeight=Math.min(136,Math.max(44,pickerMapSize.y-(shortPicker?134:180)));
  React.useEffect(()=>{
    const container=map.getContainer(),frame=container.getBoundingClientRect();
    const surface=container.closest('.public-map-canvas')||container.parentElement;
    if(!surface)return;
    const bounds=[...surface.querySelectorAll('.capacity-map-controls button,.leaflet-control-zoom,.leaflet-control-attribution,.public-map-legend summary')]
      .map(node=>node.getBoundingClientRect()).filter(rect=>rect.width>0&&rect.height>0)
      .map(rect=>({left:rect.left-frame.left,right:rect.right-frame.left,top:rect.top-frame.top,bottom:rect.bottom-frame.top}));
    setControlBounds((previous:MapControlBounds[])=>JSON.stringify(previous)===JSON.stringify(bounds)?previous:bounds);
  });
  type MarkerGroup={key:string;status:'EMPTY'|'PARTIAL'|'FULL'|'OFF_DUTY';memberIds:string[];anchor:{lat:number;lng:number};visualOffset:{x:number;y:number}};
  const clusteredGroups:MarkerGroup[]=React.useMemo(()=>{
    if(selected)return [] as MarkerGroup[];
    const entries=items.flatMap(item=>{
      const point=markerPoint(item);
      if(!point)return [];
      const pixel=map.project(point,zoom);
      return[{id:item.id,status:item.matched_preferred?'EMPTY':item.status,lat:point[0],lng:point[1],x:pixel.x,y:pixel.y}];
    });
    const cluster=fleetWorkspace?buildFleetCapacityMarkerGroups:buildCapacityMarkerGroups;
    return [...cluster(entries.filter(entry=>!ownSignalIds.has(entry.id)),zoom),...cluster(entries.filter(entry=>ownSignalIds.has(entry.id)),zoom)] as MarkerGroup[];
  },[items,map,ownSignalIds,selected,zoom,fleetWorkspace]) as MarkerGroup[];
  const groups:MarkerGroup[]=React.useMemo(()=>{
    const renderBounds=map.getBounds().pad(.35);
    return clusteredGroups.filter(group=>renderBounds.contains([group.anchor.lat,group.anchor.lng]));
  },[clusteredGroups,map,revision]) as MarkerGroup[];
  const callouts=React.useMemo(()=>{
    const frame=map.getSize();
    const records=groups.filter(group=>group.memberIds.length>1).map(group=>{
      const p=map.latLngToContainerPoint([group.anchor.lat,group.anchor.lng]);
      return {key:group.key,status:group.status,point:[p.x,p.y],spread:[group.visualOffset.x,group.visualOffset.y]};
    });
    return capacityClusterCallouts(records,[frame.x,frame.y],controlBounds);
  },[groups,map,revision,controlBounds]);
  const itemById:Map<string,Signal>=React.useMemo(()=>new Map(items.map(item=>[item.id,item])),[items]) as Map<string,Signal>;
  const tooltipopen=(event:L.TooltipEvent)=>fitMarkerTooltip(map,event);
  const singleMarker=(item:Signal,key:string,position:[number,number],visualOffset:[number,number],expanded=0)=>{
    const isOwn=ownSignalIds.has(item.id),accessibleLabel=truckMarkerAccessibleLabel(item,t,isOwn,examplesDisclosed);
    const events={
      ...markerActivation(()=>onSelect(item.id)),
      tooltipopen,
    };
    return <Marker key={key} position={position} icon={truckMarker(map,position,item,false,zoom,visualOffset,t,isOwn,examplesDisclosed,expanded)} zIndexOffset={(isOwn?1000:0)+(expanded?500:0)} ref={(marker:L.Marker|null)=>labelCapacityMarker(marker,accessibleLabel)} eventHandlers={events}>
      <Tooltip direction="top" opacity={1} className={`capacity-marker-tooltip vehicle-preview ${item.matched_preferred?'preferred':capacityMarkerLabel(item.status).toLowerCase()}`}>
        <TruckMarkerPreview item={item} isOwn={isOwn} examplesDisclosed={examplesDisclosed}/>
      </Tooltip>
    </Marker>;
  };
  if(selected){
    const point=markerPoint(selected);
    if(!point)return null;
    const markerIcon=truckMarker(map,point,selected,true,10,[0,0],t,ownSignalIds.has(selected.id),examplesDisclosed);
    const anchor=L.point(markerIcon.options.iconAnchor!);
    return <>
      <Marker position={point} icon={markerIcon} eventHandlers={markerActivation(()=>onSelect(selected.id))} zIndexOffset={2000} ref={(marker:L.Marker|null)=>labelCapacityMarker(marker,truckMarkerAccessibleLabel(selected,t,ownSignalIds.has(selected.id),examplesDisclosed))}/>
      {onDeselect?<Marker position={point} icon={L.divIcon({className:'capacity-truck-exit',html:'<span aria-hidden="true">×</span>',iconSize:[44,44],iconAnchor:[anchor.x-79,anchor.y-6]})} eventHandlers={markerActivation(onDeselect)} zIndexOffset={2100} title={t('Back to map')} alt={t('Back to map')}/>:null}
    </>;
  }
  return <>{groups.map(group=>{
    const groupItems=group.memberIds.map(id=>itemById.get(id)).filter((item):item is Signal=>Boolean(item));
    const groupPoint:[number,number]=[group.anchor.lat,group.anchor.lng];
    const visualOffset:[number,number]=[group.visualOffset.x,group.visualOffset.y];
    if(groupItems.length===1)return singleMarker(groupItems[0],group.key,groupPoint,visualOffset);
    const preferred=groupItems.every(item=>item.matched_preferred===true);
    const unavailable=group.status==='OFF_DUTY';
    const statusLabel=preferred||unavailable?'Vehicles':capacityMarkerLabel(group.status);
    const statusClass=unavailable?'unavailable':preferred?'preferred':statusLabel.toLowerCase();
    const isOwn=groupItems.some(item=>ownSignalIds.has(item.id));
    const icon=leafletCalloutIcon({className:`capacity-map-cluster ${statusClass}${isOwn?' own-vehicle':''}`,html:`<span>${groupItems.length}</span><small>${String(t(statusLabel)).replace(/[&<>]/g,(char:string)=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;' } as Record<string,string>)[char])}</small>${isOwn?'<b class="own-vehicle-mark" aria-hidden="true">★</b>':''}`,size:[58,58],placement:leafletMarkerPlacement(map,groupPoint,[58,58],visualOffset,[58,58],callouts.get(group.key) as [number,number])});
    const countLabel=`${isOwn?t('Your vehicles')+' · ':''}${t(preferred||unavailable?'{count} vehicles':capacityClusterLabel(group.status),{count:groupItems.length})}`;
    const positions=groupItems.map(item=>markerPoint(item)!);
    const points=positions.map(position=>{const {x,y}=map.project(position,zoom);return [x,y];});
    const viewport:[number,number]=[pickerMapSize.x,pickerMapSize.y];
    const next=clusterZoom(zoom,MAX_CAPACITY_ZOOM,{points,viewport,separation:88});
    const eventHandlers=next!==null
      ? markerActivation(()=>map.setView(groupPoint,next,{animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.25}))
      : {popupopen:()=>setExpandedGroup(group.key),popupclose:()=>setExpandedGroup((previous:string)=>previous===group.key?'':previous),keydown:(event:L.LeafletKeyboardEvent)=>{
        if(event.originalEvent.key==='Enter'||event.originalEvent.key===' '){
          L.DomEvent.stop(event.originalEvent);
          event.target.openPopup();
        }
      }};
    let offsets:number[][]|null=null;
    const screens=expandedGroup===group.key?positions.map(position=>map.latLngToContainerPoint(position)):[];
    if(screens.length){
      const anchor=map.latLngToContainerPoint(groupPoint);
      const [dx,dy]=callouts.get(group.key)||[0,0];
      const occupied={left:anchor.x+dx-33,right:anchor.x+dx+33,top:anchor.y+dy-33,bottom:anchor.y+dy+33};
      offsets=clusterExpansionOffsets(screens.map(({x,y})=>[x,y]),viewport,64,[occupied,...controlBounds]);
    }
    return <React.Fragment key={group.key}>
    {offsets&&groupItems.map((item,index)=>{
      const point=positions[index],screen=screens[index],[dx,dy]=offsets[index];
      return <React.Fragment key={item.id}><Polyline positions={[point,map.containerPointToLatLng(screen.add([dx,dy]))]} pathOptions={{color:preferred?capacityMapColors.preferred:capacityStatusPresentation[group.status].color,weight:1.5,opacity:.52}} interactive={false}/>
        {singleMarker(item,item.id,point,[dx,dy],index+1)}
      </React.Fragment>;
    })}
    <Marker position={groupPoint} icon={icon} zIndexOffset={isOwn?1000:0} ref={(marker:L.Marker|null)=>labelCapacityMarker(marker,countLabel)} eventHandlers={{...eventHandlers,tooltipopen}}>
      {expandedGroup!==group.key&&<Tooltip direction="top" className={`capacity-marker-tooltip ${statusClass}`}>{countLabel}</Tooltip>}
      {next===null?<Popup key={dockPicker?'compact':'anchored'} className={`capacity-cluster-picker ${statusClass}${dockPicker?' short-map':''}`} minWidth={Math.min(220,Math.max(160,pickerMapSize.x-54))} maxWidth={Math.min(280,Math.max(160,pickerMapSize.x-54))} autoPan={!dockPicker} autoPanPaddingTopLeft={L.point(12,76)} autoPanPaddingBottomRight={L.point(12,24)} ref={(popup:L.Popup|null)=>{
        if(!dockPicker||!popup)return;
        // A short map has room for the chooser below its toolbar. Moving the
        // camera to fit it can remove its own vehicles from the viewport feed.
        const anchor=map.latLngToContainerPoint(groupPoint).add(L.point(icon.options.popupAnchor!));
        popup.options.offset=L.point(pickerMapSize.x/2,pickerMapSize.y-2).subtract(anchor);
      }}>
        <CapacityClusterChoices countLabel={countLabel} width={Math.min(194,Math.max(136,pickerMapSize.x-80))} phone={phonePicker} open={expandedGroup===group.key} onListOpened={()=>{
          const popup=openPicker.current as L.Popup|null;
          popup?.update();
          popup?.getElement()?.querySelector<HTMLButtonElement>('.capacity-cluster-options button')?.focus({preventScroll:true});
        }}>
          <div className="capacity-cluster-options" style={{maxHeight:pickerListHeight}}>{groupItems.map((item,index)=><button key={item.id} type="button" onClick={()=>onSelect(item.id)}><img className="capacity-picker-art" src={vehicleConfigurationImage(item.cargo_configuration)} alt=""/>{offsets&&<span className="capacity-map-member-index" aria-hidden="true">{index+1}</span>}<b>{t(item.cargo_configuration||'Vehicle')}</b><small>{item.provider_name}{ownSignalIds.has(item.id)?` · ${t('Your vehicle')}`:''}</small></button>)}</div>
        </CapacityClusterChoices>
      </Popup>:null}
    </Marker></React.Fragment>;
  })}</>;
}

function CurrentRouteDetails({selected,tracking,photo,owned=false}:{selected:Signal;tracking:string;photo:React.ReactNode;owned?:boolean}){
  const {t,locale}=useTranslation();
  const percent=availableSpacePercent(selected.status,selected.available_percent,selected.available_percent_reported_at);
  const example=selected.account_is_demo===true;
  const trust=!owned&&selected.status==='PARTIAL'?partialLoadOwnerSummary(selected.partial_load_owners,example):'';
  const TrustIcon=selected.partial_load_owners==='VERIFIED'?ShieldCheck:ShieldAlert;
  const {sharedDate,departure,arrival}=currentRouteSchedule(selected.journey_start_at,selected.journey_end_at,locale);
  const loadLabel=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(selected.status,selected.accepts_full_load,selected.accepts_partial_load));
  const stopPreference=selected.accepts_multi_pick&&selected.accepts_multi_drop?'Accepts multiple pickups and drops':selected.accepts_multi_pick?'Accepts multiple pickups':selected.accepts_multi_drop?'Accepts multiple drops':null;
  const reportedAt=routeReportTime(selected.status==='PARTIAL'?selected.available_percent_reported_at:null,locale);
  return <article className={`map-signal-details ${styles.currentTripDetails}`} data-testid="current-route-details">
    <div className={styles.currentStatus}>
      <span className="signal-capacity-status">{percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}</span>
      <p className="signal-update">{reportedAt?<Text message="Estimate updated {time} EAT" values={{time:reportedAt}}/>:localizedUpdateLabel(selected.capacity_updated_label,t)}</p>
    </div>
    {departure||arrival?<div className={styles.currentSchedule}>
      {sharedDate?<strong className={styles.currentScheduleDate}><CalendarClock size={15} aria-hidden="true"/>{sharedDate}</strong>:null}
      <div className={sharedDate?styles.currentScheduleTimes:styles.currentScheduleFull}>
        {departure?<p><Text message="Departs {time} EAT" values={{time:departure}}/></p>:null}
        {arrival?<p><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
      </div>
    </div>:<p><Text message="Dates not provided"/></p>}
    <RouteStops labels={(selected.current_route_points||[]).map(point=>point.label)} kind="current" compact/>
    {trust||loadLabel||stopPreference||selected.capacity_confirmation_needed?<div className={styles.currentConditions}>
      {loadLabel||stopPreference||selected.capacity_confirmation_needed?<div className={styles.currentNotes}>
        {loadLabel?<p><Text message={loadLabel}/></p>:null}
        {stopPreference?<p><Text message={stopPreference}/></p>:null}
        {selected.capacity_confirmation_needed?<p><strong><Text message={owned?'Update capacity':'Confirm availability directly.'}/></strong></p>:null}
      </div>:null}
      {trust?<details className={styles.currentTrust}>
        <summary><TrustIcon size={16} aria-hidden="true"/><Text message={trust}/><ChevronDown size={15} aria-hidden="true"/></summary>
        <PartialLoadWarning value={selected.partial_load_owners} example={example}/>
      </details>:null}
    </div>:null}
    {tracking||photo?<div className={styles.currentActivity}>
      {photo}
      {tracking?<a className="button small" href={tracking}><Text message="Start Tracking"/></a>:null}
    </div>:null}
  </article>;
}

function SignalDetails({info,selected,workspaceId,trackingAllowed=false,examplePhoto,currentPhoto,owned=false}:{owned?:boolean;currentPhoto?:React.ReactNode;trackingAllowed?:boolean;info:MapSignalInfo;selected:Signal;workspaceId?:string;examplePhoto:boolean}){
  const {t,locale}=useTranslation();
  const regular=info.accent==='regular';
  const leg=info.accent==='leg'?selected.planned_legs?.[info.routeIndex??-1]:null;
  const photoRouteId=regular||info.accent==='location'||info.accent==='leg'?undefined:selected.current_route_id;
  const trackingRouteId=info.accent==='leg'?leg?.route_id:info.accent==='empty'||info.accent==='partial'?selected.current_route_id:undefined;
  const tracking=trackingAllowed&&workspaceId&&trackingRouteId?networkTrackingHref(false,{workspace:workspaceId,...(selected.platform_number?{vehicle:selected.platform_number}:{report:selected.id}),vehicleId:selected.vehicle_id,route:trackingRouteId}):'';
  const signal=regular?selected.recurring_corridors?.find(route=>info.id.endsWith(':regular:'+route.id)):null;
  const area=regular&&signal?.geometry==='RADIUS';
  if(info.accent==='location'){
    const source=capacityPositionSourceLabel(capacityReportPosition(selected));
    const place=locationSourceKind(selected.location_source)?approximateLocationPlace(selected.location_area):'';
    const radius=t('Within {distance} km of the map pin',{distance:selected.location_precision_km||20});
    return <article className="map-signal-details">
      <strong className="signal-summary">{place?t('Around {place}',{place}):radius}</strong>
      {place?<p>{radius}</p>:null}
      {selected.location_is_last_reported?<p><Text message="Last reported approximate location"/></p>:null}
      <p><Text message="Approximate, not live"/></p>
      {source?<p><Text message={source}/></p>:null}
      <p className="signal-update">{localizedUpdateLabel(selected.location_updated_label,t,'location')}</p>
    </article>;
  }
  const current=!regular&&info.accent!=='leg';
  const photo=workspaceId&&selected.vehicle_id&&photoRouteId?<BusinessCargoSpacePhoto key={workspaceId+selected.vehicle_id+photoRouteId} vehicleId={selected.vehicle_id} workspaceId={workspaceId} routeId={photoRouteId}/>:null;
  if(current)return <CurrentRouteDetails selected={selected} owned={owned} tracking={tracking} photo={currentPhoto||photo||(!workspaceId&&examplePhoto&&selected.account_is_demo===true?<ExampleCargoPhoto/>:null)}/>;
  const points:PlacePoint[]=leg?leg.route_points:(area?signal?.area_boundary:signal?.route_points)||[];
  const reportedAt=routeReportTime(leg?.space_updated_at,locale);
  const departure=routeReportTime(leg?.starts,locale);
  const arrival=routeReportTime(leg?.ends,locale);
  return <article className="map-signal-details">
    {regular&&!area?<strong className="signal-summary"><Text message="Both directions"/></strong>:null}
    {leg?<><strong className="signal-summary">{plannedSpaceSummary(leg.reserved,t)}</strong><p><Text message={leg.inquiries?'Open to freight inquiries':'Route information only'}/></p></>:null}
    {departure||arrival?<div className={styles.travelWindow}><CalendarClock size={17} aria-hidden="true"/><div>
      {departure?<p><Text message="Departs {time} EAT" values={{time:departure}}/></p>:null}
      {arrival?<p><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
    </div></div>:null}
    {!regular&&!departure&&!arrival?<p><Text message="Dates not provided"/></p>:null}
    {area?<ul className="signal-area-places">{points.map((point,index)=><li key={index}>{point.label}</li>)}</ul>:<RouteStops labels={points.map(point=>point.label)} kind={regular?'regular':'leg'} routeIndex={info.routeIndex}/>}
    {reportedAt?<p className="signal-update"><Text message="Estimate updated {time} EAT" values={{time:reportedAt}}/></p>:null}
    {tracking?<div className={styles.tripActions}><a className="button small" href={tracking}><Text message="Start Tracking"/></a></div>:null}
    {photo}
  </article>;
}

type InfoFrameProps={color:string;screenId:string;heading:string;accent:MapSignalInfo['accent'];onClose:()=>void;children:React.ReactNode};

function useSignalFocus(frame:React.RefObject<HTMLElement|null>,screenId:string){
  const previousScreen=React.useRef(screenId);
  React.useEffect(()=>{
    const previous=previousScreen.current;
    previousScreen.current=screenId;
    const element=frame.current;
    const content=element?.querySelector<HTMLElement>('.capacity-info-content');
    if(content)content.scrollTop=0;
    const previousTrip=previous===screenId?undefined:Array.from(element?.querySelectorAll<HTMLElement>('[data-trip]')||[]).find(row=>row.dataset.trip===previous);
    (previousTrip||element?.querySelector<HTMLElement>('header h3'))?.focus({preventScroll:true});
  },[frame,screenId]);
}

function MapInfoModal({accent,color,screenId,heading,onClose,children,sheet=false}:InfoFrameProps&{sheet?:boolean}){
  const dialog=React.useRef(null as HTMLDialogElement|null);
  const headingId=React.useId();
  React.useEffect(()=>{
    const element=dialog.current;if(!element)return;
    const previousFocus=document.activeElement as HTMLElement|null;
    element.showModal();
    if(sheet)return()=>{element.close();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});};
    const host=element.parentElement!;
    const place=()=>{
      const box=host.getBoundingClientRect();
      const availableHeight=Math.max(0,window.innerHeight-32);
      const halfMinimum=Math.min(100,availableHeight)/2;
      const centreY=Math.max(16+halfMinimum,Math.min(box.top+box.height/2,window.innerHeight-16-halfMinimum));
      const maxHeight=Math.max(0,2*Math.min(centreY-16,window.innerHeight-16-centreY));
      element.style.left=`${box.left+box.width/2}px`;
      element.style.top=`${centreY}px`;
      element.style.maxHeight=`${maxHeight}px`;
      element.style.width=`${Math.min(accent==='documents'?540:430,box.width-32)}px`;
    };
    place();
    const observer=new ResizeObserver(place);observer.observe(host);
    window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    return()=>{observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);element.close();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});};
  },[sheet]);
  useSignalFocus(dialog,screenId);
  return <dialog ref={dialog} className={`capacity-info-card ${accent}${sheet?' '+styles.sheet:''}`} style={{'--signal-color':color} as React.CSSProperties} aria-labelledby={headingId} onKeyDown={event=>{
    if(event.key==='Escape'){event.stopPropagation();return;}
    if(event.key!=='Tab')return;
    const targets=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(element=>element.getClientRects().length);
    const first=targets[0],last=targets.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }} onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();onClose();}} onClick={event=>{if(event.target!==event.currentTarget)return;const box=event.currentTarget.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)onClose();}}>
    <header className={sheet?styles.detailHeader:undefined}><h3 id={headingId} tabIndex={-1}>{heading}</h3><Localized as="button" copy={["aria-label"]} type="button" aria-label="Close map signal details" onClick={onClose}><X aria-hidden="true"/></Localized></header>
    {children}
  </dialog>;
}

function MapInfoPane({accent,color,screenId,heading,onClose,children}:InfoFrameProps){
  const frame=React.useRef(null as HTMLElement|null);
  const opener=React.useRef(null as HTMLElement|SVGElement|null);
  const headingId=React.useId();
  React.useEffect(()=>{
    return()=>{if(opener.current?.isConnected)opener.current.focus({preventScroll:true});};
  },[]);
  React.useEffect(()=>{
    const active=document.activeElement;
    if(active&&active!==document.body&&!frame.current?.contains(active)&&(active instanceof HTMLElement||active instanceof SVGElement))opener.current=active;
  },[screenId]);
  useSignalFocus(frame,screenId);
  return <section ref={frame} className={`capacity-info-card ${styles.detailPane} ${accent}`} style={{'--signal-color':color} as React.CSSProperties} aria-labelledby={headingId}>
    <header className={styles.detailHeader}><h3 id={headingId} tabIndex={-1}>{heading}</h3><Localized as="button" copy={["aria-label"]} type="button" aria-label="Close map signal details" onClick={onClose}><X aria-hidden="true"/></Localized></header>
    {children}
  </section>;
}

const signalColors={schedule:capacityRouteStyle('leg').color,leg:capacityRouteStyle('leg').color,documents:capacityMapColors.selection,location:capacityMapColors.selectedLocation,empty:capacityRouteStyle('current').color,partial:capacityRouteStyle('current').color,regular:capacityRouteStyle('regular').color};
export function PublicCapacityMapLeaflet({items,examplesDisclosed=false,examplePhoto=false,ownSignalIds=NO_OWN_SIGNALS,viewer,selectedId,rememberPublicView=false,keepItemsInView=false,onSelect,onDeselect,onExplore,truckDocuments,truckIdentity,workspaceId,trackingAllowed=false,workspaceInspector=false,fleetWorkspace=false,currentPhoto}:{fleetWorkspace?:boolean;currentPhoto?:React.ReactNode;trackingAllowed?:boolean;workspaceId?:string;examplePhoto?:boolean;items:Signal[];examplesDisclosed?:boolean;ownSignalIds?:string[];viewer:Point|null;selectedId:string|null;rememberPublicView?:boolean;keepItemsInView?:boolean;onSelect:(id:string)=>void;onDeselect:()=>void;onExplore?:(bounds:number[])=>void;truckDocuments?:React.ReactNode;truckIdentity?:(openDocuments?:()=>void,documentsDialog?:boolean)=>React.ReactNode;workspaceInspector?:boolean}){
  const ownIds=React.useMemo(()=>new Set(ownSignalIds),[ownSignalIds]);
  const {t,locale}=useTranslation();
  const [restoredView]=React.useState(()=>restoredPublicCamera(rememberPublicView));
  const selected=items.find(item=>item.id===selectedId)||null;
  const selectedIdentity=selected?(capacityVehicleIdentity(selected)||selected.id):null;
  const [pinnedInfo,setPinnedInfo]=React.useState(null as MapSignalInfo|null);
  const lastSignalClick=React.useRef(null as {time:number;x:number;y:number}|null);
  const [legendOpen,setLegendOpen]=React.useState(false);
  const workspace:React.RefObject<HTMLDivElement|null>=React.useRef(null);
  const [wide,setWide]=React.useState(false);
  React.useLayoutEffect(()=>{
    if(!workspaceInspector||!workspace.current)return;
    const element=workspace.current;
    const compact=window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 540px)');
    const measure=()=>setWide(element.clientWidth>=744&&!compact.matches);
    const observer=new ResizeObserver(measure);
    observer.observe(element);
    compact.addEventListener('change',measure);
    measure();
    return()=>{observer.disconnect();compact.removeEventListener('change',measure);};
  },[workspaceInspector]);
  const sideInspector=workspaceInspector&&wide&&Boolean(selected);
  const compactInspector=!sideInspector&&Boolean(selected&&truckIdentity);
  function exitToMap(){
    onDeselect();
    requestAnimationFrame(()=>workspace.current?.querySelector<HTMLElement>('.leaflet-container')?.focus({preventScroll:true}));
  }
  React.useEffect(()=>setPinnedInfo(null),[selectedIdentity]);
  const availabilityAccent:'empty'|'partial'=selected?.status==='PARTIAL'?'partial':'empty';
  const locationInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false&&hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng)?{id:`${selectedIdentity}:location`,accent:'location',label:'Current Location',title:selected.location_is_last_reported?'Last reported approximate location':'Approximate location',primary:t('Within {distance} km · {update}',{distance:selected.location_precision_km||20,update:localizedUpdateLabel(selected.location_updated_label,t,'location')}),detail:t('The transporter chose this privacy radius. This is an approximate reported location, not a live position.')}:null;
  const currentTitle='Current route';
  const routeInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false?{id:`${selectedIdentity}:route:${selected.current_route_id||JSON.stringify(selected.current_route_points?.map(p=>[p.lat,p.lng]))}`,accent:availabilityAccent,label:currentTitle,title:currentTitle,matches:selected.matched_routes?.includes('current'),primary:t('{route} · {update}',{route:(selected.current_route_points||[]).map(point=>point.label).join(' → '),update:localizedUpdateLabel(selected.capacity_updated_label,t)}),detail:t('This route is the vehicle’s last published capacity signal. Confirm pickup, delivery, timing and cargo fit.')}:null;
  const regularInfos:MapSignalInfo[]=(selected?.recurring_corridors||[]).map(signal=>signal.geometry==='RADIUS'?{id:`${selectedIdentity}:regular:${signal.id}`,accent:'regular' as const,label:'Preferred area',title:signal.area_center_label||'Preferred area',primary:(signal.area_boundary||[]).map((point:PlacePoint)=>point.label).join(' · '),detail:''}:{id:`${selectedIdentity}:regular:${signal.id}`,accent:'regular' as const,label:'Preferred route',title:'Preferred route',primary:(signal.route_points||[]).map((point:PlacePoint)=>point.label).join(' ↔ '),detail:''});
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
      element.setAttribute('aria-label',t('{label}: {summary}. {detail}',{label:t(info.accent==='location'?info.title:info.label),summary:info.primary,detail:info.detail}));
      if(element.dataset.capacitySignalBound)return;
      element.dataset.capacitySignalBound='true';
      element.addEventListener('keydown',(keyboardEvent:KeyboardEvent)=>{if(keyboardEvent.key==='Enter'||keyboardEvent.key===' '){keyboardEvent.preventDefault();setPinnedInfo(info);}});
    }
  });
  const currentPoints=selected?.availability_geometry==='ROUTE'?selected.current_route_points:undefined;
  const currentClosed=Boolean(currentPoints?.length&&currentPoints[0].lat===currentPoints.at(-1)?.lat&&currentPoints[0].lng===currentPoints.at(-1)?.lng);
  const currentPath:SignalPath|undefined=selected?.current_signal_geometry_visible!==false&&currentPoints&&currentPoints.length>=2?{positions:currentPoints.map(point=>[point.lat,point.lng]),closed:currentClosed,offset:currentClosed?-12:-6}:undefined;
  const legs=selected?.current_signal_geometry_visible===false?[]:selected?.planned_legs||[];
  const legInfos:MapSignalInfo[]=legs.map((leg,i)=>({id:selectedIdentity+':leg:'+(leg.route_id||JSON.stringify([leg.starts,leg.ends,leg.route_points.map(p=>[p.lat,p.lng])])),routeIndex:i,accent:'leg',label:'Planned route',title:'Planned route',matches:Boolean(leg.route_id&&selected?.matched_routes?.includes(leg.route_id)),primary:leg.route_points.map(p=>p.label).join(' → '),detail:t(leg.inquiries?'Open to freight inquiries':'Route information only')}));
  const legPaths:SignalPath[]=legs.map((leg,i)=>({positions:leg.route_points.map(p=>[p.lat,p.lng]),closed:false,offset:i%2?-18:6}));
  const plannedPaths=currentPath?[currentPath,...legPaths]:legPaths;
  const preferredPaths:SignalPath[]=(selected?.recurring_corridors||[]).map(signal=>({positions:(signal.geometry==='RADIUS'?signal.area_boundary||[]:signal.route_points||[]).map((point:PlacePoint)=>[point.lat,point.lng] as [number,number]),closed:signal.geometry==='RADIUS',offset:signal.geometry==='RADIUS'?12:6}));
  const documentsInfo:MapSignalInfo|null=selected&&truckDocuments?{id:selectedIdentity+':documents',accent:'documents',label:'Documents',title:'Documents',primary:'',detail:''}:null;
  const currentTrip=currentPath&&currentPath.positions.length>=(currentPath.closed?3:2)?routeInfo:null;
  const plannedTrips=legInfos.filter(info=>legs[info.routeIndex!].route_points.length>=2);
  const preferredRoutes=regularInfos.filter((_,i)=>{
    const signal=selected!.recurring_corridors![i];
    return signal.geometry==='RADIUS'?signal.area_boundary?.length>=3:signal.route_points?.length>=2;
  });
  const plannedLabel=plannedTrips.length===1?'Planned route':'Planned routes';
  const plannedGroup:MapSignalInfo|null=plannedTrips.length?{id:selectedIdentity+':planned',accent:'schedule',label:plannedLabel,title:plannedLabel,primary:'',detail:''}:null;
  const hasPreferredArea=preferredRoutes.some(info=>info.label==='Preferred area');
  const hasPreferredRoute=preferredRoutes.some(info=>info.label==='Preferred route');
  const preferredLabel=preferredCoverageGroupLabel(hasPreferredRoute,hasPreferredArea);
  const preferredGroup:MapSignalInfo|null=preferredRoutes.length?{id:selectedIdentity+':preferred',accent:'regular',label:preferredLabel,title:'',primary:'',detail:''}:null;
  const rootChoices=[locationInfo,currentTrip,plannedGroup,preferredGroup].filter((info):info is MapSignalInfo=>info!==null);
  const allChoices=[...rootChoices,...plannedTrips,...preferredRoutes,documentsInfo];
  const pinnedChoice=pinnedInfo&&allChoices.find(info=>info?.id===pinnedInfo.id);
  const lostChoice=Boolean(pinnedInfo&&!pinnedChoice&&selectedIdentity&&pinnedInfo.id.startsWith(selectedIdentity+':'));
  const activeInfo=pinnedChoice||(lostChoice&&pinnedInfo?.accent==='leg'?plannedGroup:lostChoice&&pinnedInfo?.accent==='regular'?preferredGroup:null);
  React.useEffect(()=>{
    if(lostChoice)setPinnedInfo(activeInfo);
  },[lostChoice,activeInfo]);
  const parentInfo=activeInfo?.accent==='leg'&&plannedTrips.length>1?plannedGroup:activeInfo&&preferredRoutes.includes(activeInfo)&&preferredRoutes.length>1?preferredGroup:null;
  function openSection(info:MapSignalInfo){
    if(info===plannedGroup&&plannedTrips.length===1)setPinnedInfo(plannedTrips[0]);
    else if(info===preferredGroup&&preferredRoutes.length===1)setPinnedInfo(preferredRoutes[0]);
    else setPinnedInfo(info);
  }
  const colorFor=(info:MapSignalInfo)=>info.accent==='leg'?capacityRouteStyle('leg',info.routeIndex).color:signalColors[info.accent];
  const currentSpace=selected&&currentTrip?availableSpacePercent(selected.status,selected.available_percent,selected.available_percent_reported_at):null;
  const groupSelection=parentInfo||activeInfo;
  const sectionControls=rootChoices.length?<Localized as="div" copy={["aria-label"]} className={sideInspector||compactInspector?styles.signalNavigation:'map-info-controls'} role="group" aria-label="Map details">
    {rootChoices.map(info=><button key={info.id} type="button" className={`map-info-bubble ${info.accent}`} style={{'--signal-color':colorFor(info)} as React.CSSProperties} aria-label={t(info.label)} aria-haspopup={sideInspector?undefined:'dialog'} aria-pressed={sideInspector&&Boolean(activeInfo&&(groupSelection===info||info===plannedGroup&&activeInfo.accent==='leg'||info===preferredGroup&&activeInfo.accent==='regular'))} onClick={()=>openSection(info)}>
      <span><Text message={info.label}/>{info===currentTrip&&activeInfo!==currentTrip&&currentSpace!==null?<small><Text message="Available space: {percent}%" values={{percent:currentSpace}}/></small>:null}</span>
      {info===plannedGroup?<CalendarClock aria-hidden="true"/>:info===locationInfo?<LocateFixed aria-hidden="true"/>:<Route aria-hidden="true"/>}
    </button>)}
  </Localized>:null;
  const InfoFrame=sideInspector?MapInfoPane:MapInfoModal;
  const signalDetails=activeInfo&&selected?<InfoFrame accent={activeInfo.accent} color={colorFor(activeInfo)} heading={activeInfo.accent==='leg'?(plannedTrips.length===1?t('Planned route'):t('Planned route {number}',{number:(activeInfo.routeIndex??0)+1})):t(activeInfo.label)} screenId={activeInfo.id} onClose={()=>setPinnedInfo(null)} sheet={workspaceInspector}>
    <div className="capacity-info-content" tabIndex={0}>
      {parentInfo?<button type="button" className="capacity-trip-back" onClick={()=>setPinnedInfo(parentInfo)}><ArrowLeft size={16} aria-hidden="true"/><Text message={parentInfo.label}/></button>:null}
      {activeInfo===plannedGroup?<nav className="capacity-trip-overview" aria-label={t(plannedLabel)}>
        {plannedTrips.map(info=>{
          const leg=legs[info.routeIndex!];
          const summary=capacityTripSummary({current:false,number:info.routeIndex!+1,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t});
          return <button type="button" key={info.id} data-trip={info.id} style={{'--signal-color':colorFor(info)} as React.CSSProperties} onClick={()=>setPinnedInfo(info)}>
            <span className="capacity-trip-row-title">{summary.title}{info.matches?<span className="map-route-match"><Text message="Matches filters"/></span>:null}</span>
            <strong>{summary.endpoints}</strong><span>{summary.when}</span><span className="capacity-trip-space">{summary.space}</span><ChevronRight size={16} aria-hidden="true"/>
          </button>;
        })}
      </nav>:activeInfo===preferredGroup?<nav className="capacity-trip-overview" aria-label={t(activeInfo.label)}>{preferredRoutes.map(info=><button type="button" key={info.id} data-trip={info.id} onClick={()=>setPinnedInfo(info)}><span className="capacity-trip-row-title"><Text message={info.label}/></span><strong>{info.primary||info.title}</strong><ChevronRight size={16} aria-hidden="true"/></button>)}</nav>
      :activeInfo===documentsInfo?truckDocuments
      :<SignalDetails info={activeInfo} selected={selected} workspaceId={workspaceId} trackingAllowed={trackingAllowed} examplePhoto={examplePhoto} currentPhoto={currentPhoto} owned={fleetWorkspace}/>}
    </div>
  </InfoFrame>:null;
  return <Localized as="div" ref={workspace} copy={["aria-label"]} className={`public-capacity-map${sideInspector?' '+styles.workspace:compactInspector?' '+styles.compactWorkspace:''}`} aria-label="Map of available vehicles" onClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')&&!target.closest('.map-interactive-signal'))lastSignalClick.current=null;
  }} onDoubleClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const last=lastSignalClick.current;
    if(!last||performance.now()-last.time>600||Math.hypot(event.clientX-last.x,event.clientY-last.y)>24)return;
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')){event.preventDefault();event.stopPropagation();lastSignalClick.current=null;}
  }} onKeyDown={(event:React.KeyboardEvent<HTMLDivElement>)=>{if(event.key==='Escape'&&activeInfo){event.stopPropagation();setPinnedInfo(null);}}}>
    <div className={styles.mapSurface}>
    <MapContainer center={restoredView?[restoredView.lat,restoredView.lng]:[DEFAULT_CAPACITY_CAMERA.latitude,DEFAULT_CAPACITY_CAMERA.longitude]} zoom={restoredView?.zoom||DEFAULT_CAPACITY_CAMERA.zoom} minZoom={2} maxZoom={MAX_CAPACITY_ZOOM} scrollWheelZoom zoomControl={false}>
      <BaseMapTiles/>
      <MapZoomControls position="topleft"/>
      <ResizeMap/>
      <ProgressiveCapacityLoader onExplore={onExplore}/>
      <RememberPublicCamera enabled={rememberPublicView} selectedId={selectedId}/><Bounds restored={Boolean(restoredView)} items={items} viewer={viewer} selectedId={selectedId} keepItemsInView={keepItemsInView}/>
      {viewer?<MapPointMarker position={[viewer.lat,viewer.lng]} radius={8} className="public-viewer-location-marker" fill="#1a73e8" label={t('Your location')}><Tooltip direction="top" offset={[0,-10]} opacity={1} className="capacity-location-tooltip"><Text message="Your location"/></Tooltip></MapPointMarker>:null}
      {items.filter(item=>item.id===selectedId).map(item=><React.Fragment key={item.id}>
        {locationInfo&&hasCoordinate(item.location_lat)&&hasCoordinate(item.location_lng)?<SelectedLocationRadius center={[Number(item.location_lat),Number(item.location_lng)]} radiusKm={Number(item.location_precision_km)||20} events={signalEvents(locationInfo)}/>:null}
        {routeInfo&&item.availability_geometry==='ROUTE'&&(item.current_route_points||[]).length>=2?<OffsetPolyline key={routeInfo.id} positions={(item.current_route_points||[]).map(point=>[point.lat,point.lng])} offset={-6} eventHandlers={signalEvents(routeInfo)} pathOptions={{className:`map-current-route map-interactive-signal capacity-${availabilityAccent}`,...capacityLeafletPaint('current',0,routeInfo.matches),opacity:1}}/>:null}
        {legPaths.map((path,i)=><OffsetPolyline key={legInfos[i].id} legIndex={i} positions={path.positions} offset={path.offset} avoid={plannedPaths.slice(0,(currentPath?1:0)+i)} eventHandlers={signalEvents(legInfos[i])} pathOptions={{className:'map-planned-leg map-interactive-signal',...capacityLeafletPaint('leg',i,legInfos[i].matches),opacity:1}}/>)}
        {(item.recurring_corridors||[]).map((signal,index)=>{const info=regularInfos[index];if(!info)return null;if(signal.geometry==='RADIUS'){const points=signal.area_boundary||[];if(points.length<3)return null;return <OffsetPolyline avoid={[...plannedPaths,...preferredPaths.slice(0,index)]} closed offset={12} key={signal.id} positions={points.map((point:PlacePoint)=>[point.lat,point.lng])} eventHandlers={signalEvents(info)} pathOptions={{className:'map-regular-corridor map-interactive-signal',...capacityLeafletPaint('regular'),fill:false}}/>;}const points=signal.route_points||[];if(points.length<2)return null;return <OffsetPolyline avoid={[...plannedPaths,...preferredPaths.slice(0,index)]} key={signal.id} positions={points.map((point:PlacePoint)=>[point.lat,point.lng])} offset={6} eventHandlers={signalEvents(info)} pathOptions={{className:'map-regular-corridor map-interactive-signal',...capacityLeafletPaint('regular'),opacity:1}}/>;})}
      </React.Fragment>)}
      <CapacityMarkers fleetWorkspace={fleetWorkspace} items={items} examplesDisclosed={examplesDisclosed} ownSignalIds={ownIds} selectedId={selectedId} onDeselect={compactInspector?undefined:onDeselect} onSelect={id=>{
        if(id!==selectedId)onSelect(id);
        else if(rootChoices[0])openSection(rootChoices[0]);
      }}/>

    </MapContainer>
    {selected&&(compactInspector||!markerPoint(selected))?<Localized as="button" copy={["aria-label"]} type="button" className={`capacity-truck-exit map-selection-exit-fallback${compactInspector?' '+styles.compactExit:''}`} aria-label="Back to map" onClick={exitToMap}><X size={21} aria-hidden="true"/></Localized>:null}
    {sideInspector||compactInspector?null:sectionControls}
    <details className="public-map-legend" open={legendOpen} onToggle={event=>setLegendOpen(event.currentTarget.open)}><DisclosureSummary><Text message="Map key"/></DisclosureSummary><div className="public-map-legend-items">{ownSignalIds.length?<span className="own-vehicle"><Text message="Your vehicle"/></span>:null}{items.some(item=>item.matched_preferred)?null:<><span className="empty-status"><Text message="Empty"/></span><span className="partial-status"><Text message="Partial"/></span>{items.some(item=>item.status==='FULL')?<span className="full-status"><Text message="Full"/></span>:null}<span className="privacy"><Text message="Approximate location"/></span><CapacityRouteKey kind="current"/><CapacityRouteKey kind="leg"/></>}<span className="preferred-area"><Text message="Preferred area"/></span><CapacityRouteKey kind="regular"/></div></details>
    </div>
    {sideInspector||compactInspector?<aside className={sideInspector?styles.inspector:styles.compactInspector} aria-label={t('Map details')}>
      <div className={styles.selectionBar}>{truckIdentity?.(documentsInfo?()=>setPinnedInfo(documentsInfo):undefined,!sideInspector)}</div>
      {sectionControls}
      {sideInspector?signalDetails:null}
    </aside>:null}
    {sideInspector?null:signalDetails}
  </Localized>;
}
