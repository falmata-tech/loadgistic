// Measurements are in screen pixels. The map always retains the original coordinate.
export function markerCalloutOffsets([width,height]){
 const vertical=height/2+12,horizontal=width/2+14;
 return {above:[0,-vertical],below:[0,vertical],left:[-horizontal,0],right:[horizontal,0]};
}

function fitOffset({size,point,viewport,spread}){
 const {above,below,left,right}=markerCalloutOffsets(size);
 const [sx,sy]=spread;
 const horizontal=sx<0?[left,right]:[right,left];
 const vertical=sy>0?[below,above]:[above,below];
 const choices=Math.abs(sx)>Math.max(2,Math.abs(sy))?[horizontal[0],...vertical,horizontal[1]]:[...vertical,...horizontal];
 if(!point||!viewport)return choices[0];
 let best=choices[0],bestOverflow=Infinity;
 for(const direction of choices){
  const candidate=[...direction],axis=direction===above||direction===below?0:1;
  const margin=size[axis]/2+4;
  if(point[axis]>=0&&point[axis]<=viewport[axis]&&viewport[axis]>=margin*2){
   candidate[axis]=Math.max(margin,Math.min(viewport[axis]-margin,point[axis]))-point[axis];
  }
  const x=point[0]+candidate[0],y=point[1]+candidate[1];
  const overflow=Math.max(0,size[0]/2+4-x)+Math.max(0,x+size[0]/2+4-viewport[0])
   +Math.max(0,size[1]/2+4-y)+Math.max(0,y+size[1]/2+4-viewport[1]);
  if(overflow<bestOverflow){best=candidate;bestOverflow=overflow;}
  if(overflow===0)break;
 }
 return best;
}

export function markerCallout({size,point,viewport,spread=[0,0],offset,faceSize=size,shape='round',cornerRadius=0}){
 const displacement=offset??fitOffset({size,point,viewport,spread});
 const [dx,dy]=displacement,[width,height]=size;
 const [cx,cy]=[width/2,height/2],rx=faceSize[0]/2,ry=faceSize[1]/2;
 const distance=Math.hypot(dx,dy);
 const ux=distance?-dx/distance:0,uy=distance?-dy/distance:1;
 let rim=1/Math.hypot(ux/rx,uy/ry);
 if(shape==='rect'){
  const x=Math.abs(ux),y=Math.abs(uy);
  rim=1/Math.max(x/rx,y/ry);
  const radius=Math.min(Math.max(0,cornerRadius),rx,ry);
  const cornerX=rx-radius,cornerY=ry-radius;
  if(radius&&x*rim>cornerX&&y*rim>cornerY){
   // Intersect the outward ray with the circular corner of the painted face.
   const along=x*cornerX+y*cornerY,across=x*cornerY-y*cornerX;
   rim=along+Math.sqrt(Math.max(0,radius*radius-across*across));
  }
 }
 const halfBase=Math.min(11,rx*.32,ry*.32);
 // Sink the base into the painted face to keep one silhouette even on a diagonal.
 const overlap=Math.min(4,halfBase*.45);
 const base=[cx+ux*(rim-overlap),cy+uy*(rim-overlap)];
 const depth=Math.min(11,Math.min(rx,ry)*.42,Math.max(0,distance-rim));
 const end=[cx+ux*(rim+depth),cy+uy*(rim+depth)];
 const wingA=[base[0]-uy*halfBase,base[1]+ux*halfBase],wingB=[base[0]+uy*halfBase,base[1]-ux*halfBase];
 return {offset:displacement,anchor:[cx-dx,cy-dy],tip:{base,end,wingA,wingB}};
}
