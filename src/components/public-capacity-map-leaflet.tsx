"use client";


import {fitMarkerTooltip,labelMapMarker,mapControlBoxes,MapMarkerPreview} from './map-marker-preview';
import {canRequestPlannedTrip,networkTrackingHref} from '@/lib/tracking-sessions/network-origin.js';
import {Text,Localized,useTranslation} from '@/components/localization';
import {leafletMarkerPlacement,leafletCalloutIcon,MapPointMarker,markerActivation} from './map-marker-callout-leaflet';
import {ExampleCargoPhoto} from './example-cargo-photo';
import {PartialLoadWarning} from './partial-load-warning';
import {BusinessCargoSpacePhoto} from './cargo-space-photo-panel';
import React from 'react';
import {createPortal} from 'react-dom';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Polyline, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import {capacityVehicleIcon} from './capacity-vehicle-icon';
import { vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { BaseMapTiles } from '@/components/base-map-tiles';
import {MapZoomControls} from './map-zoom-controls';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {DisclosureSummary} from '@/components/disclosure-summary';
import { buildCapacityMarkerGroups,buildFleetCapacityMarkerGroups } from '@/lib/capacity-map-clustering';
import {vehicleMarkerSummary} from '@/lib/vehicle-marker-summary.js';
import {capacityClusterCallouts,clusterDiameter,vehicleMarkerDiameter,selectedVehicleDiameter,selectedVehicleCallout} from '@/lib/capacity-cluster-callouts.js';
import {MapClusterList} from './map-cluster-list';
import {expandedClusterLayout,clusterZoom} from '@/lib/map-cluster-expansion.js';
import {capacityLeafletPaint,capacityRouteStyle} from '@/lib/capacity-route-style.js';
import {RouteStops} from './route-stops';
import {CapacityRouteKey} from '@/components/capacity-route-key';
import {OffsetSignalPolyline as OffsetPolyline,SignalInspectionCamera,signalPositions,useSelectableCircle,type SignalPath} from '@/components/offset-signal-polyline';
import {areaCamera} from '@/lib/workspace-area-navigation.js';
import {worldCapacityViewport} from '@/lib/capacity-viewport';
import {capacityVehicleIdentity} from '@/lib/capacity-map-loading.js';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '@/lib/map-initial-camera.js';
import {capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel,locationSourceKind} from '@/lib/location-source.js';
import {approximateLocationPlace} from '@/lib/place-labels.js';
import {localizedUpdateLabel} from '@/lib/i18n/update-label.js';
import {preferredCoverageGroupLabel} from '@/lib/capacity-coverage-label.js';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import {localOffer} from '@/lib/local-availability.js';
import {LocalOfferSummary} from './local-offer-summary';
import {LocalOfferCircle} from './local-offer-circle';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime} from '@/lib/capacity-space-estimate.js';
import {partialLoadOwnerSummary} from '@/lib/partial-load-owners.js';
import {capacityLocationRadiusPaint,capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel} from '@/lib/capacity-status-presentation';
import {preferredCoverageAnchor} from '@/lib/transporter-directory';
import {ArrowLeft,CalendarClock,ChevronDown,ChevronRight,Map as KeyMapIcon,LocateFixed,Route,ShieldAlert,ShieldCheck,X} from 'lucide-react';
import styles from './capacity-map-inspector.module.css';

type Point={lat:number;lng:number};
type PlacePoint={place_ref:string;label:string;lat:number;lng:number};
type Signal={dispatch_reading?:import('@/lib/dispatch-signals.js').DispatchSignal;dispatch_unavailable?:boolean;dedicated_until?:string;vehicle_label?:string;vehicle_make?:string;vehicle_model?:string;map_position_only?:boolean;fleet_state?:'OFF_DUTY'|'UNREPORTED'|'DRAFT';matched_preferred?:boolean;accepts_multi_pick?:boolean;accepts_multi_drop?:boolean;contact_phone?:string|null;partial_load_owners?:string;matched_routes?:string[];current_route_id?:string;planned_legs?:import('@/lib/trip-plan').TripLeg[];account_is_demo?:boolean;journey_start_at?:string|null;journey_end_at?:string|null;location_source?:string;example_location_source?:string|null;location_is_demo?:boolean;available_percent?:number|null;available_percent_reported_at?:string|null;accepts_full_load?:boolean|number;accepts_partial_load?:boolean|number;id:string;vehicle_id?:string;provider_name:string;platform_number?:string;status:string;cargo_configuration?:string;availability_geometry?:string|null;current_signal_geometry_visible?:boolean;location_lat?:number;location_lng?:number;location_area?:string|null;location_precision_km?:number;work_radius_km?:number;capacity_area_until?:string|null;location_updated_at?:string|null;capacity_updated_label?:string;capacity_confirmation_needed?:boolean;location_updated_label?:string;location_update_stage?:string|null;location_is_last_reported?:boolean;capacity_area_center_label?:string;capacity_area_center_lat?:number;capacity_area_center_lng?:number;capacity_area_boundary?:PlacePoint[];current_route_points?:PlacePoint[];recurring_corridors?:any[]};
type MapSignalInfo={id:string;matches?:boolean;coverageIndex?:number;accent:'documents'|'location'|'empty'|'partial'|'regular'|'leg';label:string;title:string;primary:string;detail:string};
const NO_OWN_SIGNALS:string[]=[];

function hasCoordinate(value:unknown){return value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));}

// The wire field is an array. The map, inspector and assignment action
// operate on the same single authorized planned route.
function plannedRoute(selected:Signal|null){
  const route=selected?.planned_legs?.[0];
  return selected?.current_signal_geometry_visible!==false&&route&&route.route_points.length>=2?route:null;
}

function SelectedLocationRadius({center,radiusKm,events}:{center:[number,number];radiusKm:number;events:L.LeafletEventHandlerFnMap}){
  const target=useSelectableCircle(events);
  const outline=React.useRef(null as L.Circle|null);
  const map=useMap();
  // A restored route can attach after this component's effects have run.
  // Raise only the noninteractive outline, leaving its hit target below routes.
  React.useEffect(()=>{
    const keepAboveRoutes=(event:L.LayerEvent)=>{
      if(event.layer instanceof L.Polyline)outline.current?.bringToFront();
    };
    outline.current?.bringToFront();
    map.on('layeradd',keepAboveRoutes);
    return ()=>{map.off('layeradd',keepAboveRoutes);};
  },[map]);
  const color=capacityMapColors.selectedLocation;
  return <>
    <Circle {...target} center={center} radius={radiusKm*1000} className="map-location-privacy-circle map-interactive-signal" pathOptions={{color,weight:12,opacity:0,fill:false}}/>
    <Circle ref={outline} center={center} radius={radiusKm*1000} interactive={false} className="map-location-radius" pathOptions={capacityLocationRadiusPaint}/>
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

function Bounds({items,viewer,selectedId,keepItemsInView,restored=false,fleetWorkspace,sideInspector}:{sideInspector:boolean;fleetWorkspace:boolean;items:Signal[];viewer:Point|null;selectedId:string|null;keepItemsInView:boolean;restored?:boolean}){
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
      // Replacing a roster with the inspector can change the map column one
      // render after selection. Fit once per layout, never on a signal refresh.
      const selectionView=JSON.stringify([capacityVehicleIdentity(selected)||selected.id,sideInspector]);
      if(fittedSelected.current!==selectionView){
        const selectedBounds=L.latLngBounds([]);
        if(selected.current_signal_geometry_visible!==false){
          if(hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng))selectedBounds.extend(L.latLng(Number(selected.location_lat),Number(selected.location_lng)).toBounds((Number(selected.location_precision_km)||20)*2200));
          const workArea=selected.capacity_area_until?localOffer(selected):null;
          if(workArea)selectedBounds.extend(L.latLng(workArea.lat,workArea.lng).toBounds(workArea.km*2200));
          (selected.current_route_points||[]).forEach(point=>selectedBounds.extend([point.lat,point.lng]));
        }
        plannedRoute(selected)?.route_points.forEach(p=>selectedBounds.extend([p.lat,p.lng]));
        (selected.recurring_corridors||[]).forEach(signal=>(signal.geometry==='RADIUS'?signal.area_boundary||[]:signal.route_points||[]).forEach((point:PlacePoint)=>selectedBounds.extend([point.lat,point.lng])));
        if(selectedBounds.isValid()){
          const size=map.getSize();
          // The inspector is outside the map. Reserve room for its floating
          // controls without pushing the vehicle left on narrow screens.
          const inset=Math.min(58,size.x*.12);
          fittedSelected.current=selectionView;
          map.fitBounds(selectedBounds,{
            paddingTopLeft:[inset,Math.min(82,size.y*.24)],
            paddingBottomRight:[inset,Math.min(76,size.y*.22)],
            maxZoom:12,animate:false,
          });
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
        // Leave room for the offset vehicle artwork, zoom controls and map key.
        const narrowFleet=fleetWorkspace&&map.getSize().x<480;
        map.fitBounds(points,{paddingTopLeft:narrowFleet?[82,112]:[24,100],paddingBottomRight:narrowFleet?[58,48]:[52,19],maxZoom:9,animate:false});
      }else map.setView([camera.latitude,camera.longitude],camera.zoom,{animate:false});
    }
  },[items,keepItemsInView,map,selectedId,viewer,fleetWorkspace,sideInspector]);
  return null;
}

function markerStatus(item:Signal){
  if(item.fleet_state||item.status==='OFF_DUTY')return 'unavailable';
  return item.matched_preferred?'preferred':capacityMarkerLabel(item.status).toLowerCase();
}

function truckMarker(map:L.Map,position:[number,number],item:Signal,selected:boolean,zoom:number,visualOffset:[number,number],t:(text:string)=>string,isOwn:boolean,expanded=false,offset?:[number,number]){
  const statusClass=markerStatus(item);
  const frameWidth=map.getSize().x;
  const compactSelection=selected&&frameWidth<=670;
  const selectedSize=selectedVehicleDiameter([frameWidth,map.getSize().y]);
  const diameter=selected?selectedSize:vehicleMarkerDiameter([frameWidth,map.getSize().y],zoom,Boolean(expanded));
  const size:[number,number]=[diameter,diameter];
  const positionSource=capacityReportPosition(item),device=item.matched_preferred?null:capacityPositionSource(positionSource);
  const sourceTitle=device?capacityPositionSourceLabel(positionSource):'';
  const percent=item.matched_preferred||item.fleet_state?null:availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const art=capacityVehicleIcon({configuration:item.cargo_configuration,source:device,sourceTitle:selected&&sourceTitle?t(sourceTitle):undefined,
    space:percent,reading:item.dispatch_reading,expanded,own:isOwn});
  const spread:[number,number]=compactSelection?[map.latLngToContainerPoint(position).x<frameWidth/2?32:-32,0]:visualOffset;
  return leafletCalloutIcon({className:`${art.className} ${statusClass}${selected?' selected':''}${isOwn?' own-vehicle':''}`,html:art.html,
    size,placement:leafletMarkerPlacement(map,position,size,spread,[size[0]-8,size[1]-8],expanded?visualOffset:offset)});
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

function selectedMarkerOffset(map:L.Map,paths:SignalPath[],point:[number,number],controls:MapControlBounds[],withExit:boolean){
  const rendered=paths.map((path,index)=>{
    const positions=signalPositions(map,path,paths.slice(0,index));
    const pixels=positions.map(p=>map.latLngToContainerPoint(p));
    if(path.closed&&pixels.length)pixels.push(pixels[0]);
    return pixels;
  });
  const {x,y}=map.latLngToContainerPoint(point),{x:width,y:height}=map.getSize();
  return selectedVehicleCallout([x,y],[width,height],controls,rendered,withExit) as [number,number];
}

type ExpandedCluster={key:string;list:boolean}|null;
function CapacityMarkers({items,routes,ownSignalIds,selectedId,onSelect,onDeselect,fleetWorkspace=false}:{routes:SignalPath[];fleetWorkspace?:boolean;items:Signal[];ownSignalIds:Set<string>;selectedId:string|null;onSelect:(id:string)=>void;onDeselect?:()=>void}){
  const {t}=useTranslation();
  const map=useMap();
  const [revision,setRevision]=React.useState(0);
  const [expanded,setExpanded]=React.useState(null as ExpandedCluster);
  const [controlBounds,setControlBounds]=React.useState([] as MapControlBounds[]);
  const openPicker=React.useRef(null as L.Popup|null);
  useMapEvents({
    click:()=>setExpanded(null),
    zoomstart:()=>setExpanded(null),
    zoomend:()=>setRevision((value:number)=>value+1),
    moveend:()=>setRevision((value:number)=>value+1),
    resize:()=>setRevision((value:number)=>value+1),
    popupopen:({popup})=>{if(popup.options.className?.startsWith('capacity-cluster-picker'))openPicker.current=popup;},
    popupclose:({popup})=>{
      if(openPicker.current!==popup)return;
      openPicker.current=null;
      // React Leaflet can detach and immediately reattach a standalone popup
      // (including the development effect replay). Only handle a real close.
      queueMicrotask(()=>{
        if(openPicker.current||map.hasLayer(popup))return;
        setExpanded((current:ExpandedCluster)=>current!==expanded?current:current?.list?{key:current.key,list:false}:null);
      });
    },
  });
  React.useEffect(()=>{
    const dismiss=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('dialog[open]'))return;
      if(openPicker.current){
        // Leaflet also handles Escape on the document. Consume it once so
        // closing the explicit list returns to the separated vehicles.
        event.preventDefault();
        event.stopPropagation();
        map.closePopup(openPicker.current);
      }
    };
    const collapse=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&!event.defaultPrevented&&!document.querySelector('dialog[open]'))setExpanded(null);
    };
    window.addEventListener('keydown',dismiss,true);
    window.addEventListener('keydown',collapse);
    return()=>{
      window.removeEventListener('keydown',dismiss,true);
      window.removeEventListener('keydown',collapse);
    };
  },[map]);
  const selected=items.find(item=>item.id===selectedId);
  const zoom=map.getZoom();
  const pickerMapSize=map.getSize();
  const compactMap=pickerMapSize.x<540||pickerMapSize.y<420;
  const shortPicker=pickerMapSize.y<260;
  const phonePicker=pickerMapSize.x<=670;
  const dockPicker=shortPicker||phonePicker;
  // Leave room for the toolbar, attribution and popup chrome. The scrollable
  // list still shows one full touch target on the shortest map.
  const pickerListHeight=Math.min(136,Math.max(44,pickerMapSize.y-(shortPicker?134:180)));
  React.useEffect(()=>{
    const container=map.getContainer(),frame=container.getBoundingClientRect();
    const bounds=mapControlBoxes(container)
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
      return[{id:item.id,status:item.fleet_state?'OFF_DUTY':item.matched_preferred?'EMPTY':item.status,lat:point[0],lng:point[1],x:pixel.x,y:pixel.y}];
    });
    const cluster=fleetWorkspace?buildFleetCapacityMarkerGroups:buildCapacityMarkerGroups;
    // A preferred corridor match says nothing about current space.
    // Give it a separate group, even next to a genuinely empty vehicle.
    const preferredIds=new Set(items.filter(item=>item.matched_preferred).map(item=>item.id));
    const groups=new Map<string,typeof entries>();
    for(const entry of entries){
      const category=(ownSignalIds.has(entry.id)?'own:':'')+(preferredIds.has(entry.id)?'preferred':'current');
      const bucket=groups.get(category);
      if(bucket)bucket.push(entry);else groups.set(category,[entry]);
    }
    return Array.from(groups.values()).flatMap(bucket=>cluster(bucket,zoom,compactMap)) as MarkerGroup[];
  },[items,map,ownSignalIds,selected,zoom,fleetWorkspace,compactMap]) as MarkerGroup[];
  const groups:MarkerGroup[]=React.useMemo(()=>{
    const renderBounds=map.getBounds().pad(.35);
    return clusteredGroups.filter(group=>renderBounds.contains([group.anchor.lat,group.anchor.lng]));
  },[clusteredGroups,map,revision]) as MarkerGroup[];
  const callouts=React.useMemo(()=>{
    const frame=map.getSize();
    // Fit the faces of vehicles and clusters together, never their GPS coordinates.
    const records=groups.map(group=>{
      const p=map.latLngToContainerPoint([group.anchor.lat,group.anchor.lng]);
      const diameter=group.memberIds.length===1?vehicleMarkerDiameter([frame.x,frame.y],zoom):clusterDiameter([frame.x,frame.y]);
      return {key:group.key,status:group.status,diameter,point:[p.x,p.y],spread:[group.visualOffset.x,group.visualOffset.y]};
    });
    return capacityClusterCallouts(records,[frame.x,frame.y],controlBounds);
  },[groups,map,revision,controlBounds,zoom]);
  React.useEffect(()=>{
    if(expanded&&!groups.some(group=>group.key===expanded.key&&group.memberIds.length>1))setExpanded(null);
  },[expanded,groups]);
  const itemById:Map<string,Signal>=React.useMemo(()=>new Map(items.map(item=>[item.id,item])),[items]) as Map<string,Signal>;
  const tooltipopen=(event:L.TooltipEvent)=>fitMarkerTooltip(map,event);
  const singleMarker=(item:Signal,key:string,position:[number,number],visualOffset:[number,number],expanded=false)=>{
    const isOwn=ownSignalIds.has(item.id),summary=vehicleMarkerSummary(item,t,isOwn);
    const events={
      ...markerActivation(()=>{setExpanded(null);onSelect(item.id);}),
      tooltipopen,
    };
    return <Marker key={key} position={position} icon={truckMarker(map,position,item,false,zoom,visualOffset,t,isOwn,expanded,callouts.get(key) as [number,number]|undefined)} zIndexOffset={(isOwn?1000:0)+(expanded?500:0)} ref={(marker:L.Marker|null)=>labelMapMarker(marker,summary.label)} eventHandlers={events}>
      <Tooltip direction="top" opacity={1} className={`capacity-marker-tooltip vehicle-preview ${markerStatus(item)}`}>
        <MapMarkerPreview {...summary}/>
      </Tooltip>
    </Marker>;
  };
  if(selected){
    const point=markerPoint(selected);
    if(!point)return null;
    const controls=controlBounds.map((box:MapControlBounds)=>({left:box.left-6,right:box.right+6,top:box.top-7,bottom:box.bottom+6}));
    const offset=selectedMarkerOffset(map,routes,point,controls,Boolean(onDeselect));
    const markerIcon=truckMarker(map,point,selected,true,10,[0,0],t,ownSignalIds.has(selected.id),false,offset);
    const anchor=L.point(markerIcon.options.iconAnchor!);
    return <>
      <Marker position={point} icon={markerIcon} eventHandlers={markerActivation(()=>onSelect(selected.id))} zIndexOffset={2000} ref={(marker:L.Marker|null)=>labelMapMarker(marker,vehicleMarkerSummary(selected,t,ownSignalIds.has(selected.id)).label)}/>
      {onDeselect?<Marker position={point} icon={L.divIcon({className:'capacity-truck-exit',html:'<span aria-hidden="true">×</span>',iconSize:[44,44],iconAnchor:[anchor.x-L.point(markerIcon.options.iconSize!).x+22,anchor.y-4]})} eventHandlers={markerActivation(onDeselect)} zIndexOffset={2100} title={t('Back to map')} alt={t('Back to map')}/>:null}
    </>;
  }
  return <>{groups.map(group=>{
    const groupItems=group.memberIds.map(id=>itemById.get(id)).filter((item):item is Signal=>Boolean(item));
    const groupPoint:[number,number]=[group.anchor.lat,group.anchor.lng];
    const visualOffset:[number,number]=[group.visualOffset.x,group.visualOffset.y];
    if(groupItems.length===1)return singleMarker(groupItems[0],group.key,groupPoint,visualOffset);
    const preferred=groupItems.every(item=>item.matched_preferred===true);
    const unavailable=group.status==='OFF_DUTY';
    const operational=groupItems.some(item=>item.dispatch_reading);
    const statusLabel=preferred||unavailable?'Vehicles':capacityMarkerLabel(group.status);
    const statusClass=unavailable?'unavailable':preferred?'preferred':statusLabel.toLowerCase();
    const isOwn=groupItems.some(item=>ownSignalIds.has(item.id));
    const viewport:[number,number]=[pickerMapSize.x,pickerMapSize.y];
    const diameter=clusterDiameter(viewport);
    const size:[number,number]=[diameter,diameter];
    const icon=leafletCalloutIcon({className:`capacity-map-cluster ${statusClass}${isOwn?' own-vehicle':''}`,html:`<span>${groupItems.length}</span><small>${String(t(operational?'Vehicles':statusLabel)).replace(/[&<>]/g,(char:string)=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;' } as Record<string,string>)[char])}</small>${isOwn?'<b class="own-vehicle-mark" aria-hidden="true">★</b>':''}`,size,placement:leafletMarkerPlacement(map,groupPoint,size,visualOffset,size,callouts.get(group.key) as [number,number])});
    const countLabel=`${isOwn?t('Your vehicles')+' · ':''}${t(preferred||unavailable||operational?'{count} vehicles':capacityClusterLabel(group.status),{count:groupItems.length})}`;
    const positions=groupItems.map(item=>markerPoint(item)!);
    const points=positions.map(position=>{const {x,y}=map.project(position,zoom);return [x,y];});
    const next=clusterZoom(zoom,MAX_CAPACITY_ZOOM,{points,viewport,separation:88});
    const active=next===null&&expanded?.key===group.key;
    const eventHandlers=markerActivation(()=>{
      if(next!==null){
        setExpanded(null);
        map.setView(groupPoint,next,{animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.25});
      }else setExpanded(active?null:{key:group.key,list:false});
    });
    const screens=active?positions.map(position=>map.latLngToContainerPoint(position)):[];
    // Keep every expanded vehicle tappable, including next to a different
    // capacity category sharing this city. The original count vacates its spot.
    const layout=active?expandedClusterLayout(screens.map(({x,y})=>[x,y]),viewport,vehicleMarkerDiameter(viewport,zoom,true),[
      ...controlBounds,
      ...groups.filter(other=>other!==group).map(other=>{
        const p=map.latLngToContainerPoint([other.anchor.lat,other.anchor.lng]);
        const [dx,dy]=callouts.get(other.key)||[0,0];
        const half=(other.memberIds.length===1?vehicleMarkerDiameter(viewport,zoom):diameter)/2+3;
        return {left:p.x+dx-half,right:p.x+dx+half,top:p.y+dy-half,bottom:p.y+dy+half};
      }),
    ]):null;
    const showList=active&&(!layout||expanded?.list);
    const openList=()=>setExpanded({key:group.key,list:true});
    return <React.Fragment key={group.key}>
    {layout&&groupItems.map((item,index)=>{
      const point=positions[index],screen=screens[index],[dx,dy]=layout.offsets[index];
      return <React.Fragment key={item.id}><Polyline positions={[point,map.containerPointToLatLng(screen.add([dx,dy]))]} pathOptions={{color:preferred?capacityMapColors.preferred:capacityStatusPresentation[group.status].color,weight:1.5,opacity:.52}} interactive={false}/>
        {singleMarker(item,item.id,point,[dx,dy],true)}
      </React.Fragment>;
    })}
    {layout&&!showList&&<MapClusterList control={layout.control} label={countLabel} open={openList}/>}
    {!layout&&<Marker position={groupPoint} icon={icon} zIndexOffset={isOwn?1000:0} ref={(marker:L.Marker|null)=>labelMapMarker(marker,countLabel)} eventHandlers={{...eventHandlers,tooltipopen}}>
      {!active&&<Tooltip direction="top" className={`capacity-marker-tooltip ${statusClass}`}>{countLabel}</Tooltip>}
    </Marker>}
    {showList?<Popup position={group.anchor} key={dockPicker?'compact':'anchored'} className={`capacity-cluster-picker ${statusClass}${dockPicker?' short-map':''}`}
      minWidth={Math.min(220,Math.max(160,pickerMapSize.x-54))} maxWidth={Math.min(dockPicker?312:280,Math.max(160,pickerMapSize.x-54))}
      autoPan={!dockPicker} autoPanPaddingTopLeft={L.point(12,76)} autoPanPaddingBottomRight={L.point(12,24)}
      offset={dockPicker?L.point(pickerMapSize.x/2,pickerMapSize.y-2).subtract(map.latLngToContainerPoint(groupPoint)):L.point(icon.options.popupAnchor!)}>
        <CapacityClusterChoices countLabel={countLabel} width={dockPicker?Math.min(312,Math.max(136,pickerMapSize.x-54)):Math.min(194,Math.max(136,pickerMapSize.x-80))} phone={phonePicker&&!layout} open={active} onListOpened={()=>{
          const popup=openPicker.current as L.Popup|null;
          popup?.update();
          popup?.getElement()?.querySelector<HTMLButtonElement>('.capacity-cluster-options button')?.focus({preventScroll:true});
        }}>
          <div className="capacity-cluster-options" style={{maxHeight:pickerListHeight}}>{groupItems.map(item=><button key={item.id} type="button" onClick={()=>{setExpanded(null);onSelect(item.id);}}><img className="capacity-picker-art" src={vehicleConfigurationImage(item.cargo_configuration)} alt=""/><b>{t(item.cargo_configuration||'Vehicle')}</b><small>{item.provider_name}{ownSignalIds.has(item.id)?` · ${t('Your vehicle')}`:''}</small></button>)}</div>
        </CapacityClusterChoices>
      </Popup>:null}
    </React.Fragment>;
  })}</>;
}

function CurrentRouteDetails({selected,tracking,photo,owned=false}:{selected:Signal;tracking:string;photo:React.ReactNode;owned?:boolean}){
  const {t,locale}=useTranslation();
  const percent=availableSpacePercent(selected.status,selected.available_percent,selected.available_percent_reported_at);
  const example=selected.account_is_demo===true;
  const trust=!owned&&selected.status==='PARTIAL'?partialLoadOwnerSummary(selected.partial_load_owners,example):'';
  const TrustIcon=selected.partial_load_owners==='VERIFIED'?ShieldCheck:ShieldAlert;
  const workArea=selected.capacity_area_until?localOffer(selected):null;
  const {sharedDate,departure,arrival}=currentRouteSchedule(selected.journey_start_at,selected.journey_end_at,locale);
  const loadLabel=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(selected.status,selected.accepts_full_load,selected.accepts_partial_load));
  const stopPreference=selected.accepts_multi_pick&&selected.accepts_multi_drop?'Accepts multiple pickups and drops':selected.accepts_multi_pick?'Accepts multiple pickups':selected.accepts_multi_drop?'Accepts multiple drops':null;
  const reportedAt=routeReportTime(selected.status==='PARTIAL'?selected.available_percent_reported_at:null,locale);
  return <article className={`map-signal-details ${styles.currentTripDetails}`} data-testid="current-route-details">
    <div className={styles.currentStatus}>
      <span className="signal-capacity-status">{percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}</span>
      <p className="signal-update">{reportedAt?<Text message="Estimate updated {time} EAT" values={{time:reportedAt}}/>:localizedUpdateLabel(selected.capacity_updated_label,t)}</p>
    </div>
    {workArea?<LocalOfferSummary offer={workArea}/>:departure||arrival?<div className={styles.currentSchedule}>
      {sharedDate?<strong className={styles.currentScheduleDate}><CalendarClock size={15} aria-hidden="true"/>{sharedDate}</strong>:null}
      <div className={sharedDate?styles.currentScheduleTimes:styles.currentScheduleFull}>
        {departure?<p><Text message="Departs {time} EAT" values={{time:departure}}/></p>:null}
        {arrival?<p><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
      </div>
    </div>:<p><Text message="Dates not provided"/></p>}
    {!workArea&&<RouteStops labels={(selected.current_route_points||[]).map(point=>point.label)} kind="current" compact/>}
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
      {tracking?<a className="button small" href={tracking}><Text message="Assign shipment"/></a>:null}
    </div>:null}
  </article>;
}

function signalTrackingHref(info:MapSignalInfo,selected:Signal,workspaceId:string|undefined,trackingAllowed:boolean,examplePhoto:false|{signInHref?:string},dispatchGroup?:string){
  const leg=info.accent==='leg'?plannedRoute(selected):null;
  if(info.accent==='leg'&&!canRequestPlannedTrip(leg))return '';
  const route=info.accent==='leg'?leg?.route_id
    :!selected.capacity_area_until&&(info.accent==='empty'||info.accent==='partial')?selected.current_route_id:undefined;
  // A local report has a usable vehicle but no itinerary to prefill.
  const area=!!selected.capacity_area_until&&(info.accent==='empty'||info.accent==='partial')&&localOffer(selected);
  if(!route&&!area)return '';
  if(workspaceId&&trackingAllowed&&!selected.dispatch_unavailable){
    return networkTrackingHref(false,{workspace:workspaceId,vehicleId:selected.vehicle_id,...(route?{route}:{}),dispatchGroup,
      ...(selected.platform_number?{vehicle:selected.platform_number}:{report:selected.id})});
  }
  return !workspaceId&&examplePhoto&&selected.account_is_demo?examplePhoto.signInHref||'':'';
}

function SignalDetails({info,selected,workspaceId,dispatchGroup,trackingAllowed=false,examplePhoto,currentPhoto,owned=false}:{owned?:boolean;currentPhoto?:React.ReactNode;trackingAllowed?:boolean;dispatchGroup?:string;info:MapSignalInfo;selected:Signal;workspaceId?:string;examplePhoto:false|{signInHref?:string}}){
  const {t,locale}=useTranslation();
  const regular=info.accent==='regular';
  const leg=info.accent==='leg'?plannedRoute(selected):null;
  const photoRouteId=selected.capacity_area_until||regular||info.accent==='location'||info.accent==='leg'?undefined:selected.current_route_id;
  const tracking=signalTrackingHref(info,selected,workspaceId,trackingAllowed,examplePhoto,dispatchGroup);
  const signal=regular?selected.recurring_corridors?.find(route=>info.id.endsWith(':regular:'+route.id)):null;
  const area=regular&&signal?.geometry==='RADIUS';
  if(info.accent==='location'){
    const source=capacityPositionSourceLabel(capacityReportPosition(selected));
    const place=locationSourceKind(selected.location_source)?approximateLocationPlace(selected.location_area):'';
    const radius=t('Within {distance} km of the map pin',{distance:selected.location_precision_km||20});
    return <article className="map-signal-details">
      <strong className="signal-summary">{place?t('Around {place}',{place}):radius}</strong>
      {place?<p>{radius}</p>:null}
      <p>{source?<><Text message={source}/> · </>:null}<Text message="Approximate, not live"/></p>
      {selected.location_is_last_reported&&(selected.location_update_stage?selected.location_update_stage!=='UNKNOWN':Boolean(selected.location_updated_at))?<strong className={styles.outdated}><Text message="Location out of date"/></strong>:null}
      <p className="signal-update">{localizedUpdateLabel(selected.location_updated_label,t,'location')}</p>
    </article>;
  }
  const current=!regular&&info.accent!=='leg';
  const photo=workspaceId&&selected.vehicle_id&&photoRouteId?<BusinessCargoSpacePhoto key={workspaceId+selected.vehicle_id+photoRouteId} vehicleId={selected.vehicle_id} workspaceId={workspaceId} routeId={photoRouteId}/>:null;
  if(current)return <CurrentRouteDetails selected={selected} owned={owned} tracking={tracking} photo={selected.capacity_area_until?undefined:currentPhoto||photo||(!workspaceId&&examplePhoto&&selected.account_is_demo===true?<ExampleCargoPhoto signInHref={examplePhoto.signInHref}/>:null)}/>;
  const points:PlacePoint[]=leg?leg.route_points:(area?signal?.area_boundary:signal?.route_points)||[];
  const reportedAt=routeReportTime(leg?.space_updated_at,locale);
  const departure=routeReportTime(leg?.starts,locale);
  const arrival=routeReportTime(leg?.ends,locale);
  return <article className="map-signal-details">
    {regular&&!area?<strong className="signal-summary"><Text message="Both directions"/></strong>:null}
    {leg?<><strong className="signal-summary">{plannedSpaceSummary(leg.reserved,t)}</strong><p><Text message={canRequestPlannedTrip(leg)?'Open to freight inquiries':'Route information only'}/></p></>:null}
    {departure||arrival?<div className={styles.travelWindow}><CalendarClock size={17} aria-hidden="true"/><div>
      {departure?<p><Text message="Departs {time} EAT" values={{time:departure}}/></p>:null}
      {arrival?<p><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
    </div></div>:null}
    {!regular&&!departure&&!arrival?<p><Text message="Dates not provided"/></p>:null}
    {area?<ul className="signal-area-places">{points.map((point,index)=><li key={index}>{point.label}</li>)}</ul>:<RouteStops labels={points.map(point=>point.label)} kind={regular?'regular':'leg'} routeIndex={info.coverageIndex}/>}
    {reportedAt?<p className="signal-update"><Text message="Estimate updated {time} EAT" values={{time:reportedAt}}/></p>:null}
    {tracking?<div className={styles.tripActions}><a className="button small" href={tracking}><Text message="Assign shipment"/></a></div>:null}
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
  const [expandedScreen,setExpandedScreen]=React.useState('');
  const [overflow,setOverflow]=React.useState(false);
  const expanded=expandedScreen===screenId;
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
  // Keep short summaries small. Longer, localized content is scrollable
  // immediately, with optional extra height for reading the whole itinerary.
  React.useEffect(()=>{
    if(!sheet||accent==='documents'||expanded)return;
    setExpandedScreen('');
    const content:HTMLElement|null=dialog.current?.querySelector('.capacity-info-content')??null;
    if(!content)return;
    const measure=()=>setOverflow(content.scrollHeight>content.clientHeight+1);
    const observer=new ResizeObserver(measure);
    observer.observe(content);
    for(const child of content.children)observer.observe(child);
    measure();
    return()=>observer.disconnect();
  },[sheet,accent,screenId,expanded]);
  useSignalFocus(dialog,screenId);
  return <dialog ref={dialog} data-expanded={expanded||undefined} className={`capacity-info-card ${accent}${sheet?' task-surface '+styles.sheet:''}`} style={{'--signal-color':color} as React.CSSProperties} aria-labelledby={headingId} onKeyDown={event=>{
    if(event.key==='Escape'){event.stopPropagation();return;}
    if(event.key!=='Tab')return;
    const targets=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(element=>element.getClientRects().length);
    const first=targets[0],last=targets.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }} onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();onClose();}} onClick={event=>{if(event.target!==event.currentTarget)return;const box=event.currentTarget.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)onClose();}}>
    <header className={sheet?styles.detailHeader:undefined}><h3 id={headingId} tabIndex={-1}>{heading}</h3>
      {sheet&&accent!=='documents'&&(expanded||overflow)&&<Localized as="button" copy={["aria-label"]} type="button"
        aria-label={expanded?'Collapse details':'Expand details'} aria-expanded={expanded}
        onClick={()=>setExpandedScreen(expanded?'':screenId)}><ChevronDown aria-hidden="true"/></Localized>}
      <Localized as="button" copy={["aria-label"]} type="button" aria-label="Close map signal details" onClick={onClose}><X aria-hidden="true"/></Localized></header>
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

const signalColors={leg:capacityRouteStyle('leg').color,documents:capacityMapColors.selection,location:capacityMapColors.selectedLocation,empty:capacityRouteStyle('current').color,partial:capacityRouteStyle('current').color,regular:capacityRouteStyle('regular').color};
export type VehicleCardActions={
  compact:boolean;
  dismiss:()=>void;
  signals:React.ReactNode;
  inspecting:boolean;
  routeTrackingVisible?:boolean;
  returnToResults?:boolean;
  openDocuments?:()=>void;
};

export function PublicCapacityMapLeaflet({items,examplePhoto=false,ownSignalIds=NO_OWN_SIGNALS,viewer,selectedId,rememberPublicView=false,keepItemsInView=false,onSelect,onDeselect,returnToResults,onExplore,truckDocuments,workspaceId,dispatchGroup,trackingAllowed=false,workspaceInspector=false,fleetWorkspace=false,currentPhoto,renderVehicleCard,dialogMapKey=false,mapKeyHost,signalAction}:{renderVehicleCard?:(actions:VehicleCardActions)=>React.ReactNode;dialogMapKey?:boolean;mapKeyHost?:HTMLElement|null;signalAction?:(kind:MapSignalInfo['accent'])=>React.ReactNode;fleetWorkspace?:boolean;currentPhoto?:React.ReactNode;trackingAllowed?:boolean;dispatchGroup?:string;workspaceId?:string;examplePhoto?:false|{signInHref?:string};items:Signal[];ownSignalIds?:string[];viewer:Point|null;selectedId:string|null;rememberPublicView?:boolean;keepItemsInView?:boolean;onSelect:(id:string)=>void;onDeselect:()=>void;returnToResults?:boolean;onExplore?:(bounds:number[])=>void;truckDocuments?:React.ReactNode;workspaceInspector?:boolean}){
  const ownIds=React.useMemo(()=>new Set(ownSignalIds),[ownSignalIds]);
  const {t}=useTranslation();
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
  const compactInspector=!sideInspector&&Boolean(selected&&renderVehicleCard);
  const keyInDialog=dialogMapKey||compactInspector;
  function exitToMap(){
    onDeselect();
    if(returnToResults)return;
    requestAnimationFrame(()=>workspace.current?.querySelector<HTMLElement>('.leaflet-container')?.focus({preventScroll:true}));
  }
  React.useEffect(()=>setPinnedInfo(null),[selectedIdentity]);
  const availabilityAccent:'empty'|'partial'=selected?.status==='PARTIAL'?'partial':'empty';
  const locationInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false&&hasCoordinate(selected.location_lat)&&hasCoordinate(selected.location_lng)?{
    id:`${selectedIdentity}:location`,accent:'location',
    label:selected.location_is_last_reported?'Last reported area':'Current Location',
    title:selected.location_is_last_reported?'Last reported approximate location':'Approximate location',
    primary:t('Within {distance} km · {update}',{distance:selected.location_precision_km||20,update:localizedUpdateLabel(selected.location_updated_label,t,'location')}),
    detail:t('The transporter chose this privacy radius. This is an approximate reported location, not a live position.')
  }:null;
  const local=selected?.capacity_area_until?localOffer(selected):null;
  const currentTitle=local?'Local availability':'Current route';
  const routeInfo:MapSignalInfo|null=selected&&selected.current_signal_geometry_visible!==false?{id:`${selectedIdentity}:route:${local?.until||selected.current_route_id||JSON.stringify(selected.current_route_points?.map(p=>[p.lat,p.lng]))}`,accent:availabilityAccent,label:currentTitle,title:currentTitle,matches:selected.matched_routes?.includes('current'),primary:t('{route} · {update}',{route:local?.label||(selected.current_route_points||[]).map(point=>point.label).join(' → '),update:localizedUpdateLabel(selected.capacity_updated_label,t)}),detail:t('This route is the vehicle’s last published capacity signal. Confirm pickup, delivery, timing and cargo fit.')}:null;
  const preferredIndex={area:0,route:0};
  const regularInfos:MapSignalInfo[]=(selected?.recurring_corridors||[]).map(signal=>{
    const id=`${selectedIdentity}:regular:${signal.id}`;
    return signal.geometry==='RADIUS'
      ?{id,accent:'regular',coverageIndex:preferredIndex.area++,label:'Preferred area',title:signal.area_center_label||'Preferred area',primary:(signal.area_boundary||[]).map((point:PlacePoint)=>point.label).join(' · '),detail:''}
      :{id,accent:'regular',coverageIndex:preferredIndex.route++,label:'Preferred route',title:'Preferred route',primary:(signal.route_points||[]).map((point:PlacePoint)=>point.label).join(' ↔ '),detail:''};
  });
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
      element.setAttribute('aria-label',t('{label}: {summary}. {detail}',{label:t(info.accent==='location'?info.title:info.label),summary:info.primary,detail:info.detail}));
    }
  });
  const currentPoints=selected?.availability_geometry==='ROUTE'?selected.current_route_points:undefined;
  const currentClosed=Boolean(currentPoints?.length&&currentPoints[0].lat===currentPoints.at(-1)?.lat&&currentPoints[0].lng===currentPoints.at(-1)?.lng);
  const currentPath:SignalPath|undefined=selected?.current_signal_geometry_visible!==false&&currentPoints&&currentPoints.length>=2?{positions:currentPoints.map(point=>[point.lat,point.lng]),closed:currentClosed,offset:currentClosed?-12:-6}:undefined;
  const plan=plannedRoute(selected);
  const plannedTrip:MapSignalInfo|null=plan?{
    id:selectedIdentity+':leg:'+(plan.route_id||JSON.stringify(plan.route_points)),
    accent:'leg',label:'Planned route',title:'Planned route',
    matches:Boolean(plan.route_id&&selected?.matched_routes?.includes(plan.route_id)),
    primary:plan.route_points.map(p=>p.label).join(' → '),
    detail:t(canRequestPlannedTrip(plan)?'Open to freight inquiries':'Route information only'),
  }:null;
  const plannedPath:SignalPath|undefined=plan?{positions:plan.route_points.map(p=>[p.lat,p.lng]),closed:false,offset:6}:undefined;
  const journeyPaths=[currentPath,plannedPath].filter((path):path is SignalPath=>Boolean(path));
  const preferredPaths:SignalPath[]=(selected?.recurring_corridors||[]).map(signal=>({positions:(signal.geometry==='RADIUS'?signal.area_boundary||[]:signal.route_points||[]).map((point:PlacePoint)=>[point.lat,point.lng] as [number,number]),closed:signal.geometry==='RADIUS',offset:signal.geometry==='RADIUS'?12:6}));
  const documentsInfo:MapSignalInfo|null=selected&&truckDocuments?{id:selectedIdentity+':documents',accent:'documents',label:'Documents',title:'Documents',primary:'',detail:''}:null;
  const currentTrip=local||currentPath&&currentPath.positions.length>=(currentPath.closed?3:2)?routeInfo:null;
  const preferredRoutes=regularInfos.filter((_,i)=>{
    const signal=selected!.recurring_corridors![i];
    return signal.geometry==='RADIUS'?signal.area_boundary?.length>=3:signal.route_points?.length>=2;
  });
  const hasPreferredArea=preferredRoutes.some(info=>info.label==='Preferred area');
  const hasPreferredRoute=preferredRoutes.some(info=>info.label==='Preferred route');
  const preferredLabel=preferredCoverageGroupLabel(hasPreferredRoute,hasPreferredArea);
  const preferredGroup:MapSignalInfo|null=preferredRoutes.length?{id:selectedIdentity+':preferred',accent:'regular',label:preferredLabel,title:'',primary:'',detail:''}:null;
  const rootChoices=[locationInfo,currentTrip,plannedTrip,preferredGroup].filter((info):info is MapSignalInfo=>info!==null);
  const allChoices=[...rootChoices,...preferredRoutes,documentsInfo];
  const pinnedChoice=pinnedInfo&&allChoices.find(info=>info?.id===pinnedInfo.id);
  const lostChoice=Boolean(pinnedInfo&&!pinnedChoice&&selectedIdentity&&pinnedInfo.id.startsWith(selectedIdentity+':'));
  const activeInfo=pinnedChoice||(lostChoice&&pinnedInfo?.accent==='regular'?preferredGroup:null);
  React.useEffect(()=>{
    if(lostChoice)setPinnedInfo(activeInfo);
  },[lostChoice,activeInfo]);
  const parentInfo=activeInfo&&preferredRoutes.includes(activeInfo)&&preferredRoutes.length>1?preferredGroup:null;
  function openSection(info:MapSignalInfo){
    if(info===preferredGroup&&preferredRoutes.length===1)setPinnedInfo(preferredRoutes[0]);
    else setPinnedInfo(info);
  }
  const colorFor=(info:MapSignalInfo)=>info.accent==='regular'
    ?capacityRouteStyle(info.label==='Preferred area'?'area':'regular',info.coverageIndex).color
    :signalColors[info.accent];
  const currentSpace=selected&&currentTrip?availableSpacePercent(selected.status,selected.available_percent,selected.available_percent_reported_at):null;
  const isSelected=(info:MapSignalInfo)=>info===activeInfo||info===preferredGroup&&activeInfo?.accent==='regular';
  // Use the refreshed, authorized choice rather than the snapshot at click.
  // Overview shows all lanes. A category chooser keeps only its own lanes,
  // and a particular trip or preferred area shows exactly that geometry.
  const focus=activeInfo&&activeInfo!==documentsInfo?activeInfo:null;
  const showLocation=locationInfo&&(!focus||focus===locationInfo);
  const showCurrent=currentTrip&&(!focus||focus===currentTrip);
  const showPlanned=plannedTrip&&(!focus||focus===plannedTrip);
  const shownPreferred=preferredRoutes.filter(info=>!focus||focus===preferredGroup||focus===info);
  const focusedPaths=focus?[
    ...(showCurrent&&currentPath?[currentPath]:[]),
    ...(showPlanned&&plannedPath?[plannedPath]:[]),
    ...shownPreferred.map(info=>preferredPaths[regularInfos.indexOf(info)]),
  ]:[];
  const oneLane=focusedPaths.length===1;
  // Return only the geometry already authorized for each enabled control.
  // A summary names a single path, never a blend of several routes.
  function signalSummary(info:MapSignalInfo){
    if(info===locationInfo)return approximateLocationPlace(selected?.location_area)||info.primary;
    if(info===currentTrip&&local)return local.label+' · '+local.km+t(' km');
    const points=info===currentTrip?selected?.current_route_points:
      info===plannedTrip?plan?.route_points:
      info===preferredGroup&&preferredRoutes.length===1&&hasPreferredRoute?selected?.recurring_corridors?.find(route=>preferredRoutes[0].id.endsWith(':regular:'+route.id))?.route_points:null;
    if(!points?.length)return '';
    return [points[0].label,points[points.length-1].label].join(info===preferredGroup?' ↔ ':' → ');
  }
  const signalRows=renderVehicleCard&&rootChoices.length>0?<div className={styles.signalRows} role="group" aria-label={t('Map details')}>
    {rootChoices.map(info=>{
      const Icon=info===plannedTrip?CalendarClock:info===locationInfo?LocateFixed:Route;
      const summary=signalSummary(info);
      return <button key={info.id} type="button" aria-label={t(info.label)} data-signal={info.accent}
        aria-pressed={sideInspector?isSelected(info):undefined}
        aria-haspopup={sideInspector?undefined:'dialog'} onClick={()=>openSection(info)}>
        <Icon size={18} color={colorFor(info)} aria-hidden="true"/>
        <span><small><Text message={info.label}/></small>{summary&&<strong>{summary}</strong>}
          {!fleetWorkspace&&info===currentTrip&&currentSpace!==null&&<small><Text message="Available space: {percent}%" values={{percent:currentSpace}}/></small>}
        </span>
        <ChevronRight size={16} aria-hidden="true"/>
      </button>;
    })}
  </div>:null;
  const sectionControls=!sideInspector&&!compactInspector&&rootChoices.length?<Localized as="div" copy={["aria-label"]} className="map-info-controls" data-fleet={fleetWorkspace||undefined} role="group" aria-label="Map details">
    {rootChoices.map(info=><button key={info.id} type="button" className={`map-info-bubble ${info.accent}`} style={{'--signal-color':colorFor(info)} as React.CSSProperties} aria-label={t(info.label)} aria-haspopup={sideInspector?undefined:'dialog'} aria-pressed={sideInspector&&isSelected(info)} onClick={()=>openSection(info)}>
      <span><Text message={info.label}/>{info===currentTrip&&activeInfo!==currentTrip&&currentSpace!==null?<small><Text message="Available space: {percent}%" values={{percent:currentSpace}}/></small>:null}</span>
      {info===plannedTrip?<CalendarClock aria-hidden="true"/>:info===locationInfo?<LocateFixed aria-hidden="true"/>:<Route aria-hidden="true"/>}
    </button>)}
  </Localized>:null;
  const InfoFrame=sideInspector?MapInfoPane:MapInfoModal;
  const signalDetails=activeInfo&&selected?<InfoFrame accent={activeInfo.accent} color={colorFor(activeInfo)} heading={t(activeInfo.label)} screenId={activeInfo.id} onClose={()=>setPinnedInfo(null)} sheet={workspaceInspector}>
    <div className="capacity-info-content" tabIndex={0}>
      {parentInfo?<button type="button" className="capacity-trip-back" onClick={()=>setPinnedInfo(parentInfo)}><ArrowLeft size={16} aria-hidden="true"/><Text message={parentInfo.label}/></button>:null}
      {activeInfo===preferredGroup?<nav className="capacity-trip-overview" aria-label={t(activeInfo.label)}>{preferredRoutes.map(info=><button type="button" key={info.id} data-trip={info.id} style={{'--signal-color':colorFor(info)} as React.CSSProperties} onClick={()=>setPinnedInfo(info)}><span className="capacity-trip-row-title"><Text message={info.label}/></span><strong>{info.primary||info.title}</strong><ChevronRight size={16} aria-hidden="true"/></button>)}</nav>
      :activeInfo===documentsInfo?truckDocuments
      :<SignalDetails info={activeInfo} selected={selected} workspaceId={workspaceId} dispatchGroup={dispatchGroup} trackingAllowed={trackingAllowed} examplePhoto={examplePhoto} currentPhoto={currentPhoto} owned={fleetWorkspace}/>}
      {activeInfo!==preferredGroup&&activeInfo!==documentsInfo&&signalAction?.(activeInfo.accent)}
    </div>
  </InfoFrame>:null;
  const keyButton=keyInDialog&&<button className={styles.mapKeyButton} data-map-key type="button" aria-haspopup="dialog" aria-label={t("Map key")} title={t("Map key")} onClick={()=>setLegendOpen(true)}>
    <KeyMapIcon size={18} aria-hidden="true"/><span><Text message="Map key"/></span>
  </button>;
  const keyItems=<div className="public-map-legend-items">
    {items.some(item=>item.dispatch_reading?.kind==='pickup')&&<>
      <span>▣ <Text message="Pickup slots"/></span><span>? <Text message="Not reported"/></span>
    </>}
    {items.some(item=>item.dispatch_reading?.kind==='depot')&&<>
      <span>→ <Text message="Heading to depot"/></span><span>Ⅱ <Text message="Waiting at depot"/></span>
      <span>✓ <Text message="Ready to load"/></span><span>↗ <Text message="Left depot"/></span>
      <span>? <Text message="Not reported"/></span>
    </>}
    {ownSignalIds.length?<span className="own-vehicle"><Text message="Your vehicle"/></span>:null}
    {!items.some(item=>item.matched_preferred)&&<>
      <span className="empty-status"><Text message="Empty"/></span>
      <span className="partial-status"><Text message="Partial"/></span>
      {items.some(item=>item.status==='FULL')&&<span className="full-status"><Text message="Full"/></span>}
      <span className="privacy"><Text message="Approximate location"/></span>
      <CapacityRouteKey kind="current"/>
      <CapacityRouteKey kind="leg"/>
    </>}
    <span className="preferred-area" style={{'--capacity-selected-preferred':capacityRouteStyle('area').color} as React.CSSProperties}><Text message="Preferred area"/></span>
    <CapacityRouteKey kind="regular"/>
  </div>;
  return <Localized as="div" ref={workspace} copy={["aria-label"]} className={`public-capacity-map${sideInspector?' '+styles.workspace:compactInspector?' '+styles.compactWorkspace:''}`} aria-label="Map of available vehicles" onClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')&&!target.closest('.map-interactive-signal'))lastSignalClick.current=null;
  }} onDoubleClickCapture={(event:React.MouseEvent<HTMLDivElement>)=>{
    const last=lastSignalClick.current;
    if(!last||performance.now()-last.time>600||Math.hypot(event.clientX-last.x,event.clientY-last.y)>24)return;
    const target=event.target;
    if(target instanceof Element&&target.closest('.leaflet-container')){event.preventDefault();event.stopPropagation();lastSignalClick.current=null;}
  }} onKeyDown={(event:React.KeyboardEvent<HTMLDivElement>)=>{if(event.key==='Escape'&&activeInfo){event.stopPropagation();setPinnedInfo(null);}}}>
    <div className={styles.mapSurface} data-focused-signal={focus?.accent}>
    <MapContainer center={restoredView?[restoredView.lat,restoredView.lng]:[DEFAULT_CAPACITY_CAMERA.latitude,DEFAULT_CAPACITY_CAMERA.longitude]} zoom={restoredView?.zoom||DEFAULT_CAPACITY_CAMERA.zoom} minZoom={2} maxZoom={MAX_CAPACITY_ZOOM} scrollWheelZoom zoomControl={false}>
      <BaseMapTiles/>
      <MapZoomControls position="topleft"/>
      <ResizeMap/>
      <ProgressiveCapacityLoader onExplore={onExplore}/>
      <RememberPublicCamera enabled={rememberPublicView} selectedId={selectedId}/><Bounds sideInspector={sideInspector} fleetWorkspace={fleetWorkspace} restored={Boolean(restoredView)} items={items} viewer={viewer} selectedId={selectedId} keepItemsInView={keepItemsInView}/>
      {viewer&&!focus?<MapPointMarker position={[viewer.lat,viewer.lng]} radius={8} className="public-viewer-location-marker" fill="#1a73e8" label={t('Your location')}><Tooltip direction="top" offset={[0,-10]} opacity={1} className="capacity-location-tooltip"><Text message="Your location"/></Tooltip></MapPointMarker>:null}
      {focus&&selected&&<SignalInspectionCamera paths={focusedPaths} location={showCurrent&&local?{center:[local.lat,local.lng],radiusKm:local.km}:showLocation?{center:[Number(selected.location_lat),Number(selected.location_lng)],radiusKm:Number(selected.location_precision_km)||20}:undefined}/>}
      {showCurrent&&local&&currentTrip&&<LocalOfferCircle offer={local} events={signalEvents(currentTrip)}/>}
      {showCurrent&&currentPath&&currentTrip&&<OffsetPolyline key={currentTrip.id} positions={currentPath.positions}
        offset={oneLane?0:-6} eventHandlers={signalEvents(currentTrip)}
        pathOptions={{className:`map-current-route map-interactive-signal capacity-${availabilityAccent}`,...capacityLeafletPaint('current',0,oneLane||currentTrip.matches),opacity:1}}/>}
      {showPlanned&&plannedPath&&plannedTrip&&<OffsetPolyline key={plannedTrip.id} positions={plannedPath.positions}
        offset={oneLane?0:plannedPath.offset} avoid={showCurrent?currentPath:undefined}
        eventHandlers={signalEvents(plannedTrip)}
        pathOptions={{className:'map-planned-leg map-interactive-signal',...capacityLeafletPaint('leg',0,oneLane||plannedTrip.matches),opacity:1}}/>}
      {shownPreferred.map((info,index)=>{
        const path=preferredPaths[regularInfos.indexOf(info)];
        return <OffsetPolyline key={info.id} positions={path.positions} closed={path.closed} offset={oneLane?0:path.offset}
          avoid={focus?focusedPaths.slice(0,index):[...journeyPaths,...preferredPaths.slice(0,regularInfos.indexOf(info))]}
          eventHandlers={signalEvents(info)}
          pathOptions={{className:'map-regular-corridor map-interactive-signal',...capacityLeafletPaint(path.closed?'area':'regular',info.coverageIndex,oneLane),opacity:1,fill:oneLane&&path.closed,fillOpacity:.09}}/>;
      })}
      {selected&&showLocation&&locationInfo&&<SelectedLocationRadius center={[Number(selected.location_lat),Number(selected.location_lng)]} radiusKm={Number(selected.location_precision_km)||20} events={signalEvents(locationInfo)}/>}
      {(!focus||showLocation)&&<CapacityMarkers routes={focus?[]:[...journeyPaths,...preferredPaths]} fleetWorkspace={fleetWorkspace} items={items} ownSignalIds={ownIds} selectedId={selectedId} onDeselect={renderVehicleCard||returnToResults?undefined:onDeselect} onSelect={id=>{
        if(id!==selectedId)onSelect(id);
        else if(rootChoices[0])openSection(rootChoices[0]);
      }}/>}

    </MapContainer>
    {selected&&!renderVehicleCard&&(returnToResults||!markerPoint(selected)||focus&&!showLocation)?<Localized as="button" copy={["aria-label"]} type="button" className="capacity-truck-exit map-selection-exit-fallback" aria-label={returnToResults?'Back to results':'Back to map'} onClick={exitToMap}>
      {returnToResults?<ArrowLeft size={21} aria-hidden="true"/>:<X size={21} aria-hidden="true"/>}
    </Localized>:null}
    {sectionControls}
    {keyInDialog?(mapKeyHost?createPortal(keyButton,mapKeyHost):keyButton):<details className="public-map-legend" open={legendOpen} onToggle={event=>setLegendOpen(event.currentTarget.open)}>
      <DisclosureSummary><Text message="Map key"/></DisclosureSummary>
      {keyItems}
    </details>}
    {keyInDialog&&legendOpen&&<TrackingDetailDialog title="Map key" closeLabel="Close" onClose={()=>setLegendOpen(false)}>
      <div className={`public-map-legend ${styles.legendPalette}`}>{keyItems}</div>
    </TrackingDetailDialog>}
    </div>
    {sideInspector||compactInspector?<aside className={sideInspector?styles.inspector:styles.compactInspector} aria-label={t('Map details')}>
      {renderVehicleCard&&<div className={styles.cardSlot}>{renderVehicleCard({
        compact:compactInspector,dismiss:exitToMap,returnToResults,signals:signalRows,inspecting:!!activeInfo,
        routeTrackingVisible:!!(sideInspector&&activeInfo&&selected&&(activeInfo.accent==='leg'||signalTrackingHref(activeInfo,selected,workspaceId,trackingAllowed,examplePhoto,dispatchGroup))),
        openDocuments:documentsInfo?()=>setPinnedInfo(documentsInfo):undefined,
      })}</div>}
      {sideInspector?signalDetails:null}
    </aside>:null}
    {sideInspector?null:signalDetails}
  </Localized>;
}
