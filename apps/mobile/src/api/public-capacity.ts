import {operationSignals} from '../../../../src/lib/capacity-operations.js';
import {localOffer,type LocalOffer} from '../../../../src/lib/local-availability.js';
import {matchesExampleDispatchGroup,type ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {canonicalVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import { discoveryParams, type TruckFilters } from './discovery.ts';
import { capacityLoadPreference, type CapacityLoadPreference } from '../../../../src/lib/capacity-load-preferences.js';
import {publicTruckAuthority} from '../../../../src/lib/public-truck-authority.js';
import {publicAsset} from '../../../../src/lib/mobile/public-contract.js';
import {externalDestination,type PublicBadge,type TruckAuthority} from './public-content.ts';
import {locationSourceKind} from '../../../../src/lib/location-source.js';
import {approximateLocationPlace} from '../../../../src/lib/place-labels.js';
import {partialLoadOwnerStates} from '../../../../src/lib/partial-load-owners.js';
export type SignalPoint = {latitude:number;longitude:number;label:string};
export type RegularSignal = {geometry:'ROUTE'|'RADIUS';points:SignalPoint[]};
export type CapacitySignal = Partial<import('../../../../src/lib/capacity-operations.js').OperationSignals> & {
  dispatchOperation?:'LOCAL'|'TERMINAL';mapPositionOnly?:boolean;
  authority?:TruckAuthority; id: string; vehicleId:string; provider: string; handle: string; driver: string;portrait:string;
  truck: string; platformNumber?:string; status: 'EMPTY' | 'PARTIAL' | 'FULL'; accountIsDemo?:boolean; exclusiveToWorkspace?:boolean; dispatchUnavailable?:boolean; dedicatedUntil?:string;
  driverPhone:string;providerPhone:string;driverKind:string;ownerDocumentsLabel:'Owner documents'|'Transporter documents';
  ownerBadges:PublicBadge[];driverBadges:PublicBadge[];truckBadges:PublicBadge[];
  acceptedLoads: CapacityLoadPreference | null; sharingMode: string;
  availablePercent:number|null;availablePercentReportedAt:string;journeyStartAt?:string;journeyEndAt?:string;
  matchSources?:unknown[]; partialLoadOwners?:string; acceptsMultiPick?:boolean; acceptsMultiDrop?:boolean;
  latitude: number | null; longitude: number | null;
  capacityAge: string; capacityConfirmationNeeded?:boolean;
  locationAge: string; locationIsLastReported?:boolean; locationPlace?:string;
  configuration:string; locationSource?:'GPS'|'MOBILE'|'EXAMPLE'|null;exampleLocationSource?:'GPS'|'MOBILE'|null;locationIsDemo?:boolean;
  localArea?:LocalOffer; geometry:'ROUTE'|'RADIUS'|null; currentVisible:boolean; currentPoints:SignalPoint[];
  currentRouteId?:string; matchedRoutes?:string[]; matchedPreferred?:boolean;
  plannedLegs?:{routeId?:string;reserved?:number|null;spaceUpdatedAt?:string;points:SignalPoint[];starts:string;ends:string;inquiries:boolean}[];
  precisionKm:number; regular:RegularSignal[];
};
export type CapacityPage = { items: CapacitySignal[]; nextCursor: string | null; hasMore: boolean };
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid capacity response');
  return value as Record<string, unknown>;
};
const text = (value: unknown) => typeof value === 'string' ? value : '';
const publicPhone=(value:unknown)=>externalDestination(`tel:${text(value)}`)?.slice(4)||'';
const documentTypes=new Set(['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS','DRIVER_IDENTITY','VEHICLE_OWNERSHIP','VEHICLE_OPERATING_LICENSE','VEHICLE_AUTHORIZATION','VEHICLE_AUTHORITY','TRUCK_AUTHORIZATION']);
const publicDate=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(value)?value:'';
const routeIdentifier=(value:unknown)=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)?value:'';
function documentBadges(value:unknown):PublicBadge[]{
 if(!Array.isArray(value))return[];
 return value.flatMap(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return[];
  const row=raw as Record<string,unknown>,type=text(row.type);if(!documentTypes.has(type))return[];
  return [{type,reviewed:row.verified===true&&row.expired!==true,expired:row.expired===true,reviewedAt:publicDate(row.reviewedAt),expiresOn:publicDate(row.expiresOn)}];
 });
}
const coordinate = (value: unknown, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= max ? value : null;

const points = (value:unknown):SignalPoint[] => {
 if(!Array.isArray(value))return[];
 const result:SignalPoint[]=[];
 for(const raw of value){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return[];
  const row=raw as Record<string,unknown>,latitude=coordinate(row.lat,90),longitude=coordinate(row.lng,180);
  // Removing a bad vertex would invent a different route/boundary.
  if(latitude===null||longitude===null)return[];
  result.push({latitude,longitude,label:text(row.label)});
 }
 return result;
};
// Only explicitly public callback phones and review metadata accompany the map.
export function parseCapacityPage(value: unknown, privateNetwork=false): CapacityPage {
  const page = record(value);
  if (page.filterError) throw new Error('Choose valid cities and try your filters again.');
  if (!Array.isArray(page.items) || typeof page.hasMore !== 'boolean') throw new Error('Invalid capacity response');
  const items: CapacitySignal[] = [];
  for (const raw of page.items) {
    const row = record(raw);
    if (row.status !== 'EMPTY' && row.status !== 'PARTIAL' && !((privateNetwork||row.example_itinerary===true) && row.status === 'FULL')) continue;
    const id = text(row.id), driver = text(row.assigned_driver_first_name);
    if (!id || !driver) continue;
    const locationSource=locationSourceKind(row.location_source),retired=row.location_source==='MANUAL'||row.location_source==='MANUAL_ADMIN';
    if(row.location_source!=null&&!retired&&!locationSource)throw new Error('Invalid capacity response');
    const matchedPreferred=privateNetwork&&row.matched_preferred===true;
    const currentVisible=!matchedPreferred&&row.current_signal_geometry_visible!==false;
    const operations=privateNetwork&&currentVisible&&row.map_position_only!==true&&row.dispatch_unavailable!==true&&
      (row.dispatch_operation==='LOCAL'||row.dispatch_operation==='TERMINAL')?row.dispatch_operation:null;
    const workArea=currentVisible&&privateNetwork?localOffer(row):null;
    const latitude=currentVisible&&locationSource?coordinate(row.location_lat,90):null,longitude=currentVisible&&locationSource?coordinate(row.location_lng,180):null;
    const locationPlace=locationSource&&latitude!==null&&longitude!==null?approximateLocationPlace(row.location_area):'';
    const exampleLocationSource=locationSource==='EXAMPLE'&&row.account_is_demo===true&&latitude!==null&&longitude!==null&&(row.example_location_source==='GPS'||row.example_location_source==='MOBILE')?row.example_location_source:null;
    items.push({ ...(row.authority?{authority:publicTruckAuthority(row.authority)}:{}),id,vehicleId:/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(text(row.vehicle_id))?text(row.vehicle_id):'', driver,portrait:publicAsset(row.assigned_driver_portrait_url), provider: text(row.provider_name), handle: text(row.provider_handle),
      ...(operations?{dispatchOperation:operations,...operationSignals(row)}:{}),
      ...(row.map_position_only===true?{mapPositionOnly:true}:{}),
      driverPhone:row.account_is_demo===true?'':publicPhone(row.assigned_driver_phone),
      providerPhone:row.account_is_demo===true?'':publicPhone(row.contact_phone),driverKind:text(row.driver_kind_label)||'Driver',
      ownerDocumentsLabel:row.provider_organization_id?'Transporter documents':'Owner documents',
      ownerBadges:documentBadges(row.owner_verification_badges),driverBadges:documentBadges(row.driver_verification_badges),truckBadges:documentBadges(row.truck_verification_badges),
      platformNumber:/^LG-(TRK|VEH)-[A-Z0-9]+(-[A-Z0-9]+)*$/i.test(text(row.platform_number))?canonicalVehicleNumber(row.platform_number):'',
      truck: [text(row.vehicle_make), text(row.vehicle_model)].filter(Boolean).join(' '),
      status: row.status,accountIsDemo:row.account_is_demo===true,
      ...(privateNetwork&&row.dispatch_unavailable!==true&&typeof row.dedicated_until==='string'
        &&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(row.dedicated_until)
        &&Date.parse(row.dedicated_until)>Date.now()?{dedicatedUntil:new Date(row.dedicated_until).toISOString()}:{}),
      ...(privateNetwork&&row.dispatch_unavailable===true?{dispatchUnavailable:true}:{}),
      ...(privateNetwork&&row.exclusive_to_workspace===true?{exclusiveToWorkspace:true}:{}), sharingMode: text(row.sharing_mode), acceptedLoads: capacityLoadPreference(row.status, row.accepts_full_load, row.accepts_partial_load),
      availablePercent:row.available_percent_reported_at&&typeof row.available_percent==='number'&&Number.isInteger(row.available_percent)&&row.available_percent>=1&&row.available_percent<=99?row.available_percent:null,
      availablePercentReportedAt:publicDate(row.available_percent_reported_at),
      partialLoadOwners:partialLoadOwnerStates.includes(text(row.partial_load_owners))?text(row.partial_load_owners):undefined,
      matchSources:Array.isArray(row.geographic_match_sources)?row.geographic_match_sources.slice(0,3):[],
      acceptsMultiPick:row.accepts_multi_pick===true,acceptsMultiDrop:row.accepts_multi_drop===true,
      latitude,longitude,locationIsDemo:currentVisible&&latitude!==null&&longitude!==null&&(row.location_is_demo===true||locationSource==='EXAMPLE'),
      capacityAge:text(row.capacity_updated_label), capacityConfirmationNeeded:row.capacity_confirmation_needed===true,
      locationAge:currentVisible&&locationSource?text(row.location_updated_label):'',locationIsLastReported:currentVisible&&row.location_is_last_reported===true,locationSource:currentVisible?locationSource:null,exampleLocationSource,
      ...(locationPlace?{locationPlace}:{}),
      configuration:text(row.cargo_configuration),geometry:row.availability_geometry==='ROUTE'?'ROUTE':workArea?'RADIUS':null,
      ...(workArea?{localArea:workArea}:{}),
      journeyStartAt:currentVisible&&row.availability_geometry==='ROUTE'?publicDate(row.journey_start_at):'',
      journeyEndAt:currentVisible&&row.availability_geometry==='ROUTE'?publicDate(row.journey_end_at):'',
      currentVisible,matchedPreferred,
      currentPoints:currentVisible&&row.availability_geometry==='ROUTE'?points(row.current_route_points):[],
      precisionKm:typeof row.location_precision_km==='number'&&Number.isFinite(row.location_precision_km)&&row.location_precision_km>0?row.location_precision_km:20,
      currentRouteId:currentVisible&&!workArea?routeIdentifier(row.current_route_id):'',
      matchedRoutes:currentVisible&&(privateNetwork||row.example_itinerary===true)&&Array.isArray(row.matched_routes)?row.matched_routes.filter((id:unknown)=>id==='current'||Boolean(routeIdentifier(id))):[],
      plannedLegs:!currentVisible||(!privateNetwork&&row.example_itinerary!==true)||!Array.isArray(row.planned_legs)||row.planned_legs.length!==1?[]:row.planned_legs.flatMap(raw=>{
       if(!raw||typeof raw!=='object')return [];
       const route=points(raw.route_points),starts=publicDate(raw.starts),ends=publicDate(raw.ends);
       return route.length>=2&&Boolean(starts)===Boolean(ends)?[{points:route,starts,ends,inquiries:raw.inquiries===true,routeId:routeIdentifier(raw.route_id),
        reserved:Number.isInteger(raw.reserved)&&raw.reserved>=0&&raw.reserved<=100?raw.reserved:null,spaceUpdatedAt:publicDate(raw.space_updated_at)}]:[];
      }),
      regular:Array.isArray(row.recurring_corridors)?row.recurring_corridors.flatMap(raw=>{
       if(!raw||typeof raw!=='object')return[];const recurring=raw as Record<string,unknown>;
       if(recurring.geometry!=='ROUTE'&&recurring.geometry!=='RADIUS')return[];
       return [{geometry:recurring.geometry as 'ROUTE'|'RADIUS',points:points(recurring.geometry==='ROUTE'?recurring.route_points:recurring.area_boundary)}];
      }):[], });
  }
  const nextCursor = text(page.nextCursor) || null;
  if (page.hasMore && !nextCursor) throw new Error('Incomplete capacity pagination');
  return { items, hasMore: page.hasMore, nextCursor };
}

export function capacityUrl(baseUrl: string, query: string, cursor = '', filters:TruckFilters = {}, exampleGroup:ExampleDispatchGroup=''): string {
  const base = new URL(baseUrl);
  if (base.username || base.password || base.search || base.hash) throw new Error('Invalid API URL');
  const octets = base.hostname.split('.').map(Number);
  const ipv4 = octets.length === 4 && octets.every(part => Number.isInteger(part) && part >= 0 && part <= 255);
  const local = base.hostname === 'localhost' || base.hostname === '127.0.0.1' || (ipv4 && (octets[0] === 10 || (octets[0] === 192 && octets[1] === 168) || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)));
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && local)) throw new Error('HTTPS is required');
  const url = new URL('/api/public/capacity', base);
  url.search = discoveryParams(query,filters).toString();
  url.searchParams.set('exampleLocations','1');
  if (exampleGroup) url.searchParams.set('exampleGroup',exampleGroup);
  if (cursor) url.searchParams.set('cursor', cursor);
  return url.toString();
}

// A profile only needs an exact match, never a walk through the whole roster.
export async function hasPreviewDispatchVehicle(baseUrl:string, handle:string, signal:AbortSignal, request:typeof fetch=fetch):Promise<boolean>{
 if(!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(handle))return false;
 const response=await request(capacityUrl(baseUrl,'','',{provider:handle}),{signal,credentials:'omit',redirect:'error',headers:{Accept:'application/json'}});
 if(!response.ok)throw Error('Capacity is temporarily unavailable. Please try again.');
 const page=parseCapacityPage(await response.json());
 return !signal.aborted&&page.items.some(row=>row.handle===handle&&row.accountIsDemo&&row.currentVisible&&Boolean(row.vehicleId));
}

export async function loadCapacity(baseUrl: string, query: string, signal: AbortSignal,
  onPage: (items: CapacitySignal[]) => void, request: typeof fetch = fetch, filters:TruckFilters = {}, exampleGroup:ExampleDispatchGroup=''): Promise<void> {
  let cursor = ''; const seen = new Set<string>(); const items = new Map<string, CapacitySignal>();
  do {
    const response = await request(capacityUrl(baseUrl, query, cursor, filters,exampleGroup), { signal, credentials: 'omit', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Capacity is temporarily unavailable. Please try again.');
    const page = parseCapacityPage(await response.json());
    if (signal.aborted) throw new Error('Request cancelled');
    for (const item of page.items) if(item.accountIsDemo===true&&matchesExampleDispatchGroup(exampleGroup,item.configuration))items.set(item.id, item);
    onPage([...items.values()]);
    if (!page.hasMore) return;
    cursor = page.nextCursor!;
    if (seen.has(cursor)) throw new Error('Capacity could not finish loading. Please try again.');
    seen.add(cursor);
  } while (!signal.aborted);
}

export async function loadSharedCapacity(query: string, signal: AbortSignal, onPage: (items: CapacitySignal[]) => void, request: (path: string, signal: AbortSignal) => Promise<unknown>, filters:TruckFilters = {}): Promise<void> {
 let cursor = ''; const seen = new Set<string>(), items = new Map<string, CapacitySignal>();
 do {
  const params = discoveryParams(query,filters); if(cursor)params.set('cursor',cursor);
  const page = parseCapacityPage(await request(`/api/mobile/visitor/capacity/signals?${params}`, signal),true);
  if (signal.aborted) throw new Error('Request cancelled');
  for (const item of page.items) items.set(item.id, item);
  onPage([...items.values()]);
  if (!page.hasMore) return;
  cursor = page.nextCursor!;
  if (seen.has(cursor)) throw new Error('Capacity could not finish loading. Please try again.');
  seen.add(cursor);
 } while (!signal.aborted);
}
