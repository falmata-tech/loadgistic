/**
 * @param {number} zoom
 * @param {number} ceiling
 * @param {{points:number[][],viewport:number[],separation?:number}} [frame]
 */
export function clusterZoom(zoom,ceiling,frame){
 if(!Number.isFinite(zoom)||!Number.isFinite(ceiling)||zoom>=ceiling-.01)return null;
 const next=Math.min(zoom+2,ceiling);
 if(!frame||frame.points.length<2)return next;
 const [width,height]=frame.viewport;
 const xs=frame.points.map(([x])=>x),ys=frame.points.map(([,y])=>y);
 const xSpan=Math.max(...xs)-Math.min(...xs),ySpan=Math.max(...ys)-Math.min(...ys);
 const maximumScale=2**(ceiling-zoom);
 if(Math.max(xSpan,ySpan)*maximumScale<(frame.separation??60))return null;
 const scale=2**(next-zoom);
 const fits=xSpan*scale<=Math.max(44,width-100)&&ySpan*scale<=Math.max(44,height-160);
 return fits?next:Math.min(zoom+1,ceiling);
}

const fitsBetween=(box,other)=>box.right<=other.left||box.left>=other.right||box.bottom<=other.top||box.top>=other.bottom;

/**
 * Find complete, non-overlapping tap targets around the unchanged map anchors.
 * Large groups and compact frames keep the full list as the way to choose.
 * @param {number[][]} points
 * @param {number[]} viewport
 * @param {number} markerSize
 * @param {{left:number,right:number,top:number,bottom:number}[]} [obstacles]
 * @returns {number[][]|null}
 */
export function clusterExpansionOffsets(points,viewport,markerSize,obstacles=[]){
 if(points.length<2||points.length>8)return null;
 const [width,height]=viewport;
 const half=markerSize/2+4;
 const separation=half*2+2;
 const ideal=Math.max(half+19,separation/(2*Math.sin(Math.PI/points.length)));
 const nudges=[[0,0],[0,24],[0,-24],[24,0],[-24,0],[0,44],[0,-44],[44,0],[-44,0]];
 for(const radius of [ideal,ideal+18,ideal+36]){
  for(const [shiftX,shiftY] of nudges)for(let rotation=0;rotation<8;rotation++){
   const offsets=[],placed=[...obstacles];
   for(const [index,[x,y]] of points.entries()){
    const angle=2*Math.PI*index/points.length+rotation*Math.PI/8-Math.PI/2;
    const dx=shiftX+Math.round(radius*Math.cos(angle)),dy=shiftY+Math.round(radius*Math.sin(angle));
    const box={left:x+dx-half,right:x+dx+half,top:y+dy-half,bottom:y+dy+half};
    if(box.left<0||box.top<0||box.right>width||box.bottom>height||!placed.every(other=>fitsBetween(box,other)))break;
    offsets.push([dx,dy]);placed.push(box);
   }
   if(offsets.length===points.length)return offsets;
  }
 }
 return null;
}

// The list is an alternative to the expanded markers. Give its button one
// free edge slot rather than reserving space for the former count at centre.
/**
 * @param {number[][]} points
 * @param {number[]} viewport
 * @param {number} markerSize
 * @param {{left:number,right:number,top:number,bottom:number}[]} obstacles
 */
export function expandedClusterLayout(points,viewport,markerSize,obstacles){
 const offsets=clusterExpansionOffsets(points,viewport,markerSize,obstacles);
 if(!offsets)return null;
 const [width,height]=viewport,half=markerSize/2+4;
 const occupied=points.map(([x,y],index)=>{
  const [dx,dy]=offsets[index];
  return {left:x+dx-half,right:x+dx+half,top:y+dy-half,bottom:y+dy+half};
 });
 for(const top of [10,height-54,62,height-106,(height-44)/2]){
  for(const left of [width-54,10]){
   const box={left,top,right:left+44,bottom:top+44};
   if(left<0||top<0||box.right>width||box.bottom>height)continue;
   if(occupied.every(other=>fitsBetween(box,other))&&obstacles.every(other=>fitsBetween(box,other))){
    return {offsets,control:{left,top}};
   }
  }
 }
 return null;
}
