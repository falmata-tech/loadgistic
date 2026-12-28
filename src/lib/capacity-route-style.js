import {capacityMapColors,capacityStatusPresentation} from './capacity-status-presentation.js';
// Dash lengths are multiples of the painted line width, as in MapLibre.
const current={color:capacityMapColors.current,width:6,dash:[],label:'Current route'};
const planned={color:capacityMapColors.planned,width:4.5,dash:[4,2.25],label:'Planned route'};
// Ordinals are per geometry, so the first preferred route and first
// preferred area always match their own legend swatches. Keep sibling
// routes distinct in grayscale. Round caps add one line width to each dash.
// Use wider, frequent strokes for preferences, never a string of tiny dots.
const preferred=[
 {color:capacityMapColors.selectedPreferred,dash:[1.8,1.8]},
 {color:capacityStatusPresentation.FULL.color,dash:[2.4,1.6,1.5,2.1]},
 {color:'#0b1d3a',dash:[1.5,1.6,1.5,1.6,2.4,2.1]},
].map(style=>({...style,width:5.5,label:'Preferred route'}));
const areas=[
 {color:'#456da5',dash:[1.5,1.5]},
 {color:capacityStatusPresentation.PARTIAL.color,dash:[2.5,1.7,1.5,1.7]},
 {color:capacityStatusPresentation.OFF_DUTY.color,dash:[2.5,1.7,1.5,1.7,1.5,1.7]},
].map(style=>({...style,width:3.5,label:'Preferred area'}));

export function capacityRouteStyle(kind,index=0){
 if(kind==='leg')return planned;
 if(kind==='regular'||kind==='area'){
  const variants=kind==='area'?areas:preferred;
  return variants[index%variants.length]||variants[0];
 }
 return current;
}

export function capacityLeafletPaint(kind,index=0,matched=false){
 const style=capacityRouteStyle(kind,index),weight=style.width+(matched?2:0);
 return {color:style.color,weight,dashArray:style.dash.map(d=>d*weight).join(' ')||undefined};
}
