import {directoryClusterZoom} from '../../../../src/lib/directory-cluster-zoom.js';
import {directoryCalloutLayout,directoryMarkerDimensions} from '../../../../src/lib/directory-callout-layout.js';
import {directoryGroupKind,type DirectoryMarker,type Point} from '../../../../src/lib/transporter-directory.ts';

type Bounds={left:number;top:number;right:number;bottom:number};
export function nativeDirectoryPinLayout(groups:DirectoryMarker[][],points:Point[],viewport:Point,controls:Bounds[],providerKey?:string,selectedKey?:string){
 const records=groups.map((members,index)=>({
  key:members[0].key,kind:directoryGroupKind(members),count:members.length,point:points[index],
  priority:members[0].key===providerKey||members.some(member=>member.key===selectedKey),
  size:directoryMarkerDimensions(members.length===1&&Boolean(members[0].truck),members.length===1&&members[0].key===selectedKey).size,
 }));
 const byKey=new Map(groups.map((members,index)=>[members[0].key,{members,point:points[index]}]));
 const {pins,unplaced}=directoryCalloutLayout(records,viewport,controls);
 function members(keys:string[]){return keys.flatMap(key=>byKey.get(key)?.members||[]);}
 return {slots:pins.map(pin=>({members:members(pin.keys),points:pin.keys.map(key=>byKey.get(key)!.point),offset:pin.offset as Point})),overflow:members(unplaced)};
}

type DirectoryCamera={zoom:number;target:number|null;settleBy:number};
export function directoryClusterTap(members:DirectoryMarker[],camera:DirectoryCamera,now:number,maxZoom:number,frame?:{points:Point[];viewport:Point}){
 if(members.length===1)return {kind:'select' as const,member:members[0]};
 if(!members.length||camera.target!==null&&now<camera.settleBy)return {kind:'wait' as const};
 const zoom=directoryClusterZoom(camera.zoom,maxZoom,frame);
 if(zoom===null)return {kind:'choose' as const,keys:members.map(marker=>marker.key)};
 const [longitude,latitude]=members[0].point;
 // Unwrap around the first public point, so adjacent corridors across ±180° center locally.
 let west=longitude,east=longitude,north=latitude,south=latitude;
 for(const member of members){
  const [lng,lat]=member.point,unwrapped=longitude+((lng-longitude+540)%360)-180;
  west=Math.min(west,unwrapped);east=Math.max(east,unwrapped);north=Math.max(north,lat);south=Math.min(south,lat);
 }
 const center:Point=[((west+east)/2+540)%360-180,(south+north)/2];
 return {kind:'zoom' as const,zoom,center};
}
