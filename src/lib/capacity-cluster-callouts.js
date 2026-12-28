import {markerCallout} from './map-marker-callout.js';

const radius=41;
const candidates=Array.from({length:16},(_,i)=>[Math.round(radius*Math.cos(i*Math.PI/8)),Math.round(radius*Math.sin(i*Math.PI/8))]);
const candidatesAt=distance=>candidates.map(([x,y])=>[Math.round(x*distance/radius),Math.round(y*distance/radius)]);
const toolbarCandidates=[64,88].flatMap(candidatesAt);

// Test the painted centers, after offsetting to keep the city label visible.
// The geographical anchor and membership stay exactly as returned by the feed.
export function capacityClusterCallouts(records,viewport,controls=[]){
 const [width,height]=viewport;
 const groups=records.map(record=>{
  const width=record.diameter??58;
  const size=[width,width];
  return {...record,half:width/2,offset:markerCallout({size,viewport,point:record.point,spread:record.spread}).offset};
 });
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
   const [x,y]=group.point,half=group.half;
   const onScreen=x>=-half&&y>=-half&&x<=width+half&&y<=height+half;
   function cost([dx,dy]){
    const px=x+dx,py=y+dy;
    // The padded viewport also contains offscreen vehicles. Don't pull a
    // clipped fraction of their marker into the map while separating pins.
    const clip=onScreen
     ?Math.max(0,half-px,px+half-width)+Math.max(0,half-py,py+half-height)
     :Math.max(0,Math.min(px+half,width-px+half,py+half,height-py+half));
    let score=clip*60000;
    for(const control of controls){
     const area=Math.max(0,Math.min(px+half,control.right)-Math.max(px-half,control.left))
       *Math.max(0,Math.min(py+half,control.bottom)-Math.max(py-half,control.top));
     score+=area*100000;
    }
    for(const other of group.near){
     const ax=Math.abs(px-other.point[0]-other.offset[0]),ay=Math.abs(py-other.point[1]-other.offset[1]);
     const labelOverlap=Math.max(0,48-ax)*Math.max(0,18-ay);
     const circleOverlap=Math.max(0,half+other.half+2-Math.hypot(ax,ay));
     score+=labelOverlap*(group.status===other.status?2:8)+circleOverlap;
    }
    return score;
   }
   let best=group.offset,bestCost=cost(best);
   if(!bestCost)continue;
   const nearby=half===29?candidates:candidatesAt(half+12);
   const options=controls.length?[...nearby,...toolbarCandidates]:nearby;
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

// Size against the space left after opening the inspector. A landscape phone
// may be much wider than a portrait phone while showing less of the map.
export function selectedVehicleDiameter([width,height]){
 return width<350||height<270?56:width<=440||height<350?64:width<=670||height<430?72:86;
}

// Match the painted footprint, Leaflet hit area and collision calculations.
export function vehicleMarkerDiameter([width,height],zoom,expanded=false){
 const compact=width<350||height<300;
 if(expanded)return compact?50:width<500?54:64;
 const base=compact?50:width<500||height<420?54:width<760?58:64;
 return Math.min(selectedVehicleDiameter([width,height])-2,base+(zoom<=6?0:zoom<=8?4:12));
}

export function clusterDiameter([width,height]){
 return width<350||height<300?48:width<500||height<420?52:58;
}

function segmentDistance(x,y,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=Math.min(1,Math.max(0,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}

// The pin always points to the same reported coordinate. Try the nearest
// clear side first, then allow a longer offset for constrained viewports.
// An interactive route or toolbar must not disappear behind the vehicle or its X.
export function selectedVehicleCallout(point,viewport,controls,paths,withExit){
 const [x,y]=point,[width,height]=viewport;
 const diameter=selectedVehicleDiameter(viewport),half=diameter/2;
 const spread=width<=670?[x<width/2?32:-32,0]:[0,0];
 const preferred=markerCallout({size:[diameter,diameter],viewport,point,spread}).offset;
 const options=[preferred,...[half+15,half+29,half+53].flatMap(candidatesAt)];
 let best=preferred,bestCost=Infinity;
 for(const offset of options){
  const [dx,dy]=offset;
  if(Math.max(Math.abs(dx),Math.abs(dy))<=half)continue;
  const cx=x+dx,cy=y+dy;
  const boxes=[[cx,cy,half+4]];
  if(withExit)boxes.push([cx+half,cy-half+26,22]);
  let blocked=0,strokes=0;
  for(const [px,py,r] of boxes){
   const left=px-r,right=px+r,top=py-r,bottom=py+r;
   blocked+=Math.max(0,-left,right-width)+Math.max(0,-top,bottom-height);
   for(const box of controls){
    blocked+=Math.max(0,Math.min(right-box.left,box.right-left,bottom-box.top,box.bottom-top));
   }
   for(const path of paths){
    let gap=Infinity;
    for(let i=1;i<path.length;i++)gap=Math.min(gap,segmentDistance(px,py,path[i-1],path[i]));
    strokes+=Math.max(0,r+5-gap);
   }
  }
  // Rank UI occlusion, then obscured route length. Keep
  // nearly equivalent candidates close to the pin to avoid long jumpy offsets.
  const cost=blocked*1e6+strokes*3+Math.hypot(dx,dy);
  if(cost<bestCost){best=offset;bestCost=cost;}
 }
 return best;
}
