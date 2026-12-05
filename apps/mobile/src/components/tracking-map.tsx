import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Image,Text,View} from 'react-native';
import {MapCalloutViewport,MarkerCallout,useCalloutViewport} from './marker-callout';
import {Map,Camera,GeoJSONSource,Layer,type CameraRef,type MapRef} from './map-platform';
import {mapStyle} from './map-style';
import {trackingAreaGeometry,type TrackingArea} from '../location/tracking-area';
import {Copy,ErrorText} from './ui';
import {canonicalRouteGeometry,coverageBounds,coverageGeometry} from '../map/coverage-preview';
import {useLanguage} from '../localization/provider';
import {apiOrigin} from '../api/http';
import {vehicleConfigurationImage} from '../../../../src/lib/vehicle-configurations';
import type {Place} from './place-picker';
import type {TrackingRoutePoint,TrackingPublicTruck} from '../api/tracking';
import {AppIcon} from './app-icon';
import {locationSourceKind,locationSourceLabel,locationSourceColor} from '../../../../src/lib/location-source.js';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {capacityMapColors,capacityStatusPresentation} from '../theme/capacity-status-presentation';
export type MapCoverage={kind:string;places:Place[];partial:boolean};
const cameraFailureMessage='The map view could not update. Shipment progress remains available.';
export function TrackingMap({location=null,route=[],truck=null,onTruckPress,coverage,regular=[],additionalRoutes=[],fill=false,vehicleConfiguration}:{
 location?:TrackingArea|null;route?:TrackingRoutePoint[];truck?:TrackingPublicTruck|null;onTruckPress?:()=>void;
 additionalRoutes?:{kind:string;places:Place[]}[];coverage?:MapCoverage;regular?:MapCoverage[];fill?:boolean;vehicleConfiguration?:string;
}){
 const {t}=useLanguage(),[error,setError]=useState('');
 const geometry=useMemo(()=>location?trackingAreaGeometry(location):null,[location]);
 const planned=useMemo(()=>route.length>=2?coverageGeometry('ROUTE',route):null,[route]);
 const current=useMemo(()=>coverage?coverageGeometry(coverage.kind,coverage.places):null,[coverage]);
 const regularShapes=useMemo(()=>regular.map(item=>coverageGeometry(item.kind,item.places)).filter(item=>item!==null),[regular]);
 const extras=useMemo(()=>{
  let upcoming=0;
  return additionalRoutes.flatMap(r=>{
   const geometry=coverageGeometry('ROUTE',r.places);
   if(!geometry)return [];
   const style=r.kind==='leg'?capacityRouteStyle('leg',upcoming++):capacityRouteStyle('regular');
   return [{style,shape:canonicalRouteGeometry(geometry)}];
  });
 },[additionalRoutes]);
 const currentDisplay=useMemo(()=>current?canonicalRouteGeometry(current):null,[current]);
 const regularDisplay=useMemo(()=>regularShapes.map(canonicalRouteGeometry),[regularShapes]);
 const frame=useMemo<[number,number,number,number]>(()=>{
  const bounds=[geometry,planned,current,...regularShapes,...extras.map(r=>r.shape)].filter(shape=>shape!==null).map(shape=>coverageBounds(shape));
  return bounds.length?[Math.min(...bounds.map(b=>b[0])),Math.min(...bounds.map(b=>b[1])),Math.max(...bounds.map(b=>b[2])),Math.max(...bounds.map(b=>b[3]))]:[32,3,49,15];
 },[geometry,planned,current,regularShapes,extras]);
 const map=useRef<MapRef>(null),callouts=useCalloutViewport(map);
 const camera=useRef<CameraRef|null>(null),mapLoaded=useRef(false),mapReady=useRef(false),latestFrame=useRef(frame),fitRequest=useRef(0);
 const pendingFit=useRef<{frame:typeof frame;request:number;attempt:number}|null>(null);
 const routeCoordinates=planned?JSON.stringify(route.map(point=>point.coordinate)):'';
 const previousView=useRef({routeCoordinates,located:!!geometry});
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
   void Promise.resolve(camera.current.fitBounds(target.frame,{padding:{top:130,right:76,bottom:100,left:76},duration:0})).then(()=>{
    if(fitRequest.current===target.request)setError(previous=>previous===cameraFailureMessage?'':previous);
   },failed);
  }catch{failed();}
 },[]);
 const attachCamera=useCallback((instance:CameraRef|null)=>{
  camera.current=instance;
  // Native Camera can replace its imperative handle while the same map stays loaded.
  if(instance)fitPendingFrame();
 },[fitPendingFrame]);
 useEffect(()=>{
  const previous=previousView.current;
  latestFrame.current=frame;
  if(routeCoordinates&&(routeCoordinates!==previous.routeCoordinates||(!previous.located&&geometry)))pendingFit.current={frame,request:++fitRequest.current,attempt:0};
  else if(pendingFit.current)pendingFit.current={...pendingFit.current,frame};
  previousView.current={routeCoordinates,located:previous.located||!!geometry};
  fitPendingFrame();
 },[routeCoordinates,geometry,frame,fitPendingFrame]);
 const color=coverage?.partial?capacityStatusPresentation.PARTIAL.color:capacityStatusPresentation.EMPTY.color;
 const source=locationSourceKind(location?.source),sourceLabel=locationSourceLabel(source);
 // Only the saved obscured center positions this marker; city stops are not GPS fixes.
 return <MapCalloutViewport value={callouts.value}><View style={fill?{flex:1}:{gap:8}}><View onLayout={callouts.onLayout} style={fill?{flex:1,overflow:'hidden'}:{height:280,borderRadius:14,overflow:'hidden'}}>
  <Map ref={map} onRegionDidChange={callouts.onRegionDidChange} style={{flex:1}} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>{mapLoaded.current=true;}} onDidFinishRenderingFrame={()=>{if(mapLoaded.current&&camera.current){mapReady.current=true;fitPendingFrame(true);}}} onDidFailLoadingMap={()=>setError(route.length?'Map tiles could not load. The reported route and update time remain available.':geometry?'Map tiles could not load. The reported area and update time are shown above.':'Map tiles unavailable.')}>
   <Camera ref={attachCamera} initialViewState={{bounds:frame,padding:route.length?{top:130,right:76,bottom:100,left:76}:{top:28,right:28,bottom:28,left:28}}}/>
   {planned&&<GeoJSONSource id="tracking-planned-route" data={planned}><Layer id="tracking-planned-route-line" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':'#155eef','line-width':4,'line-dasharray':[2,1]}}/></GeoJSONSource>}
   {geometry&&<GeoJSONSource id="tracking-area" data={geometry}><Layer id="tracking-area-fill" type="fill" paint={{'fill-color':capacityMapColors.location,'fill-opacity':.1}}/><Layer id="tracking-area-outline" type="line" paint={{'line-color':capacityMapColors.location,'line-width':3,'line-dasharray':[2,2]}}/></GeoJSONSource>}
   {route.map((point,index)=><MarkerCallout key={point.placeRef} id={`tracking-city-${index}`} lngLat={[point.coordinate[0],point.coordinate[1]]} size={[114,42]} shape="rect" faceSize={[114,40]} color="#526276" spread={[0,1]}>
    <View accessible accessibilityLabel={point.label} style={{width:114,height:40,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:5,borderWidth:1,borderColor:'#d7dfeb',borderRadius:6,backgroundColor:'#fff'}}>
     <View style={{width:8,height:8,borderRadius:4,backgroundColor:index===route.length-1?'#8a5d00':'#155eef'}}/><Text numberOfLines={2} style={{flexShrink:1,fontSize:11,fontWeight:'600',color:'#0b1d3a'}}>{point.label}</Text>
    </View>
   </MarkerCallout>)}
   {!truck&&!vehicleConfiguration&&source&&location&&geometry&&<MarkerCallout size={[30,30]} color={capacityMapColors.location} id="tracking-reported-area" lngLat={[location.longitude,location.latitude]}>
    <View accessible accessibilityRole="image" accessibilityLabel={t('Reported vehicle area')+', '+t(sourceLabel)} style={{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:capacityMapColors.location,backgroundColor:'#fff'}}>
     <AppIcon name={source==='EXAMPLE'?'pin':source==='GPS'?'gps':'phone'} size={17} color={locationSourceColor(source)}/>
    </View>
   </MarkerCallout>}
   {(truck||vehicleConfiguration)&&location&&geometry&&<MarkerCallout size={[58,58]} faceSize={[54,54]} color={capacityMapColors.location} id="tracking-reported-truck" lngLat={[location.longitude,location.latitude]} onPress={onTruckPress}><View accessible accessibilityRole={onTruckPress?'button':'image'} accessibilityLabel={`${t(onTruckPress?'Vehicle details':'Vehicle')}${sourceLabel?', '+t(sourceLabel):''}${location.demo?', '+t('Demo location'):''}`} style={{position:'relative',width:58,height:58,alignItems:'center',justifyContent:'center'}}><View style={{width:54,height:54,borderRadius:27,borderWidth:3,borderColor:capacityMapColors.location,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'}}><Image source={{uri:apiOrigin+vehicleConfigurationImage(truck?.configuration||vehicleConfiguration||'')}} resizeMode="contain" style={{width:44,height:40}}/></View>{source&&<View pointerEvents="none" testID="tracking-location-source" style={{position:'absolute',top:0,left:0,width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:locationSourceColor(source),backgroundColor:'#fff',alignItems:'center',justifyContent:'center'}}><AppIcon name={source==='EXAMPLE'?'pin':source==='GPS'?'gps':'phone'} size={13} color={locationSourceColor(source)}/></View>}</View></MarkerCallout>}
   {current&&currentDisplay&&<GeoJSONSource id="saved-capacity" data={currentDisplay}>{current.geometry.type==='Polygon'&&<Layer id="saved-capacity-fill" type="fill" paint={{'fill-color':color,'fill-opacity':.1}}/>}<Layer id="saved-capacity-outline" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':color,'line-width':4,...(current.geometry.type==='LineString'&&regularShapes.some(shape=>shape.geometry.type==='LineString')?{'line-offset':-6}:{})}}/></GeoJSONSource>}
   {extras.map((r,i)=><GeoJSONSource key={'extra-'+i} id={'vehicle-itinerary-'+i} data={r.shape}><Layer id={'vehicle-itinerary-line-'+i} type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':r.style.color,'line-width':r.style.width,'line-dasharray':r.style.dash,'line-offset':i%2?-8:6}}/></GeoJSONSource>)}
   {regularShapes.map((shape,index)=><GeoJSONSource key={index} id={`home-regular-${index}`} data={regularDisplay[index]}><Layer id={`home-regular-line-${index}`} type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityMapColors.preferred,'line-width':3,'line-dasharray':[2,2],...(shape.geometry.type==='LineString'&&current?.geometry.type==='LineString'?{'line-offset':6}:{})}}/></GeoJSONSource>)}
  </Map>
 </View>{!fill&&<>{geometry&&<Copy message="Location is approximate, not exact."/>}{current&&<Copy message="Coverage preview · not driving directions"/>}</>}{fill&&route.length>0?!!error&&<View style={{position:'absolute',left:10,right:10,bottom:88,maxWidth:440,padding:10,borderRadius:10,backgroundColor:'#fff'}}><ErrorText message={error}/></View>:<ErrorText message={error}/>}</View></MapCalloutViewport>;
}
