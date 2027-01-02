import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {CAPACITY_FILTER_PRESENTATION} from '../../../../src/lib/capacity-filter-presentation.ts';
import {privatePhotoFilterValues} from '../../../../src/lib/business-capacity/photo-filter.js';
import {capacityFilterRecord,capacityFilterValue,capacityProviderHandles,CAPACITY_FILTER_CHOICES,type CapacityFilterKey} from '../../../../src/lib/capacity-filter-values.js';
export {capacityFilterValues,capacityFilterValue} from '../../../../src/lib/capacity-filter-values.js';
export type TruckFilters = {
 dispatchGroup?:string;dispatchGroupName?:string;
 routeScope?:string;geometry?:string;providers?:string;blocked?:string; minAvailablePercent?:string; photoPresent?:string; photoMaxAgeHours?:string;
 status?:string; loadType?:string; vehicleCategory?:string;
 stopOption?:string; freshness?:string; locationSource?:string;
 departAfter?:string; arriveBy?:string;
 directionMode?: ''|'DIRECT'|'EITHER'; ownerDocs?:string; driverDocs?:string; truckDocs?:string;
 truckCityPlaceRef?:string; truckCityLabel?:string; truckLocationRadiusKm?:string;
 currentAreaPlaceRef?:string; currentAreaLabel?:string; currentAreaRadiusKm?:string;
 originPlaceRef?:string; originLabel?:string; originRadiusKm?:string;
 destinationPlaceRef?:string; destinationLabel?:string; destinationRadiusKm?:string;
 nearLat?:string; nearLng?:string; nearRadiusKm?:string; provider?:string; truck?:string; vehicle?:string;
};
const keys=['routeScope','geometry','providers','blocked','status','loadType','vehicleCategory','minAvailablePercent','stopOption','freshness','locationSource','directionMode','departAfter','arriveBy','ownerDocs','driverDocs','truckDocs','truckCityPlaceRef','truckLocationRadiusKm','currentAreaPlaceRef','currentAreaRadiusKm','originPlaceRef','originRadiusKm','destinationPlaceRef','destinationRadiusKm','nearLat','nearLng','nearRadiusKm','provider','truck','vehicle'] as const;
/** Public URLs carry user-entered private filters only. Account blocks and paging are session state. */
export const privateCapacityLinkFields:ReadonlySet<string>=new Set([
 ...keys.filter(key=>!['blocked','loadType','provider','truck','vehicle'].includes(key)),
 'origin','destination','currentArea','truckCity','photoPresent','photoMaxAgeHours','dispatchGroup',
]);
export function discoveryParams(query:string,filters:TruckFilters={},page?:number) {
 const params=new URLSearchParams(); if(query.trim())params.set('q',query.trim());
 for(const key of keys) if(filters[key])params.set(key,key==='providers'?capacityProviderHandles(filters[key]).join(','):key in CAPACITY_FILTER_CHOICES?capacityFilterValue(key as CapacityFilterKey,filters[key]):filters[key]!);
 for(const place of ['origin','destination','currentArea','truckCity'] as const){
  if(!filters[`${place}PlaceRef`]&&filters[`${place}Label`])params.set(place,filters[`${place}Label`]!);
 }
 if(filters.locationSource)params.set('exampleLocations','1');
 if(page)params.set('page',String(page)); return params;
}
/** Account search is independent of the map; opening a result selects its provider. */
export function peopleSearchFilters(filters:TruckFilters):TruckFilters{const {provider:_provider,truck:_truck,vehicle:_vehicle,...truckFilters}=filters;return truckFilters;}
export function profileTruckFilters(filters:TruckFilters,profile:Pick<ProfileResult,'handle'>):TruckFilters{const {vehicle:_vehicle,providers:_providers,dispatchGroup:_group,dispatchGroupName:_groupName,...remaining}=filters;return {...remaining,provider:profile.handle,truck:''};}
export function initialCapacityIdentity(params:Record<string,unknown>):TruckFilters{
 return {provider:typeof params.provider==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/.test(params.provider)?params.provider:'',truck:typeof params.truck==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.truck)?params.truck:''};
}
/** A private map link carries operational filters. Saved lanes store only their reusable geography. */
export function initialPrivateCapacityFilters(raw:Record<string,unknown>,business:boolean):TruckFilters{
 const read=(key:string)=>{
  const value=raw[key];if(value==null||value==='')return '';
  if(typeof value!=='string'||value.length>(key==='providers'?2080:key==='vehicleCategory'?2048:256)||/[\u0000-\u001f\u007f]/.test(value))throw Error('INVALID_CAPACITY_FILTER');
  return value.trim();
 };
 const grouped:Record<string,string>={};
 if(raw.dispatchGroup!==undefined){
  // A saved group is a team-scoped constraint. Never let a malformed group
  // link enter a public map or fall back to a different team's whole fleet.
  if(!business||!read('dispatchGroup')||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(read('workspace'))||
    ['truck','vehicle','provider','partners','from'].some(key=>Boolean(read(key))))throw Error('INVALID_CAPACITY_FILTER');
  grouped.dispatchGroup=read('dispatchGroup');
 }
 for(const key of [...Object.keys(CAPACITY_FILTER_CHOICES),'minAvailablePercent','providers','routeScope','departAfter','arriveBy']){
  if(key==='loadType')continue;
  const value=read(key);if(value)grouped[key]=value;
 }
 if(grouped.routeScope==='PREFERRED')for(const key of ['geometry','origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm','currentArea','currentAreaPlaceRef','currentAreaRadiusKm','directionMode','photoPresent','photoMaxAgeHours','truckCity','truckCityPlaceRef','truckLocationRadiusKm','nearLat','nearLng','nearRadiusKm']){
  const value=read(key);if(value)grouped[key]=value;
 }
 const parsed=capacityFilterRecord(grouped,{business});
 const filters:TruckFilters=Object.fromEntries(Object.entries(parsed).filter(([,value])=>Boolean(value)));
 Object.assign(filters,initialCapacityIdentity(raw));
 const number=read('vehicle');
 if(number){const canonical=profileVehicleNumber(number);if(!canonical)throw Error('INVALID_CAPACITY_FILTER');filters.vehicle=canonical;}
 if((read('truck')&&!filters.truck)||(read('provider')&&!filters.provider))throw Error('INVALID_CAPACITY_FILTER');
 for(const group of CAPACITY_FILTER_PRESENTATION.documents.groups){
  const value=read(group.key);
  if(!value)continue;
  const chosen=value.split(','),choices=new Set<string>(group.options.map(([type])=>type));
  if(chosen.some(type=>!choices.has(type))||new Set(chosen).size!==chosen.length)throw Error('INVALID_CAPACITY_FILTER');
  filters[group.key]=value;
 }
 for(const key of ['origin','destination','currentArea','truckCity'] as const){
  const ref=read(`${key}PlaceRef`),label=read(key);
  const radiusKey=key==='truckCity'?'truckLocationRadiusKm':`${key}RadiusKm` as const;
  const radius=read(radiusKey);
  if(!ref&&!label){if(radius)throw Error('INVALID_CAPACITY_FILTER');continue;}
  if(ref)filters[`${key}PlaceRef`]=ref;
  filters[`${key}Label`]=label||ref;
  if(radius){if(!/^\d{1,3}$/.test(radius)||Number(radius)<5||Number(radius)>300)throw Error('INVALID_CAPACITY_FILTER');filters[radiusKey]=radius;}
 }
 const direction=read('directionMode');
 if(direction){if(direction!=='DIRECT'&&direction!=='EITHER')throw Error('INVALID_CAPACITY_FILTER');filters.directionMode=direction;}
 const lat=read('nearLat'),lng=read('nearLng'),nearRadius=read('nearRadiusKm');
 if(nearRadius&&!lat||lat&&(filters.truckCityPlaceRef||filters.truckCityLabel))throw Error('INVALID_CAPACITY_FILTER');
 if(lat||lng){
  if(!lat||!lng||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lng))||Math.abs(Number(lat))>90||Math.abs(Number(lng))>180)throw Error('INVALID_CAPACITY_FILTER');
  filters.nearLat=lat;filters.nearLng=lng;
  if(nearRadius){if(!['5','10','20','50','100'].includes(nearRadius))throw Error('INVALID_CAPACITY_FILTER');filters.nearRadiusKm=nearRadius;}
 }
 if(business){
  const photo=privatePhotoFilterValues({routeScope:filters.routeScope,photoPresent:read('photoPresent'),photoMaxAgeHours:read('photoMaxAgeHours')});
  if(photo.photoPresent)filters.photoPresent=photo.photoPresent;
  if(photo.photoMaxAgeHours)filters.photoMaxAgeHours=photo.photoMaxAgeHours;
 }
 return filters;
}
export function filterCount(filters:TruckFilters){
 const fields=['dispatchGroup','routeScope','providers','status','loadType','vehicleCategory','minAvailablePercent','photoPresent','stopOption','freshness','locationSource','ownerDocs','driverDocs','truckDocs','departAfter','arriveBy','nearLat','provider'] as const;
 const places=['truckCity','currentArea','origin','destination'] as const;
 return fields.filter(key=>Boolean(filters[key])).length
  +places.filter(place=>Boolean(filters[`${place}PlaceRef`]||filters[`${place}Label`])).length
  +Number(Boolean(filters.vehicle||filters.truck));
}
export function changeSpace(filters:TruckFilters,loadType:TruckFilters['loadType']):TruckFilters {return {...filters,loadType,...(loadType==='FTL'&&filters.status==='PARTIAL'?{status:''}:{})};}
export function changeAvailability(filters:TruckFilters,status:TruckFilters['status']):TruckFilters{return {...filters,status,...(status==='PARTIAL'&&filters.loadType==='FTL'?{loadType:''}:{})};}
export type ProfileResult = {key:string;example?:boolean;kind:'COMPANY'|'OWNER_OPERATOR'|'SELF_MANAGED_DRIVER';title:string;accountName?:string;managerName?:string;description:string;handle:string;city:string;matchingTrucks:number;capacityId:string};
export type DiscoveryResult={items:ProfileResult[];total:number;page:number;hasMore:boolean;configurations:{name:string;image:string}[]};
const kinds=new Set(['COMPANY','OWNER_OPERATOR','SELF_MANAGED_DRIVER']);
export function parseDiscovery(value:unknown):DiscoveryResult {
 if(!value||typeof value!=='object')throw new Error('Invalid search response');
 const result=value as Record<string,unknown>;
 if(!Array.isArray(result.items)||typeof result.hasMore!=='boolean'||!Number.isInteger(result.page)||!Number.isInteger(result.total)||!Array.isArray(result.configurations))throw new Error('Invalid search response');
 const items=result.items.map((raw:unknown)=>{
  if(!raw||typeof raw!=='object')throw new Error('Invalid search result');
  const row=raw as Record<string,unknown>;
  if('example' in row&&typeof row.example!=='boolean')throw new Error('Invalid search result');
  if(!kinds.has(String(row.kind))||!['key','title','description','handle','city','capacityId'].every(key=>typeof row[key]==='string')||!Number.isInteger(row.matchingTrucks)||Number(row.matchingTrucks)<1)throw new Error('Invalid search result');
  return {...(typeof row.example==='boolean'?{example:row.example}:{}),accountName:typeof row.accountName==='string'?row.accountName:String(row.title),managerName:typeof row.managerName==='string'?row.managerName:'',key:row.key,kind:row.kind,title:row.title,description:row.description,handle:row.handle,city:row.city,capacityId:row.capacityId,matchingTrucks:row.matchingTrucks} as ProfileResult;
 });
 const configurations=result.configurations.flatMap((raw:unknown)=>{
  if(!raw||typeof raw!=='object')return[];const row=raw as Record<string,unknown>;
  return typeof row.name==='string'&&typeof row.image==='string'&&/^\/vehicle-configurations\/[a-z0-9-]+\.jpg$/.test(row.image)?[{name:row.name,image:row.image}]:[];
 });
 return {items,total:Number(result.total),page:Number(result.page),hasMore:result.hasMore,configurations};
}
