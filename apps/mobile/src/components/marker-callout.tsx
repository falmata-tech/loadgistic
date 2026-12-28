import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactElement,type RefObject} from 'react';
import {View,type LayoutChangeEvent} from 'react-native';
import {useIsFocused} from 'expo-router';
import Svg,{Polygon} from 'react-native-svg';
import {markerCallout} from '../../../../src/lib/map-marker-callout.js';
import {Marker,type MapRef,type ViewState} from './map-platform';

type Pair=[number,number];
type Viewport={mapRef:RefObject<MapRef|null>;size?:Pair;camera:string;focused:boolean};
const Context=createContext<Viewport|null>(null);
export const MapCalloutViewport=Context.Provider;

export function useCalloutViewport(mapRef:RefObject<MapRef|null>){
 const focused=useIsFocused();
 const [size,setSize]=useState<Pair>(),[camera,setCamera]=useState('');
 const onLayout=useCallback(({nativeEvent:{layout:{width,height}}}:LayoutChangeEvent)=>{
  if(width>0&&height>0)setSize(previous=>previous?.[0]===width&&previous[1]===height?previous:[width,height]);
 },[]);
 const onRegionDidChange=useCallback(({nativeEvent:view}:{nativeEvent:ViewState})=>{
  setCamera([view.center[0],view.center[1],view.zoom,view.pitch,view.bearing].join('|'));
 },[]);
 const value=useMemo(()=>({mapRef,size,camera,focused}),[mapRef,size,camera,focused]);
 return {value,onLayout,onRegionDidChange};
}

type MarkerProps={
 id:string;lngLat:Pair;size:Pair;faceSize?:Pair;shape?:'round'|'rect';cornerRadius?:number;color?:string;
 insets?:{top:number;bottom:number;left:number;right:number};spread?:Pair;offset?:Pair;separated?:boolean;onPress?:()=>void;children:ReactElement;
};
export function MarkerCallout({id,lngLat,size,faceSize=size,shape='round',cornerRadius,insets,color='#456da5',spread,offset,separated,onPress,children}:MarkerProps){
 const viewport=useContext(Context),[longitude,latitude]=lngLat,explicit=Boolean(offset);
 const [projected,setProjected]=useState<{longitude:number;latitude:number;point:Pair}|null>(null);
 useEffect(()=>{
  const map=viewport?.mapRef.current;
  if(explicit||!viewport?.focused||!viewport.camera||!viewport.size||!map)return;
  let active=true;
  void map.project([longitude,latitude]).then(point=>{
   if(active&&viewport.mapRef.current===map)setProjected(previous=>previous&&previous.longitude===longitude&&previous.latitude===latitude
    &&previous.point[0]===point[0]&&previous.point[1]===point[1]?previous:{longitude,latitude,point});
  }).catch(()=>{/* The map can detach while the camera is settling. */});
  return ()=>{active=false;};
 },[viewport,longitude,latitude,explicit]);
 const point=projected?.longitude===longitude&&projected.latitude===latitude?projected.point:undefined;
 // Reserve the visible map area for the vehicle. Keep the absolute position
 // unchanged and move only the face and pointer, including on short screens.
 if(!explicit&&insets&&point&&viewport?.size){
  const [w,h]=viewport.size,[x,y]=point;
  const available:Pair=[w-insets.left-insets.right,h-insets.top-insets.bottom];
  if(x>=0&&x<=w&&y>=0&&y<=h&&available[0]>=size[0]&&available[1]>=size[1]){
   const relative:Pair=[x-insets.left,y-insets.top];
   // Adjacent categories can share an anchor. Flipping both below a
   // toolbar would erase the map's left/right separation. Keep each side
   // when both faces fit horizontally, then clamp only its vertical edge.
   const half=size[0]/2;
   const keepSide=spread&&Math.abs(spread[0])>Math.abs(spread[1])&&
    relative[0]>=size[0]+14&&relative[0]<=available[0]-size[0]-14;
   const proposed=keepSide?[Math.sign(spread[0])*(half+14),0]:
    markerCallout({size,point:relative,viewport:available,spread,offset:undefined}).offset;
   const clamp=(axis:0|1,delta:number)=>{
    const margin=size[axis]/2;
    return Math.min(available[axis]-margin,Math.max(margin,relative[axis]+delta))-relative[axis];
   };
   const fit=([dx,dy]:number[]):Pair=>[clamp(0,dx),clamp(1,dy)];
   offset=fit(proposed);
  }
 }
 const {offset:artOffset,tip}=markerCallout({size,faceSize,shape,cornerRadius,point,viewport:viewport?.size,spread,offset});
 const [width,height]=size;
 const vertices=tip&&!separated?[tip.wingA,tip.end,tip.wingB]:[];
 // MapLibre clips native marker children to their measured bounds. Reserve
 // only the triangle's painted extent and keep the artwork at its chosen offset.
 const left=Math.min(0,...vertices.map(p=>p[0])),top=Math.min(0,...vertices.map(p=>p[1]));
 const boxWidth=Math.max(width,...vertices.map(p=>p[0]))-left,boxHeight=Math.max(height,...vertices.map(p=>p[1]))-top;
 const center:Pair=[artOffset[0]+left+(boxWidth-width)/2,artOffset[1]+top+(boxHeight-height)/2];
 return <Marker id={id} lngLat={lngLat} offset={center} onPress={onPress}>
  <View collapsable={false} style={{width:boxWidth,height:boxHeight}}>
   {tip&&!separated&&<View testID={id+'-tip'} aria-hidden style={{position:'absolute',pointerEvents:'none'}}>
    <Svg aria-hidden width={boxWidth} height={boxHeight}>
    <Polygon points={vertices.map(([x,y])=>(x-left)+','+(y-top)).join(' ')} fill={color}/>
    </Svg>
   </View>}
   <View style={{position:'absolute',left:-left,top:-top,width,height,alignItems:'center',justifyContent:'center'}}>{children}</View>
  </View>
 </Marker>;
}
