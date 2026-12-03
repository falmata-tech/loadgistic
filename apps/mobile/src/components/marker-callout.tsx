import {createContext,useCallback,useContext,useEffect,useMemo,useState,useSyncExternalStore,type ReactElement,type RefObject} from 'react';
import {View,type LayoutChangeEvent} from 'react-native';
import type {Feature,FeatureCollection,MultiLineString} from 'geojson';
import {markerCallout} from '../../../../src/lib/map-marker-callout.js';
import {GeoJSONSource,Layer,Marker,type MapRef,type ViewState} from './map-platform';

type Pair=[number,number];
const empty:FeatureCollection<MultiLineString>={type:'FeatureCollection',features:[]};
type Leader=Feature<MultiLineString>;
function leaderStore(){
 const features=new Map<string,Leader>(),listeners=new Set<()=>void>();
 let snapshot=empty,queued=false;
 const publish=()=>{
  if(queued)return;
  queued=true;
  queueMicrotask(()=>{queued=false;snapshot={type:'FeatureCollection',features:[...features.values()]};for(const notify of listeners)notify();});
 };
 return {
  set(id:string,leader:Leader){features.set(id,leader);publish();},
  remove(id:string){if(features.delete(id))publish();},
  subscribe(callback:()=>void){listeners.add(callback);return ()=>{listeners.delete(callback);};},
  snapshot:()=>snapshot,
 };
}

type Viewport={mapRef:RefObject<MapRef|null>;size?:Pair;camera:string;leaders:ReturnType<typeof leaderStore>};
const Context=createContext<Viewport|null>(null);
export const MapCalloutViewport=Context.Provider;

export function useCalloutViewport(mapRef:RefObject<MapRef|null>){
 const [size,setSize]=useState<Pair>(),[camera,setCamera]=useState(''),[leaders]=useState(leaderStore);
 const onLayout=useCallback(({nativeEvent:{layout:{width,height}}}:LayoutChangeEvent)=>{
  if(width>0&&height>0)setSize(previous=>previous?.[0]===width&&previous[1]===height?previous:[width,height]);
 },[]);
 const onRegionDidChange=useCallback(({nativeEvent:view}:{nativeEvent:ViewState})=>{
  setCamera([view.center[0],view.center[1],view.zoom,view.pitch,view.bearing].join('|'));
 },[]);
 const value=useMemo(()=>({mapRef,size,camera,leaders}),[mapRef,size,camera,leaders]);
 return {value,onLayout,onRegionDidChange};
}

const noSubscription=()=>()=>{},emptySnapshot=()=>empty;
export function MapCalloutLeaders(){
 const store=useContext(Context)?.leaders;
 const data=useSyncExternalStore(store?.subscribe??noSubscription,store?.snapshot??emptySnapshot,emptySnapshot);
 return <GeoJSONSource id="marker-callout-leaders" data={data}>
  <Layer id="marker-callout-halo" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':'#fff','line-width':3.2}}/>
  <Layer id="marker-callout-line" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':'#203958','line-width':1.3}}/>
 </GeoJSONSource>;
}

export function MarkerCallout({id,lngLat,size,spread,onPress,children}:{id:string;lngLat:Pair;size:Pair;spread?:Pair;onPress?:()=>void;children:ReactElement}){
 const viewport=useContext(Context),store=viewport?.leaders,[longitude,latitude]=lngLat,[width,height]=size;
 const [sx,sy]=spread??[0,0];
 const [placement,setPlacement]=useState<{longitude:number;latitude:number;offset:Pair}|null>(null);
 useEffect(()=>()=>{store?.remove(id);},[store,id,longitude,latitude]);
 useEffect(()=>{
  const map=viewport?.mapRef.current;
  if(!viewport?.size||!map)return;
  let active=true;
  async function project(){
   const position=await map!.project([longitude,latitude]);
   const {offset,edge,anchor}=markerCallout({size:[width,height],point:position,viewport:viewport!.size,spread:[sx,sy]});
   const dx=anchor[0]-edge[0],dy=anchor[1]-edge[1],length=Math.hypot(dx,dy);
   const ux=dx/length,uy=dy/length;
   const [x,y]=position;
   const [start,wingA,wingB]=await Promise.all([
    map!.unproject([x-dx,y-dy]),
    map!.unproject([x-5*ux-2.2*uy,y-5*uy+2.2*ux]),
    map!.unproject([x-5*ux+2.2*uy,y-5*uy-2.2*ux]),
   ]);
   if(!active)return;
   const actual:Pair=[longitude,latitude];
   // Keep the leader off the native marker's rectangular hit target. Its tip
   // and the stored position have identical coordinates through pan and zoom.
   viewport!.leaders.set(id,{type:'Feature',properties:{id},geometry:{type:'MultiLineString',coordinates:[[start,actual],[wingA,actual,wingB]]}});
   setPlacement(previous=>previous&&previous.longitude===longitude&&previous.latitude===latitude&&previous.offset[0]===offset[0]&&previous.offset[1]===offset[1]
    ?previous:{longitude,latitude,offset:[offset[0],offset[1]]});
  }
  void project().catch(()=>{/* A map can detach during an asynchronous projection. */});
  return ()=>{active=false;};
 },[viewport,longitude,latitude,width,height,sx,sy,id]);
 const offset:Pair=placement?.longitude===longitude&&placement.latitude===latitude?placement.offset:[0,0];
 return <Marker id={id} lngLat={lngLat} offset={offset} onPress={onPress}>
  <View collapsable={false} style={{width,height,alignItems:'center',justifyContent:'center'}}>{children}</View>
 </Marker>;
}
