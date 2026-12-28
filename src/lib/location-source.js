import {capacityMapColors,capacityStatusPresentation} from './capacity-status-presentation.js';

/** Attribution of the published position, never the requested future source. */
export function locationSourceKind(value){
  if(value==='EXAMPLE')return 'EXAMPLE';
  if(value==='TELEMATICS'||value==='GPS')return 'GPS';
  if(value==='DEVICE_OBSCURED'||value==='MOBILE')return 'MOBILE';
  return null;
}
export function locationSourceLabel(value){
  return {GPS:'GPS device',MOBILE:'Driver’s phone',EXAMPLE:'Example location'}[locationSourceKind(value)]||'';
}
export function locationSourceColor(value){
  return locationSourceKind(value)?capacityMapColors.location:capacityStatusPresentation.OFF_DUTY.text;
}
// Only static paths are emitted. No submitted field enters this markup.
export function locationSourceSvg(value){
  const kind=locationSourceKind(value);
  if(!kind)return '';
  const paths={
    EXAMPLE:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    GPS:'<path d="m5 3 4 4-3 3-4-4zM15 14l4 4-3 3-4-4zM8 9l7 7M13 4a7 7 0 0 1 7 7M13 8a3 3 0 0 1 3 3"/>',
    MOBILE:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>'
  };
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`;
}

// Capacity badges identify the published fix. A planned corridor midpoint,
// selected device setting or unattributed synthetic position has no device badge.
/** @param {{source?:unknown,exampleSource?:unknown,visible?:boolean,latitude?:unknown,longitude?:unknown,simulated?:boolean}} position */
export function capacityPositionSource({source,exampleSource,visible,latitude,longitude}){
 const coordinate=(value,bound)=>{
  if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return false;
  const number=Number(value);return Number.isFinite(number)&&Math.abs(number)<=bound;
 };
 if(visible===false||!coordinate(latitude,90)||!coordinate(longitude,180))return null;
 if(source==='EXAMPLE')return exampleSource==='GPS'||exampleSource==='MOBILE'?exampleSource:null;
 const kind=locationSourceKind(source);
 return kind==='GPS'||kind==='MOBILE'?kind:null;
}
export function capacityPositionSourceLabel(position){
 const kind=capacityPositionSource(position);
 if(!kind)return '';
 if(position.source==='EXAMPLE'||position.simulated)return kind==='GPS'?'Simulated GPS device':'Simulated driver phone';
 return locationSourceLabel(kind);
}
export function capacityReportPosition(item){
 return {source:item.location_source,exampleSource:item.example_location_source,visible:item.current_signal_geometry_visible,
  latitude:item.location_lat,longitude:item.location_lng,simulated:item.location_is_demo===true};
}
