import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {BackHandler,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from 'expo-router';
import type {Feature,FeatureCollection,LineString,Point,Polygon} from 'geojson';
import {vehicleConfigurationImage} from '../../../../src/lib/vehicle-configurations';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel} from '../../../../src/lib/location-source.js';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {availableSpacePercent,plannedSpaceSummary} from '../../../../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {nearestSignalPathIndex} from '../../../../src/lib/map-signal-offset.js';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import type {FleetMapCoordinate as Coordinate,FleetMapItem,FleetMapRoute} from '../api/fleet-map';
import {useLanguage} from '../localization/provider';
import {apiOrigin} from '../api/http';
import {createVisibleQuery} from '../map/visible-query';
import {displaySignalLanes} from '../map/capacity-geometry';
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
type Pin={id:string;coordinate:Coordinate;clusterId?:number;count?:number};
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
 return route.kind+':'+(route.id||JSON.stringify(route.stops.map(stop=>stop.coordinate)));
}
function fleetRouteLabel(route:FleetMapRoute){
 return route.geometry==='RADIUS'?'Preferred area':routeLabels[route.kind];
}

export function FleetDispatchMap({vehicles,actorId,initialCamera,initialSelected='',onSelection,onCamera,onManage,onTracking,onList,onCompactInspection}:{
 vehicles:FleetMapItem[];actorId?:string;initialCamera:FleetMapCamera|null;onCamera:(view:FleetMapCamera)=>void;
 initialSelected?:string;onSelection?:(id:string)=>void;
 onManage:(id:string)=>void;onTracking:(id:string)=>void;onList:()=>void;onCompactInspection:(open:boolean)=>void;
}){
 const {t,locale}=useLanguage(),{width,height}=useWindowDimensions(),wide=width>=760;
 const mapHeight=wide?450:Math.max(305,Math.min(380,Math.round(height*.55)));
 const map=useRef<MapRef>(null),camera=useRef<CameraRef>(null),source=useRef<GeoJSONSourceRef>(null);
 const callouts=useCalloutViewport(map),latestCamera=useRef<FleetMapCamera>(initialCamera??fallbackCamera);
 const beforeInspection=useRef<FleetMapCamera|null>(initialSelected?(initialCamera??fallbackCamera):null),clusterSequence=useRef(0),signalSequence=useRef(0),fittedInspection=useRef('');
 const pinSignature=useRef('');
 const [zoom,setZoom]=useState(initialCamera?.zoom??fallbackCamera.zoom);
 const [selected,setSelected]=useState(initialSelected),[cluster,setCluster]=useState<{data:FeatureCollection<Point>;ids:string[]}|null>(null),[pins,setPins]=useState<Pin[]>([]),[error,setError]=useState('');
 const [signal,setSignal]=useState<{vehicle:string;key:string}|null>(null);
 const positioned=useMemo(()=>vehicles.filter(isPositioned),[vehicles]);
 const byId=useMemo(()=>new Map(positioned.map(vehicle=>[vehicle.id,vehicle])),[positioned]);
 const active=byId.get(selected),visible=useRef<ReturnType<typeof createVisibleQuery<Pin[]>>|null>(null);
 const compactInspection=!!active&&!wide;
 const displayHeight=compactInspection?Math.min(235,mapHeight):mapHeight;
 const viewport=callouts.value.size;
 useEffect(()=>{
  onCompactInspection(compactInspection);
  return()=>onCompactInspection(false);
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
 const routePaths=useMemo(()=>displaySignalLanes((active?.routes??[]).map(route=>{
  const points=route.stops.map(stop=>stop.coordinate),closed=route.geometry==='RADIUS';
  return {kind:routeKinds[route.kind],key:fleetRouteKey(route),route,closed,points:closed?[...points,points[0]]:points};
 }),zoom),[active?.routes,zoom]);
 const paths=useMemo(()=>{
  const ring=area.features[0]?.geometry.coordinates[0] as Coordinate[]|undefined;
  const routes=routePaths.map(({key,points,route})=>({key,points,kind:route.kind as FleetMapRoute['kind']|'location'}));
  return ring?[{key:'location',points:ring,kind:'location' as const},...routes]:routes;
 },[area,routePaths]);
 const pathData=useMemo<FeatureCollection<LineString>>(()=>({type:'FeatureCollection',features:paths.map(({key,points,kind})=>({
  type:'Feature',geometry:{type:'LineString',coordinates:points},properties:{key,kind}
 }))}),[paths]);
 const currentRoute=routePaths.find(path=>path.kind==='current');
 const photoKey=currentRoute?.route.id?'photo:'+currentRoute.key:undefined;
 const preferredRoutes=routePaths.filter(path=>path.kind==='regular');
 const preferredKey=preferredRoutes.length>1?'preferred':undefined;
 const openedKey=signal?.vehicle===active?.id?signal?.key:undefined;
 const signalKey=openedKey&&(openedKey==='location'||openedKey===photoKey||openedKey===preferredKey||routePaths.some(path=>path.key===openedKey))?openedKey:undefined;
 const focusedRoute=routePaths.find(path=>path.key===signalKey)?.route;
 const showPhoto=!!photoKey&&signalKey===photoKey;
 const backKey=showPhoto?currentRoute?.key:focusedRoute?.kind==='preferred'?preferredKey:undefined;
 if(openedKey&&!signalKey)setSignal(null);
 useLayoutEffect(()=>()=>{signalSequence.current++;},[paths,signalKey]);
 useEffect(()=>{
  const next=createVisibleQuery(async()=>renderedPins(await map.current?.queryRenderedFeatures({layers})||[]),values=>{
   const signature=JSON.stringify(values);
   if(signature!==pinSignature.current){
    pinSignature.current=signature;setPins(values);
   }
  });
  visible.current=next;
  return()=>{next.close();visible.current=null;};
 },[]);
 useEffect(()=>{
  clusterSequence.current++;
  visible.current?.invalidate();
 },[data]);
 const restoreView=useCallback(()=>{
  clusterSequence.current++;signalSequence.current++;setCluster(null);setSelected('');setSignal(null);
  onSelection?.('');
  fittedInspection.current='';
  if(beforeInspection.current){camera.current?.jumpTo({...beforeInspection.current,padding:restorePadding});beforeInspection.current=null;}
 },[onSelection]);
 useFocusEffect(useCallback(()=>{
  const back=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(!active)return false;
   if(signalKey){
    setSignal(backKey?{vehicle:active.id,key:backKey}:null);
    return true;
   }
   restoreView();return true;
  });
  return()=>{back.remove();clusterSequence.current++;signalSequence.current++;};
 },[active,backKey,restoreView,signalKey]));
 function inspect(vehicle:PositionedVehicle){
  if(!beforeInspection.current)beforeInspection.current=latestCamera.current;
  fittedInspection.current='';
  clusterSequence.current++;signalSequence.current++;setCluster(null);setSelected(vehicle.id);setSignal(null);
  onSelection?.(vehicle.id);
 }
 useEffect(()=>{
  if(!active||signalKey||!viewport||Math.abs(viewport[1]-displayHeight)>3)return;
  const key=`${active.id}:${viewport.join(':')}`;
  if(fittedInspection.current===key)return;
  let settledFrame:number|undefined;
  const firstFrame=requestAnimationFrame(()=>{
   // MapLibre processes its own resize before the next camera fit.
   settledFrame=requestAnimationFrame(()=>{
    const target=camera.current;
    if(!target)return;
    fittedInspection.current=key;
    const route=active.routes.find(item=>item.kind==='current')?.stops.map(stop=>stop.coordinate)??[];
    const bounds=mapFrame([active.location.coordinate,...route]);
    const padding={top:32,right:34,bottom:38,left:34};
    if(bounds[0]!==bounds[2]||bounds[1]!==bounds[3])target.fitBounds(bounds,{padding,duration:260});
    else target.easeTo({center:active.location.coordinate,zoom:Math.max(latestCamera.current.zoom,12),padding,duration:260});
   });
  });
  return()=>{cancelAnimationFrame(firstFrame);if(settledFrame!==undefined)cancelAnimationFrame(settledFrame);};
 },[active,displayHeight,signalKey,viewport]);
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
  if(!beforeInspection.current)onCamera(view);
  visible.current?.settled();
 }
 function regionMoving(){clusterSequence.current++;signalSequence.current++;visible.current?.moving();}
 function openSignal(key:string){
  if(active)setSignal({vehicle:active.id,key});
 }
 function openRoute({key,points}:{key:string;points:Coordinate[]}){
  openSignal(key);
  const bounds=mapFrame(points);
  if(bounds[0]!==bounds[2]||bounds[1]!==bounds[3])camera.current?.fitBounds(bounds,{padding:{top:26,right:29,bottom:30,left:29},duration:240});
 }
 async function openSignalAt(point:Coordinate,features:Feature[]){
  const target=map.current,attempt=++signalSequence.current;
  if(!target||!active)return;
  const keys=new Set(features.map(feature=>feature.properties?.key));
  const candidates=paths.filter(path=>keys.has(path.key));
  if(!candidates.length)return;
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
   if(same||expansion<=latestCamera.current.zoom||expansion>19)setCluster({data,ids:candidates.map(vehicle=>vehicle.id)});
   else camera.current?.easeTo({center:pin.coordinate,zoom:expansion,duration:320});
  }catch{if(token===clusterSequence.current)setError('The map could not load. Check your connection.');}
 }
 const chooser=cluster?.data===data?cluster.ids.map(id=>byId.get(id)).filter((vehicle):vehicle is PositionedVehicle=>!!vehicle):[];
 const chooserOpen=callouts.value.focused&&chooser.length>0;
 const displayPins:Pin[]=active?[{id:active.id,coordinate:active.location.coordinate}]:pins;
 const showLocation=signalKey==='location',showPreferred=!!preferredKey&&signalKey===preferredKey;
 const sourceLabel=showLocation&&active?(capacityPositionSourceLabel(observedPosition(active.location))||locationSourceLabel(active.location.source)):'';
 const detailTitle=showLocation?'Current Location':showPhoto?'Current trip photo':showPreferred?'Preferred coverage':focusedRoute?fleetRouteLabel(focusedRoute):'';
 const tripTimes=focusedRoute&&(focusedRoute.starts||focusedRoute.ends)?capacityTripSummary({current:focusedRoute.kind==='current',points:focusedRoute.stops,starts:focusedRoute.starts,ends:focusedRoute.ends,space:focusedRoute.reserved,number:1,locale,t}).when:null;
 const details=active&&<View style={styles.inspectorBody}>
  {detailTitle?<View style={styles.route} testID="fleet-map-signal-detail">
   <Text accessibilityRole="header" style={styles.routeTitle}>{t(detailTitle)}</Text>
   {showLocation?<><Copy>{[active.location.area,sourceLabel&&t(sourceLabel)].filter(Boolean).join(' · ')}</Copy><Copy>{t('Within {distance} km',{distance:active.location.radiusKm})}</Copy>
    {!!active.location.updatedAt&&<Copy>{localizedSavedUpdate(active.location.updatedAt,t,'location')}</Copy>}</>:null}
   {showPhoto&&<CargoSpacePhoto vehicleId={active.id} assignedDriverId={active.driverId} expectedRouteId={currentRoute?.route.id} canRemove inSheet/>}
   {showPreferred&&preferredRoutes.map(path=><SignalChoice key={path.key} label={path.route.stops.map(stop=>stop.label).join(path.closed?' · ':' → ')} icon="repeat" color={routeStyles.preferred.color} onPress={()=>openRoute(path)}/>)}
   {focusedRoute?<>{focusedRoute.kind==='planned'?<Text style={styles.routeTitle}>{plannedSpaceSummary(focusedRoute.reserved,t)}</Text>:null}
    {!!tripTimes&&<Copy>{tripTimes}</Copy>}
    {focusedRoute.geometry==='RADIUS'?<Copy>{focusedRoute.stops.map(point=>point.label).join(' · ')}</Copy>:<RouteStops compact kind={routeKinds[focusedRoute.kind]} stops={focusedRoute.stops.map(point=>point.label)}/>}
    {focusedRoute.kind==='current'&&!!photoKey&&<Button compact secondary message="Current trip photo" onPress={()=>openSignal(photoKey)}/>}</>:null}
  </View>:<View style={styles.signalChoices}>
   <SignalChoice label={t('Current Location')} icon="pin" color={palette.blue} onPress={()=>openSignal('location')}/>
   {routePaths.filter(path=>path.kind!=='regular'||!preferredKey).map(path=><SignalChoice key={path.key} label={t(fleetRouteLabel(path.route))} icon={routeIcons[path.route.kind]} color={routeStyles[path.route.kind].color} onPress={()=>openRoute(path)}/>)}
   {!!preferredKey&&<SignalChoice label={t('Preferred coverage')} icon="repeat" color={routeStyles.preferred.color} onPress={()=>openSignal(preferredKey)}/>}
  </View>}
 </View>;
 const inspectVehicle=active&&<View style={[styles.inspector,wide&&styles.wideInspector]} testID="fleet-map-inspector">
  <View style={styles.inspectorHeader}>
   {!!detailTitle&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={()=>setSignal(backKey?{vehicle:active.id,key:backKey}:null)} style={styles.close}><AppIcon name="back" color={palette.blue}/></Pressable>}
   <View style={styles.identity}><Text accessibilityRole="header" style={styles.heading}>{active.title}</Text><Text style={styles.note}>{[active.number,active.driver||t('No driver assigned')].filter(Boolean).join(' · ')}</Text><Text style={styles.capacity}>{capacityLabel(active,t)}</Text></View>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={restoreView} style={styles.close}><AppIcon name="close" color={palette.blue}/></Pressable>
  </View>
  <View style={styles.actions}>
   {!!active.phone&&active.driverId!==actorId&&<View style={styles.actionItem}><AppLink href={`tel:${active.phone}`} message="Call driver" style={styles.call}/></View>}
   <View style={styles.actionItem}><Button compact secondary message="Manage vehicle" onPress={()=>onManage(active.id)}/></View>
   {active.canStartTracking&&<View style={styles.actionItem}><Button compact message="Start tracking" onPress={()=>{restoreView();onTracking(active.id);}}/></View>}
  </View>
  {wide?<ScrollView style={styles.inspectorScroll} keyboardShouldPersistTaps="handled">{details}</ScrollView>:details}
 </View>;
 if(!positioned.length)return <View style={styles.empty}><Copy message="No reported vehicle locations."/><Button secondary message="List" onPress={onList}/></View>;
 return <View testID="fleet-dispatch-map">
  <View style={styles.root} aria-hidden={chooserOpen} accessibilityElementsHidden={chooserOpen} importantForAccessibility={chooserOpen?'no-hide-descendants':'auto'}>
  {!active&&<View style={styles.chooserControl}><Button compact secondary message="Vehicles" onPress={()=>{
   clusterSequence.current++;
   setCluster({data,ids:positioned.map(vehicle=>vehicle.id)});
  }}/></View>}
  <View style={wide&&active?styles.wide:styles.stack}>
   <MapCalloutViewport value={callouts.value}><View onLayout={callouts.onLayout} style={[styles.frame,{height:displayHeight},wide&&active&&styles.flex]}>
    <NativeMap ref={map} mapStyle={mapStyle} attribution androidView="texture" style={styles.flex} onDidFailLoadingMap={()=>setError('The map could not load. Check your connection.')} onRegionIsChanging={regionMoving} onRegionDidChange={regionChanged} onDidFinishRenderingFrame={()=>{void visible.current?.refresh();}}>
     <Camera ref={camera} initialViewState={initialViewState} maxZoom={19}/>
     <GeoJSONSource ref={source} id={sourceId} data={data} cluster clusterMaxZoom={17} clusterRadius={50}>
      <Layer id={layers[0]} type="circle" filter={['has','point_count']} paint={{'circle-radius':26,'circle-opacity':0}}/>
      <Layer id={layers[1]} type="circle" filter={['!',['has','point_count']]} paint={{'circle-radius':26,'circle-opacity':0}}/>
     </GeoJSONSource>
     <GeoJSONSource id="fleet-inspected-area" data={area}><Layer id="fleet-area-fill" type="fill" paint={capacityLocationAreaPaint.fill}/></GeoJSONSource>
     <GeoJSONSource id="fleet-inspected-routes" data={pathData} hitbox={signalHitbox} onPress={event=>{event.stopPropagation();void openSignalAt(event.nativeEvent.point,event.nativeEvent.features);}}>
      <Layer id="fleet-area-outline" type="line" filter={['==',['get','kind'],'location']} paint={capacityLocationAreaPaint.outline}/>
      {Object.entries(routeStyles).map(([kind,style])=><Layer key={kind} id={`fleet-route-${kind}`} type="line" layout={{'line-cap':'round','line-join':'round'}} filter={['==',['get','kind'],kind]} paint={{'line-color':style.color,'line-width':style.width,...(style.dash.length?{'line-dasharray':style.dash}:{})}}/>)}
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
      return <MarkerCallout key={pin.id} id={`fleet-pin-${pin.id}`} lngLat={vehicle?.location.coordinate??pin.coordinate} size={[56,56]} color={color} onPress={()=>{void openPin(pin);}}>
       <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{name:'activate'}]}
        onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='activate')void openPin(pin);}}
        style={[styles.marker,{borderColor:color,backgroundColor:vehicle?palette.surface:color}]}>
        {vehicle?<><Image source={{uri:apiOrigin+vehicleConfigurationImage(vehicle.configuration)}} style={styles.thumb} resizeMode="contain"/>{device&&<View style={styles.source}><AppIcon name={device==='GPS'?'gps':'phone'} size={11} color={locationSourceColor(device)}/></View>}</>:<Text style={styles.clusterCount}>{pin.count}</Text>}
       </View>
      </MarkerCallout>;
     })}
    </NativeMap>
   </View></MapCalloutViewport>
   {inspectVehicle}
  </View>
  <ErrorText message={error}/>
  {positioned.length<vehicles.length&&<Copy message="Vehicles without a reported location are available in List."/>}
  </View>
  {chooserOpen&&<Modal transparent visible animationType="slide" onRequestClose={restoreView}>
   <View style={styles.backdrop}><Pressable style={StyleSheet.absoluteFill} onPress={restoreView} accessible={false}/><SafeAreaView style={styles.sheet} edges={['bottom']}>
    <View style={styles.inspector}><View style={styles.inspectorHeader}><Text accessibilityRole="header" style={styles.heading}>{t('Choose a vehicle')}</Text><Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={restoreView} style={styles.close}><AppIcon name="close" color={palette.blue}/></Pressable></View><ScrollView contentContainerStyle={styles.inspectorBody}>{chooser.map(vehicle=><Button secondary key={vehicle.id} label={[vehicle.title,vehicle.number].filter(Boolean).join(' · ')} onPress={()=>inspect(vehicle)}/>)}</ScrollView></View>
   </SafeAreaView></View>
  </Modal>}
 </View>;
}

function SignalChoice({label,icon,color,onPress}:{label:string;icon:IconName;color:string;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.signalChoice,{borderLeftColor:color}]}>
  <AppIcon name={icon} color={color} size={16}/>
  <Text style={styles.signalLabel}>{label}</Text>
  <AppIcon name="next" color={palette.muted} size={14}/>
 </Pressable>;
}

const styles=StyleSheet.create({
 root:{gap:8},frame:{minWidth:0,overflow:'hidden',borderRadius:14,borderWidth:1,borderColor:palette.border},flex:{flex:1},wide:{flexDirection:'row',alignItems:'stretch',gap:10},stack:{gap:8},
 chooserControl:{alignSelf:'flex-start'},
 empty:{gap:8,alignItems:'flex-start',padding:14,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
 marker:{width:54,height:54,borderRadius:27,borderWidth:3,alignItems:'center',justifyContent:'center'},thumb:{width:43,height:40},source:{position:'absolute',right:0,top:0,borderRadius:12,backgroundColor:palette.surface,padding:2},clusterCount:{fontSize:17,fontWeight:'700',color:palette.surface},
 backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.2)'},sheet:{backgroundColor:palette.surface,borderTopLeftRadius:16,borderTopRightRadius:16,maxHeight:'64%',overflow:'hidden'},
 inspector:{width:'100%',maxWidth:365,alignSelf:'center',flexShrink:1,backgroundColor:palette.surface,borderColor:palette.border,borderWidth:1,borderRadius:12,overflow:'hidden'},wideInspector:{maxHeight:450,alignSelf:'stretch'},inspectorHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingHorizontal:13,paddingVertical:8,borderBottomWidth:1,borderColor:palette.border},identity:{flex:1,minWidth:0,gap:3},heading:{fontSize:17,fontWeight:'700',color:palette.ink},note:{fontSize:12,color:palette.muted},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 inspectorScroll:{flexShrink:1},inspectorBody:{gap:9,padding:12},capacity:{fontSize:14,fontWeight:'700',color:palette.blue},
 route:{gap:8},routeTitle:{fontSize:15,fontWeight:'700',color:palette.ink},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:7,borderBottomWidth:1,borderColor:palette.borderSoft},
 actionItem:{flexBasis:76,flexGrow:1},call:{color:palette.blue,minHeight:44,paddingVertical:12,paddingHorizontal:4,textAlign:'center',fontSize:13,fontWeight:'700'},
 signalChoices:{flexDirection:'row',flexWrap:'wrap',gap:6},signalChoice:{flexBasis:112,flexGrow:1,minHeight:44,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:7,paddingVertical:6,borderWidth:1,borderLeftWidth:3,borderColor:palette.border,borderRadius:8,backgroundColor:palette.surface},
 signalLabel:{flex:1,fontSize:13,fontWeight:'700',color:palette.ink}
});
