import {VehicleMarkerImage} from './vehicle-marker-image';
import {locationWarning} from '../location/freshness';
import {MapClusterLegs,type ClusterLeg} from './map-cluster-legs';
import {clusterOffsets} from '../map/cluster-offsets';
import {MapClusterPeek} from './map-cluster-peek';
import {ExampleBadge} from './example-badge';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {BackHandler,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Link,useFocusEffect} from 'expo-router';
import {MapFilterSheet} from './map-filter-sheet';
import type {Feature,FeatureCollection,LineString,Point,Polygon} from 'geojson';
import {vehicleConfigurationImage} from '../../../../src/lib/vehicle-configurations';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel} from '../../../../src/lib/location-source.js';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {FleetShifts} from './fleet-shifts';
import {ReportedOperations} from './dispatch-updates';
import {availableSpacePercent,plannedSpaceSummary,routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {nearestSignalPathIndex} from '../../../../src/lib/map-signal-offset.js';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import type {FleetMapCoordinate as Coordinate,FleetMapItem,FleetMapRoute} from '../api/fleet-map';
import {useLanguage} from '../localization/provider';
import {apiOrigin} from '../api/http';
import {createVisibleQuery} from '../map/visible-query';
import {signalFocus,focusBounds} from '../map/signal-focus';
import {displaySignalLanes,radiusRing} from '../map/capacity-geometry';
import {trackingAreaGeometry} from '../location/tracking-area';
import {capacityStatusPresentation,capacityLocationAreaPaint} from '../theme/capacity-status-presentation';
import {AppIcon,type IconName} from './app-icon';
import {AppLink} from './app-link';
import {CargoSpacePhoto} from './cargo-space-photo';
import {Map as NativeMap,Camera,GeoJSONSource,Layer,type CameraRef,type GeoJSONSourceRef,type MapRef,type ViewState} from './map-platform';
import {MapCalloutViewport,MarkerCallout,useCalloutViewport} from './marker-callout';
import {mapStyle} from './map-style';
import {RouteStops} from './route-stops';
import {Button,Copy,ErrorText,palette} from './ui';

type PositionedVehicle=FleetMapItem&{location:NonNullable<FleetMapItem['location']>};
export type FleetMapCamera=Pick<ViewState,'center'|'zoom'|'bearing'|'pitch'>;
type Pin={id:string;coordinate:Coordinate;clusterId?:number;count?:number;offset?:Coordinate};
type FleetCluster={data:FeatureCollection<Point>;ids:string[];expanded:boolean;fan?:{
 key:string;size:Coordinate;pins:Pin[];legs:ClusterLeg[];
}};
const emptyArea:FeatureCollection<Polygon>={type:'FeatureCollection',features:[]};
const sourceId='owner-fleet-positions';
const layers=['owner-fleet-clusters','owner-fleet-vehicles'];
const fallbackCamera:FleetMapCamera={center:[40.2,9.1],zoom:6,bearing:0,pitch:0};
const restorePadding={top:0,right:0,bottom:0,left:0};
const routeLabels={current:'Current route',planned:'Planned route',preferred:'Preferred route'} as const;
const routeKinds={current:'current',planned:'leg',preferred:'regular'} as const;
const routeStyles={current:capacityRouteStyle('current'),planned:capacityRouteStyle('leg'),preferred:capacityRouteStyle('regular')};
const routeIcons={current:'route',planned:'calendar',preferred:'repeat'} as const;
const signalHitbox={top:22,right:22,bottom:22,left:22};

function isPositioned(vehicle:FleetMapItem):vehicle is PositionedVehicle{
 const location=vehicle.location;
 return !!location&&location.coordinate.length===2&&location.coordinate.every(Number.isFinite)&&
  Math.abs(location.coordinate[0])<=180&&Math.abs(location.coordinate[1])<=90;
}
function observedPosition({coordinate:[longitude,latitude],source,exampleSource}:PositionedVehicle['location']){
 return {longitude,latitude,source,exampleSource};
}
function renderedPins(features:Feature[]):Pin[]{
 const distinct=new Map<string,Pin>();
 for(const feature of features){
  if(feature.geometry?.type!=='Point')continue;
  const coordinates=feature.geometry.coordinates,properties=feature.properties;
  if(coordinates.length!==2||!coordinates.every(Number.isFinite)||!properties)continue;
  const coordinate=coordinates as Coordinate;
  if(properties.cluster===true||properties.cluster===1){
   const clusterId=Number(properties.cluster_id),count=Number(properties.point_count);
   if(!Number.isInteger(clusterId)||clusterId<0||!Number.isInteger(count)||count<2)continue;
   distinct.set(`cluster:${clusterId}`,{id:`cluster:${clusterId}`,coordinate,clusterId,count});
  }else if(typeof properties.id==='string')distinct.set(properties.id,{id:properties.id,coordinate});
 }
 return [...distinct.values()].sort((left,right)=>left.id.localeCompare(right.id));
}
function mapFrame(points:Coordinate[]):[number,number,number,number]{
 const [first,...rest]=points;
 return rest.reduce<[number,number,number,number]>(([west,south,east,north],[x,y])=>[Math.min(west,x),Math.min(south,y),Math.max(east,x),Math.max(north,y)],[...first,...first]);
}
function capacityLabel(vehicle:FleetMapItem,t:ReturnType<typeof useLanguage>['t']){
 const space=availableSpacePercent(vehicle.status,vehicle.availablePercent,vehicle.availablePercentReportedAt);
 if(space!==null)return t('Available space: {percent}%',{percent:space});
 if(vehicle.status==='OFF_DUTY')return t('Off Duty');
 return t(vehicle.status?'Available space not reported':'No capacity published yet');
}
function fleetRouteKey(route:FleetMapRoute){
 return route.kind+':'+(route.id||route.localArea?.until||JSON.stringify(route.stops.map(stop=>stop.coordinate)));
}
function fleetRouteLabel(route:FleetMapRoute){
 return route.localArea?'Local availability':route.geometry==='RADIUS'?'Preferred area':routeLabels[route.kind];
}

type FleetMapProps={
 vehicles:FleetMapItem[];
 initialSelected?:string;
 tools?:ReactNode;
 filtered?:boolean;
 onCompactInspection?:(open:boolean)=>void;
}&({
 onAddVehicle?:()=>void;
 previewActions:(vehicle:FleetMapItem,signal:'location'|FleetMapRoute['kind']|undefined,signalChoices:ReactNode)=>ReactNode;
 actorId?:never;
 initialCamera?:never;
 onSelection?:never;
 onCamera?:never;
 onManage?:never;
 onSharing?:never;
 onTracking?:never;
 onList?:never;
}|{
 onAddVehicle?:never;
 previewActions?:never;
 actorId?:string;
 initialCamera:FleetMapCamera|null;
 onSelection?:(id:string)=>void;
 onCamera:(view:FleetMapCamera)=>void;
 onManage:(id:string,tab?:'SIGNALS')=>void;
 onSharing:(id:string)=>void;
 onTracking:(id:string)=>void;
 onList:()=>void;
});

export function FleetDispatchMap({vehicles,actorId,initialCamera,initialSelected='',onSelection,onCamera,onManage,onSharing,onTracking,onList,onCompactInspection,tools,previewActions,onAddVehicle,filtered=false}:FleetMapProps){
 const {t,locale}=useLanguage(),{width,height}=useWindowDimensions(),wide=width>=760;
 // The page grows to the available height. Let the roster map take the rest,
 // including after a change in language or text size wraps the controls.
 const mapHeight=450;
 const map=useRef<MapRef>(null),camera=useRef<CameraRef>(null),source=useRef<GeoJSONSourceRef>(null);
 const callouts=useCalloutViewport(map),latestCamera=useRef<FleetMapCamera>(initialCamera??fallbackCamera);
 const beforeInspection=useRef<FleetMapCamera|null>(initialSelected?(initialCamera??fallbackCamera):null),clusterSequence=useRef(0),signalSequence=useRef(0),fittedInspection=useRef('');
 const pinSignature=useRef('');
 const [mapReady,setMapReady]=useState(false);
 const [zoom,setZoom]=useState(initialCamera?.zoom??fallbackCamera.zoom);
 const [selected,setSelected]=useState(initialSelected),[cluster,setCluster]=useState<FleetCluster|null>(null),[listOpen,setListOpen]=useState(false),[pins,setPins]=useState<Pin[]>([]),[error,setError]=useState('');
 const [signal,setSignal]=useState<{vehicle:string;key:string}|null>(null);
 const positioned=useMemo(()=>vehicles.filter(isPositioned),[vehicles]);
 const byId=useMemo(()=>new Map(positioned.map(vehicle=>[vehicle.id,vehicle])),[positioned]);
 const active=byId.get(selected),visible=useRef<ReturnType<typeof createVisibleQuery<Pin[]>>|null>(null);
 const compactInspection=!!active&&!wide;
 const compactPreview=compactInspection&&!!previewActions;
 const memberPhone=compactInspection&&!previewActions;
 const stretchPreview=wide&&!!previewActions;
 const fillPage=stretchPreview||!wide;
 // Reserve a usable canvas, then give it the remaining height. Translated
 // inspector rows may wrap, so a fixed subtraction clips the final actions.
 const mapSize=compactInspection?styles.selectedMap:fillPage?styles.fillMap:{height:mapHeight};
 const viewport=callouts.value.size;
 useEffect(()=>{
  onCompactInspection?.(compactInspection);
  return()=>onCompactInspection?.(false);
 },[compactInspection,onCompactInspection]);
 const data=useMemo<FeatureCollection<Point>>(()=>({type:'FeatureCollection',features:positioned.map(vehicle=>({type:'Feature',id:vehicle.id,geometry:{type:'Point',coordinates:vehicle.location.coordinate},properties:{id:vehicle.id}}))}),[positioned]);
 const frame=useMemo(()=>positioned.length?mapFrame(positioned.map(vehicle=>vehicle.location.coordinate)):null,[positioned]);
 const separatePositions=frame&&(frame[0]!==frame[2]||frame[1]!==frame[3]);
 const initialViewState=initialCamera??(frame&&separatePositions?{bounds:frame,padding:{top:48,right:48,bottom:48,left:48}}:frame?{...fallbackCamera,center:[frame[0],frame[1]] as Coordinate,zoom:10}:fallbackCamera);
 const area=useMemo<FeatureCollection<Polygon>>(()=>{
  if(!active)return {type:'FeatureCollection',features:[]};
  const {coordinate:[longitude,latitude],radiusKm,area,updatedAt,source}=active.location;
  const feature=trackingAreaGeometry({longitude,latitude,radius:radiusKm,area,updatedAt,source,...(source==='EXAMPLE'?{demo:true as const}:{})});
  return {type:'FeatureCollection',features:feature?[feature]:[]};
 },[active]);
 const routePaths=useMemo(()=>{
  let areas=0,routes=0;
  const signals=active?.routes??[];
  const validPlan=signals.filter(route=>route.kind==='planned').length===1;
  return displaySignalLanes(signals.filter(route=>route.kind!=='planned'||validPlan).map(route=>{
   const points=route.localArea?radiusRing(route.localArea).slice(0,-1):route.stops.map(stop=>stop.coordinate),closed=route.geometry==='RADIUS';
   const kind=routeKinds[route.kind],routeIndex=kind!=='regular'?0:closed?areas++:routes++;
   const style=capacityRouteStyle(closed&&kind==='regular'?'area':kind,routeIndex);
   return {kind,key:fleetRouteKey(route),route,closed,routeIndex,style,points:closed?[...points,points[0]]:points};
  }),zoom);
 },[active?.routes,zoom]);
 const paths=useMemo(()=>{
  const ring=area.features[0]?.geometry.coordinates[0] as Coordinate[]|undefined;
  const routes=routePaths.map(({key,points,route})=>({key,points,kind:route.kind as FleetMapRoute['kind']|'location'}));
  return ring?[{key:'location',points:ring,kind:'location' as const},...routes]:routes;
 },[area,routePaths]);
 const currentRoute=routePaths.find(path=>path.kind==='current');
 const photoKey=!previewActions&&currentRoute?.route.id?'photo:'+currentRoute.key:undefined;
 const preferredRoutes=routePaths.filter(path=>path.kind==='regular');
 const preferredKey=preferredRoutes.length>1?'preferred':undefined;
 const openedKey=signal?.vehicle===active?.id?signal?.key:undefined;
 const signalKey=openedKey&&((memberPhone&&openedKey==='signals')||openedKey==='location'||openedKey===photoKey||openedKey===preferredKey||routePaths.some(path=>path.key===openedKey))?openedKey:undefined;
 const activePath=routePaths.find(path=>path.key===signalKey);
 const focusedRoute=activePath?.route;
 const showPhoto=!!photoKey&&signalKey===photoKey;
 const {focused:focus,visible:drawn}=useMemo(()=>signalFocus(paths,showPhoto?currentRoute?.key:signalKey),[paths,signalKey,showPhoto,currentRoute]);
 const pathData=useMemo<FeatureCollection<LineString>>(()=>({type:'FeatureCollection',features:drawn.map(({key,points,kind})=>({
  type:'Feature',geometry:{type:'LineString',coordinates:points},properties:{key,kind}
 }))}),[drawn]);
 const inlineFocus=compactInspection&&!!focus&&!showPhoto&&height>=500;
 const parentSignal=showPhoto?currentRoute?.key:focusedRoute?.kind==='preferred'?preferredKey:undefined;
 const backKey=parentSignal??(memberPhone&&signalKey!=='signals'?'signals':undefined);
 if(openedKey&&!signalKey)setSignal(null);
 useLayoutEffect(()=>()=>{signalSequence.current++;},[paths,signalKey]);
 const inspectingVehicle=Boolean(active);
 useLayoutEffect(()=>{
  if(!mapReady||!callouts.value.focused||!viewport||inspectingVehicle||listOpen)return;
  const next=createVisibleQuery(async()=>renderedPins(await map.current?.queryRenderedFeatures({layers})||[]),values=>{
   const signature=JSON.stringify(values);
   if(signature!==pinSignature.current){
    pinSignature.current=signature;setPins(values);
   }
  });
  visible.current=next;
  next.afterLayout();
  return()=>{next.close();visible.current=null;};
 },[mapReady,callouts.value.focused,viewport,inspectingVehicle,listOpen,data]);
 useEffect(()=>{clusterSequence.current++;},[data]);
 const group=cluster?.data===data&&(!cluster.fan||cluster.fan.size===viewport&&pins.some(pin=>pin.id===cluster.fan?.key))?cluster:null;
 const fan=group?.fan;
 const grouped=group?group.ids.map(id=>byId.get(id)).filter((vehicle):vehicle is PositionedVehicle=>!!vehicle):[];
 const showPeek=!wide&&!active&&!listOpen&&!!group&&!fan&&!group.expanded;
 const chooser=listOpen?vehicles:!showPeek&&!fan?grouped:[];
 const chooserOpen=callouts.value.focused&&chooser.length>0;
 const rosterOffset=useRef(0);
 const rosterScroll=useRef<ScrollView>(null);
 useEffect(()=>{
  if(chooserOpen&&listOpen||wide&&!active)rosterScroll.current?.scrollTo({y:rosterOffset.current,animated:false});
 },[chooserOpen,listOpen,wide,active]);
 function closeChooser(){
  setListOpen(false);
  setCluster(!wide&&group?{...group,expanded:false}:null);
 }
 const restoreView=useCallback(()=>{
  clusterSequence.current++;signalSequence.current++;setCluster(null);setListOpen(false);setSelected('');setSignal(null);
  onSelection?.('');
  fittedInspection.current='';
  if(beforeInspection.current){camera.current?.jumpTo({...beforeInspection.current,padding:restorePadding});beforeInspection.current=null;}
 },[onSelection]);
 useFocusEffect(useCallback(()=>{
  const back=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(showPeek||fan){setCluster(null);return true;}
   if(!active)return false;
   if(signalKey){
    setSignal(backKey?{vehicle:active.id,key:backKey}:null);
    return true;
   }
   restoreView();return true;
  });
  return()=>{back.remove();clusterSequence.current++;signalSequence.current++;};
 },[active,backKey,restoreView,signalKey,showPeek,fan]));
 function inspect(vehicle:PositionedVehicle){
  if(!beforeInspection.current)beforeInspection.current=latestCamera.current;
  fittedInspection.current='';
  clusterSequence.current++;signalSequence.current++;setCluster(null);setListOpen(false);setSelected(vehicle.id);setSignal(null);
  onSelection?.(vehicle.id);
 }
 useEffect(()=>{
  if(!active||!viewport||(!fillPage&&Math.abs(viewport[1]-mapHeight)>3))return;
  const key=`${active.id}:${signalKey||''}:${viewport.join(':')}`;
  if(fittedInspection.current===key)return;
  let settledFrame:number|undefined;
  const firstFrame=requestAnimationFrame(()=>{
   // MapLibre processes its own resize before the next camera fit.
   settledFrame=requestAnimationFrame(()=>{
    const target=camera.current;
    if(!target)return;
    fittedInspection.current=key;
    // Fit only the selected vehicle's visible signals, including its full
    // reported radius. A focused trip need not pass through today's location.
    const bounds=(focus&&focusBounds(focus.points))||mapFrame([active.location.coordinate,...drawn.flatMap(path=>path.points)]);
    const padding={top:32,right:34,bottom:compactPreview&&!focus?66:38,left:34};
    if(bounds[0]!==bounds[2]||bounds[1]!==bounds[3])target.fitBounds(bounds,{padding,duration:260});
    else target.easeTo({center:active.location.coordinate,zoom:Math.max(latestCamera.current.zoom,12),padding,duration:260});
   });
  });
  return()=>{cancelAnimationFrame(firstFrame);if(settledFrame!==undefined)cancelAnimationFrame(settledFrame);};
 },[active,compactPreview,drawn,fillPage,focus,mapHeight,signalKey,viewport]);
 useEffect(()=>{
  if(!selected||active)return;
  if(beforeInspection.current){camera.current?.jumpTo({...beforeInspection.current,padding:restorePadding});beforeInspection.current=null;}
  const timer=setTimeout(()=>{setSelected('');onSelection?.('');},0);
  return()=>clearTimeout(timer);
 },[active,onSelection,selected]);
 function regionChanged(event:{nativeEvent:ViewState}){
  callouts.onRegionDidChange(event);
  const {center,zoom,bearing,pitch}=event.nativeEvent;
  const view={center,zoom,bearing,pitch};latestCamera.current=view;setZoom(zoom);
  if(!beforeInspection.current)onCamera?.(view);
  visible.current?.settled();
 }
 function regionMoving(){if(group)setCluster(null);clusterSequence.current++;signalSequence.current++;visible.current?.moving();}
 function openSignal(key:string){
  if(active)setSignal({vehicle:active.id,key});
 }
 function openRoute({key}:{key:string}){openSignal(key);}
 async function openSignalAt(point:Coordinate,features:Feature[]){
  const target=map.current,attempt=++signalSequence.current;
  if(!target||!active)return;
  const keys=new Set(features.map(feature=>feature.properties?.key));
  const candidates=drawn.filter(path=>keys.has(path.key));
  if(!candidates.length)return;
  if(candidates.length===1){openSignal(candidates[0].key);return;}
  try{
   const projected=await Promise.all(candidates.map(async path=>({points:await Promise.all(path.points.map(async coordinate=>{
    const [x,y]=await target.project(coordinate);
    return {x,y};
   }))})));
   if(attempt!==signalSequence.current)return;
   const chosen=candidates[nearestSignalPathIndex({x:point[0],y:point[1]},projected)];
   if(chosen)openSignal(chosen.key);
  }catch{/* The labeled controls still open every saved signal. */}
 }
 async function openPin(pin:Pin){
  if(pin.clusterId===undefined){
   const vehicle=byId.get(pin.id);
   if(vehicle&&active?.id===vehicle.id)openSignal('location');
   else if(vehicle)inspect(vehicle);
   return;
  }
  const current=source.current;if(!current||!pin.count)return;
  const token=++clusterSequence.current;
  try{
   const [expansion,leaves]=await Promise.all([current.getClusterExpansionZoom(pin.clusterId),current.getClusterLeaves(pin.clusterId,pin.count,0)]);
   if(token!==clusterSequence.current)return;
   const found=leaves.map(leaf=>byId.get(leaf.properties?.id));
   if(found.length!==pin.count||found.some(vehicle=>!vehicle))return;
   const candidates=found.filter((vehicle):vehicle is PositionedVehicle=>!!vehicle);
   const anchor=candidates[0].location.coordinate;
   const same=candidates.every(vehicle=>vehicle.location.coordinate.every((point,index)=>Math.abs(point-anchor[index])<1e-6));
   if(same||expansion<=latestCamera.current.zoom||expansion>19){
    const next:FleetCluster={data,ids:candidates.map(vehicle=>vehicle.id),expanded:false};
    const target=map.current;
    if(target&&viewport&&candidates.length<=8&&pins.length<=128){
     try{
      const [width,height]=viewport;
      const coords=candidates.map(vehicle=>vehicle.location.coordinate);
      const points=await Promise.all(coords.map(point=>target.project(point)));
      // The other faces can point in any direction around their own coordinates.
      const occupied=await Promise.all(pins.filter(other=>other.id!==pin.id).map(async other=>{
       const [x,y]=await target.project(other.coordinate);
       return {left:x-72,right:x+72,top:y-72,bottom:y+72};
      }));
      const offsets=clusterOffsets(points,viewport,56,[...occupied,{left:0,right:width,top:height-26,bottom:height}]);
      if(offsets)next.fan={key:pin.id,size:viewport,
       pins:coords.map((coordinate,i)=>({id:next.ids[i],coordinate,offset:offsets[i]})),
       legs:points.map((anchor,i)=>({anchor,offset:offsets[i],radius:27})),
      };
     }catch{/* A compact list remains available when projection is unavailable. */}
    }
    if(token===clusterSequence.current)setCluster(next);
   }
   else camera.current?.easeTo({center:pin.coordinate,zoom:Math.min(latestCamera.current.zoom+2,expansion),duration:320});
  }catch{if(token===clusterSequence.current)setError('The map could not load. Check your connection.');}
 }
 const displayPins:Pin[]=focus&&focus.kind!=='location'?[]:active?[{id:active.id,coordinate:active.location.coordinate}]:fan?pins.flatMap(pin=>pin.id===fan.key?fan.pins:[pin]):pins;
 const showLocation=signalKey==='location',showPreferred=!!preferredKey&&signalKey===preferredKey;
 const warning=active?locationWarning(active.location.updatedAt):null;
 const setupSource=active?.locationSource;
 const deviceLabel=active&&(setupSource===undefined?capacityPositionSourceLabel(observedPosition(active.location)):
  setupSource?locationSourceLabel(setupSource):'');
 const sourceLabel=showLocation&&active?(capacityPositionSourceLabel(observedPosition(active.location))||locationSourceLabel(active.location.source)):'';
 const locationTitle=warning?'Last reported area':'Current Location';
 const detailTitle=showLocation?locationTitle:showPhoto?'Current trip photo':showPreferred?'Preferred coverage':focusedRoute?fleetRouteLabel(focusedRoute):'';
 const tripTimes=focusedRoute&&(focusedRoute.starts||focusedRoute.ends)?capacityTripSummary({current:focusedRoute.kind==='current',points:focusedRoute.stops,starts:focusedRoute.starts,ends:focusedRoute.ends,space:focusedRoute.reserved,locale,t}).when:null;
 // Both phone layouts group the signals behind a single button. A signed-in
 // manager can also open the selected vehicle's editable capacity workspace.
 const groupSignals=compactInspection&&!detailTitle;
 const memberSheetOpen=memberPhone&&!inlineFocus&&!!signalKey&&callouts.value.focused;
 const canCall=!previewActions&&!!active?.phone&&active.driverId!==actorId;
 const signalChoices=active&&!detailTitle&&<View style={groupSignals?styles.signalRows:styles.signalChoices}>
  <SignalChoice row={groupSignals} label={t(locationTitle)} summary={groupSignals?active.location.area:undefined} icon="pin" color={palette.blue} onPress={()=>openSignal('location')}/>
  {routePaths.filter(path=>path.kind!=='regular'||!preferredKey).map(path=>{
   const {stops,kind}=path.route;
   const summary=!groupSignals?undefined:path.route.localArea?.label||(path.route.geometry==='RADIUS'
    ?stops.map(stop=>stop.label).join(' · ')
    :[stops[0]?.label,stops.at(-1)?.label].filter(Boolean).join(kind==='preferred'?' ↔ ':' → '));
   return <SignalChoice key={path.key} row={groupSignals} label={t(fleetRouteLabel(path.route))} summary={summary} icon={routeIcons[kind]} color={path.style.color} onPress={()=>openRoute(path)}/>;
  })}
  {!!preferredKey&&<SignalChoice row={groupSignals} label={t('Preferred coverage')} icon="repeat" color={routeStyles.preferred.color} onPress={()=>openSignal(preferredKey)}/>}
  {onSharing&&<SignalChoice row={groupSignals} label={t('Who can see it?')} icon="users" color={palette.blue} onPress={()=>{setSignal(null);onSharing(active.id);}}/>}
 </View>;
 const details=active&&!groupSignals&&<View style={styles.inspectorBody}>
  {detailTitle?<View style={styles.route} testID="fleet-map-signal-detail">
   {!inlineFocus&&<Text accessibilityRole="header" style={styles.routeTitle}>{t(detailTitle)}</Text>}
   {showLocation?<><Copy>{[active.location.area,sourceLabel&&t(sourceLabel)].filter(Boolean).join(' · ')}</Copy><Copy>{t('Within {distance} km',{distance:active.location.radiusKm})}</Copy>
    {!!active.location.updatedAt&&<Copy>{localizedSavedUpdate(active.location.updatedAt,t,'location')}</Copy>}</>:null}
   {focusedRoute?.kind==='current'&&!!active.operationsUntil&&<ReportedOperations saved={active}/>}
   {showPhoto&&<CargoSpacePhoto vehicleId={active.id} assignedDriverId={active.driverId} expectedRouteId={currentRoute?.route.id} canRemove inSheet/>}
   {showPreferred&&preferredRoutes.map(path=>{
    const stops=path.route.stops.map(stop=>stop.label);
    return <SignalChoice row key={path.key} label={t(fleetRouteLabel(path.route))} summary={stops.join(path.closed?' · ':' ↔ ')}
     icon="repeat" color={path.style.color} onPress={()=>openRoute(path)}>
     {path.closed?null:<RouteStops compact kind="regular" routeIndex={path.routeIndex} stops={stops}/>}
    </SignalChoice>;
   })}
   {focusedRoute?.kind==='current'&&<Text style={styles.capacity}>{capacityLabel(active,t)}</Text>}
   {focusedRoute?<>{focusedRoute.kind==='planned'?<Text style={styles.routeTitle}>{plannedSpaceSummary(focusedRoute.reserved,t)}</Text>:null}
    {!!tripTimes&&<Copy>{tripTimes}</Copy>}
    {focusedRoute.localArea?<><Copy>{focusedRoute.localArea.label} · {focusedRoute.localArea.km}{t(' km')}</Copy>
     <Copy>{t('Available until {time} EAT',{time:routeReportTime(focusedRoute.localArea.until,locale)})}</Copy></>:focusedRoute.geometry==='RADIUS'?<Copy>{focusedRoute.stops.map(point=>point.label).join(' · ')}</Copy>:<RouteStops compact kind={routeKinds[focusedRoute.kind]} routeIndex={activePath?.routeIndex} stops={focusedRoute.stops.map(point=>point.label)}/>}
    {focusedRoute.kind==='current'&&!!photoKey&&<Button compact secondary message="Current trip photo" onPress={()=>openSignal(photoKey)}/>}</>:null}
  </View>:signalChoices}
 </View>;
 const inspectorStyle=stretchPreview?styles.widePreview:wide?styles.wideInspector:previewActions?styles.compactPreview:null;
 const inspectVehicle=active&&inlineFocus?<View testID="fleet-focused-signal" style={[styles.inspector,{maxHeight:Math.max(175,Math.min(330,height*.34))}]}>
  <View style={[styles.inspectorHeader,styles.focusHeader]}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={()=>setSignal(backKey?{vehicle:active.id,key:backKey}:null)} style={styles.close}><AppIcon name="back" color={palette.blue}/></Pressable>
   <View style={styles.identity}>
    <Text accessibilityRole="header" style={styles.routeTitle}>{t(detailTitle)}</Text>
    <Text numberOfLines={1} style={styles.note}>{[active.title,active.number].filter(Boolean).join(' · ')}</Text>
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Close map signal details')} onPress={()=>setSignal(null)} style={styles.close}><AppIcon name="close" color={palette.ink}/></Pressable>
  </View>
  <ScrollView key={signalKey} nestedScrollEnabled style={styles.inspectorScroll} keyboardShouldPersistTaps="handled">
   {details}
   <View style={styles.actions}>
    {previewActions?previewActions(active,showLocation?'location':focusedRoute?.kind,null):<View style={styles.actionItem}><Button compact message="Manage vehicle capacity" onPress={()=>{setSignal(null);onManage(active.id,'SIGNALS');}}/></View>}
   </View>
  </ScrollView>
 </View>:active&&<View style={[styles.inspector,inspectorStyle]} testID="fleet-map-inspector">
  <View style={styles.inspectorHeader}>
   {!memberPhone&&!!detailTitle&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={()=>setSignal(backKey?{vehicle:active.id,key:backKey}:null)} style={styles.close}><AppIcon name="back" color={palette.blue}/></Pressable>}
   <View style={styles.identity}><View style={styles.nameRow}><Text accessibilityRole="header" style={styles.heading}>{active.title}</Text>{previewActions&&<ExampleBadge kind="vehicle"/>}</View>
    {!!active.operationsUntil&&!detailTitle&&<ReportedOperations saved={active}/>}
    <Text style={styles.note}>{[active.number,active.driver||t('No driver assigned'),deviceLabel&&t(deviceLabel),!previewActions&&active.privateVehicle&&t('Private vehicle')].filter(Boolean).join(' · ')}</Text>
    <View style={styles.nameRow}>
     <Text style={styles.capacity}>{capacityLabel(active,t)}</Text>
     {!!warning&&<Text style={styles.stale}>{t(warning)}</Text>}
    </View></View>
   {memberPhone&&canCall&&<Link href={`tel:${active.phone}`} asChild>
    <Pressable accessibilityRole="link" accessibilityLabel={t('Call driver')} style={StyleSheet.flatten([styles.close,styles.callIcon])}><AppIcon name="call" size={18} color={palette.blue}/></Pressable>
   </Link>}
   <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={restoreView} style={styles.close}><AppIcon name="close" color={palette.blue}/></Pressable>
  </View>
  {!previewActions&&<FleetShifts scope={{vehicleId:active.id}}/>}
  <View style={styles.actions}>
   {previewActions?previewActions(active,showLocation?'location':focusedRoute?.kind,groupSignals?signalChoices:null):<>
   {!memberPhone&&canCall&&<View style={styles.actionItem}><AppLink href={`tel:${active.phone}`} message="Call driver" style={styles.call}/></View>}
   {active.canStartTracking&&<View style={styles.actionItem}><Button compact message="Start Tracking" onPress={()=>onTracking(active.id)}/></View>}
   {memberPhone&&<View style={styles.actionItem}><Button compact secondary={active.canStartTracking} message="Capacity signals" onPress={()=>openSignal('signals')}/></View>}
   <View style={styles.actionItem}><Button compact secondary message="Manage vehicle" onPress={()=>onManage(active.id)}/></View>
   </>}
  </View>
  {!memberPhone&&details&&(wide||compactPreview?<ScrollView key={signalKey} nestedScrollEnabled
   style={[styles.inspectorScroll,compactPreview&&{maxHeight:Math.max(132,height*.26)}]}
   keyboardShouldPersistTaps="handled">{details}</ScrollView>:details)}
 </View>;
 if(!positioned.length)return <View style={styles.empty}>
  <View style={styles.chooserControl}>{tools}</View>
  <Copy message="No reported vehicle locations."/>
  {!!onList&&<Button secondary message="List" onPress={onList}/>}
 </View>;
 const vehicleRow=(vehicle:FleetMapItem)=>{
  const position=isPositioned(vehicle)?observedPosition(vehicle.location):null;
  const device=position?capacityPositionSource(position):null;
  const source=position?capacityPositionSourceLabel(position):'';
  const setup=vehicle.locationSource;
  const notice=locationWarning(vehicle.location?.updatedAt);
  const scope=setup===undefined?source:setup?locationSourceLabel(setup):'';
  const kind=setup===undefined?device:setup;
  const driver=vehicle.driver||t('No driver assigned');
  const space=availableSpacePercent(vehicle.status,vehicle.availablePercent,vehicle.availablePercentReportedAt);
  return <Pressable key={vehicle.id} accessibilityRole="button"
   accessibilityLabel={[vehicle.title,vehicle.number].filter(Boolean).join(' · ')}
   accessibilityHint={[driver,scope&&t(scope),notice&&t(notice),capacityLabel(vehicle,t)].filter(Boolean).join(' · ')}
   style={styles.row} onPress={()=>{
     if(isPositioned(vehicle))inspect(vehicle);
     else {
      closeChooser();
      if(onManage)onManage(vehicle.id);
      else onAddVehicle?.();
     }
   }}>
   <Image source={{uri:apiOrigin+vehicleConfigurationImage(vehicle.configuration)}} style={styles.thumb} resizeMode="contain"/>
   <View style={styles.identity}>
    <View style={styles.nameRow}><Text style={styles.rowTitle}>{vehicle.title}</Text>{previewActions&&<ExampleBadge kind="vehicle"/>}</View>
    <Text style={styles.note}>{[vehicle.number,driver].filter(Boolean).join(' · ')}</Text>
    {!!kind&&!!scope&&<View style={styles.deviceRow}><AppIcon name={kind==='GPS'?'gps':'phone'} size={14} color={palette.blue}/><Text style={styles.device}>{t(scope)}</Text></View>}
    {!!notice&&<Text style={styles.stale}>{t(notice)}</Text>}
    {space===null&&<Text style={styles.capacity}>{capacityLabel(vehicle,t)}</Text>}
   </View>
   {space!==null&&<Text style={styles.space}>{space}%</Text>}
   <AppIcon name="next" color={palette.blue} size={16}/>
  </Pressable>;
 };
 const rosterRows=(wide&&!active||listOpen)&&<ScrollView nestedScrollEnabled ref={rosterScroll} scrollEventThrottle={64}
  onScroll={event=>{rosterOffset.current=event.nativeEvent.contentOffset.y;}}>{vehicles.map(vehicleRow)}</ScrollView>;
 const inventoryAction=(onList||onAddVehicle)?<View style={styles.inventory}>
  <Button compact secondary message={onList?(filtered?'Manage vehicles':'All vehicles'):'Add vehicle'} onPress={()=>{
   closeChooser();
   if(onList)onList();
   else onAddVehicle?.();
  }}/>
 </View>:null;
 const roster=wide&&!active&&<View style={[styles.inspector,inspectorStyle]} testID="fleet-map-roster">
  <View style={styles.inspectorHeader}><Text accessibilityRole="header" style={styles.heading}>{t('Vehicles')}</Text></View>
  {rosterRows}
  {inventoryAction}
 </View>;
 return <View testID="fleet-dispatch-map" style={fillPage&&styles.fillPage}>
  <View style={[styles.root,fillPage&&styles.fillPage]} aria-hidden={chooserOpen||memberSheetOpen} accessibilityElementsHidden={chooserOpen||memberSheetOpen} importantForAccessibility={chooserOpen||memberSheetOpen?'no-hide-descendants':'auto'}>
  {((!wide&&!active)||!!tools)&&<View style={styles.chooserControl}>{tools}{!wide&&!active&&<Button compact secondary message="List" onPress={()=>{
   clusterSequence.current++;
   setCluster(null);setListOpen(true);
  }}/>}</View>}
  <View style={[wide?styles.wide:styles.stack,fillPage&&styles.fillPage]}>
   <MapCalloutViewport value={callouts.value}><View onLayout={callouts.onLayout} style={[styles.frame,mapSize,wide&&styles.flex]}>
    <NativeMap ref={map} onPress={()=>{clusterSequence.current++;setCluster(null);}} mapStyle={mapStyle} attribution androidView="texture" style={styles.flex} onDidFinishLoadingMap={()=>setMapReady(true)} onDidFailLoadingMap={()=>setError('The map could not load. Check your connection.')} onRegionIsChanging={regionMoving} onRegionDidChange={regionChanged} onDidFinishRenderingFrame={()=>{void visible.current?.refresh();}}>
     <Camera ref={camera} initialViewState={initialViewState} maxZoom={19}/>
     <GeoJSONSource ref={source} id={sourceId} data={data} cluster clusterMaxZoom={17} clusterRadius={50}>
      <Layer id={layers[0]} type="circle" filter={['has','point_count']} paint={{'circle-radius':26,'circle-opacity':0}}/>
      <Layer id={layers[1]} type="circle" filter={['!',['has','point_count']]} paint={{'circle-radius':26,'circle-opacity':0}}/>
     </GeoJSONSource>
     <GeoJSONSource id="fleet-inspected-area" data={focus&&focus.kind!=='location'?emptyArea:area}><Layer id="fleet-area-fill" type="fill" paint={capacityLocationAreaPaint.fill}/></GeoJSONSource>
     <GeoJSONSource id="fleet-inspected-routes" data={pathData} hitbox={signalHitbox} onPress={event=>{event.stopPropagation();void openSignalAt(event.nativeEvent.point,event.nativeEvent.features);}}>
      <Layer id="fleet-area-outline" type="line" filter={['==',['get','kind'],'location']} paint={capacityLocationAreaPaint.outline}/>
      {routePaths.map(({key,style},index)=><Layer key={index+'-'+key} id={'fleet-route-'+index} type="line"
       layout={{'line-cap':'round','line-join':'round'}} filter={['==',['get','key'],key]}
       paint={{'line-color':style.color,'line-width':style.width+(focus?2:0),...(style.dash.length?{'line-dasharray':style.dash}:{})}}/>)}
     </GeoJSONSource>
     {displayPins.map(pin=>{
      const vehicle=byId.get(pin.id);
      if(!vehicle&&pin.clusterId===undefined)return null;
      const tone=vehicle&&vehicle.status&&capacityStatusPresentation[vehicle.status as keyof typeof capacityStatusPresentation];
      const color=tone?tone.color:vehicle?palette.controlBorder:palette.muted;
      const position=vehicle?observedPosition(vehicle.location):null;
      const device=position?capacityPositionSource(position):null;
      const positionLabel=position?capacityPositionSourceLabel(position):'';
      const label=vehicle?[t('Open vehicle'),vehicle.title,vehicle.number,positionLabel&&t(positionLabel)].filter(Boolean).join(' · '):t('{count} vehicles',{count:pin.count??0});
      return <MarkerCallout key={pin.id} id={`fleet-pin-${pin.id}`} lngLat={vehicle?.location.coordinate??pin.coordinate} size={[56,56]} separated={!!pin.offset} offset={pin.offset} insets={{top:0,left:0,right:0,bottom:26}} color={color} onPress={()=>{void openPin(pin);}}>
       <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{name:'activate'}]}
        onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='activate')void openPin(pin);}}
        style={[styles.marker,{borderColor:color,backgroundColor:vehicle?palette.surface:color}]}>
        {vehicle?<><VehicleMarkerImage uri={apiOrigin+vehicleConfigurationImage(vehicle.configuration)}/>{device&&<View style={styles.source}><AppIcon name={device==='GPS'?'gps':'phone'} size={11} color={locationSourceColor(device)}/></View>}</>:<Text style={styles.clusterCount}>{pin.count}</Text>}
       </View>
      </MarkerCallout>;
     })}
    </NativeMap>
   {fan&&!active&&<MapClusterLegs legs={fan.legs}/>}
   {showPeek&&<MapClusterPeek title={t('Vehicles')} count={grouped.length} bottom={26}
    onOpen={()=>setCluster({...group,expanded:true})} onClose={()=>setCluster(null)}/>}
   </View></MapCalloutViewport>
   {roster}
   {inspectVehicle}
  </View>
  <ErrorText message={error}/>
  </View>
  {memberSheetOpen&&active&&!previewActions&&<MapFilterSheet testID="fleet-phone-signals" title="Capacity signals" icon="route"
   closeLabel="Close map signal details" onClose={()=>setSignal(null)} onBack={backKey?()=>openSignal(backKey):undefined}>
   <ScrollView key={signalKey} style={styles.inspectorScroll} contentContainerStyle={styles.signalBody}>
    <Text style={styles.heading}>{active.title} · {active.number}</Text>
    {details||signalChoices}
    <Button compact message="Manage vehicle capacity" onPress={()=>{setSignal(null);onManage(active.id,'SIGNALS');}}/>
   </ScrollView>
  </MapFilterSheet>}
  {chooserOpen&&<Modal transparent visible animationType="slide" onRequestClose={closeChooser}>
   <View style={styles.backdrop}><Pressable style={StyleSheet.absoluteFill} onPress={closeChooser} accessible={false}/><SafeAreaView style={styles.sheet} edges={['bottom']}>
    <View style={styles.inspector}>
     <View style={styles.inspectorHeader}>
      <Text accessibilityRole="header" style={styles.heading}>{t('Choose a vehicle')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={closeChooser} style={styles.close}><AppIcon name="close" color={palette.blue}/></Pressable>
     </View>
     {listOpen?rosterRows:<ScrollView>{chooser.map(vehicleRow)}</ScrollView>}
     {inventoryAction}
    </View>
   </SafeAreaView></View>
  </Modal>}
 </View>;
}

function SignalChoice({label,summary,row=false,icon,color,onPress,children}:{label:string;summary?:string;row?:boolean;icon:IconName;color:string;onPress:()=>void;children?:ReactNode}){
 if(row)return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={summary} onPress={onPress} style={styles.signalRow}>
  <AppIcon name={icon} color={color} size={18}/>
  <View style={styles.identity}><Text style={summary?styles.note:styles.summary}>{label}</Text>{children??(!!summary&&<Text style={styles.summary} numberOfLines={2}>{summary}</Text>)}</View>
  <AppIcon name="next" color={palette.muted} size={16}/>
 </Pressable>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.signalChoice,{borderLeftColor:color}]}>
  <AppIcon name={icon} color={color} size={16}/>
  <Text style={styles.signalLabel}>{label}</Text>
  <AppIcon name="next" color={palette.muted} size={14}/>
 </Pressable>;
}

const styles=StyleSheet.create({
 focusHeader:{paddingHorizontal:5,paddingVertical:2,gap:4},
 widePreview:{alignSelf:'stretch'},
 compactPreview:{maxWidth:'100%',flexShrink:0},
 callIcon:{borderWidth:1,borderColor:palette.border,borderRadius:9},
 signalBody:{padding:12,gap:8},
 signalRows:{borderTopWidth:1,borderColor:palette.borderSoft},
 signalRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7,minHeight:48,borderBottomWidth:1,borderColor:palette.borderSoft},
 summary:{fontSize:14,fontWeight:'700',color:palette.ink},
 nameRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4},fillPage:{flexGrow:1},fillMap:{flexGrow:1,minHeight:280},selectedMap:{flexGrow:1,minHeight:164},root:{gap:6},frame:{minWidth:0,overflow:'hidden',borderRadius:14,borderWidth:1,borderColor:palette.border},flex:{flex:1},wide:{flexDirection:'row',alignItems:'stretch',gap:10},stack:{gap:8},
 deviceRow:{flexDirection:'row',gap:4,alignItems:'center'},
 device:{fontSize:12,color:palette.muted,flexShrink:1},
 space:{fontWeight:'700',fontSize:13,color:palette.blue,backgroundColor:palette.blueSoft,borderRadius:7,paddingVertical:5,paddingHorizontal:6},
 row:{minHeight:72,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 rowTitle:{fontWeight:'700',fontSize:15,color:palette.ink},
 inventory:{borderTopWidth:1,borderColor:palette.borderSoft,padding:8},
 chooserControl:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 empty:{gap:8,alignItems:'flex-start',padding:14,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
 marker:{width:54,height:54,borderRadius:27,borderWidth:3,alignItems:'center',justifyContent:'center'},thumb:{width:43,height:40},source:{position:'absolute',right:0,top:0,borderRadius:12,backgroundColor:palette.surface,padding:2},clusterCount:{fontSize:17,fontWeight:'700',color:palette.surface},
 backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.2)'},sheet:{backgroundColor:palette.surface,borderTopLeftRadius:16,borderTopRightRadius:16,maxHeight:'64%',overflow:'hidden'},
 inspector:{width:'100%',maxWidth:365,alignSelf:'center',flexShrink:1,backgroundColor:palette.surface,borderColor:palette.border,borderWidth:1,borderRadius:12,overflow:'hidden'},wideInspector:{maxHeight:450,alignSelf:'stretch'},inspectorHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingHorizontal:10,paddingVertical:6,borderBottomWidth:1,borderColor:palette.border},identity:{flex:1,minWidth:0,gap:3},heading:{fontSize:17,fontWeight:'700',color:palette.ink},note:{fontSize:12,color:palette.muted},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 inspectorScroll:{flexShrink:1},inspectorBody:{gap:9,padding:12},capacity:{fontSize:14,fontWeight:'700',color:palette.blue},
 stale:{fontSize:12,fontWeight:'700',color:palette.ink,backgroundColor:palette.canvas,paddingHorizontal:6,paddingVertical:3,borderRadius:6},
 route:{gap:8},routeTitle:{fontSize:15,fontWeight:'700',color:palette.ink},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,paddingHorizontal:8,paddingVertical:5,borderBottomWidth:1,borderColor:palette.borderSoft},
 actionItem:{flexBasis:76,flexGrow:1},call:{color:palette.blue,minHeight:44,paddingVertical:12,paddingHorizontal:4,textAlign:'center',fontSize:13,fontWeight:'700'},
 signalChoices:{flexDirection:'row',flexWrap:'wrap',gap:6},signalChoice:{flexBasis:112,flexGrow:1,minHeight:44,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:7,paddingVertical:6,borderWidth:1,borderLeftWidth:3,borderColor:palette.border,borderRadius:8,backgroundColor:palette.surface},
 signalLabel:{flex:1,fontSize:13,fontWeight:'700',color:palette.ink}
});
