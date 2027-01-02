import {z} from 'zod';
import {DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals} from './capacity-operations.js';
import {localOffer} from './local-availability.js';
import {capacityLocationSource,selectedCapacityFix} from './capacity-location-selection.js';
import {isValidCoordinate} from './location-privacy.js';
import {locationSourceKind} from './location-source.js';
import {profileVehicleNumber} from './vehicle-number.js';

const text=value=>typeof value==='string'?value:'';
const list=value=>Array.isArray(value)?value:[];
const date=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?value:null;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const points=value=>list(value).flatMap(value=>{
 const p=object(value),lat=Number(p.lat),lng=Number(p.lng);
 return p.lat!=null&&p.lng!=null&&p.lat!==''&&p.lng!==''&&isValidCoordinate(lat,lng)&&text(p.place_ref)&&text(p.label)
  ?[{place_ref:p.place_ref,label:p.label,lat,lng}]:[];
}).slice(0,5);
function location(value,published=false){
 const row=object(value),lat=published?row.location_lat:row.lat,lng=published?row.location_lng:row.lng;
 const radius=Number(published?row.location_precision_km:row.radius),updatedAt=date(published?row.location_updated_at:row.updatedAt);
 if(lat==null||lng==null||lat===''||lng===''||!isValidCoordinate(Number(lat),Number(lng))||![1,3,5,10,20,40].includes(radius)||!updatedAt)return null;
 return {coordinate:[Number(lng),Number(lat)],area:text(published?row.location_area:row.area),radiusKm:radius,updatedAt};
}
function plannedRoutes(value){
  const leg=object(list(value)[0]),route=points(leg.route_points);
  if(route.length<2)return [];
  const percent=leg.reserved;
  return [{...(text(leg.route_id)?{route_id:leg.route_id}:{}),route_points:route,
   starts:date(leg.starts),ends:date(leg.ends),inquiries:leg.inquiries===true,
   reserved:typeof percent==='number'&&Number.isFinite(percent)&&percent>=0&&percent<=100?percent:null,
   space_updated_at:date(leg.space_updated_at)}];
}

const key=z.string().refine(value=>Boolean(value.trim()));
const timestamp=z.string().refine(value=>Number.isFinite(Date.parse(value)));
const longitude=z.number().min(-180).max(180),latitude=z.number().min(-90).max(90);
const place=z.object({place_ref:key,label:key,lng:longitude,lat:latitude});
const stops=z.array(place).max(5),journeyTimes={starts:timestamp.nullable(),ends:timestamp.nullable()};
const percentage=z.number().min(0).max(100).nullable();
const coverage=z.array(z.object({id:key,geometry:z.enum(['ROUTE','RADIUS']),route_points:stops,area_boundary:stops}));
const fleetMapRows=z.array(z.object({
 id:key,label:z.string(),number:z.string(),plate:z.string().optional(),configuration:z.string(),publicationState:z.string(),externallyShareable:z.boolean().optional(),
 driver:z.object({id:key,name:z.string(),phone:z.string().nullable()}).nullable(),
 locationSource:z.enum(['GPS','MOBILE']).nullable().optional(),
 canStartTracking:z.boolean(),reportedSpace:z.boolean().optional(),
 location:z.object({coordinate:z.tuple([longitude,latitude]),area:z.string(),radiusKm:z.number().positive(),updatedAt:timestamp,source:z.enum(['GPS','MOBILE']).nullable(),simulated:z.boolean()}).nullable(),
 capacity:z.object({
  id:z.string(),status:z.enum(['EMPTY','PARTIAL','FULL','OFF_DUTY']),availablePercent:percentage,availablePercentReportedAt:timestamp.nullable(),updatedAt:timestamp.nullable(),
  acceptsMultiPick:z.boolean(),acceptsMultiDrop:z.boolean(),acceptsFullLoad:z.boolean(),acceptsPartialLoad:z.boolean(),
  pickupSlots:z.number().int().min(0).max(MAX_PICKUP_SLOTS).optional(),depotStage:z.enum(DEPOT_STAGES).optional(),operationsUntil:timestamp.optional(),
  localArea:z.object({label:z.string(),lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),km:z.number().positive().max(40),until:timestamp}).optional(),
  currentRoute:z.object({id:z.string(),points:stops,...journeyTimes}).nullable(),
  plannedRoutes:z.array(z.object({route_id:key.optional(),route_points:stops,...journeyTimes,inquiries:z.boolean(),reserved:percentage,space_updated_at:timestamp.nullable()})).max(1),
  preferredCoverage:coverage,proofAvailable:z.boolean(),
 }).nullable(),
 preferredCoverage:coverage,
}));

export function fleetMapRefreshResult(status,body,actorId){
 if([401,403,404,410].includes(status))return {kind:'denied'};
 if(status<200||status>=300)return {kind:'unavailable'};
 const data=object(body);
 if(typeof data.actorId!=='string'||!data.actorId)return {kind:'unavailable'};
 if(data.actorId!==actorId)return {kind:'denied'};
 const rows=fleetMapRows.safeParse(data.items);
 return rows.success?{kind:'ready',items:rows.data}:{kind:'unavailable'};
}

/** Receives only a caller-authorized provider workspace. This is not a public
 * directory projection and never derives a vehicle position from a route.
 * No storage paths, private proofs, tracker identifiers or raw records escape.
 */
export function projectFleetMap(workspace){
 const data=object(workspace),latest=new Map();
 for(const raw of list(data.capacities)){
  const cap=object(raw),id=text(cap.vehicle_id),previous=latest.get(id);
  if(id&&(!previous||(Date.parse(cap.updated_at)||0)>(Date.parse(previous.updated_at)||0)))latest.set(id,cap);
 }
 return list(data.vehicles).filter(raw=>object(raw).active!==false).map(raw=>{
  const vehicle=object(raw),driver=object(vehicle.assigned_driver),driverId=text(driver.id);
  const saved=latest.get(vehicle.id);
  const cap=saved&&driverId&&(!saved.driver_user_id||saved.driver_user_id===driverId)?saved:null;
  const published=cap&&locationSourceKind(cap.location_source)?location(cap,true):null;
  const phone=location(vehicle.driver_location);
  const fix=selectedCapacityFix({selection:vehicle.location_selection,published,phone,
   publishedSource:cap?.location_source,exampleSource:cap?.example_location_source,
   simulated:cap?.location_is_demo===true||cap?.location_source==='EXAMPLE'});
  const chosen=fix.location;
  const source=chosen===phone&&phone?'MOBILE':fix.source==='EXAMPLE'?locationSourceKind(cap?.example_location_source):locationSourceKind(fix.source);
  const current=cap&&vehicle.publication_status==='LIVE'?cap:null;
  const status=current&&['EMPTY','PARTIAL','FULL','OFF_DUTY'].includes(current.status)?current.status:null;
  const percent=status==='EMPTY'?100:status==='FULL'?0:status==='PARTIAL'&&date(current.available_percent_reported_at)
   &&Number.isInteger(current.available_percent)&&current.available_percent>0&&current.available_percent<100?current.available_percent:null;
  const route=points(current?.current_route_points);
  const workArea=current?.capacity_area_until?localOffer(current):null;
  const preferred=[...list(data.preferredCoverage).filter(signal=>signal.vehicle_id===vehicle.id&&signal.driver_user_id===driverId),...list(current?.fleet_corridors)];
  const seen=new Set();
  const coverage=preferred.flatMap((raw,index)=>{
   const item=object(raw),geometry=item.geometry==='RADIUS'?'RADIUS':'ROUTE',route=points(item.route_points),area=points(item.area_boundary);
   if(geometry==='ROUTE'?route.length<2:area.length<3)return [];
   const key=JSON.stringify([geometry,geometry==='ROUTE'?route:area]);if(seen.has(key))return [];seen.add(key);
   return [{id:text(item.id)||`${vehicle.id}:preferred:${index}`,geometry,route_points:route,area_boundary:area}];
  });
  return {id:text(vehicle.id),label:[vehicle.make,vehicle.model].filter(Boolean).join(' '),number:profileVehicleNumber(vehicle.platform_number),
   plate:text(vehicle.plate),configuration:text(vehicle.cargo_configuration||vehicle.category),publicationState:text(vehicle.publication_status),
   ...(typeof vehicle.authority?.externallyShareable==='boolean'?{externallyShareable:vehicle.authority.externallyShareable}:{}),
   driver:driverId?{id:driverId,name:text(driver.name),phone:text(driver.phone)||null}:null,
   reportedSpace:['EMPTY','PARTIAL'].includes(cap?.status),
   canStartTracking:vehicle.publication_status==='LIVE'&&Boolean(driverId)&&data.access?.can_manage_tracking!==false,
   // Configured source is independent of the last fix, which can predate a switch.
   locationSource:capacityLocationSource(vehicle.location_selection),
   location:chosen?{...chosen,source:source==='GPS'||source==='MOBILE'?source:null,
    simulated:chosen===phone?object(vehicle.driver_location).location_is_demo===true:fix.simulated}:null,
   capacity:status?{id:text(current.id),status,availablePercent:percent,availablePercentReportedAt:date(current.available_percent_reported_at),updatedAt:date(current.updated_at),
    acceptsMultiPick:current.accepts_multi_pick===true,acceptsMultiDrop:current.accepts_multi_drop===true,
    acceptsFullLoad:current.accepts_full_load===true||current.accepts_full_load===1,acceptsPartialLoad:current.accepts_partial_load===true||current.accepts_partial_load===1,
    ...operationSignals(current),
    ...(workArea&&status!=='OFF_DUTY'?{localArea:workArea}:{}),
    currentRoute:current.availability_geometry==='ROUTE'&&route.length>=2&&status!=='OFF_DUTY'?{id:text(current.current_route_id),points:route,starts:date(current.journey_start_at),ends:date(current.journey_end_at)}:null,
    plannedRoutes:plannedRoutes(current.planned_legs),preferredCoverage:coverage,proofAvailable:current.proof_available===true}:null,
   preferredCoverage:coverage};
 });
}
