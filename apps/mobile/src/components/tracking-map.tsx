import {VehicleMarkerImage} from './vehicle-marker-image';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Text,View,type LayoutChangeEvent} from 'react-native';
import type {Feature,FeatureCollection,LineString,Polygon} from 'geojson';
import {MapCalloutViewport,MarkerCallout,useCalloutViewport} from './marker-callout';
import {Map,Camera,GeoJSONSource,Layer,type CameraRef,type MapRef} from './map-platform';
import {mapStyle} from './map-style';
import {trackingAreaGeometry,type TrackingArea} from '../location/tracking-area';
import {Copy,ErrorText,palette} from './ui';
import {workAreaGeometry} from '../map/local-coverage';
import type {LocalOffer} from '../../../../src/lib/local-availability.js';
import {canonicalRouteGeometry,coverageBounds,coverageGeometry} from '../map/coverage-preview';
import {displaySignalLanes,type LngLat} from '../map/capacity-geometry';
import {useLanguage} from '../localization/provider';
import {apiOrigin} from '../api/http';
import {vehicleConfigurationImage} from '../../../../src/lib/vehicle-configurations';
import type {DriverSignal} from './driver-signal-rail';
import type {Place} from './place-picker';
import type {TrackingRoutePoint,TrackingPublicTruck} from '../api/tracking';
import type {CapacityMapRoute} from '../api/capacity';
import {AppIcon} from './app-icon';
import {locationSourceKind,locationSourceLabel,locationSourceColor} from '../../../../src/lib/location-source.js';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {nearestSignalPathIndex} from '../../../../src/lib/map-signal-offset.js';
import {capacityMapColors,capacityStatusPresentation,capacityLocationAreaPaint,markerSpacePlate,markerSpaceText} from '../theme/capacity-status-presentation';
export type MapCoverage={id?:string;kind:string;places:Place[];partial:boolean};
const cameraFailureMessage='The map view could not update. Shipment progress remains available.';
// The floating toolbar starts 10pt below the map edge and is 54pt high.
// Keep the marker face clear without changing its saved coordinate.
const driverCalloutInsets={top:68,right:0,bottom:0,left:0};
const driverMapPadding={top:84,right:42,bottom:36,left:42};
function viewportPadding(driverHome:boolean,driverFooter:number,shipment:boolean,width:number,height:number){
 // The guest account switcher occupies the lower left corner. Frame the
 // route above it and still leave a usable center on short displays.
 const base=driverHome?{...driverMapPadding,bottom:Math.max(driverMapPadding.bottom,driverFooter+6)}
   :shipment?{top:130,right:76,bottom:100,left:76}:{top:28,right:28,bottom:28,left:28};
 const maxVertical=driverHome&&driverFooter>0?Math.max(height*.4,height-128):height*.4;
 const horizontal=Math.min(1,width*.4/(base.left+base.right));
 const vertical=Math.min(1,maxVertical/(base.top+base.bottom));
 return {top:base.top*vertical,right:base.right*horizontal,bottom:base.bottom*vertical,left:base.left*horizontal};
}
type DriverPathKind='current'|'leg'|'regular';
type DriverPath={key:string;kind:DriverPathKind;routeIndex?:number;preferredIndex?:number;closed?:boolean;points:LngLat[]};
type VisibleDriverPath=Omit<DriverPath,'kind'>&{kind:DriverPathKind|'location'};
function pathPoints(shape:Feature<LineString|Polygon>){
 const coordinates=shape.geometry.type==='Polygon'?shape.geometry.coordinates[0]:shape.geometry.coordinates;
 return coordinates as LngLat[];
}
export function TrackingMap({location=null,route=[],truck=null,onTruckPress,truckPressLabel='Vehicle details',onCapacityPress,onPlannedPress,onPreferredPress,onLocationPress,coverage,workArea,regular=[],additionalRoutes=[],fill=false,vehicleConfiguration,driverHome=false,driverSpace,driverFooter=0,focus,preferredIndex=0,compact=false}:{
 location?:TrackingArea|null;route?:TrackingRoutePoint[];truck?:TrackingPublicTruck|null;onTruckPress?:()=>void;truckPressLabel?:string;onCapacityPress?:()=>void;onPlannedPress?:()=>void;onPreferredPress?:(index:number)=>void;onLocationPress?:()=>void;
 additionalRoutes?:CapacityMapRoute[];coverage?:MapCoverage;workArea?:LocalOffer|null;regular?:MapCoverage[];fill?:boolean;vehicleConfiguration?:string;driverHome?:boolean;driverSpace?:{percent:number;updated:string};driverFooter?:number;focus?:DriverSignal|null;preferredIndex?:number;compact?:boolean;
}){
 const {t}=useLanguage(),[error,setError]=useState(''),[zoom,setZoom]=useState(8);
 const interactive=Boolean(onCapacityPress||onPlannedPress||onPreferredPress||onLocationPress);
 const driverSignals=driverHome||interactive;
 // Shipment Tracking never accepts a driver-home display filter.
 const choice=driverHome&&focus&&focus!=='SHARING'?focus:null;
 const geometry=useMemo(()=>location&&(!choice||choice==='LOCATION')?trackingAreaGeometry(location):null,[location,choice]);
 // A shipment has up to three ordered stops. Coalesce repeated public
 // city centers on this map only. The detail view keeps every private pin.
 const cities=useMemo(()=>route.filter((stop,index)=>route.findIndex(point=>point.placeRef===stop.placeRef)===index),[route]);
 const planned=useMemo(()=>cities.length>=2?coverageGeometry('ROUTE',cities):null,[cities]);
 const current=useMemo(()=>{
  if(choice&&choice!=='CAPACITY'&&choice!=='PHOTO')return null;
  return workArea?workAreaGeometry(workArea):coverage?coverageGeometry(coverage.kind,coverage.places):null;
 },[coverage,workArea,choice]);
 const regularSignals=useMemo(()=>{
  let areas=0,corridors=0;
  return regular.flatMap((item,index)=>{
   const shape=coverageGeometry(item.kind,item.places);
   if(!shape)return [];
   const styleIndex=item.kind==='RADIUS'?areas++:corridors++;
   if(choice&&(choice!=='REGULAR'||index!==preferredIndex))return [];
   return [{id:item.id,index,shape,styleIndex}];
  });
 },[regular,choice,preferredIndex]);
 const regularShapes=useMemo(()=>regularSignals.map(item=>item.shape),[regularSignals]);
 const extras=useMemo(()=>{
  if(choice&&choice!=='PLANNED')return [];
  const validPlan=additionalRoutes.filter(r=>r.kind==='leg').length===1;
  return additionalRoutes.flatMap(r=>{
   if(r.kind==='leg'?!validPlan:choice==='PLANNED')return [];
   const geometry=coverageGeometry(r.kind==='leg'?'ROUTE':r.geometry||'ROUTE',r.places);
   if(!geometry)return [];
   const kind:DriverPathKind=r.kind==='leg'?'leg':'regular';
   const routeIndex=kind==='leg'?0:undefined;
   const style=capacityRouteStyle(geometry.geometry.type==='Polygon'?'area':kind,routeIndex);
   return [{id:r.id,kind,routeIndex,style,shape:canonicalRouteGeometry(geometry)}];
  });
 },[additionalRoutes,choice]);
 const currentDisplay=useMemo(()=>current?canonicalRouteGeometry(current):null,[current]);
 const regularDisplay=useMemo(()=>regularSignals.map(({shape,styleIndex})=>({
  shape:canonicalRouteGeometry(shape),
  style:capacityRouteStyle(shape.geometry.type==='Polygon'?'area':'regular',styleIndex),
 })),[regularSignals]);
 const frame=useMemo<[number,number,number,number]>(()=>{
  const bounds=[geometry,planned,current,...regularShapes,...extras.map(r=>r.shape)].filter(shape=>shape!==null).map(shape=>coverageBounds(shape));
  if(cities.length===1){
   const [lng,lat]=cities[0].coordinate;
   bounds.push([lng-.04,lat-.04,lng+.04,lat+.04]);
  }
  return bounds.length?[Math.min(...bounds.map(b=>b[0])),Math.min(...bounds.map(b=>b[1])),Math.max(...bounds.map(b=>b[2])),Math.max(...bounds.map(b=>b[3]))]:[32,3,49,15];
 },[geometry,planned,current,regularShapes,extras,cities]);
 const map=useRef<MapRef>(null),callouts=useCalloutViewport(map);
 const signalTap=useRef(0);
 const visibleSignals=useMemo<VisibleDriverPath[]>(()=>{
  if(!driverSignals)return [];
  const lanes:DriverPath[]=[
   ...(current?[{key:'current',kind:'current' as const,closed:current.geometry.type==='Polygon',points:pathPoints(current)}]:[]),
   ...extras.map((extra,index)=>({key:`itinerary-${extra.id||index}`,kind:extra.kind,routeIndex:extra.routeIndex,closed:extra.shape.geometry.type==='Polygon',points:pathPoints(extra.shape)})),
   ...regularSignals.map(({id,index,shape,styleIndex})=>({routeIndex:styleIndex,key:`preferred-${id||index}`,kind:'regular' as const,preferredIndex:index,closed:shape.geometry.type==='Polygon',points:pathPoints(shape)})),
  ];
  const displayed=lanes.length>1?displaySignalLanes(lanes,zoom):lanes;
  return [...(geometry?[{key:'location',kind:'location' as const,points:pathPoints(geometry)}]:[]),...displayed];
 },[driverSignals,current,extras,regularSignals,geometry,zoom]);
 const signalGeometry=useMemo<FeatureCollection<LineString>>(()=>({type:'FeatureCollection',features:visibleSignals.map(path=>({type:'Feature',properties:{key:path.key},geometry:{type:'LineString',coordinates:path.points}}))}),[visibleSignals]);
 useLayoutEffect(()=>()=>{signalTap.current++;},[visibleSignals,onCapacityPress,onPlannedPress,onPreferredPress,onLocationPress]);
 async function selectSignal(point:[number,number]){
  const target=map.current,attempt=++signalTap.current;
  if(!target)return;
  try{
   const projected=await Promise.all(visibleSignals.map(async path=>({points:await Promise.all(path.points.map(async coordinate=>{
    const [x,y]=await target.project(coordinate);return {x,y};
   }))})));
   if(attempt!==signalTap.current)return;
   const signal=visibleSignals[nearestSignalPathIndex({x:point[0],y:point[1]},projected)];
   if(signal?.kind==='location')onLocationPress?.();
   if(signal?.kind==='current')onCapacityPress?.();
   if(signal?.kind==='leg')onPlannedPress?.();
   if(signal?.kind==='regular'&&signal.preferredIndex!==undefined)onPreferredPress?.(signal.preferredIndex);
  }catch{/* The existing signal buttons remain available if projection fails. */}
 }
 const camera=useRef<CameraRef|null>(null),mapLoaded=useRef(false),mapReady=useRef(false),latestFrame=useRef(frame),fitRequest=useRef(0);
 const pendingFit=useRef<{frame:typeof frame;request:number;attempt:number}|null>(null);
 const routeCoordinates=cities.length?JSON.stringify(cities.map(point=>point.coordinate)):'';
 const layoutSize=useRef({width:0,height:0});
 const savedGeometry=driverHome?JSON.stringify([
  driverFooter,choice,choice==='REGULAR'&&preferredIndex,
  workArea&&[workArea.lat,workArea.lng,workArea.km],
  coverage&&[coverage.kind,coverage.places.map(place=>place.coordinate)],
  ...regular.map(item=>[item.kind,item.places.map(place=>place.coordinate)]),
  ...additionalRoutes.map(item=>[item.kind,item.places.map(place=>place.coordinate)]),
 ]):'';
 const previousView=useRef({routeCoordinates,savedGeometry,located:!!geometry});
 const fitPendingFrame=useCallback((allowRetry=false)=>{
  const target=pendingFit.current;
  if(!mapReady.current||!camera.current||!target||(target.attempt>0&&!allowRetry))return;
  pendingFit.current=null;
  const failed=()=>{
   if(fitRequest.current!==target.request||pendingFit.current)return;
   if(target.attempt===0)pendingFit.current={...target,frame:latestFrame.current,attempt:1};
   else setError(cameraFailureMessage);
  };
  try{
   // Native dispatch returns a Promise at runtime despite the shared void signature.
   const {width,height}=layoutSize.current;
   const padding=viewportPadding(driverHome,driverFooter,route.length>0,width||400,height||(compact?220:fill?600:280));
   void Promise.resolve(camera.current.fitBounds(target.frame,{padding,duration:0})).then(()=>{
    if(fitRequest.current===target.request)setError(previous=>previous===cameraFailureMessage?'':previous);
   },failed);
  }catch{failed();}
 },[driverHome,driverFooter,route.length,compact,fill]);
 const attachCamera=useCallback((instance:CameraRef|null)=>{
  camera.current=instance;
  // Native Camera can replace its imperative handle while the same map stays loaded.
  if(instance)fitPendingFrame();
 },[fitPendingFrame]);
 function onMapLayout(event:LayoutChangeEvent){
  callouts.onLayout(event);
  const {width,height}=event.nativeEvent.layout,previous=layoutSize.current;
  layoutSize.current={width,height};
  if(!width||!height||previous.width===width&&previous.height===height)return;
  pendingFit.current={frame,request:++fitRequest.current,attempt:0};
  requestAnimationFrame(()=>fitPendingFrame());
 }
 useEffect(()=>{
  const previous=previousView.current;
  latestFrame.current=frame;
  const trackingChanged=routeCoordinates&&(routeCoordinates!==previous.routeCoordinates||(!previous.located&&geometry));
  const coverageChanged=driverHome&&(savedGeometry!==previous.savedGeometry||(!previous.located&&geometry));
  if(trackingChanged||coverageChanged)pendingFit.current={frame,request:++fitRequest.current,attempt:0};
  else if(pendingFit.current)pendingFit.current={...pendingFit.current,frame};
  previousView.current={routeCoordinates,savedGeometry,located:previous.located||!!geometry};
  fitPendingFrame();
 },[routeCoordinates,savedGeometry,driverHome,geometry,frame,fitPendingFrame]);
 const color=coverage?.partial?capacityStatusPresentation.PARTIAL.color:capacityStatusPresentation.EMPTY.color;
 const source=locationSourceKind(location?.source),sourceLabel=locationSourceLabel(source);
 // Only driver surfaces can attach a current capacity estimate. Shipment
 // tracking and planned / preferred route estimates never supply one.
 const percent=driverHome&&!truck&&driverSpace&&Number.isInteger(driverSpace.percent)&&driverSpace.percent>=0&&driverSpace.percent<=100?driverSpace.percent:null;
 const markerColor=percent===null?capacityMapColors.location:capacityStatusPresentation[percent===100?'EMPTY':percent===0?'FULL':'PARTIAL'].color;
 const markerSize=percent===null?58:66;
 const truckInsets=driverHome?{...driverCalloutInsets,bottom:Math.max(30,driverFooter)}:undefined;
 const markerLabel=[t(onTruckPress?truckPressLabel:'Vehicle'),sourceLabel&&t(sourceLabel),location?.demo&&source!=='EXAMPLE'&&t('Example location'),
  percent!==null&&t('Available space: {percent}%',{percent}),percent!==null&&driverSpace?.updated].filter(Boolean).join(', ');
 // Only the saved obscured center positions this marker; city stops are not GPS fixes.
 return <MapCalloutViewport value={callouts.value}><View style={fill?{flex:1}:{gap:8}}><View onLayout={onMapLayout} style={fill?{flex:1,overflow:'hidden'}:{height:compact?220:280,borderRadius:14,overflow:'hidden'}}>
  <Map ref={map} onRegionDidChange={event=>{callouts.onRegionDidChange(event);if(driverSignals)setZoom(event.nativeEvent.zoom);}} style={{flex:1}} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>{mapLoaded.current=true;}} onDidFinishRenderingFrame={()=>{if(mapLoaded.current&&camera.current){mapReady.current=true;fitPendingFrame(true);}}} onDidFailLoadingMap={()=>setError(driverHome?'Map tiles unavailable.':route.length?'Map tiles could not load. The reported route and update time remain available.':geometry?'Map tiles could not load. The reported area and update time are shown above.':'Map tiles unavailable.')}>
   <Camera ref={attachCamera} initialViewState={{bounds:frame,padding:viewportPadding(driverHome,driverFooter,route.length>0,400,compact?220:fill?600:280)}}/>
   {planned&&<GeoJSONSource id="tracking-planned-route" data={planned}><Layer id="tracking-planned-route-line" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityMapColors.shipmentRoute,'line-width':4,'line-dasharray':[2,1]}}/></GeoJSONSource>}
   {geometry&&<GeoJSONSource id="tracking-area" data={geometry}>
    <Layer id="tracking-area-fill" type="fill" paint={driverHome?capacityLocationAreaPaint.fill:{'fill-color':capacityMapColors.location,'fill-opacity':.1}}/>
    {!driverSignals&&<Layer id="tracking-area-outline" type="line" paint={{'line-color':capacityMapColors.location,'line-width':3,'line-dasharray':[2,2]}}/>}
   </GeoJSONSource>}
   {cities.map((point,index)=><MarkerCallout key={point.placeRef} id={`tracking-city-${index}`} lngLat={[point.coordinate[0],point.coordinate[1]]} size={[114,42]} shape="rect" faceSize={[114,40]} color={capacityMapColors.location} spread={index===0?[0,-1]:index===cities.length-1?[0,1]:[-3,0]}>
    <View accessible accessibilityLabel={point.label} style={{width:114,height:40,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:5,borderWidth:1,borderColor:palette.borderSoft,borderRadius:6,backgroundColor:palette.surface}}>
     <View style={{width:8,height:8,borderRadius:4,backgroundColor:index===cities.length-1?palette.ink:capacityMapColors.shipmentRoute}}/><Text numberOfLines={2} style={{flexShrink:1,fontSize:11,fontWeight:'600',color:palette.ink}}>{point.label}</Text>
    </View>
   </MarkerCallout>)}
   {!truck&&!vehicleConfiguration&&source&&location&&geometry&&<MarkerCallout size={[30,30]} color={capacityMapColors.location} id="tracking-reported-area" insets={driverHome?driverCalloutInsets:undefined} lngLat={[location.longitude,location.latitude]}>
    <View accessible accessibilityRole="image" accessibilityLabel={t('Reported vehicle area')+', '+t(sourceLabel)} style={{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:capacityMapColors.location,backgroundColor:'#fff'}}>
     <AppIcon name={source==='EXAMPLE'?'pin':source==='GPS'?'gps':'phone'} size={17} color={locationSourceColor(source)}/>
    </View>
   </MarkerCallout>}
   {(truck||vehicleConfiguration)&&location&&geometry&&<MarkerCallout id="tracking-reported-truck"
    size={[markerSize,markerSize]} faceSize={[54,54]} color={markerColor} insets={truckInsets}
    lngLat={[location.longitude,location.latitude]} onPress={onTruckPress}>
    <View accessible accessibilityRole={onTruckPress?'button':'image'} accessibilityLabel={markerLabel}
     tabIndex={onTruckPress?0:undefined}
     accessibilityActions={onTruckPress?[{name:'activate'}]:undefined}
     onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='activate')onTruckPress?.();}}
     style={{position:'relative',width:markerSize,height:markerSize,alignItems:'center',justifyContent:'center'}}>
     <View style={{width:54,height:54,borderRadius:27,borderWidth:3,borderColor:markerColor,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'}}>
      <VehicleMarkerImage uri={apiOrigin+vehicleConfigurationImage(truck?.configuration||vehicleConfiguration||'')}/>
     </View>
     {source&&<View pointerEvents="none" testID="tracking-location-source" style={{position:'absolute',top:0,left:0,width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:locationSourceColor(source),backgroundColor:'#fff',alignItems:'center',justifyContent:'center'}}>
      <AppIcon name={source==='EXAMPLE'?'pin':source==='GPS'?'gps':'phone'} size={13} color={locationSourceColor(source)}/>
     </View>}
     {percent!==null&&<View pointerEvents="none" aria-hidden style={{...markerSpacePlate,right:0,bottom:0}}>
      <Text testID="driver-space-badge" maxFontSizeMultiplier={1.25} style={{...markerSpaceText,color:palette.ink}}>{percent}%</Text>
     </View>}
    </View>
   </MarkerCallout>}
   {current&&currentDisplay&&(!driverSignals||current.geometry.type==='Polygon')&&<GeoJSONSource id="saved-capacity" data={currentDisplay}>{current.geometry.type==='Polygon'&&<Layer id="saved-capacity-fill" type="fill" paint={{'fill-color':color,'fill-opacity':.1}}/>}{!driverSignals&&<Layer id="saved-capacity-outline" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':color,'line-width':4,...(current.geometry.type==='LineString'&&regularShapes.some(shape=>shape.geometry.type==='LineString')?{'line-offset':-6}:{})}}/>}</GeoJSONSource>}
   {!driverSignals&&extras.map((r,i)=><GeoJSONSource key={'extra-'+(r.id||i)} id={'vehicle-itinerary-'+i} data={r.shape}><Layer id={'vehicle-itinerary-line-'+i} type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':r.style.color,'line-width':r.style.width,'line-dasharray':r.style.dash,...(r.shape.geometry.type==='LineString'?{'line-offset':i%2?-8:6}:{})}}/></GeoJSONSource>)}
   {!driverSignals&&regularDisplay.map(({shape,style},index)=><GeoJSONSource key={index} id={`home-regular-${index}`} data={shape}>
    <Layer id={`home-regular-line-${index}`} type="line" layout={{'line-cap':'round','line-join':'round'}}
     paint={{'line-color':style.color,'line-width':style.width,'line-dasharray':style.dash,...(shape.geometry.type==='LineString'&&current?.geometry.type==='LineString'?{'line-offset':6}:{})}}/>
   </GeoJSONSource>)}
   {driverSignals&&visibleSignals.length>0&&<GeoJSONSource id="driver-map-signals" data={signalGeometry} hitbox={{top:22,right:22,bottom:22,left:22}} onPress={interactive?event=>{event.stopPropagation();void selectSignal(event.nativeEvent.point);}:undefined}>
    {visibleSignals.map(path=>{
     const style=capacityRouteStyle(path.kind==='leg'?'leg':path.kind==='current'?'current':path.closed?'area':'regular',path.routeIndex);
     const paint=path.kind==='location'?capacityLocationAreaPaint.outline:
      {'line-color':style.color,'line-width':style.width+(choice?2:0),...(style.dash.length?{'line-dasharray':style.dash}:{})};
     const id=path.kind==='location'?'tracking-area-outline':path.kind==='current'?'saved-capacity-outline':`driver-signal-${path.key}`;
     return <Layer key={id} id={id} type="line" layout={{'line-cap':'round','line-join':'round'}} filter={['==',['get','key'],path.key]} paint={paint}/>;
    })}
   </GeoJSONSource>}
  </Map>
 </View>{!fill&&<>{geometry&&<Copy message="Location is approximate, not exact."/>}{current&&<Copy message="Coverage preview · not driving directions"/>}</>}{fill&&route.length>0?!!error&&<View style={{position:'absolute',left:10,right:10,bottom:88,maxWidth:440,padding:10,borderRadius:10,backgroundColor:'#fff'}}><ErrorText message={error}/></View>:<ErrorText message={error}/>}</View></MapCalloutViewport>;
}
