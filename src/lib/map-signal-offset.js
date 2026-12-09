/** @typedef {{x:number,y:number}} PixelPoint */
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const difference=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const dot=(a,b)=>a.x*b.x+a.y*b.y;

/** Pick the one nearest visible line in screen pixels. Equal or practically
 * indistinguishable candidates stay available through their labeled controls.
 * @param {PixelPoint} point
 * @param {{points:PixelPoint[],closed?:boolean}[]} paths
 * @param {number} radius
 */
export function nearestSignalPathIndex(point,paths,radius=22){
  let nearest=-1,first=Infinity,second=Infinity;
  paths.forEach(({points,closed},index)=>{
    if(points.length<2)return;
    let distance=Infinity;
    for(let end=1;end<points.length+(closed?1:0);end++){
      const start=points[end-1],segment=difference(points[end%points.length],start),target=difference(point,start);
      const lengthSquared=dot(segment,segment);
      const along=lengthSquared?Math.max(0,Math.min(1,dot(target,segment)/lengthSquared)):0;
      distance=Math.min(distance,Math.hypot(target.x-segment.x*along,target.y-segment.y*along));
    }
    if(distance<first){second=first;first=distance;nearest=index;}
    else second=Math.min(second,distance);
  });
  return first<=radius&&second-first>0.5?nearest:-1;
}

/** Keep ordinary 6px lanes near their source at world zoom. Bound joins separately.
 * @param {number} zoom
 * @param {number} tileSize Native MapLibre uses 512; Leaflet uses 256.
 */
export function signalLaneZoom(zoom,tileSize=512){
  const minimum=Math.ceil(Math.log2(40075016.6856*6/(1000*tileSize)));
  return Number.isFinite(zoom)?Math.max(minimum,zoom):minimum;
}

/** Projected pixel limit, with 1m rounding headroom under the 1km ground bound. */
export function signalLaneLimit(zoom,tileSize=512){return 999*tileSize*2**zoom/40075016.6856;}

/** Hide a location radius below an 18px diameter without changing its ground size. */
export function locationRadiusMinimumZoom(latitude,radiusKm,tileSize){
  const metresAtEquator=40075016.6856;
  const latitudeScale=Math.cos(Math.min(85,Math.abs(latitude))*Math.PI/180);
  return Math.log2(18*metresAtEquator*latitudeScale/(radiusKm*2000*tileSize));
}

/** Keep paired routes legible on a fitted phone map. Their display-only lanes
 * may move at most 1.8km at low zoom; street zoom and area outlines keep the
 * existing 1km bound. Stored route points and location privacy are unchanged.
 * @param {number} mapZoom
 * @param {number} offset
 * @param {boolean} closed
 * @param {number} tileSize
 */
export function signalLaneDisplay(mapZoom,offset,closed=false,tileSize=512){
  const zoom=signalLaneZoom(mapZoom,tileSize);
  const fittedRoute=!closed&&Number.isFinite(mapZoom)&&mapZoom<zoom;
  return {
    zoom,
    offset:fittedRoute?offset*Math.min(2,2**(zoom-mapZoom)):offset,
    limit:signalLaneLimit(zoom,tileSize)*(fittedRoute?1.8:1)
  };
}

/** Choose a bounded lane against parallel portions of already-rendered signals. */
function clearLane(a,b,normal,preferred,references,minimum,maximum){
  const delta=difference(b,a),length=Math.hypot(delta.x,delta.y);
  const unit={x:delta.x/length,y:delta.y/length};
  const ranges=[];
  for(const path of references)for(let i=1;i<path.length;i++){
    const start=path[i-1],end=path[i],edge=difference(end,start),edgeLength=Math.hypot(edge.x,edge.y);
    if(!edgeLength||Math.abs(dot(unit,edge)/edgeLength)<.98)continue;
    const t0=dot(difference(start,a),unit),t1=dot(difference(end,a),unit);
    const lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(length,Math.max(t0,t1));
    if(hi-lo<Math.min(8,Math.min(length,edgeLength)/4))continue;
    const d0=dot(difference(start,a),normal),d1=dot(difference(end,a),normal);
    const at=t=>d0+(d1-d0)*(t-t0)/(t1-t0);
    const min=Math.min(at(lo),at(hi)),max=Math.max(at(lo),at(hi));
    if(min<=36&&max>=-36)ranges.push({min,max});
  }
  if(!ranges.length)return preferred;
  const clearance=lane=>Math.min(...ranges.map(({min,max})=>lane<min?min-lane:lane>max?lane-max:0));
  if(clearance(preferred)>=12-1e-6)return preferred;
  // Score positions we can actually render. At a fitted zoom two outer lanes
  // can leave the center open even when the full spacing is infeasible.
  const candidates=[...new Set([preferred,-preferred,0,6,-6,12,-12,18,-18,24,-24]
    .map(lane=>Math.max(minimum,Math.min(maximum,lane))))]
    .sort((a,b)=>Math.abs(a)-Math.abs(b)||Math.abs(a-preferred)-Math.abs(b-preferred));
  return candidates.find(lane=>clearance(lane)>=12-1e-6)??candidates.reduce((best,lane)=>clearance(lane)>clearance(best)?lane:best,preferred);
}

/**
 * Display-only projected-pixel lanes. Closed rings default inward/outward;
 * open paths default to a canonical direction. References resolve partially
 * shared legs independently of either path's overall endpoint order.
 * Input coordinates are never mutated or used for matching/persistence.
 * @param {PixelPoint[]} points
 * @param {number} offset
 * @param {boolean} closed
 * @param {PixelPoint[][]} references Already-rendered current signal paths.
 * @param {number} maximum Maximum displacement from each original vertex.
 * @returns {PixelPoint[]}
 */
export function offsetSignalPath(points,offset,closed=false,references=[],maximum=Infinity){
  if(points.length<2||!offset)return points.map(point=>({...point}));
  const repeatedEnd=same(points[0],points.at(-1));
  const ring=closed||repeatedEnd;
  const source=points.filter((point,index)=>!index||!same(point,points[index-1]));
  if(repeatedEnd&&source.length>1)source.pop();
  if(source.length<2)return points.map(point=>({...point}));
  const bound=(point,origin)=>{
    const dx=point.x-origin.x,dy=point.y-origin.y,length=Math.hypot(dx,dy);
    return length>maximum?{x:origin.x+dx*maximum/length,y:origin.y+dy*maximum/length}:point;
  };
  const area=ring?source.reduce((sum,p,i)=>sum+cross(p,source[(i+1)%source.length]),0):0;
  const perimeter=ring?source.reduce((sum,p,i)=>{const q=source[(i+1)%source.length];return sum+Math.hypot(p.x-q.x,p.y-q.y);},0):0;
  // Reduce the inward lane for tiny areas instead of inverting their boundary.
  const minimum=ring?-Math.min(maximum,Math.abs(area)/(4*perimeter||1)):-maximum;
  const preferred=Math.max(minimum,Math.min(maximum,offset));
  const first=source[0],last=source.at(-1);
  const direction=ring?(area>=0?-1:1):(first.x<last.x||(first.x===last.x&&first.y<=last.y)?1:-1);
  const segments=source.slice(0,ring?source.length:-1).map((a,index)=>{
    const b=source[(index+1)%source.length],delta=difference(b,a),length=Math.hypot(delta.x,delta.y);
    const unit={x:delta.x/length,y:delta.y/length};
    const normal={x:-unit.y*direction,y:unit.x*direction};
    const lane=references.length?clearLane(a,b,normal,preferred,references,minimum,maximum):preferred;
    const shift=p=>({x:p.x+normal.x*lane,y:p.y+normal.y*lane});
    return{start:shift(a),end:shift(b),unit,lane};
  });
  const join=(index)=>{
    const before=segments[(index-1+segments.length)%segments.length],after=segments[index%segments.length];
    if(same(before.end,after.start))return[bound(before.end,source[index])];
    const denominator=cross(before.unit,after.unit);
    if(Math.abs(denominator)>1e-6){
      const t=cross(difference(after.start,before.end),after.unit)/denominator;
      const point={x:before.end.x+t*before.unit.x,y:before.end.y+t*before.unit.y};
      const maxCorner=Math.max(Math.abs(before.lane),Math.abs(after.lane))*2;
      if(Math.hypot(point.x-source[index].x,point.y-source[index].y)<=maxCorner+1e-6)return[bound(point,source[index])];
    }
    // Preserve both segment lanes at sharp/reversing turns rather than moving
    // a shared segment's endpoint back toward the other signal.
    return[bound(before.end,source[index]),bound(after.start,source[index])];
  };
  const shifted=ring?source.flatMap((_,index)=>join(index)):[segments[0].start,...source.slice(1,-1).flatMap((_,index)=>join(index+1)),segments.at(-1).end];
  return repeatedEnd?[...shifted,{...shifted[0]}]:shifted;
}
