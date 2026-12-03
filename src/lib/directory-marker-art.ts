import {capacityStatusPresentation} from './capacity-status-presentation.js';
import {vehicleConfigurationImage} from './vehicle-configurations';
import {directoryFleet,directoryGroupKind,directorySelectedTruck,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from './transporter-directory';

// These fixed drawings are used in Leaflet and by react-native-svg. A vehicle
// uses the same configuration photograph as the private capacity map.
export const directoryGarageSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40"><g stroke="#233658" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="M3 13 24 3l21 10v23H3Z" fill="#e8edf5"/><path d="m2 13 22-11 22 11" fill="none"/><path d="M8 16h32v19H8Z" fill="#647b98"/><path d="M9 17h30m-30 3h30" stroke="#d7dfeb"/><path d="M6 32h16v3H6zm20 0h16v3H26Z" fill="#fff"/><path d="M8 23h10l3 6v4H7v-5zm20 0h10l3 6v4H27v-5z" fill="#ffffff"/><path d="M10 24h7l2 4H9Zm20 0h7l2 4h-10Z" fill="#6c809d" stroke-width="1.15"/><path d="M9 34v2m10-2v2m10-2v2m10-2v2" stroke-width="3"/><path d="M9 30h2m6 0h2m10 0h2m6 0h2" stroke="#526276" stroke-width="1.35"/></g></svg>';
export const directoryDriverSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.75" fill="white" stroke="#233658" stroke-width="1.6"/><circle cx="14" cy="8.2" r="3.3" fill="#526276"/><path d="M6.3 18.4c.7-4.1 3.4-6.1 7.7-6.1s7 2 7.7 6.1" fill="#d7dfeb" stroke="#233658" stroke-width="1.55" stroke-linecap="round"/><circle cx="14" cy="18.7" r="4.8" fill="#fff" stroke="#233658" stroke-width="1.85"/><path d="m9.6 17.2 4.4 1.9 4.4-1.9m-4.4 1.9v4.2" fill="none" stroke="#233658" stroke-width="1.65" stroke-linecap="round"/></svg>';

export type DirectoryArtSubject=Pick<DirectoryMarker,'company'|'truck'>;
export function directoryEntryArt(provider:DirectoryProvider,vehicle?:DirectoryTruck):DirectoryArtSubject{
 return {company:!vehicle&&directoryFleet(provider),truck:vehicle||directorySelectedTruck(provider,'')};
}
export function directoryMarkerArt(group:DirectoryArtSubject[]){
 const kind=directoryGroupKind(group);
 const vehicleCluster=kind==='truck'&&group.length>1;
 const truck=group.length===1?group[0].truck:undefined;
 return {vehicleCluster,garage:kind==='company',driver:kind==='truck'&&!vehicleCluster,image:kind==='truck'&&truck?vehicleConfigurationImage(truck.configuration):null};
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
