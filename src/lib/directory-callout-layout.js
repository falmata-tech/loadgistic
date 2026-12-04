import {markerCalloutOffsets} from './map-marker-callout.js';

export const directoryPinSize=60;
const margin=2;
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function bounds([x,y],radius){
 return {left:x-radius,top:y-radius,right:x+radius,bottom:y+radius};
}

// Place same-coordinate groups first. When several nearby positions cannot fit
// separate tap targets, their members share a local chooser until zoom separates them.
export function directoryCalloutLayout(records,viewport,controls=[]){
 const [width,height]=viewport,radius=directoryPinSize/2;
 if(width<=0||height<=0)return {pins:[],unplaced:[]};
 const visible=records.filter(({point:[x,y]})=>x>=0&&y>=0&&x<=width&&y<=height);
 // Reserve both kinds at a shared public point before parking ordinary nearby
 // pins. At a crowded city one busy fleet cannot displace its independent drivers.
 const locations=new Map();
 for(const record of visible){
  const key=record.point.join(','),entries=locations.get(key)||[];
  entries.push(record);locations.set(key,entries);
 }
 const buckets=[...locations.values()].map(records=>({
  records,shared:records.some(item=>item.kind!==records[0].kind),
  priority:records.some(item=>item.priority),
  count:Math.max(...records.map(item=>item.count)),key:records.map(item=>item.key).sort()[0]
 }));
 const prioritize=(a,b)=>Number(Boolean(b.priority))-Number(Boolean(a.priority));
 const groups=buckets.sort((a,b)=>prioritize(a,b)||Number(b.shared)-Number(a.shared)||b.count-a.count||a.key.localeCompare(b.key))
  .flatMap(bucket=>bucket.records.sort((a,b)=>prioritize(a,b)||b.count-a.count||a.key.localeCompare(b.key)));
 const directions=Object.values(markerCalloutOffsets([directoryPinSize,directoryPinSize]));
 const placed=[],overflow=[],unplaced=[];
 function freeSlot(record,touchRadius){
  const [x,y]=record.point;
  for(const [dx,dy] of directions){
   // Slide only along the edge of the short pin, never farther from its anchor.
   const sx=dx?dx:clamp(clamp(x,touchRadius,width-touchRadius)-x,-radius,radius);
   const sy=dy?dy:clamp(clamp(y,touchRadius,height-touchRadius)-y,-radius,radius);
   const center=[x+sx,y+sy],touch=bounds(center,touchRadius),box=bounds(center,radius+margin);
   if(touch.left<0||touch.right>width||touch.top<0||touch.bottom>height||controls.some(r=>overlaps(r,touch)))continue;
   if(!placed.some(slot=>overlaps(slot.box,box)))return {key:record.key,kind:record.kind,keys:[record.key],point:record.point,offset:[sx,sy],box};
  }
  return null;
 }
 for(const record of groups){
  const slot=freeSlot(record,radius+margin)||(record.priority?freeSlot(record,22):null);
  if(slot)placed.push(slot);else overflow.push(record);
 }
 for(const record of overflow){
  // Near an edge a partially clipped image is still usable when a complete
  // 44px touch target fits. Keep distant blocked cities in the list instead of
  // implying that they belong to an unrelated marker.
  const own=freeSlot(record,22);
  if(own){placed.push(own);continue;}
  let nearest=null,nearestDistance=directoryPinSize*1.5;
  for(const slot of placed){
   if(slot.kind!==record.kind)continue;
   const distance=Math.hypot(slot.point[0]-record.point[0],slot.point[1]-record.point[1]);
   if(distance<=nearestDistance){nearest=slot;nearestDistance=distance;}
  }
  if(nearest)nearest.keys.push(record.key);else unplaced.push(record.key);
 }
 return {pins:placed,unplaced};
}

// The overflow tray overlays the map. Rendering more or fewer buttons must
// never change its viewport and trigger another, conflicting group layout.
export function directoryLayoutWithOverflow(records,viewport,controls=[]){
 const first=directoryCalloutLayout(records,viewport,controls);
 if(!first.unplaced.length)return {...first,tray:null};
 const [width,height]=viewport;
 const tray={left:6,right:Math.min(width-6,298),top:height-66,bottom:height-22};
 const second=directoryCalloutLayout(records,viewport,[...controls,tray]);
 return {...second,tray:second.unplaced.length?tray:null};
}
