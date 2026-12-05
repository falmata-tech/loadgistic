import {capacityStatusPresentation} from './capacity-status-presentation.js';
import {vehicleConfigurationImage} from './vehicle-configurations';
import {directoryFleet,directoryGroupKind,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from './transporter-directory';

// These fixed drawings are used in Leaflet and by react-native-svg. A vehicle
// uses the same configuration photograph as the private capacity map.
export const directoryGarageSvg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40">
 <path d="M4 34V14L24 4l20 10v20Z" fill="#e8edf5" stroke="#233658" stroke-width="2" stroke-linejoin="round"/>
 <path d="m2 14 22-11 22 11" fill="none" stroke="#233658" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M7.5 16h33v17.5h-33Z" fill="#233658"/>
 <path d="M10 18.5h28" stroke="#647b98" stroke-width="1.5" stroke-linecap="round"/>
 <g fill="#fff" stroke-linejoin="round">
  <path d="M10 26.5l1.2-3.6h5.2l1.2 3.6v5.4H10Z"/>
  <path d="M19.3 25.5l1.3-4.2h6.8l1.3 4.2v6.4h-9.4Z"/>
  <path d="M30.4 26.5l1.2-3.6h5.2l1.2 3.6v5.4h-7.6Z"/>
 </g>
 <path d="M11.1 27h5.5l-.7-2.5h-4.1Zm9.4-.6h7l-.8-3.4h-5.4Zm11 .6H37l-.7-2.5h-4.1Z" fill="#647b98"/>
 <path d="M11.8 30h.7m2.7 0h.7m5.5-.2h1m3.2 0h1m5.6.2h.7m2.7 0h.7" stroke="#233658" stroke-width="1.15" stroke-linecap="round"/>
 <path d="M11.4 32v1.7m4.8-1.7v1.7m4.7-1.7v1.7m6.2-1.7v1.7m4.7-1.7v1.7m4.8-1.7v1.7" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;
export const directoryDriverSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.75" fill="white" stroke="#233658" stroke-width="1.6"/><circle cx="14" cy="8.2" r="3.3" fill="#526276"/><path d="M6.3 18.4c.7-4.1 3.4-6.1 7.7-6.1s7 2 7.7 6.1" fill="#d7dfeb" stroke="#233658" stroke-width="1.55" stroke-linecap="round"/><circle cx="14" cy="18.7" r="4.8" fill="#fff" stroke="#233658" stroke-width="1.85"/><path d="m9.6 17.2 4.4 1.9 4.4-1.9m-4.4 1.9v4.2" fill="none" stroke="#233658" stroke-width="1.65" stroke-linecap="round"/></svg>';
export const directoryCabinSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2.5 18V8l3-4h11l5 6v8Z" fill="#fff" stroke="#233658" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.5 10h12" stroke="#647b98" stroke-width="1.2"/><circle cx="10" cy="8" r="2" fill="#233658"/><path d="M6.5 13c0-2 1.6-3.3 3.5-3.3s3.4 1.3 3.5 3.3" fill="#526276"/><circle cx="14.7" cy="13.1" r="3.1" fill="#fff" stroke="#233658" stroke-width="1.2"/><path d="m12 12 2.7 1.5 2.7-1.5m-2.7 1.5v2" fill="none" stroke="#233658" stroke-width="1.1"/><path d="M6 18v2m12-2v2" stroke="#233658" stroke-linecap="round" stroke-width="1.9"/></svg>';

export type DirectoryArtSubject=Pick<DirectoryMarker,'company'|'truck'>;
export function directoryEntryArt(provider:DirectoryProvider,vehicle?:DirectoryTruck):DirectoryArtSubject{
 return {company:!vehicle&&directoryFleet(provider),truck:vehicle};
}
export function directoryMarkerArt(group:DirectoryArtSubject[]){
 const kind=directoryGroupKind(group);
 const vehicleCluster=kind==='truck'&&group.length>1;
 const truck=group.length===1?group[0].truck:undefined;
 return {vehicleCluster,garage:kind==='company',driver:kind==='driver'&&group.length===1,vehicle:Boolean(truck),image:truck?vehicleConfigurationImage(truck.configuration):null};
}
export function directoryClusterStyle(company:boolean,insideFleet=false){
 return company?{fill:capacityStatusPresentation.PARTIAL.color,ring:'#0b1d3a',text:'#fff',round:false,label:'Fleets'}
  :{fill:capacityStatusPresentation.EMPTY.color,ring:capacityStatusPresentation.EMPTY.text,text:'#fff',round:true,label:insideFleet?'Vehicles':'Drivers'};
}
// When a translation cannot fit at a legible size, show a compact role symbol.
// The complete translated role and count stay in the marker's accessible name.
export const directoryClusterRoleSvg={
 Fleets:'<svg viewBox="0 0 24 14"><path d="M2 12V5l10-4 10 4v7M6 12V6h12v6M8 9h8" /></svg>',
 Drivers:'<svg viewBox="0 0 24 14"><circle cx="12" cy="7" r="5.6"/><path d="m7 5 5 3 5-3m-5 3v4"/></svg>',
 Vehicles:'<svg viewBox="0 0 24 14"><path d="M2 3h12v7H2zm12 3h4l3 3v1h-7"/><circle cx="6" cy="11" r="1.5"/><circle cx="17" cy="11" r="1.5"/></svg>',
};
export function directoryMarkerNumber(number?:string){
 return number&&/^[A-Z0-9-]{1,40}$/i.test(number)?number.replace(/^LG-(?:TRK|VEH)-/i,''):'';
}
