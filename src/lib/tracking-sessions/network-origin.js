import {capacityJourneyTime} from '../capacity-journey.js';
import {profileVehicleNumber} from '../vehicle-number.js';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function networkTrackingOrigin(values){
 if(!['workspace','report','vehicle','vehicleId','route','connection','dispatchGroup','shiftId'].some(key=>values[key]!==undefined))return null;
 const workspace=values.workspace;
 if(!uuid.test(typeof workspace==='string'?workspace:''))return {kind:'invalid'};
 if(values.connection!==undefined){
  if(!uuid.test(typeof values.connection==='string'?values.connection:'')||['report','vehicle','vehicleId','route','dispatchGroup','shiftId'].some(key=>values[key]!==undefined))return {kind:'invalid'};
  return {kind:'partner',workspace,connection:values.connection};
 }
 if(typeof values.vehicleId!=='string'||!uuid.test(values.vehicleId))return {kind:'invalid'};
 if(values.route!==undefined&&(typeof values.route!=='string'||!uuid.test(values.route)))return {kind:'invalid'};
 if(values.dispatchGroup!==undefined&&(typeof values.dispatchGroup!=='string'||!uuid.test(values.dispatchGroup)))return {kind:'invalid'};
 const vehicle=profileVehicleNumber(values.vehicle);
 if(values.shiftId!==undefined){
  if(typeof values.shiftId!=='string'||!uuid.test(values.shiftId)||!vehicle||
    ['report','route','dispatchGroup'].some(key=>values[key]!==undefined))return {kind:'invalid'};
  return {kind:'vehicle',workspace,vehicle,vehicleId:values.vehicleId,shiftId:values.shiftId.toLowerCase()};
 }
 const exactVehicle=vehicle&&values.report===undefined?{vehicle}:
  values.vehicle===undefined&&typeof values.report==='string'&&uuid.test(values.report)?{report:values.report}:null;
 if(!exactVehicle)return {kind:'invalid'};
 const target={workspace,...exactVehicle,vehicleId:values.vehicleId,...values.dispatchGroup?{dispatchGroup:values.dispatchGroup.toLowerCase()}:{}};
 return values.route===undefined?{kind:'vehicle',...target}:{kind:'route',...target,route:values.route};
}
// This controls a route-specific request. A team can still discuss a separate
// job for the vehicle. An unscheduled plan can explicitly invite inquiries.
export function canRequestPlannedTrip(leg,now=Date.now()){
 if(leg?.inquiries!==true)return false;
 if(leg.reserved!=null&&(!Number.isFinite(leg.reserved)||leg.reserved<0||leg.reserved>=100))return false;
 try{
  const arrival=capacityJourneyTime(leg.ends),departure=capacityJourneyTime(leg.starts);
  if(!arrival)return !departure;
  return Date.parse(arrival)>now&&(!departure||departure<arrival);
 }catch{return false;}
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
 if(!vehicle||!number||vehicle.dispatch_unavailable===true)return null;
 // Group and shift IDs identify a selection. Recheck live membership or the
 // exact plan at the destination before suggesting any assignment steps.
 const target={vehicleId:origin.vehicleId,vehicleNumber:number,...origin.dispatchGroup?{dispatchGroup:origin.dispatchGroup}:{},
  ...origin.shiftId?{shiftId:origin.shiftId}:{}};
 if(origin.kind==='vehicle')return {label:number,query:number,stops:[],trip:{...target,extraStops:false}};
 if(vehicle.current_signal_geometry_visible===false)return null;
 const planned=vehicle.planned_legs?.[0];
 const current=vehicle.current_route_id===origin.route;
 const points=current?vehicle.current_route_points:planned?.route_id===origin.route&&canRequestPlannedTrip(planned)?planned.route_points:null;
 const stops=Array.isArray(points)?points.map(point=>point?.label):[];
 if(stops.length<2||stops.some(label=>typeof label!=='string'||!label.trim()))return null;
 const places=points.map(({label,place_ref})=>({label,placeRef:typeof place_ref==='string'&&place_ref.length<=150?place_ref.trim():''}));
 // Show the vehicle timetable as context only. A shipment can occupy
 // part of the trip, and loading can begin before the vehicle departs.
 let timetable;
 try{
  const starts=capacityJourneyTime(current?vehicle.journey_start_at:planned.starts);
  const ends=capacityJourneyTime(current?vehicle.journey_end_at:planned.ends);
  if((starts||ends)&&(!starts||!ends||starts<ends))timetable={current,starts,ends};
 }catch{
  // A malformed optional date cannot supply a pickup or delivery promise.
 }
 return {label:number,query:number,stops,trip:{
  ...target,...timetable?{timetable}:{},pickup:places[0],delivery:places.at(-1),
  passing:places.length===3?places[1]:undefined,extraStops:places.length>3
 }};
}
