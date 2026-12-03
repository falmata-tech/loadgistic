import {directoryCalloutLayout} from '../../../../src/lib/directory-callout-layout.js';
import {directoryGroupKind,type DirectoryMarker,type Point} from '../../../../src/lib/transporter-directory.ts';

type Bounds={left:number;top:number;right:number;bottom:number};
export function nativeDirectoryPinLayout(groups:DirectoryMarker[][],points:Point[],viewport:Point,controls:Bounds[]){
 const records=groups.map((members,index)=>({
  key:members[0].key,kind:directoryGroupKind(members),count:members.length,point:points[index],
 }));
 const byKey=new Map(groups.map(members=>[members[0].key,members]));
 const {pins,unplaced}=directoryCalloutLayout(records,viewport,controls);
 function members(keys:string[]){return keys.flatMap(key=>byKey.get(key)||[]);}
 return {slots:pins.map(pin=>({members:members(pin.keys),offset:pin.offset as Point})),overflow:members(unplaced)};
}
