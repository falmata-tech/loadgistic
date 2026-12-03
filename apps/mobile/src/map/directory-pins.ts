import {directoryClusterZoom} from '../../../../src/lib/directory-cluster-zoom.js';
import {directoryLayoutWithOverflow} from '../../../../src/lib/directory-callout-layout.js';
import {directoryGroupKind,type DirectoryMarker,type Point} from '../../../../src/lib/transporter-directory.ts';

type Bounds={left:number;top:number;right:number;bottom:number};
export function nativeDirectoryPinLayout(groups:DirectoryMarker[][],points:Point[],viewport:Point,controls:Bounds[]){
 const records=groups.map((members,index)=>({
  key:members[0].key,kind:directoryGroupKind(members),count:members.length,point:points[index],
 }));
 const byKey=new Map(groups.map(members=>[members[0].key,members]));
 const {pins,unplaced,tray}=directoryLayoutWithOverflow(records,viewport,controls);
 function members(keys:string[]){return keys.flatMap(key=>byKey.get(key)||[]);}
 return {tray,slots:pins.map(pin=>({members:members(pin.keys),offset:pin.offset as Point})),overflow:members(unplaced)};
}

type DirectoryCamera={zoom:number;target:number|null;settleBy:number};
export function directoryClusterTap(members:DirectoryMarker[],camera:DirectoryCamera,now:number,maxZoom:number){
 if(members.length===1)return {kind:'select' as const,member:members[0]};
 if(!members.length||camera.target!==null&&now<camera.settleBy)return {kind:'wait' as const};
 const zoom=directoryClusterZoom(camera.zoom,maxZoom);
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
