import {profileVehicleNumber} from '../vehicle-number.js';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function networkTrackingOrigin(values){
 if(!['workspace','report','vehicle','vehicleId','route','connection'].some(key=>values[key]!==undefined))return null;
 const workspace=values.workspace;
 if(!uuid.test(typeof workspace==='string'?workspace:''))return {kind:'invalid'};
 if(values.connection!==undefined){
  if(!uuid.test(typeof values.connection==='string'?values.connection:'')||['report','vehicle','vehicleId','route'].some(key=>values[key]!==undefined))return {kind:'invalid'};
  return {kind:'partner',workspace,connection:values.connection};
 }
 if(typeof values.vehicleId!=='string'||!uuid.test(values.vehicleId))return {kind:'invalid'};
 if(values.route!==undefined&&(typeof values.route!=='string'||!uuid.test(values.route)))return {kind:'invalid'};
 const vehicle=profileVehicleNumber(values.vehicle);
 const exactVehicle=vehicle&&values.report===undefined?{vehicle}:
  values.vehicle===undefined&&typeof values.report==='string'&&uuid.test(values.report)?{report:values.report}:null;
 if(!exactVehicle)return {kind:'invalid'};
 const target={workspace,...exactVehicle,vehicleId:values.vehicleId};
 return values.route===undefined?{kind:'vehicle',...target}:{kind:'route',...target,route:values.route};
}
export function networkTrackingHref(native,fields){
 const origin=networkTrackingOrigin(fields);
 if(!origin||origin.kind==='invalid')return '';
 const {kind:_kind,...ids}=origin;
 return (native?'/business-tracking':'/app/business/tracking')+'?'+new URLSearchParams(ids);
}
export function businessTrackingListQuery(values,workspaceId){
 const query={};
 const origin=networkTrackingOrigin(values);
 if(origin&&origin.kind!=='invalid'&&origin.workspace===workspaceId){
  const {kind:_kind,...ids}=origin;
  Object.assign(query,ids);
 }
 const page=Number(typeof values.page==='string'?values.page:'');
 if(Number.isInteger(page)&&page>1&&page<=10000)query.page=String(page);
 return query;
}
// The link carries identifiers only. Names, vehicle numbers and stops always
// come from the destination workspace's current, authorized projection.
export function resolveNetworkTracking(origin,workspace,payload){
 if(!origin||origin.kind==='invalid'||workspace.id!==origin.workspace||!workspace.permissions.tracking)return null;
 if(origin.kind==='partner'){
  const item=payload?.items?.find(row=>row.id===origin.connection&&row.status==='ACCEPTED');
  if(!item||!['PROVIDER_PROFILE','ORGANIZATION'].includes(item.account?.kind)||!item.account.handle)return null;
  return {label:item.account.name,query:item.account.handle,stops:[]};
 }
 if(!workspace.permissions.capacity)return null;
 const vehicle=payload?.items?.find(row=>row.vehicle_id===origin.vehicleId&&(origin.vehicle?profileVehicleNumber(row.platform_number)===origin.vehicle:row.id===origin.report));
 const number=profileVehicleNumber(vehicle?.platform_number);
 if(!vehicle||!number)return null;
 if(origin.kind==='vehicle')return {label:number,query:number,stops:[],trip:{vehicleId:origin.vehicleId,vehicleNumber:number,extraStops:false}};
 if(vehicle.current_signal_geometry_visible===false)return null;
 const planned=vehicle.planned_legs?.[0];
 const points=vehicle.current_route_id===origin.route?vehicle.current_route_points:planned?.route_id===origin.route?planned?.route_points:null;
 const stops=Array.isArray(points)?points.map(point=>point?.label):[];
 if(stops.length<2||stops.some(label=>typeof label!=='string'||!label.trim()))return null;
 const places=points.map(({label,place_ref})=>({label,placeRef:typeof place_ref==='string'&&place_ref.length<=150?place_ref.trim():''}));
 return {label:number,query:number,stops,trip:{
  vehicleId:origin.vehicleId,vehicleNumber:number,pickup:places[0],delivery:places.at(-1),
  passing:places.length===3?places[1]:undefined,extraStops:places.length>3
 }};
}
