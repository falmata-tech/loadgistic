import type {Delivery,ManifestStop} from './manifests';

export type DraftStop = {job:Delivery;recipient:string};
export const runLimit=12;

export function selectDelivery(stops:DraftStop[],job:Delivery):DraftStop[]{
  const selected=stops.some(item=>item.job.sessionId===job.sessionId);
  if(selected)return stops.filter(item=>item.job.sessionId!==job.sessionId);
  if(stops.length>=runLimit||stops.some(item=>item.job.vehicleId!==job.vehicleId))return stops;
  return [...stops,{job,recipient:''}];
}

export function moveStop<T>(items:T[],from:number,delta:-1|1):T[]{
  const to=from+delta;
  if(!Number.isInteger(from)||from<0||from>=items.length||to<0||to>=items.length)return items;
  const next=items.slice();
  [next[from],next[to]]=[next[to],next[from]];
  return next;
}

export function planLabel(plan:ManifestStop['plan']){
  return plan==='RETURN'?'Return to sender':plan==='RETRY'?'Retry delivery':'Resume delivery';
}

export function canDissolve(stops:ManifestStop[]){
  return stops.every(stop=>stop.status!=='COMPLETED'&&stop.status!=='CANCELLED');
}

export type RunPin={label:string;point:Delivery['point']};
export function deliveryPins(stops:RunPin[]){
  const groups=new Map<string,{indices:number[];position:[number,number]}>();
  stops.forEach(({point},index)=>{
    if(!point)return;
    const key=point.latitude+','+point.longitude;
    if(!groups.has(key))groups.set(key,{indices:[],position:[point.latitude,point.longitude]});
    groups.get(key)!.indices.push(index);
  });
  return [...groups.values()];
}

// Keep each numbered target clear of other targets and the zoom/attribution
// controls. Input points are projected screen pixels, never persisted places.
export function stopOffsets(points:{x:number;y:number}[],width:number,height:number){
  const options:[number,number][]=[[0,-32],[-32,0],[32,0],[0,32],[-23,-23],[23,-23],[-23,23],[23,23]];
  // A compact map may put four delivery gates inside one finger width.
  // Search outward only if the nearest ring would hide another target.
  for(const radius of [48,68,88,112]){
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      options.push([Math.round(radius*Math.cos(angle)),Math.round(radius*Math.sin(angle))]);
    }
  }
  const placed:{x:number;y:number}[]=[];
  return points.map(point=>{
    let best=options[0],minimum=Infinity;
    for(const offset of options){
      const x=point.x+offset[0],y=point.y+offset[1];
      const overflow=Math.max(0,24-x,x+24-width)+Math.max(0,24-y,y+44-height);
      const hitsZoom=x>width-82&&y>height-158;
      const collisions=placed.filter(other=>Math.abs(other.x-x)<45&&Math.abs(other.y-y)<45).length;
      const near=points.filter(other=>other!==point&&Math.hypot(other.x-x,other.y-y)<40).length;
      const penalty=overflow*80+(hitsZoom?1000:0)+collisions*1500+near*10+Math.hypot(...offset);
      if(penalty<minimum){minimum=penalty;best=offset;}
    }
    placed.push({x:point.x+best[0],y:point.y+best[1]});
    return best;
  });
}
