import {clusterExpansionOffsets} from '../../../../src/lib/map-cluster-expansion.js';

type Pair=[number,number];
type Rect={left:number;right:number;top:number;bottom:number};

export function clusterOffsets(points:Pair[],viewport:Pair,size:number,controls:Rect[]){
 if(points.some(([x,y])=>!Number.isFinite(x+y)||x<4||y<4||x>viewport[0]-4||y>viewport[1]-4))return null;
 // A short nudge to clear a toolbar should never cover the true location.
 const anchors=points.map(([x,y])=>({left:x-6,right:x+6,top:y-6,bottom:y+6}));
 return clusterExpansionOffsets(points,viewport,size,[...controls,...anchors]) as Pair[]|null;
}
