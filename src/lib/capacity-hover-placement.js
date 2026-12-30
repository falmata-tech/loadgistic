/** @typedef {{left:number,top:number,right:number,bottom:number}} Box */

/**
 * Keep a measured preview beside its anchor. When a toolbar sits in the
 * way, try sliding along the same edge before covering another control.
 * @param {Box} marker
 * @param {Box} bounds
 * @param {{width:number, height:number}} card
 * @param {Box[]} controls
 * @returns {{direction:'top'|'bottom'|'left'|'right',left:number,top:number}|null}
 */
export function capacityHoverPlacement(marker,bounds,{width,height},controls=[]){
  const gap=8;
  const centerX=(marker.left+marker.right)/2,centerY=(marker.top+marker.bottom)/2;
  const candidates=/** @type {const} */ ([
    {direction:'top',left:centerX-width/2,top:marker.top-gap-height,vertical:true},
    {direction:'bottom',left:centerX-width/2,top:marker.bottom+gap,vertical:true},
    {direction:'right',left:marker.right+gap,top:centerY-height/2,vertical:false},
    {direction:'left',left:marker.left-gap-width,top:centerY-height/2,vertical:false},
  ]);
  let best=null,bestScore=Infinity;
  for(const candidate of candidates){
    const vertical=candidate.vertical;
    const shifts=vertical?[candidate.left]:[candidate.top];
    for(const box of controls){
      if(vertical)shifts.push(box.left-width-gap,box.right+gap);
      else shifts.push(box.top-height-gap,box.bottom+gap);
    }
    for(const shift of shifts){
      const left=Math.max(bounds.left,Math.min(vertical?shift:candidate.left,bounds.right-width));
      const top=Math.max(bounds.top,Math.min(vertical?candidate.top:shift,bounds.bottom-height));
      const dx=Math.abs(left-candidate.left),dy=Math.abs(top-candidate.top);
      const cross=vertical?dx:dy;
      // The pointer must still reach the marker.
      if(shift!==shifts[0]&&cross>(vertical?width:height)/2-10)continue;
      const overlap=box=>Math.max(0,Math.min(left+width,box.right)-Math.max(left,box.left))
        *Math.max(0,Math.min(top+height,box.bottom)-Math.max(top,box.top));
      const score=overlap(marker)*1e6+controls.reduce((sum,box)=>sum+overlap(box),0)*1000
        +(vertical?dy:dx)*100+cross;
      if(score>=bestScore)continue;
      best={direction:candidate.direction,left,top};
      bestScore=score;
      if(!score)return best;
    }
  }
  return best;
}
