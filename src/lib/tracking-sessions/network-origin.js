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
 if(![values.vehicleId,values.route].every(id=>typeof id==='string'&&uuid.test(id)))return {kind:'invalid'};
 const vehicle=profileVehicleNumber(values.vehicle);
 if(vehicle&&values.report===undefined)return {kind:'route',workspace,vehicle,vehicleId:values.vehicleId,route:values.route};
 if(values.vehicle===undefined&&typeof values.report==='string'&&uuid.test(values.report))return {kind:'route',workspace,report:values.report,vehicleId:values.vehicleId,route:values.route};
 return {kind:'invalid'};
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
 if(!vehicle||vehicle.current_signal_geometry_visible===false)return null;
 const points=vehicle.current_route_id===origin.route?vehicle.current_route_points:vehicle.planned_legs?.find(leg=>leg.route_id===origin.route)?.route_points;
 const number=profileVehicleNumber(vehicle.platform_number),stops=Array.isArray(points)?points.map(point=>point?.label):[];
 if(!number||stops.length<2||stops.some(label=>typeof label!=='string'||!label.trim()))return null;
 return {label:number,query:number,stops};
}
