import {networkTrackingHref} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {AppLink} from './app-link';
import {RouteStops} from './route-stops';
import {CapacityRouteKey} from './capacity-route-key';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {preferredCoverageGroupLabel} from '../../../../src/lib/capacity-coverage-label.js';
import {CapacityDocumentGroups,CapacityTruckContact,CapacityTruckDetails} from './capacity-truck-details';
import {MapCalloutViewport,MarkerCallout,useCalloutViewport} from './marker-callout';
import {MapClusterPeek} from './map-cluster-peek';
import {TruckAuthorityBadges} from './truck-authority';
import {capacityMatchMessages} from '../../../../src/lib/capacity-offer-decision.js';
import {PartialLoadWarning} from './partial-load-warning';
import {ExampleCargoPhoto} from './example-cargo-photo';
import {BusinessCargoSpacePhoto} from './business-cargo-space-photo';
import {capacityDetailFrame} from '../map/capacity-detail-frame';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {useLanguage} from '../localization/provider';
import {focusedMarkers,type MapPoint} from '../map/focused-markers';
import {capacityMapData,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,renderedCapacityPoints,capacityMarkerOffsets,capacityClusterVehicles} from '../map/capacity-clusters';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '../../../../src/lib/map-initial-camera.js';
import {clusterExpansionOffsets} from '../../../../src/lib/map-cluster-expansion.js';
import {markerCallout} from '../../../../src/lib/map-marker-callout.js';
import { mapStyle } from './map-style';
import {AppIcon,type IconName} from './app-icon';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor} from '../../../../src/lib/location-source.js';
import { memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState } from 'react';
import { BackHandler,FlatList,Modal,useWindowDimensions,Image,Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import { Map,Camera,Marker,GeoJSONSource,Layer,type CameraRef,type GeoJSONSourceRef,type MapRef,type ViewState } from './map-platform';
import type { FeatureCollection,LineString,Polygon } from 'geojson';
import type { CapacitySignal } from '../api/public-capacity';
import { markerLocation,signalBounds,signalPaths,plannedRouteBadge } from '../map/capacity-geometry';
import {createVisibleQuery} from '../map/visible-query';
import {createCapacityCameraIntent,expandCapacityCluster,type CapacityCameraIntent} from '../map/capacity-camera-intent';
import {locationRadiusMinimumZoom,nearestSignalPathIndex} from '../../../../src/lib/map-signal-offset.js';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import { vehicleConfigurationImage } from '../../../../src/lib/vehicle-configurations';
import { apiOrigin } from '../api/http';
import {palette} from './ui';
import {capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel,capacityLocationAreaPaint} from '../theme/capacity-status-presentation';
import {localizedUpdateLabel} from '../../../../src/lib/i18n/update-label.js';
type VisiblePoint=MapPoint;
const colors={planned:capacityRouteStyle('leg').color,preferred:capacityMapColors.selectedPreferred,documents:capacityMapColors.selection,location:capacityMapColors.selectedLocation,current:capacityMapColors.planned,leg:capacityRouteStyle('leg').color,regular:capacityMapColors.selectedPreferred};
const EXPO_CAPACITY_CAMERA={...DEFAULT_CAPACITY_CAMERA,zoom:DEFAULT_CAPACITY_CAMERA.zoom-1};
const MAX_CAPACITY_ZOOM=20;
const NO_OWN_SIGNALS:string[]=[];
const ownSourceId=(status:CapacitySignal['status'])=>`${capacitySourceIds[status]}-own`;
const ownLayerIds=(status:CapacitySignal['status'])=>[`${ownSourceId(status)}-clusters`,`${ownSourceId(status)}-trucks`];
type InfoKind=keyof typeof colors;
type ExpandedCapacityMarkers={key:string;points:MapPoint[];offsets:Record<string,[number,number]>};
type ClusterPicker={label:string;vehicles:CapacitySignal[];expanded:ExpandedCapacityMarkers|null;showList:boolean};
function CapacityMap({items,examplesDisclosed=false,ownSignalIds=NO_OWN_SIGNALS,onSelect,onDeselect,selected=null,loading=false,topInset=68,bottomInset=8,privatePhotoWorkspaceId,trackingAllowed=false,examplePhoto=false,exampleDispatchHref,profileVehicle=false}:{trackingAllowed?:boolean;profileVehicle?:boolean;examplePhoto?:boolean;exampleDispatchHref?:string;items:CapacitySignal[];examplesDisclosed?:boolean;ownSignalIds?:string[];onSelect:(item:CapacitySignal)=>void;onDeselect:()=>void;selected?:CapacitySignal|null;loading?:boolean;topInset?:number;bottomInset?:number;privatePhotoWorkspaceId?:string}) {
 const {t,locale}=useLanguage();
 const host=useRef<View>(null),windowSize=useWindowDimensions(),insets=useSafeAreaInsets();
 const [workspaceWidth,setWorkspaceWidth]=useState(0);
 const [modalFrame,setModalFrame]=useState({left:0,top:0,width:windowSize.width,height:windowSize.height});
 const latestView=useRef<Pick<ViewState,'center'|'zoom'|'bearing'|'pitch'>>({center:[39.5,9],zoom:5,bearing:0,pitch:0});
 const cameraIntent=useRef<CapacityCameraIntent|null>(null);
 useLayoutEffect(()=>{const intent=createCapacityCameraIntent();cameraIntent.current=intent;return()=>{intent.close();cameraIntent.current=null;};},[]);
 const previousView=useRef<typeof latestView.current|null>(null);
 const [info,setInfo]=useState<{id:string;kind:InfoKind;key:string}|null>(null);
 const [picker,setPicker]=useState<ClusterPicker|null>(null);
 const [legendOpen,setLegendOpen]=useState(false);
 const camera=useRef<CameraRef>(null),emptySource=useRef<GeoJSONSourceRef>(null),partialSource=useRef<GeoJSONSourceRef>(null),ownEmptySource=useRef<GeoJSONSourceRef>(null),ownPartialSource=useRef<GeoJSONSourceRef>(null),fullSource=useRef<GeoJSONSourceRef>(null),ownFullSource=useRef<GeoJSONSourceRef>(null),map=useRef<MapRef>(null);
 const callouts=useCalloutViewport(map);
 const sources={EMPTY:emptySource,PARTIAL:partialSource,FULL:fullSource};
 const ownSources={EMPTY:ownEmptySource,PARTIAL:ownPartialSource,FULL:ownFullSource};
 const [error,setError]=useState(''),[ready,setReady]=useState(false),[zoom,setZoom]=useState(5),[visible,setVisible]=useState<VisiblePoint[]>([]);
 const fitted=useRef(false),signature=useRef('');
 const showingSelection=Boolean(selected);
 const sideInspection=showingSelection&&workspaceWidth>=730;
 const compactClusterPicker=workspaceWidth<730;
 const clusterPeekOpen=compactClusterPicker&&Boolean(picker&&!picker.expanded&&!picker.showList&&!selected);
 const clusterListOpen=Boolean(picker&&(picker.showList||(!compactClusterPicker&&!picker.expanded)));
 const inspectionWidth=Math.min(440,Math.round(workspaceWidth*.43));
 const {focused:mapFocused,size:mapSize}=callouts.value;
 const visibleQuery=useRef<ReturnType<typeof createVisibleQuery<VisiblePoint[]>>|null>(null);
 useEffect(()=>{
  const query=createVisibleQuery(async()=>{
   if(!mapFocused||showingSelection||!map.current)return [];
   const groups=await Promise.all(capacityStatuses.flatMap(status=>[false,true].map(async mine=>renderedCapacityPoints(await map.current?.queryRenderedFeatures({layers:mine?ownLayerIds(status):capacityLayerIds(status)})||[],status,mine))));
   const unique=new globalThis.Map<string,VisiblePoint>();
   for(const point of groups.flat())unique.set(point.key,point);
   return [...unique.values()].sort((a,b)=>a.key.localeCompare(b.key));
  },values=>{const next=JSON.stringify(values);if(signature.current!==next){signature.current=next;setVisible(values);}});
  visibleQuery.current=query;
  return()=>{query.close();visibleQuery.current=null;};
 },[mapFocused,showingSelection]);
 const ownIds=useMemo(()=>new Set(ownSignalIds),[ownSignalIds]);
 const data=useMemo(()=>capacityMapData(items.filter(item=>!ownIds.has(item.id))),[items,ownIds]);
 const ownData=useMemo(()=>capacityMapData(items.filter(item=>ownIds.has(item.id))),[items,ownIds]);
 const selectedId=selected?.id;
 const selectedIdentity=selected?.vehicleId||selectedId;
 const [pickerScope,setPickerScope]=useState({data,ownData,selectedId,mapFocused,mapSize,topInset,bottomInset});
 if(pickerScope.data!==data||pickerScope.ownData!==ownData||pickerScope.selectedId!==selectedId||
  pickerScope.mapFocused!==mapFocused||pickerScope.mapSize!==mapSize||pickerScope.topInset!==topInset||pickerScope.bottomInset!==bottomInset){
  setPickerScope({data,ownData,selectedId,mapFocused,mapSize,topInset,bottomInset});
  setPicker(null);
 }
 useLayoutEffect(()=>{cameraIntent.current?.invalidate();},[data,ownData,selectedId,mapFocused,mapSize,topInset,bottomInset]);
 const initialCamera=useMemo(()=>initialCapacityCamera(items.map(item=>{const point=markerLocation(item);return point?{latitude:point[1],longitude:point[0]}:null;}),{zoom:EXPO_CAPACITY_CAMERA.zoom,fallback:EXPO_CAPACITY_CAMERA}),[items]);
 useEffect(()=>{visibleQuery.current?.invalidate();},[data,ownData]);
 const refreshVisible=useCallback(async()=>{
  if(ready)await visibleQuery.current?.refresh();
 },[ready]);
 useEffect(()=>{if(ready&&!loading&&!selected&&!fitted.current&&cameraIntent.current?.canCenterInitially()){camera.current?.jumpTo({center:[initialCamera.longitude,initialCamera.latitude],zoom:initialCamera.zoom});fitted.current=true;}},[initialCamera,loading,ready,selected]);
 if(info&&info.id!==selectedIdentity)setInfo(null);
 const lastSelected=useRef<string|undefined>(undefined);
 useEffect(()=>{
  if(!selected){
   lastSelected.current=undefined;
   if(previousView.current){const view=previousView.current;previousView.current=null;camera.current?.jumpTo({...view,padding:{top:0,right:0,bottom:0,left:0}});}
   return;
  }
  if(ready&&selectedIdentity!==lastSelected.current){
   if(!previousView.current)previousView.current={center:[...latestView.current.center],zoom:latestView.current.zoom,bearing:latestView.current.bearing,pitch:latestView.current.pitch};
   fitted.current=true;const bounds=signalBounds([selected]);
   if(bounds)camera.current?.fitBounds(bounds,{padding:{top:sideInspection?65:profileVehicle?24:56,right:40,bottom:sideInspection?64:26,left:40},duration:300});
   lastSelected.current=selectedIdentity;
  }
 },[selected,ready,selectedIdentity,sideInspection,profileVehicle]);
 const paths=useMemo(()=>selected?signalPaths(selected,zoom):[],[selected,zoom]);
 const signalTap=useRef(0);
 useLayoutEffect(()=>()=>{signalTap.current++;},[paths,info]);
 const showRadius=selected?.latitude!=null&&zoom>=locationRadiusMinimumZoom(selected.latitude,selected.precisionKm,512);
 const radius=showRadius?paths.find(path=>path.kind==='location'):undefined;
 const radiusData=useMemo<FeatureCollection<Polygon>>(()=>({
  type:'FeatureCollection',features:radius?[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[radius.points]}}]:[]
 }),[radius]);
 const pathMatches=useCallback((path:typeof paths[number])=>{
  const id=path.kind==='current'?'current':path.kind==='leg'?selected?.plannedLegs?.[path.routeIndex??0]?.routeId:undefined;
  return Boolean(id&&selected?.matchedRoutes?.includes(id));
 },[selected]);
 const pathData=useMemo<FeatureCollection<LineString>>(()=>({
  type:'FeatureCollection',features:paths.flatMap(path=>path.kind==='location'&&!radius?[]:[
   {type:'Feature',properties:{kind:path.kind,key:path.key,lineStyleIndex:(path.routeIndex??-1)%2,matched:pathMatches(path)},geometry:{type:'LineString',coordinates:path.points}}
  ])
 }),[paths,radius,pathMatches]);
 async function openSignalAt(point:[number,number],features:{properties?:Record<string,unknown>|null}[]){
  const target=map.current,attempt=++signalTap.current;
  if(!selectedIdentity||!target)return;
  const keys=new Set(features.map(feature=>feature.properties?.key));
  const candidates=paths.filter(path=>keys.has(path.key));
  if(candidates.length===0)return;
  try{
   const projected=await Promise.all(candidates.map(async path=>({points:await Promise.all(path.points.map(async coordinate=>{
    const [x,y]=await target.project(coordinate);
    return {x,y};
   }))})));
   if(attempt!==signalTap.current)return;
   const path=candidates[nearestSignalPathIndex({x:point[0],y:point[1]},projected)];
   if(path)setInfo({id:selectedIdentity,kind:path.kind,key:path.key});
  }catch{/* Keep the signal controls available if the map cannot project this tap. */}
 }
 const expanded=picker?.expanded;
 const expandedNumbers=new globalThis.Map(expanded?.points.map((point,index)=>[point.itemId,index+1]));
 const displayed=expanded?visible.flatMap(point=>point.key===expanded.key?expanded.points:[point]):visible;
 const displayPoints=focusedMarkers(displayed,selected?.id,selected?markerLocation(selected):null);
 const offsets=useMemo(()=>capacityMarkerOffsets(visible,zoom),[visible,zoom]);
 const [legendBounds,setLegendBounds]=useState<{left:number;right:number;top:number;bottom:number}>();
 const selectVehicle=(item:CapacitySignal)=>{
  setPicker(null);
  setInfo(null);
  onSelect(item);
 };
 const coverageResults=items.some(item=>item.matchedPreferred);
 const clusterLabel=(status:CapacitySignal['status'],count:number,mine?:boolean)=>
  `${mine?t('Your vehicles')+' · ':''}${t(coverageResults?'{count} vehicles':capacityClusterLabel(status),{count})}`;
 const showPoint=async(point:VisiblePoint)=>{
  cameraIntent.current?.gesture();
  if(selected){open(locationChoice??currentChoice);return;}
  if(point.cluster===null){
   const item=items.find(candidate=>candidate.id===point.itemId);
   if(item)selectVehicle(item);
   return;
  }
  const {status,cluster}=point;
  const intent=cameraIntent.current;
  if(!status||!intent)return;
  const source=(point.mine?ownSources:sources)[status].current;
  const failed=()=>setError(t('Could not open these vehicles. Try again.'));
  await expandCapacityCluster(intent,async()=>{
   if(!source)throw Error('Map source is unavailable');
   const currentZoom=latestView.current.zoom;
   const readLeaves=async()=>capacityClusterVehicles(await source.getClusterLeaves(cluster,point.count,0),point,items,ownIds);
   const preview=point.count<=8?await readLeaves():null;
   const samePoint=preview?.every(leaf=>leaf.point.coordinate.every((value,index)=>value===preview[0].point.coordinate[index]));
   if(!samePoint&&currentZoom<MAX_CAPACITY_ZOOM-.01){
    const expansionZoom=await source.getClusterExpansionZoom(cluster);
    if(expansionZoom<=MAX_CAPACITY_ZOOM){
     return {nextZoom:Math.min(MAX_CAPACITY_ZOOM,currentZoom+2,Math.max(currentZoom+1,expansionZoom))} as const;
    }
   }
   const leaves=preview??await readLeaves();
   const vehicles=leaves.map(leaf=>leaf.item);
   const group=leaves.map(leaf=>leaf.point);
   const instance=map.current,viewport=mapSize;
   let layout:ExpandedCapacityMarkers|null=null;
   if(instance&&viewport&&group.length<=8&&visible.length<=128){
    const [width,height]=viewport;
    // Keep both the toolbar and the existing map key clear of expanded touch targets.
    const controls=[
     {left:0,top:0,right:width,bottom:topInset},
     {left:12,top:topInset+4,right:142,bottom:topInset+49},
     {left:0,top:height-bottomInset-14,right:width,bottom:height},
    ];
    if(legendBounds)controls.push(legendBounds);
    try{
     const screenPoints=await Promise.all(group.map(member=>instance.project(member.coordinate)));
     const occupied=await Promise.all(visible.filter(other=>other.key!==point.key).map(async other=>{
      const screen=await instance.project(other.coordinate);
      const size=other.cluster!==null?58:other.mine?64:54;
      const [offsetX,offsetY]=markerCallout({size:[size,size],point:screen,viewport,spread:offsets[other.key],offset:undefined}).offset;
      const half=size/2+6;
      return {left:screen[0]+offsetX-half,right:screen[0]+offsetX+half,top:screen[1]+offsetY-half,bottom:screen[1]+offsetY+half};
     }));
     const reveal=clusterExpansionOffsets(screenPoints,viewport,point.mine?74:64,[...controls,...occupied]);
     if(reveal)layout={key:point.key,points:group,offsets:Object.fromEntries(group.map((member,index)=>[member.key,reveal[index] as [number,number]]))};
    }catch{/* The list remains usable when the map has detached or is resizing. */}
   }
   return {vehicles,layout} as const;
  },result=>{
   setError('');
   if('nextZoom' in result){
    setPicker(null);
    camera.current?.easeTo({center:point.coordinate,zoom:result.nextZoom,duration:350});
   }else{
    if(compactClusterPicker&&!result.layout)setLegendOpen(false);
    setPicker({label:clusterLabel(status,point.count,point.mine),vehicles:result.vehicles,expanded:result.layout,showList:false});
   }
  },failed);
 };
 const closeClusterPicker=()=>setPicker(previous=>previous&&(previous.expanded||compactClusterPicker)?{...previous,showList:false}:null);
 useEffect(()=>{
  if(!mapFocused||!clusterPeekOpen)return;
  const listener=BackHandler.addEventListener('hardwareBackPress',()=>{setPicker(null);return true;});
  return ()=>listener.remove();
 },[mapFocused,clusterPeekOpen]);
 const observeView=(view:Pick<ViewState,'center'|'zoom'|'bearing'|'pitch'>,userInteraction:boolean)=>{
  const previous=latestView.current;
  if(view.zoom!==previous.zoom||view.bearing!==previous.bearing||view.pitch!==previous.pitch||view.center[0]!==previous.center[0]||view.center[1]!==previous.center[1]){
   setPicker(null);
   if(userInteraction)cameraIntent.current?.gesture();else cameraIntent.current?.invalidate();
  }
  latestView.current=view;
 };
 const indexed=paths.map((path,index)=>({kind:path.kind,index,key:path.key}));
 const currentChoice=indexed.find(path=>path.kind==='current');
 const plannedChoices=indexed.filter(path=>path.kind==='leg');
 const preferredChoices=indexed.filter(path=>path.kind==='regular');
 const selectedPositionLabel=selected?capacityPositionSourceLabel(observedPosition(selected)):'';
 const locationChoice=indexed.find(path=>path.kind==='location');
 const hasDocuments=Boolean(selected&&(selected.driverBadges?.length||selected.truckBadges?.length||
  selected.authority?.ownership?.verified||selected.authority?.permission?.verified||selected.authority?.operatingLicence?.verified));
 const group=(kind:'documents'|'planned'|'preferred')=>({kind,index:-1,key:kind});
 const open=(choice:{kind:InfoKind;key:string}|undefined)=>setInfo(selectedIdentity&&choice?{id:selectedIdentity,kind:choice.kind,key:choice.key}:null);
 const activePathIndex=info?paths.findIndex(path=>path.key===info.key):-1;
 const groupActive=info?.kind==='documents'&&hasDocuments||info?.kind==='planned'&&plannedChoices.length>0||info?.kind==='preferred'&&preferredChoices.length>0;
 const active=info&&info.id===selectedIdentity&&(groupActive||activePathIndex>=0)?{...info,index:activePathIndex}:null;
 if(info&&info.id===selectedIdentity&&!active)setInfo(null);
 const backChoice=active?.kind==='leg'&&plannedChoices.length>1?group('planned'):active?.kind==='regular'&&preferredChoices.length>1?group('preferred'):undefined;
 const backKind=backChoice?.kind,backKey=backChoice?.key;
 const inspectionOpen=Boolean(active);
 const closeInspection=useCallback(()=>{
  signalTap.current++;
  setInfo(selectedIdentity&&backKind&&backKey?{id:selectedIdentity,kind:backKind,key:backKey}:null);
 },[selectedIdentity,backKind,backKey]);
 useEffect(()=>{
  if(!mapFocused||!sideInspection||!inspectionOpen)return;
  const listener=BackHandler.addEventListener('hardwareBackPress',()=>{closeInspection();return true;});
  return ()=>listener.remove();
 },[closeInspection,inspectionOpen,mapFocused,sideInspection]);
 const pickerFrame=capacityDetailFrame(modalFrame,windowSize);
 const measureModal=useCallback(()=>host.current?.measureInWindow((left,top,width,height)=>{if(width&&height)setModalFrame({left,top,width,height});}),[]);
 const hasArea=selected?.regular.some(item=>item.geometry==='RADIUS'),hasCorridor=selected?.regular.some(item=>item.geometry==='ROUTE');
 const preferredLabel=preferredCoverageGroupLabel(Boolean(hasCorridor),Boolean(hasArea));
 const label=(kind:InfoKind,index=active?.index??-1)=>{
  if(kind==='location')return 'Current Location';
  if(kind==='documents')return 'Documents';
  if(kind==='planned')return plannedChoices.length>1?'Planned routes':'Planned route';
  if(kind==='preferred')return preferredLabel;
  if(kind==='leg')return 'Planned route';
  if(kind==='regular')return selected?.regular[paths[index]?.routeIndex??0]?.geometry==='RADIUS'?'Preferred area':'Preferred route';
  return 'Current route';
 };
 const choices=[...(locationChoice?[locationChoice]:[]),...(currentChoice?[currentChoice]:[]),...(plannedChoices.length?[group('planned')]:[]),...(preferredChoices.length?[group('preferred')]:[])];
 const choiceColor=(kind:InfoKind,index:number)=>kind==='current'||kind==='leg'||kind==='regular'?capacityRouteStyle(kind,paths[index]?.routeIndex??0).color:colors[kind];
 const choiceIcon=(kind:InfoKind):IconName=>kind==='location'?'location':kind==='current'?'route':kind==='planned'?'calendar':'repeat';
 const enterChoice=(choice:typeof choices[number])=>open(choice.kind==='planned'&&plannedChoices.length===1?plannedChoices[0]:choice.kind==='preferred'&&preferredChoices.length===1?preferredChoices[0]:choice);
 const selectedSpace=availableSpacePercent(selected?.status,selected?.availablePercent,selected?.availablePercentReportedAt);
 const currentLoad=emptyShipmentPreferenceLabel(selectedSpace,selected?.acceptedLoads);
 const choiceMatches=(choice:typeof choices[number])=>Boolean(paths[choice.index]&&pathMatches(paths[choice.index]));
 const regular=active?.kind==='regular';
 const regularSignal=regular?selected?.regular[paths[active.index]?.routeIndex??0]:null;
 const area=regular?regularSignal?.geometry==='RADIUS':false;
 const leg=active?.kind==='leg'?selected?.plannedLegs?.[paths[active.index]?.routeIndex??0]:null;
 const reportedAt=routeReportTime(leg?leg.spaceUpdatedAt:active?.kind==='current'&&selected?.status==='PARTIAL'?selected.availablePercentReportedAt:null,locale);
 const trackingRouteId=active?.kind==='leg'?leg?.routeId:active?.kind==='current'?selected?.currentRouteId:undefined;
 const photoRouteId=active?.kind==='current'?selected?.currentRouteId:undefined;
 const trackingOrigin=trackingAllowed&&privatePhotoWorkspaceId&&selected?{workspace:privatePhotoWorkspaceId,...(selected.platformNumber?{vehicle:selected.platformNumber}:{report:selected.id}),vehicleId:selected.vehicleId}:null;
 const vehicleTrackingHref=trackingOrigin?networkTrackingHref(true,trackingOrigin):'';
 const trackingHref=trackingOrigin&&trackingRouteId?networkTrackingHref(true,{...trackingOrigin,route:trackingRouteId}):'';
 const routeNames=leg?leg.points:regular?regularSignal?.points:selected?.currentPoints;
 const currentRoute=active?.kind==='current';
 const schedule=currentRoute?currentRouteSchedule(selected?.journeyStartAt,selected?.journeyEndAt,locale):{
  sharedDate:'',departure:routeReportTime(leg?.starts,locale),arrival:routeReportTime(leg?.ends,locale)
 };
 const trackingAction=trackingHref?<AppLink style={styles.trackingAction} href={trackingHref} message="Start Tracking" onPress={()=>setInfo(null)}/>:null;
 const routePhoto=privatePhotoWorkspaceId&&selected?.vehicleId&&photoRouteId?<BusinessCargoSpacePhoto key={privatePhotoWorkspaceId+selected.vehicleId+photoRouteId} workspaceId={privatePhotoWorkspaceId} vehicleId={selected.vehicleId} routeId={photoRouteId} compact={currentRoute} additionalActions={currentRoute?trackingAction:undefined}/>:null;
 const exampleRoutePhoto=examplePhoto&&selected?.accountIsDemo&&currentRoute?<ExampleCargoPhoto key={selected.id+active.key} onOpenSignup={()=>setInfo(null)}/>:null;
 const menu=choices.map(choice=>{
  const matched=choiceMatches(choice),title=t(label(choice.kind,choice.index)),accent=choiceColor(choice.kind,choice.index);
  const meta=choice.kind==='location'&&selected?.locationIsLastReported?t('Last reported area')
   :choice.kind==='current'&&selectedSpace!==null?t('Available space: {percent}%',{percent:selectedSpace}):'';
  return <Pressable key={choice.key} accessibilityRole="button" accessibilityLabel={[title,matched&&t('Matches filters')].filter(Boolean).join(' · ')} accessibilityHint={meta||undefined} onPress={()=>enterChoice(choice)} style={({pressed})=>[styles.infoControl,sideInspection?styles.sideControl:styles.phoneControl,{borderLeftColor:accent},pressed&&styles.controlPressed]}>
   <View style={sideInspection&&styles.controlIcon}><AppIcon name={choiceIcon(choice.kind)} size={sideInspection?20:16} color={accent}/></View>
   <View style={styles.controlCopy}><Text style={[styles.controlLabel,sideInspection&&styles.sideControlLabel]}>{title}</Text>{!!meta&&<Text style={[styles.controlMeta,sideInspection&&styles.sideControlMeta]}>{meta}</Text>}{matched&&<Text style={styles.matchLabel}>{t('Matches filters')}</Text>}</View>
   {sideInspection&&<AppIcon name="next" size={17} color={palette.muted}/>}
  </Pressable>;
 });
 const documentsAction=<Pressable accessibilityRole="button" accessibilityLabel={t('Documents')} onPress={()=>open(group('documents'))} style={({pressed})=>[styles.headerAction,pressed&&styles.controlPressed]}>
  <AppIcon name="documents" size={16} color={palette.bluePressed}/><Text style={styles.headerActionText}>{t('Documents')}</Text>
 </Pressable>;
 const vehicleHeader=selected&&<View key={selectedIdentity} testID="capacity-vehicle-header" style={styles.vehicleHeader}>
  <CapacityTruckDetails truck={selected} showAvailability={!currentChoice} examplesDisclosed={examplesDisclosed}/>
  {privatePhotoWorkspaceId&&selected.exclusiveToWorkspace===true?<View style={styles.exclusiveBadge}><Text style={styles.exclusiveBadgeText}>{t('Exclusive to your workspace')}</Text></View>:null}
  <CapacityTruckContact inline profile={Boolean(privatePhotoWorkspaceId)} hideProfile={profileVehicle} truck={selected} trackingHref={vehicleTrackingHref} onOpenProfile={()=>setInfo(null)}
   additionalActions={hasDocuments?documentsAction:undefined}/>
  {exampleDispatchHref&&selected.accountIsDemo?<AppLink href={exampleDispatchHref} message="Dispatch Vehicle" style={styles.previewDispatch} onPress={()=>setInfo(null)}/>:null}
 </View>;
 const activeKind=active?.kind;
 const compactPhoneSheet=!sideInspection&&(currentRoute||activeKind==='location'||activeKind==='regular'||activeKind==='preferred'||activeKind==='planned');
 const detail=selected&&active?<View accessibilityViewIsModal={!sideInspection} style={[styles.infoCard,sideInspection?styles.sideDetail:styles.sheet,!sideInspection&&(compactPhoneSheet?styles.compactSheet:styles.fullSheet)]}><View style={styles.infoHeader}>
  {(backChoice||sideInspection)&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={closeInspection} style={styles.close}><AppIcon name="back" size={20} color={palette.bluePressed}/></Pressable>}
  <View style={styles.infoHeading}><View style={[styles.infoAccent,{backgroundColor:choiceColor(active.kind,active.index)}]}/><View style={styles.controlCopy}><Text accessibilityRole="header" style={styles.inspectionTitle}>{active.kind==='leg'&&plannedChoices.length>1?t('Planned route {number}',{number:(paths[active.index]?.routeIndex??0)+1}):t(label(active.kind))}</Text>{!sideInspection&&<Text style={styles.tripMeta}>{selected.truck}</Text>}</View></View>
  {!sideInspection&&<Pressable accessibilityRole="button" accessibilityLabel={t('Close map signal details')} onPress={()=>setInfo(null)} style={styles.close}><AppIcon name="close" size={20} color={palette.ink}/></Pressable>}
 </View><ScrollView key={active.key} style={compactPhoneSheet?styles.compactInspectionBody:styles.inspectionBody} contentContainerStyle={currentRoute?styles.currentInspectionContent:styles.inspectionContent} nestedScrollEnabled keyboardShouldPersistTaps="handled">
 {active.kind==='planned'?<View testID="planned-routes-list" style={styles.tripList}>{plannedChoices.map(choice=>{
  const number=(paths[choice.index].routeIndex??0)+1,scheduled=selected.plannedLegs![number-1];
  const summary=capacityTripSummary({current:false,number,points:scheduled.points,starts:scheduled.starts,ends:scheduled.ends,space:scheduled.reserved,locale,t});
 const matched=choiceMatches(choice);
  return <Pressable key={choice.key} accessibilityRole="button" accessibilityLabel={[summary.title,summary.endpoints,summary.when,summary.space,matched&&t('Matches filters')].filter(Boolean).join(' · ')} onPress={()=>open(choice)} style={[styles.tripRow,{borderLeftColor:choiceColor(choice.kind,choice.index),borderLeftWidth:3}]}>
   <View style={styles.tripRowTitle}><Text style={styles.tripTitle}>{summary.title}</Text>{matched&&<Text style={styles.matchLabel}>{t('Matches filters')}</Text>}<AppIcon name="next" size={16} color={palette.muted}/></View>
   <Text style={styles.tripEndpoints}>{summary.endpoints}</Text><Text style={styles.tripMeta}>{summary.when}</Text><Text style={styles.tripSpace}>{summary.space}</Text>
  </Pressable>;
 })}</View>:null}
 {active.kind==='preferred'?<View testID="preferred-routes-list" style={styles.tripList}>{preferredChoices.map(choice=>{
  const signal=selected.regular[paths[choice.index].routeIndex??0],title=t(label('regular',choice.index)),places=signal.points.map(point=>point.label.split(',')[0]).join(signal.geometry==='RADIUS'?' · ':' ↔ ');
  return <Pressable key={choice.key} accessibilityRole="button" accessibilityLabel={title+' · '+places} onPress={()=>open(choice)} style={[styles.tripRow,{borderLeftColor:choiceColor('regular',choice.index),borderLeftWidth:3}]}><Text style={styles.tripTitle}>{title}</Text><Text style={styles.tripEndpoints}>{places}</Text></Pressable>;
 })}</View>:null}
 {active.kind==='planned'||active.kind==='preferred'?null:active.kind==='documents'?<>
  <TruckAuthorityBadges authority={selected.authority}/>
  <CapacityDocumentGroups truck={selected}/>
 </>:active.kind==='location'?<View style={[styles.routeSummary,{borderLeftColor:colors.location}]}>
  {selected.locationPlace?<Text style={styles.summary}>{t('Around {place}',{place:selected.locationPlace})}</Text>:null}
  <Text style={selected.locationPlace?styles.infoText:styles.summary}>{t('Within {distance} km of the map pin',{distance:selected.precisionKm})}</Text>
  <Text style={styles.infoText}>{t(selected.locationIsLastReported?'Last reported area':'Approximate, not live')}</Text>
  {selectedPositionLabel&&<Text style={styles.infoText}>{t(selectedPositionLabel)}</Text>}
  <Text style={styles.update}>{localizedUpdateLabel(selected.locationAge,t,'location')}</Text>
 </View>:<>
 {regular&&!area&&<Text style={styles.summary}>{t('Both directions')}</Text>}
 {(currentRoute||leg)&&<View style={[styles.routeSummary,currentRoute&&styles.currentSummary,{borderLeftColor:choiceColor(active.kind,active.index)}]}>
  <View style={currentRoute?styles.currentHighlights:undefined}>
   <Text style={currentRoute?styles.currentAvailability:styles.summary}>{leg?plannedSpaceSummary(leg.reserved,t):selectedSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:selectedSpace})}</Text>
   {currentRoute&&<Text style={styles.tripMeta}>{reportedAt?t('Estimate updated {time} EAT',{time:reportedAt}):localizedUpdateLabel(selected.capacityAge,t)}</Text>}
  </View>
  {currentRoute&&selected.status==='PARTIAL'&&<PartialLoadWarning compact value={selected.partialLoadOwners} example={selected.accountIsDemo===true}/>}
  {leg&&<Text style={styles.tripSpace}>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</Text>}
  <View style={[styles.routeTimes,currentRoute&&styles.currentSchedule]}><AppIcon name="calendar" size={17} color={palette.bluePressed}/><View style={styles.controlCopy}>
   {schedule.sharedDate?<Text style={styles.tripSpace}>{schedule.sharedDate}</Text>:null}
   <View style={schedule.sharedDate?styles.sameDayTimes:styles.controlCopy}>
    {schedule.departure?<Text style={styles.infoText}>{t('Departs {time} EAT',{time:schedule.departure})}</Text>:null}
    {schedule.arrival?<Text style={styles.infoText}>{t('Arrives {time} EAT',{time:schedule.arrival})}</Text>:null}
    {!schedule.departure&&!schedule.arrival&&<Text style={styles.infoText}>{t('Dates not provided')}</Text>}
   </View>
  </View></View>
  {!currentRoute&&reportedAt?<Text style={styles.update}>{t('Estimate updated {time} EAT',{time:reportedAt})}</Text>:null}
 </View>}
 {area?<View style={styles.areaPlaces}>{routeNames?.map((point,index)=><Text key={index} style={styles.areaPlace}>{point.label}</Text>)}</View>:<View style={currentRoute?styles.compactStops:styles.routeStops}><RouteStops stops={(routeNames??[]).map(point=>point.label)} kind={regular?'regular':leg?'leg':'current'} routeIndex={paths[active.index]?.routeIndex??0} compact={currentRoute}/></View>}
 {currentRoute&&currentLoad?<Text style={styles.tripSpace}>{t(currentLoad)}</Text>:null}
 {currentRoute&&capacityMatchMessages(selected.matchSources?.filter(source=>source==='Current route')).map(message=><Text key={message} style={styles.tripMeta}>{t(message)}</Text>)}
 {leg&&active&&paths[active.index]&&pathMatches(paths[active.index])&&<Text style={styles.tripMeta}>{t('Matched by Planned route')}</Text>}
 {regular&&selected.matchedPreferred&&<Text style={styles.tripMeta}>{t(area?'Matched by Preferred area':'Matched by Preferred route')}</Text>}
 {currentRoute&&(selected.acceptsMultiPick||selected.acceptsMultiDrop)&&<Text style={styles.tripMeta}>{t(selected.acceptsMultiPick&&selected.acceptsMultiDrop?'Accepts multiple pickups and drops':selected.acceptsMultiPick?'Accepts multiple pickups':'Accepts multiple drops')}</Text>}
 {currentRoute&&selected.capacityConfirmationNeeded&&<Text style={styles.infoText}>{t('Confirm availability directly.')}</Text>}
 {currentRoute&&(trackingAction||routePhoto||exampleRoutePhoto)&&<View style={styles.currentActions}>
  {!routePhoto&&trackingAction}{routePhoto||exampleRoutePhoto}
 </View>}
 {!currentRoute&&trackingAction}
 </>}

 </ScrollView>
 </View>:null;
 return <MapCalloutViewport value={callouts.value}><View style={[styles.workspace,sideInspection&&styles.workspaceSplit]} onLayout={event=>setWorkspaceWidth(event.nativeEvent.layout.width)}>
 <View ref={host} collapsable={false} onLayout={event=>{measureModal();callouts.onLayout(event);}} onTouchStart={()=>cameraIntent.current?.gesture()} onPointerDown={()=>cameraIntent.current?.gesture()} style={styles.map}>
 <Map ref={map} style={styles.map} mapStyle={mapStyle} attribution onPress={()=>{signalTap.current++;setPicker(null);}} onDidFailLoadingMap={()=>setError('The map could not load. Check your connection.')} onDidFinishLoadingMap={()=>{setReady(true);setError('');}} onDidFinishRenderingFrame={()=>void refreshVisible()} onRegionIsChanging={event=>{observeView(event.nativeEvent,event.nativeEvent.userInteraction);visibleQuery.current?.moving();}} onRegionDidChange={event=>{callouts.onRegionDidChange(event);observeView(event.nativeEvent,event.nativeEvent.userInteraction);setZoom(event.nativeEvent.zoom);visibleQuery.current?.settled();}}>
 <Camera ref={camera} initialViewState={{center:[initialCamera.longitude,initialCamera.latitude],zoom:initialCamera.zoom}} maxZoom={MAX_CAPACITY_ZOOM}/>
 <GeoJSONSource id="location-radius-fill" data={radiusData}>
  <Layer id="location-radius-shade" type="fill" paint={capacityLocationAreaPaint.fill}/>
 </GeoJSONSource>
 <GeoJSONSource id="selected-signals" data={pathData} hitbox={{top:22,right:22,bottom:22,left:22}} onPress={event=>{event.stopPropagation();void openSignalAt(event.nativeEvent.point,event.nativeEvent.features);}}>
 <Layer id="location-outline" type="line" filter={['==',['get','kind'],'location']} paint={capacityLocationAreaPaint.outline}/>
 <Layer id="regular-route" type="line" filter={['==',['get','kind'],'regular']} layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityRouteStyle('regular').color,'line-width':capacityRouteStyle('regular').width,'line-dasharray':capacityRouteStyle('regular').dash}}/>
 {[0,1].map(index=>{
  const style=capacityRouteStyle('leg',index);
  return <Layer key={index} id={index?'onward-route-2':'onward-route'} type="line" filter={['all',['==',['get','kind'],'leg'],['==',['get','lineStyleIndex'],index]]} layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':style.color,'line-width':['case',['get','matched'],style.width+2,style.width],'line-dasharray':style.dash}}/>;
 })}
 <Layer id="current-route" type="line" filter={['==',['get','kind'],'current']} layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityRouteStyle('current').color,'line-width':['case',['get','matched'],capacityRouteStyle('current').width+2,capacityRouteStyle('current').width]}}/>
 </GeoJSONSource>
 {paths.filter(path=>path.kind==='leg').map(path=>{
  const index=path.routeIndex??0,point=plannedRouteBadge(path.points,index,zoom);
  if(!point)return null;
  const {number,color}=capacityRouteStyle('leg',index);
  return <Marker key={path.key} id={'trip-number-'+index} lngLat={point} onPress={()=>setInfo({id:selectedIdentity!,kind:'leg',key:path.key})}><View accessible accessibilityLabel={t('Planned route {number}',{number})} style={[styles.routeBadge,{borderColor:color}]}><Text style={[styles.routeBadgeText,{color}]}>{number}</Text></View></Marker>;
 })}
 {capacityStatuses.map(status=><GeoJSONSource key={status} ref={sources[status]} id={capacitySourceIds[status]} data={data[status]} cluster clusterRadius={64} clusterMaxZoom={MAX_CAPACITY_ZOOM} maxzoom={MAX_CAPACITY_ZOOM+1}>
 <Layer id={capacityLayerIds(status)[0]} type="circle" layout={{visibility:selected?'none':'visible'}} filter={['has','point_count']} paint={{'circle-radius':29,'circle-opacity':0}}/>
 <Layer id={capacityLayerIds(status)[1]} type="circle" layout={{visibility:selected?'none':'visible'}} filter={['!',['has','point_count']]} paint={{'circle-radius':27,'circle-opacity':0}}/>
 </GeoJSONSource>)}
 {capacityStatuses.map(status=><GeoJSONSource key={`own-${status}`} ref={ownSources[status]} id={ownSourceId(status)} data={ownData[status]} cluster clusterRadius={64} clusterMaxZoom={MAX_CAPACITY_ZOOM} maxzoom={MAX_CAPACITY_ZOOM+1}>
 <Layer id={ownLayerIds(status)[0]} type="circle" layout={{visibility:selected?'none':'visible'}} filter={['has','point_count']} paint={{'circle-radius':29,'circle-opacity':0}}/>
 <Layer id={ownLayerIds(status)[1]} type="circle" layout={{visibility:selected?'none':'visible'}} filter={['!',['has','point_count']]} paint={{'circle-radius':27,'circle-opacity':0}}/>
 </GeoJSONSource>)}
   {displayPoints.map(point=>{
    const item=selected||items.find(candidate=>candidate.id===point.itemId);
    if(point.cluster===null&&!item)return null;
    const status=point.status||item!.status;
    const isOwn=point.mine||Boolean(item&&ownIds.has(item.id));
    const coverage=point.cluster===null?item?.matchedPreferred:coverageResults;
    const pinColor=coverage?colors.regular:capacityColors[status];
    const percent=point.cluster===null&&item&&!coverage?availableSpacePercent(item.status,item.availablePercent,item.availablePercentReportedAt):null;
    const load=emptyShipmentPreferenceLabel(percent,item?.acceptedLoads);
    const position=item&&point.cluster===null?observedPosition(item):null;
    const ordinal=expandedNumbers.get(point.itemId);
    const device=position?capacityPositionSource(position):null;
    const source=position?capacityPositionSourceLabel(position):'';
    const pointLabel=point.cluster!==null
      ? clusterLabel(status,point.count,isOwn)
      : coverage?`${item!.truck}, ${item!.driver}, ${t('Preferred coverage')}`:`${isOwn?t('Your vehicle')+', ':''}${item!.accountIsDemo&&!examplesDisclosed?t('Example vehicle')+', ':''}${item!.truck}, ${item!.driver}, ${item!.matchedRoutes?.length||item!.plannedLegs?.length?t('Current route')+', ':''}${percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent})}${load?', '+t(load):''}${source?', '+t(source):''}`;
    const dimension=point.cluster!==null?58:selected?(isOwn?88:78):isOwn?64:54;
    return <MarkerCallout key={point.key} id={point.key} lngLat={point.coordinate} size={[dimension,dimension]} color={pinColor} spread={!selected?offsets[point.key]:undefined} offset={expanded?.offsets[point.key]} onPress={()=>void showPoint(point)}>
     <View accessible accessibilityRole="button" accessibilityLabel={ordinal===undefined?pointLabel:ordinal+' · '+pointLabel} style={point.cluster!==null?[styles.cluster,{backgroundColor:pinColor},isOwn&&styles.ownCluster]:styles.markerContents}>
      {point.cluster!==null?<>
       <Text style={[styles.count,{color:'#fff'}]}>{point.count}</Text>
       <Text style={[styles.clusterStatus,{color:'#fff'}]}>{t(coverage?'Vehicles':capacityMarkerLabel(status))}</Text>
       {isOwn&&<View pointerEvents="none" style={styles.ownBadge}><Text style={styles.ownBadgeText}>★</Text></View>}
      </>:<View style={[styles.truckWrap,isOwn&&styles.ownTruckWrap]}>
       {selectedId===item!.id&&<View pointerEvents="none" style={styles.selectedOutline}/>}
       <View style={[styles.truck,selectedId===item!.id&&styles.selected,{borderColor:pinColor}]}>
        <Image source={{uri:apiOrigin+vehicleConfigurationImage(item!.configuration)}} resizeMode="contain" style={styles.image}/>
       </View>
       {device&&<View pointerEvents="none" style={[styles.sourceBadge,{borderColor:locationSourceColor(item!.locationSource)}]}>
        <AppIcon name={device==='GPS'?'gps':'phone'} size={13} color={locationSourceColor(item!.locationSource)}/>
       </View>}
       {isOwn&&<View pointerEvents="none" style={styles.ownBadge}><Text style={styles.ownBadgeText}>★</Text></View>}
       {percent!==null&&<View pointerEvents="none" aria-hidden style={styles.spaceBadge}><Text style={styles.spaceBadgeText}>{percent}%</Text></View>}
       {ordinal!==undefined&&<Text aria-hidden allowFontScaling={false} style={styles.expandedNumber}>{ordinal}</Text>}
      </View>}
     </View>
    </MarkerCallout>;
   })}
 </Map>
 {!selected&&<View onLayout={({nativeEvent:{layout:{x,y,width,height}}})=>setLegendBounds({left:x,top:y,right:x+width,bottom:y+height})} style={[styles.mapKey,{bottom:bottomInset+4,maxHeight:Math.max(80,windowSize.height-topInset-bottomInset-80)}]}>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Map key')} accessibilityState={{expanded:legendOpen}} onPress={()=>{setPicker(null);setLegendOpen(open=>!open);}} style={styles.mapKeyToggle}><Text style={styles.mapKeyTitle}>{t('Map key')}</Text><AppIcon name={legendOpen?'chevronDown':'chevronUp'} size={14} color={palette.ink}/></Pressable>
  {legendOpen&&<ScrollView style={{flexShrink:1}} contentContainerStyle={styles.mapKeyItems}>
   {ownSignalIds.length>0&&<View style={styles.mapKeyItem}><Text style={{width:16,textAlign:'center',color:palette.ink}}>★</Text><Text style={styles.mapKeyText}>{t('Your vehicle')}</Text></View>}
   {!coverageResults&&<><View style={styles.mapKeyItem}><View style={[styles.mapKeyDot,{backgroundColor:capacityStatusPresentation.EMPTY.color}]}/><Text style={styles.mapKeyText}>{t('Empty')}</Text></View>
   <View style={styles.mapKeyItem}><View style={[styles.mapKeyDot,{backgroundColor:capacityStatusPresentation.PARTIAL.color}]}/><Text style={styles.mapKeyText}>{t('Partial')}</Text></View>
   {(Boolean(privatePhotoWorkspaceId)||items.some(item=>item.status==='FULL'))&&<View style={styles.mapKeyItem}><View style={[styles.mapKeyDot,{backgroundColor:capacityStatusPresentation.FULL.color}]}/><Text style={styles.mapKeyText}>{t('Full')}</Text></View>}
   <View style={styles.mapKeyItem}><View style={styles.mapKeyLocation}/><Text style={styles.mapKeyText}>{t('Approximate location')}</Text></View>
   <CapacityRouteKey kind="current"/><CapacityRouteKey kind="leg"/></>}
   <View style={styles.mapKeyItem}><View style={styles.mapKeyPreferredArea}/><Text style={styles.mapKeyText}>{t('Preferred area')}</Text></View>
   <CapacityRouteKey kind="regular"/>
  </ScrollView>}
 </View>}
 {/* Android resolves overlapping native marker rectangles before React handlers. */}
 {!!selected&&!profileVehicle&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back to map')} onPress={()=>{setInfo(null);onDeselect();}} style={[styles.selectionExit,{position:'absolute',left:12,top:topInset}]}><AppIcon name="close" size={20} color={palette.blue}/></Pressable>}
 {picker?.expanded&&!selected&&<Pressable accessibilityRole="button" accessibilityLabel={picker.label+' · '+t('List')} onPress={()=>setPicker({...picker,showList:true})} style={[styles.clusterListButton,{top:topInset+4}]}>
  <Text style={styles.mapKeyTitle}>{t('List')} · {picker.vehicles.length}</Text>
 </Pressable>}
 {picker&&clusterPeekOpen&&<MapClusterPeek title={picker.label} bottom={bottomInset+56}
  onOpen={()=>setPicker({...picker,showList:true})} onClose={()=>setPicker(null)}/>}
 {!!error&&<Text accessibilityRole="alert" style={[styles.error,{top:topInset+(selected?50:0)}]}>{error}</Text>}
 {picker&&clusterListOpen&&!selected&&<Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={closeClusterPicker}>
  <View style={styles.modalBackdrop}>
   <Pressable accessibilityRole="button" accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={closeClusterPicker}/>
   <View pointerEvents="box-none" style={[styles.modalPosition,pickerFrame]}>
    <View accessibilityViewIsModal style={styles.infoCard}>
     <View style={styles.infoHeader}>
      <Text accessibilityRole="header" style={styles.infoTitle}>{picker.label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={closeClusterPicker} style={styles.close}>
       <AppIcon name="close" size={20} color={palette.ink}/>
      </Pressable>
     </View>
     <FlatList data={picker.vehicles} keyExtractor={item=>item.id} style={styles.pickerList} renderItem={({item})=>
      <Pressable accessibilityRole="button" onPress={()=>selectVehicle(item)} style={styles.pickerRow}>
       {expandedNumbers.has(item.id)&&<Text style={styles.pickerNumber}>{expandedNumbers.get(item.id)}</Text>}
       <View style={styles.pickerIdentity}>
        <Text style={styles.infoTitle}>{item.truck}</Text>
        <Text style={styles.pickerProvider}>{[item.platformNumber,item.provider,item.accountIsDemo&&!examplesDisclosed?t('Example vehicle'):''].filter(Boolean).join(' · ')}</Text>
       </View>
       <AppIcon name="next" size={16} color={palette.ink}/>
      </Pressable>
     }/>
    </View>
   </View>
  </View>
 </Modal>}
 </View>
 {sideInspection&&selected&&<View testID="capacity-side-inspector" style={[styles.sideInspector,{width:inspectionWidth,paddingTop:topInset}]}>
  {vehicleHeader}
  {detail||(menu.length>0&&<ScrollView style={styles.inspectionBody} contentContainerStyle={styles.inspectionContent} showsVerticalScrollIndicator={false}>{menu}</ScrollView>)}
 </View>}
 {selected&&!sideInspection&&<ScrollView testID="capacity-phone-inspector" style={styles.phoneInspector} nestedScrollEnabled showsVerticalScrollIndicator>
  {vehicleHeader}
  {menu.length>0&&<ScrollView horizontal nestedScrollEnabled style={styles.phoneMenu} contentContainerStyle={styles.phoneMenuContent} showsHorizontalScrollIndicator>{menu}</ScrollView>}
 </ScrollView>}
 {!sideInspection&&detail&&<Modal transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={closeInspection}><View style={[styles.sheetBackdrop,{paddingTop:insets.top+12,paddingBottom:insets.bottom,paddingLeft:insets.left,paddingRight:insets.right}]}><Pressable accessibilityRole="button" accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={()=>setInfo(null)}/>{detail}</View></Modal>}
 </View></MapCalloutViewport>;
}
function observedPosition(item:CapacitySignal){
 return {source:item.locationSource,exampleSource:item.exampleLocationSource,visible:item.currentVisible,latitude:item.latitude,longitude:item.longitude,simulated:item.locationIsDemo};
}
const styles=StyleSheet.create({
 workspace:{flex:1,minWidth:0,minHeight:0},
 workspaceSplit:{flexDirection:'row'},
 sideInspector:{minHeight:0,backgroundColor:palette.surface,borderLeftWidth:1,borderLeftColor:palette.borderSoft},
 vehicleHeader:{padding:9,gap:6,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 exclusiveBadge:{alignSelf:'flex-start',borderRadius:7,backgroundColor:capacityStatusPresentation.EMPTY.soft,paddingHorizontal:8,paddingVertical:4},
 exclusiveBadgeText:{fontSize:12,fontWeight:'700',color:capacityStatusPresentation.EMPTY.text},
 previewDispatch:{minHeight:44,borderRadius:8,paddingHorizontal:10,paddingVertical:10,textAlign:'center',color:palette.surface,backgroundColor:palette.blue,fontWeight:'800'},
 headerAction:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:7,paddingVertical:4,borderWidth:1,borderColor:palette.borderSoft,borderRadius:8},
 headerActionText:{fontSize:12,lineHeight:16,color:palette.bluePressed,fontWeight:'700',flexShrink:1},
 phoneInspector:{flexGrow:0,flexShrink:1,maxHeight:'64%',borderTopWidth:1,borderTopColor:palette.borderSoft,backgroundColor:palette.surface},
 phoneMenu:{flexGrow:0},
 phoneMenuContent:{alignItems:'stretch',paddingHorizontal:8,paddingVertical:6,gap:6},
 phoneControl:{width:116},
 sideDetail:{flex:1,minHeight:0,maxWidth:'100%',borderWidth:0,borderRadius:0},
 sheetBackdrop:{flex:1,backgroundColor:'#0b1d3a66',alignItems:'center',justifyContent:'flex-end'},
 sheet:{maxHeight:'86%',maxWidth:560,borderTopLeftRadius:20,borderTopRightRadius:20,borderBottomLeftRadius:0,borderBottomRightRadius:0},
 fullSheet:{flex:1},
 compactSheet:{flexShrink:1},
 inspectionBody:{flex:1,minHeight:0},
 compactInspectionBody:{flexGrow:0,flexShrink:1,minHeight:0},
 inspectionContent:{padding:14,gap:12},
 currentInspectionContent:{padding:12,gap:8},
 inspectionTitle:{fontSize:18,lineHeight:24,fontWeight:'800',color:palette.ink},
 routeSummary:{padding:12,gap:7,borderWidth:1,borderLeftWidth:3,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.canvas},
 currentSummary:{paddingHorizontal:10,paddingVertical:8,gap:5},
 currentHighlights:{flexDirection:'column',alignItems:'stretch',gap:2},
 currentAvailability:{fontSize:16,lineHeight:22,fontWeight:'800',color:palette.ink},
 currentSchedule:{borderTopWidth:1,borderTopColor:palette.borderSoft,paddingTop:5},
 routeTimes:{flexDirection:'row',alignItems:'flex-start',gap:8},
 sameDayTimes:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:2},
 routeStops:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,padding:12},
 compactStops:{paddingHorizontal:4,paddingVertical:2},
 currentActions:{borderTopWidth:1,borderTopColor:palette.borderSoft,paddingTop:8,gap:6,alignItems:'flex-start'},
 trackingAction:{minHeight:44,paddingHorizontal:10,paddingVertical:12,borderWidth:1,borderColor:palette.controlBorder,borderRadius:8,fontSize:13,lineHeight:18,fontWeight:'700',color:palette.bluePressed},
 controlIcon:{width:36,height:36,borderRadius:8,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},
 controlCopy:{flex:1,minWidth:0,gap:2},
 controlPressed:{backgroundColor:palette.blueSoft},
 controlMeta:{fontSize:10,lineHeight:14,color:palette.muted},
 sideControlMeta:{fontSize:12,lineHeight:16},
 sideControl:{minHeight:57,paddingHorizontal:10,gap:9},
 sideControlLabel:{fontSize:14,lineHeight:19},
 tripList:{gap:8},
 tripRow:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:8,paddingVertical:8,paddingHorizontal:10,gap:3,backgroundColor:'#fff',minHeight:44},
 tripRowTitle:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4},
 tripTitle:{fontSize:12,lineHeight:16,color:palette.blue,fontWeight:'700'},
 tripEndpoints:{flexShrink:1,fontSize:13,lineHeight:17,color:palette.ink,fontWeight:'700'},
 tripMeta:{fontSize:12,lineHeight:16,color:palette.muted},
 tripSpace:{fontSize:12,lineHeight:16,color:palette.ink,fontWeight:'600'},

 matchLabel:{fontSize:11,fontWeight:'700',color:'#1245ac',marginTop:3},
 mapKey:{position:'absolute',left:12,maxWidth:230,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:'#fff',overflow:'hidden'},
 mapKeyToggle:{minHeight:44,paddingHorizontal:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},mapKeyTitle:{fontSize:12,fontWeight:'700',color:palette.ink},
 mapKeyItems:{gap:8,paddingHorizontal:10,paddingBottom:10},mapKeyItem:{flexDirection:'row',alignItems:'center',gap:8},mapKeyText:{fontSize:11,lineHeight:16,color:palette.ink,flexShrink:1},
 routeBadge:{width:20,height:20,borderWidth:2,borderRadius:10,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},routeBadgeText:{fontWeight:'800',fontSize:12,lineHeight:15,includeFontPadding:false},
 mapKeyDot:{width:13,height:13,borderRadius:7},mapKeyLocation:{width:16,height:16,borderRadius:8,borderWidth:1,backgroundColor:palette.blueSoft,borderColor:colors.location},
 mapKeyArea:{width:16,height:13,borderWidth:2,borderColor:colors.current},mapKeyRoute:{width:18,height:0,borderTopWidth:3,borderColor:colors.current},mapKeyPreferredArea:{width:16,height:13,borderWidth:2,borderStyle:'dashed',borderColor:colors.regular},mapKeyPreferred:{width:18,height:0,borderTopWidth:3,borderStyle:'dashed',borderColor:colors.regular},
 truckWrap:{position:'relative'},ownTruckWrap:{borderWidth:3,borderColor:'#0b1d3a',borderRadius:38,padding:2,backgroundColor:'#fff'},ownBadge:{position:'absolute',top:-8,right:-8,width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'#fff',backgroundColor:'#0b1d3a',alignItems:'center',justifyContent:'center'},ownBadgeText:{color:'#fff',fontSize:12,lineHeight:16},sourceBadge:{position:'absolute',top:-4,left:-4,width:22,height:22,borderRadius:11,borderWidth:1.5,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},
 markerContents:{alignItems:'center'},clusterStatus:{fontSize:10,lineHeight:14,fontWeight:'700'},
 spaceBadge:{position:'absolute',right:-9,bottom:-3,minWidth:28,minHeight:20,paddingHorizontal:4,borderRadius:6,borderWidth:1,borderColor:capacityColors.PARTIAL,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',elevation:2},
 spaceBadgeText:{fontSize:11,lineHeight:15,fontWeight:'800',color:palette.ink,fontVariant:['tabular-nums']},
 truckStatusLine:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},truckLoadPreference:{fontSize:11,lineHeight:16,fontWeight:'700',color:'#243b63',backgroundColor:'#edf3ff',borderRadius:6,paddingHorizontal:7,paddingVertical:4},truckFacts:{flexDirection:'row',flexWrap:'wrap',gap:6},truckFact:{fontSize:12,lineHeight:18,color:palette.muted,backgroundColor:palette.canvas,borderRadius:6,paddingHorizontal:8,paddingVertical:5},
 truckHero:{flexDirection:'row',alignItems:'center',gap:14},truckIllustration:{width:70,height:66,borderRadius:8,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas,justifyContent:'center'},truckStatus:{alignSelf:'flex-start',fontSize:11,fontWeight:'700',paddingHorizontal:7,paddingVertical:4,borderRadius:6},truckConfiguration:{fontSize:12,lineHeight:17,color:'#526875'},
 truckPeople:{flexDirection:'column',gap:10,paddingVertical:10,borderTopWidth:1,borderBottomWidth:1,borderColor:palette.borderSoft},truckPerson:{flexDirection:'row',alignItems:'center',gap:10,minHeight:36},personIdentity:{flex:1,flexDirection:'row',alignItems:'flex-start',gap:7},personLabel:{fontSize:11,lineHeight:15,color:'#526875'},personName:{fontSize:14,lineHeight:19,fontWeight:'600',color:'#0b1d3a'},profileAction:{minHeight:44,minWidth:82,borderWidth:1,borderColor:'#cbd5e1',borderRadius:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:8},profileActionText:{color:'#155eef',fontSize:13,fontWeight:'700'},
 truckUpdates:{gap:8},truckUpdate:{flexDirection:'row',gap:6,alignItems:'flex-start'},truckUpdateText:{flex:1,fontSize:12,lineHeight:17,color:'#526875'},
 summary:{fontSize:18,lineHeight:24,fontWeight:'700',color:'#0b1d3a'},update:{fontSize:13,lineHeight:19,color:'#526875',paddingTop:10,borderTopWidth:1,borderTopColor:palette.borderSoft},areaPlaces:{flexDirection:'row',flexWrap:'wrap',gap:6},areaPlace:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:6,padding:7,color:'#0b1d3a'},
 infoControl:{minHeight:44,paddingHorizontal:7,paddingVertical:6,borderWidth:1,borderColor:palette.borderSoft,borderLeftWidth:4,borderRadius:9,backgroundColor:palette.surface,flexDirection:'row',alignItems:'center',gap:6},controlLabel:{fontSize:11,lineHeight:15,fontWeight:'700',color:palette.ink},
 selectionExit:{width:44,height:44,borderRadius:22,borderWidth:2,borderColor:'#155eef',backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},
 clusterListButton:{position:'absolute',left:12,minWidth:64,minHeight:44,justifyContent:'center',paddingHorizontal:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface},
 pickerNumber:{width:20,height:20,lineHeight:19,borderRadius:10,backgroundColor:palette.ink,color:palette.surface,textAlign:'center',fontWeight:'800',fontSize:11,includeFontPadding:false},
 expandedNumber:{position:'absolute',left:-4,bottom:-3,width:18,height:18,lineHeight:16,borderWidth:1,borderColor:palette.surface,borderRadius:9,backgroundColor:palette.ink,color:palette.surface,textAlign:'center',fontWeight:'800',fontSize:10,includeFontPadding:false},
 modalBackdrop:{flex:1,backgroundColor:'rgba(23,44,70,0.22)'},modalPosition:{position:'absolute',alignItems:'center',justifyContent:'center',padding:16},
 infoCard:{width:'100%',maxWidth:430,maxHeight:'100%',borderWidth:1,borderColor:palette.borderSoft,borderRadius:12,backgroundColor:palette.surface,overflow:'hidden'},infoHeader:{minHeight:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingHorizontal:10,paddingVertical:7,borderBottomWidth:1,borderBottomColor:palette.borderSoft},infoHeading:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:9},infoAccent:{width:4,alignSelf:'stretch',borderRadius:2},infoTitle:{fontSize:14,lineHeight:20,fontWeight:'700',color:palette.ink,flexShrink:1},infoText:{fontSize:13,lineHeight:19,color:palette.muted},close:{width:44,height:44,borderRadius:9,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},
 pickerList:{flexGrow:0,flexShrink:1,maxHeight:280},
 pickerRow:{minHeight:48,paddingHorizontal:14,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 pickerIdentity:{flex:1},pickerProvider:{fontSize:12,lineHeight:17,color:palette.muted},
 map:{flex:1,overflow:'hidden'},error:{position:'absolute',top:62,left:16,right:16,padding:12,backgroundColor:'#fff',color:'#8b2525',borderRadius:12},cluster:{width:58,height:58,borderRadius:29,backgroundColor:'#155eef',alignItems:'center',justifyContent:'center',borderWidth:3,borderColor:'#fff'},ownCluster:{borderColor:'#0b1d3a',borderWidth:4},count:{fontSize:15,fontWeight:'700',color:'#fff'},truck:{width:54,height:54,borderRadius:27,borderWidth:3,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',overflow:'hidden'},selected:{width:70,height:70,borderRadius:35,borderWidth:4},selectedOutline:{borderRadius:40,backgroundColor:'#fff',position:'absolute',top:-4,right:-4,bottom:-4,left:-4,borderColor:capacityMapColors.selection,borderWidth:2},image:{width:'95%',height:'90%'},legend:{position:'absolute',bottom:12,left:12,right:12,alignItems:'center'},legendText:{backgroundColor:'#ffffffee',color:'#334b58',fontSize:11,padding:7,borderRadius:8}});

// Draft typing and opening unrelated controls do not rebuild native map layers.
export default memo(CapacityMap);
