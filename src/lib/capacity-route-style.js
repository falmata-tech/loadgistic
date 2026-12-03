import {capacityMapColors,capacityStatusPresentation} from './capacity-status-presentation.js';
// Dash lengths are multiples of the painted line width, as in MapLibre.
const current={color:capacityMapColors.planned,width:6,dash:[],label:'Current route',number:0};
const first={color:capacityStatusPresentation.PARTIAL.color,width:4,dash:[3,1.6],label:'Planned route',number:1};
const second={color:capacityStatusPresentation.EMPTY.text,width:4,dash:[3,1.6,.4,1.6],label:'Planned route',number:2};
const preferred={color:capacityMapColors.selectedPreferred,width:3.5,dash:[.35,2.1],label:'Preferred route',number:0};

export function capacityRouteStyle(kind,index=0){
 if(kind==='leg'){
  if(index===0)return first;
  if(index===1)return second;
  const style=index%2===1?second:first;
  return {...style,number:index+1};
 }
 return kind==='regular'?preferred:current;
}

export function capacityLeafletPaint(kind,index=0,matched=false){
 const style=capacityRouteStyle(kind,index),weight=style.width+(matched?2:0);
 return {color:style.color,weight,dashArray:style.dash.map(d=>d*weight).join(' ')||undefined};
}

// Use the rendered lane. Unequal distances from the ends keep both numbers
// separate when two trips follow the same road in either direction.
export function routeBadgePoint(points,index){
 if(points.length<2)return null;
 const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
 const total=lengths.reduce((a,b)=>a+b,0);
 if(!total)return null;
 // Legacy projections can contain additional trips. Distribute their badges
 // away from the first two while keeping stable positions as reports change.
 const fraction=index===0?.28:index===1?.54:.18+((index*.381966)%1)*.64;
 let remaining=total*fraction;
 for(let i=0;i<lengths.length;i++){
  if(lengths[i]&&remaining<=lengths[i]){
   const t=remaining/lengths[i];
   return [points[i][0]+t*(points[i+1][0]-points[i][0]),points[i][1]+t*(points[i+1][1]-points[i][1])];
  }
  remaining-=lengths[i];
 }
 return null;
}
