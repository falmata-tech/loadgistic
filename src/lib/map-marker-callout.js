// All distances are screen pixels. Map coordinates are never displaced.
export function markerCallout({size,point,viewport,spread=[0,0]}){
 const [width,height]=size;
 const halfWidth=width/2,halfHeight=height/2;
 // Reserve the common city-label area. A raster tile does not expose its text bounds.
 const side=halfWidth+52,vertical=halfHeight+23;
 const [sx,sy]=spread;
 const above=[sx,Math.min(-vertical,sy-vertical)];
 const below=[sx,Math.max(vertical,sy+vertical)];
 const left=[Math.min(-side,sx-side),sy];
 const right=[Math.max(side,sx+side),sy];
 const horizontal=sx<0?[left,right]:[right,left];
 const poles=sy>0?[below,above]:[above,below];
 const choices=Math.abs(sx)>Math.max(12,Math.abs(sy))?[horizontal[0],...poles,horizontal[1]]:[...poles,...horizontal];
 let offset=choices[0],bestOverflow=Infinity;
 if(point&&viewport){
  for(const direction of choices){
   const candidate=[...direction];
   // Slide along a label's clear edge at a corner. This keeps the complete
   // badge tappable without dragging an off-screen record into view.
   const axis=direction===above||direction===below?0:1;
   const margin=size[axis]/2+5;
   if(point[axis]>=0&&point[axis]<=viewport[axis]&&viewport[axis]>=margin*2){
    const center=Math.max(margin,Math.min(viewport[axis]-margin,point[axis]+candidate[axis]));
    candidate[axis]=center-point[axis];
   }
   const x=point[0]+candidate[0],y=point[1]+candidate[1];
   const overflow=Math.max(0,halfWidth+5-x)+Math.max(0,x+halfWidth+5-viewport[0])
     +Math.max(0,halfHeight+5-y)+Math.max(0,y+halfHeight+5-viewport[1]);
   if(overflow<bestOverflow){offset=candidate;bestOverflow=overflow;}
   if(overflow===0)break;
  }
 }
 const [dx,dy]=offset;
 const ratio=Math.min(dx?halfWidth/Math.abs(dx):Infinity,dy?halfHeight/Math.abs(dy):Infinity);
 return {offset,anchor:[halfWidth-dx,halfHeight-dy],edge:[halfWidth-dx*ratio,halfHeight-dy*ratio]};
}
