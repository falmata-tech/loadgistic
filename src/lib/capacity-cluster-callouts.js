import {markerCallout} from './map-marker-callout.js';

const size=[58,58],radius=41;
const candidates=Array.from({length:16},(_,i)=>[Math.round(radius*Math.cos(i*Math.PI/8)),Math.round(radius*Math.sin(i*Math.PI/8))]);
const toolbarCandidates=[64,88].flatMap(distance=>candidates.map(([x,y])=>[Math.round(x*distance/radius),Math.round(y*distance/radius)]));

// Test the painted centers, after offsetting to keep the city label visible.
// The geographical anchor and membership stay exactly as returned by the feed.
export function capacityClusterCallouts(records,viewport,controls=[]){
 const [width,height]=viewport;
 const options=controls.length?[...candidates,...toolbarCandidates]:candidates;
 const groups=records.map(record=>({...record,offset:markerCallout({size,viewport,point:record.point,spread:record.spread}).offset}));
 const cells=new Map();
 for(const group of groups){
  const key=group.point.map(value=>Math.floor(value/160)).join(',');
  const bucket=cells.get(key)||[];
  bucket.push(group);cells.set(key,bucket);
 }
 for(const group of groups){
  const [cx,cy]=group.point.map(value=>Math.floor(value/160));
  group.near=[];
  for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){
   for(const other of cells.get([x,y].join(','))||[])if(other!==group)group.near.push(other);
  }
 }
 for(let pass=0;pass<3;pass++){
  let changed=false;
  for(const group of groups){
   const [x,y]=group.point,onScreen=x>=0&&y>=0&&x<=width&&y<=height;
   function cost([dx,dy]){
    const px=x+dx,py=y+dy;
    const clip=onScreen?Math.max(0,29-px,px+29-width)+Math.max(0,29-py,py+29-height):0;
    let score=clip*60000;
    for(const control of controls){
     const area=Math.max(0,Math.min(px+29,control.right)-Math.max(px-29,control.left))
       *Math.max(0,Math.min(py+29,control.bottom)-Math.max(py-29,control.top));
     score+=area*100000;
    }
    for(const other of group.near){
     const ax=Math.abs(px-other.point[0]-other.offset[0]),ay=Math.abs(py-other.point[1]-other.offset[1]);
     const labelOverlap=Math.max(0,48-ax)*Math.max(0,18-ay);
     const circleOverlap=Math.max(0,60-Math.hypot(ax,ay));
     score+=labelOverlap*(group.status===other.status?2:8)+circleOverlap;
    }
    return score;
   }
   let best=group.offset,bestCost=cost(best);
   if(!bestCost)continue;
   for(const candidate of options){
    const score=cost(candidate);
    if(score<bestCost){best=candidate;bestCost=score;if(!score)break;}
   }
   if(best!==group.offset){group.offset=best;changed=true;}
  }
  if(!changed)break;
 }
 return new Map(groups.map(group=>[group.key,group.offset]));
}
