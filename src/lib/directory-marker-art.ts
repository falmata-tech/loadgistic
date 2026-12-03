import {vehicleConfigurationImage} from './vehicle-configurations';
import {directoryFleet,directoryGroupKind,directorySelectedTruck,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from './transporter-directory';

// These fixed drawings are used in Leaflet and by react-native-svg. A vehicle
// uses the same configuration photograph as the private capacity map.
export const directoryGarageSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40"><g stroke="#163959" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="M3 13 24 3l21 10v23H3Z" fill="#e3edf8"/><path d="m2 13 22-11 22 11" fill="none"/><path d="M8 16h32v19H8Z" fill="#5c7d9d"/><path d="M9 17h30m-30 3h30" stroke="#cfe2f4"/><path d="M6 32h16v3H6zm20 0h16v3H26Z" fill="#fff"/><path d="M8 23h10l3 6v4H7v-5zm20 0h10l3 6v4H27v-5z" fill="#fcfdff"/><path d="M10 24h7l2 4H9Zm20 0h7l2 4h-10Z" fill="#8bbce3" stroke-width="1.15"/><path d="M9 34v2m10-2v2m10-2v2m10-2v2" stroke-width="3"/><path d="M9 30h2m6 0h2m10 0h2m6 0h2" stroke="#315d82" stroke-width="1.35"/></g></svg>';
export const directoryDriverSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.75" fill="white" stroke="#1a4c7c" stroke-width="1.6"/><circle cx="14" cy="8.2" r="3.3" fill="#31577a"/><path d="M6.3 18.4c.7-4.1 3.4-6.1 7.7-6.1s7 2 7.7 6.1" fill="#b8d5f0" stroke="#244d72" stroke-width="1.55" stroke-linecap="round"/><circle cx="14" cy="18.7" r="4.8" fill="#fff" stroke="#163959" stroke-width="1.85"/><path d="m9.6 17.2 4.4 1.9 4.4-1.9m-4.4 1.9v4.2" fill="none" stroke="#163959" stroke-width="1.65" stroke-linecap="round"/></svg>';

export type DirectoryArtSubject=Pick<DirectoryMarker,'company'|'truck'>;
export function directoryEntryArt(provider:DirectoryProvider,vehicle?:DirectoryTruck):DirectoryArtSubject{
 return {company:!vehicle&&directoryFleet(provider),truck:vehicle||directorySelectedTruck(provider,'')};
}
export function directoryMarkerArt(group:DirectoryArtSubject[]){
 const kind=directoryGroupKind(group);
 const truck=group.find(marker=>marker.truck)?.truck;
 return {garage:kind!=='truck',driver:kind!=='company',image:kind==='truck'&&truck?vehicleConfigurationImage(truck.configuration):null};
}
export function directoryMarkerNumber(number?:string){
 return number&&/^[A-Z0-9-]{1,40}$/i.test(number)?number.replace(/^LG-TRK-/i,''):'';
}
