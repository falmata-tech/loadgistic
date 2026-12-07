import {directoryClusterZoom} from '../../../../src/lib/directory-cluster-zoom.js';
import {directoryCalloutLayout,directoryMarkerDimensions} from '../../../../src/lib/directory-callout-layout.js';
import {clusterExpansionOffsets} from '../../../../src/lib/map-cluster-expansion.js';
import {directoryGroupKind,type DirectoryMarker,type Point} from '../../../../src/lib/transporter-directory.ts';

type Bounds={left:number;top:number;right:number;bottom:number};
type DirectoryPin={members:DirectoryMarker[];points:Point[];offset:Point;ordinal?:number};
type DirectoryPinLayout={slots:DirectoryPin[];overflow:DirectoryMarker[]};
export function nativeDirectoryPinLayout(groups:DirectoryMarker[][],points:Point[],viewport:Point,controls:Bounds[],providerKey?:string,selectedKey?:string,expandedKeys?:string[]):DirectoryPinLayout{
 const allGroups=groups.map((members,index)=>({members,point:points[index]}));
 const layout=(groups:{members:DirectoryMarker[];point:Point}[]):DirectoryPinLayout=>{
  const records=groups.map(({members,point})=>({
   key:members[0].key,kind:directoryGroupKind(members),count:members.length,point,
   priority:members[0].key===providerKey||members.some(member=>member.key===selectedKey),
   size:directoryMarkerDimensions(members.length===1&&Boolean(members[0].truck),members.length===1&&members[0].key===selectedKey).size,
  }));
  const byKey=new Map(groups.map(group=>[group.members[0].key,group]));
  const {pins,unplaced}=directoryCalloutLayout(records,viewport,controls);
  function members(keys:string[]){return keys.flatMap(key=>byKey.get(key)?.members||[]);}
  return {slots:pins.map(pin=>({members:members(pin.keys),points:pin.keys.map(key=>byKey.get(key)!.point),offset:pin.offset as Point})),overflow:members(unplaced)};
 };
 if(expandedKeys&&expandedKeys.length>1){
  const expanded=new Set(expandedKeys);
  const individual=allGroups.flatMap(({members,point})=>members.filter(member=>expanded.has(member.key)).map(member=>({member,point})))
   .sort((a,b)=>a.member.key.localeCompare(b.member.key));
  const remaining=allGroups.flatMap(({members,point})=>{
   const others=members.filter(member=>!expanded.has(member.key));
   return others.length?[{members:others,point}]:[];
  });
  const overview=layout(remaining);
  const otherKind=directoryGroupKind(individual.map(({member})=>member));
  const occupied=overview.slots.map(slot=>{
   const [x,y]=slot.points[0], [dx,dy]=slot.offset;
   const radius=directoryMarkerDimensions(slot.members.length===1&&Boolean(slot.members[0].truck),slot.members.length===1&&slot.members[0].key===selectedKey).size/2;
   return {slot,box:{left:x+dx-radius,right:x+dx+radius,top:y+dy-radius,bottom:y+dy+radius}};
  });
  const size=Math.max(52,...individual.map(({member})=>directoryMarkerDimensions(Boolean(member.truck)).size));
  const keep=occupied.filter(({slot})=>directoryGroupKind(slot.members)!==otherKind||slot.members.some(member=>member.key===providerKey));
  const offsets=clusterExpansionOffsets(individual.map(({point})=>point),viewport,size,[...controls,...keep.map(({box})=>box)]);
  if(offsets&&individual.length===expandedKeys.length){
   const revealed=individual.map(({member,point},index)=>({members:[member],points:[point],offset:offsets[index] as Point,ordinal:index+1}));
   const radius=size/2+4;
   const unblocked=occupied.filter(({box})=>revealed.every(({points:[[x,y]],offset:[dx,dy]})=>
    x+dx+radius<=box.left||x+dx-radius>=box.right||y+dy+radius<=box.top||y+dy-radius>=box.bottom));
   return {slots:[...unblocked.map(({slot})=>slot),...revealed],overflow:overview.overflow};
  }
 }
 return layout(allGroups);
}

type DirectoryCamera={zoom:number;target:number|null;settleBy:number};
export function directoryClusterTap(members:DirectoryMarker[],camera:DirectoryCamera,now:number,maxZoom:number,frame?:{points:Point[];viewport:Point}){
 if(members.length===1)return {kind:'select' as const,member:members[0]};
 if(!members.length||camera.target!==null&&now<camera.settleBy)return {kind:'wait' as const};
 const samePoint=members.every(marker=>marker.point[0]===members[0].point[0]&&marker.point[1]===members[0].point[1]);
 const zoom=samePoint?null:directoryClusterZoom(camera.zoom,maxZoom,frame);
 const [longitude,latitude]=members[0].point;
 // Unwrap around the first public point, so adjacent corridors across ±180° center locally.
 let west=longitude,east=longitude,north=latitude,south=latitude;
 for(const member of members){
  const [lng,lat]=member.point,unwrapped=longitude+((lng-longitude+540)%360)-180;
  west=Math.min(west,unwrapped);east=Math.max(east,unwrapped);north=Math.max(north,lat);south=Math.min(south,lat);
 }
 const center:Point=[((west+east)/2+540)%360-180,(south+north)/2];
 if(zoom===null)return {kind:'choose' as const,keys:members.map(marker=>marker.key),center};
 return {kind:'zoom' as const,zoom,center};
}
