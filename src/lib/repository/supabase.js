import {transporterKind,transporterKindLabel} from '../transporter-kind.js';
import {publishedProviderContacts} from '../directory-contact.js';
import {verificationBadgesFromApproved,truckDocumentBadges,publicVehicleAuthorityBadges} from '../verification-summary.js';
import {formatWeekdayDate} from '../date-calendar.js';
import {exampleVehicleCategories} from '../capacity-filter-values.js';
import {capacityDatabaseFilters} from '../capacity-viewport.js';
import {currentCapacityLinkFilters} from '../capacity-link.js';
import {privatePhotoDatabaseFilters} from '../business-capacity/photo-filter.js';
import {loadPublicProviderFleet,publicFleetVehicleIds} from '../public-provider-paging.js';
import { createSupabaseAdminClient } from '../supabase-adapter.js';
import {BUSINESS_SEARCH_PRIVACY_KM,possibleDistanceRange} from '../location-privacy.js';
import {resolveCapacityFilterPlaces} from '../capacity-filter-places.js';
import {capacityGeographicMatch} from '../capacity-geographic-match.js';
import {offerNeedsConfirmation} from '../capacity-offer-decision.js';
import {capacityUpdatePresentation,distanceBetweenKm} from '../domain.js';

const PLACE_TYPE_ORDER=new Map([
  ['city',0],['town',1],['suburb',2],['neighbourhood',3],['quarter',4],['village',5]
]);

function safeSearchToken(value){
  // Keep written place names intact and exclude PostgREST delimiters and LIKE wildcards.
  const cleaned=String(value||'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu,' ').replace(/\s+/g,' ').trim();
  const token=Array.from(cleaned).slice(0,120).join('').trim();
  return /[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(token)?token:'';
}

/** @param {string} query @param {string} normalized @param {number} [limit] @param {'city'} [scope] @param {string|null} [placeRef] */
export async function searchSupabasePlaces(query,normalized,limit=20,scope,placeRef){
  const boundedLimit=Math.max(1,Math.min(Number(limit)||20,50));
  const normalizedToken=safeSearchToken(normalized);
  const rawToken=safeSearchToken(query);
  const filters=[];
  if(normalizedToken)filters.push(`normalized_name.ilike.*${normalizedToken}*`);
  if(rawToken)filters.push(`alternate_names.ilike.*${rawToken}*`);
  // An existing stop can refer to a center hidden by suggestion deduplication.
  // Resolve that row by its original ID, with no fallback to a matching name.
  if(placeRef!=null){
    if(!placeRef.trim()||placeRef.length>150||/\p{Cc}/u.test(placeRef))return [];
  }else if(!filters.length)return [];
  const client=createSupabaseAdminClient();
  let matches=client.from('place_catalog')
    .select('id,name,normalized_name,alternate_names,place_type,latitude,longitude,population,wikidata_id,source,parent_name,country_name,country_code');
  matches=placeRef!=null?matches.eq('id',placeRef):matches.or(filters.join(','));
  if(scope==='city')matches=matches.in('place_type',['city','town']);
  const {data,error}=await matches.limit(placeRef!=null?1:Math.max(100,boundedLimit*4));
  if(error)throw new Error('SUPABASE_PLACE_SEARCH_FAILED',{cause:error});
  return projectSupabasePlaces(data,normalizedToken,boundedLimit,rawToken);
}

function samePlaceChoice(a,b){
  if(a.country_code!==b.country_code)return false;
  const distance=distanceBetweenKm(a,b);
  if(distance===null)return false;
  if(a.place_type===b.place_type)return distance<=2;
  // Built-in centers call some OSM towns cities. Never join two landmarks,
  // neighborhoods or OSM settlements merely because they have the same name.
  const [builtin,osm]=String(a.id).startsWith('builtin:')?[a,b]:[b,a];
  return distance<=1&&builtin.place_type==='city'&&osm.place_type==='town'
    &&String(builtin.id).startsWith('builtin:')&&String(osm.id).startsWith('osm:')
    &&(!builtin.wikidata_id||!osm.wikidata_id||builtin.wikidata_id===osm.wikidata_id);
}

function placeMatchRank(place,normalizedToken,aliasToken){
  if(normalizedToken){
    const name=String(place.normalized_name||'');
    return name===normalizedToken?0:name.startsWith(normalizedToken)?1:2;
  }
  if(!aliasToken)return 2;
  const aliases=String(place.alternate_names||'').split(';').map(name=>name.trim().toLowerCase());
  return aliases.includes(aliasToken)?0:aliases.some(name=>name.startsWith(aliasToken))?1:2;
}

export function projectSupabasePlaces(data,normalizedToken,limit=20,rawToken=''){
  const boundedLimit=Math.max(1,Math.min(Number(limit)||20,50));
  const aliasToken=rawToken.toLowerCase();
  const ranked=(data||[]).sort((first,second)=>{
    const firstMatch=placeMatchRank(first,normalizedToken,aliasToken);
    const secondMatch=placeMatchRank(second,normalizedToken,aliasToken);
    if(firstMatch!==secondMatch)return firstMatch-secondMatch;
    const firstType=PLACE_TYPE_ORDER.get(String(first.place_type))??6;
    const secondType=PLACE_TYPE_ORDER.get(String(second.place_type))??6;
    if(firstType!==secondType)return firstType-secondType;
    const populationDifference=Number(second.population||0)-Number(first.population||0);
    if(populationDifference!==0)return populationDifference;
    return String(first.name).localeCompare(String(second.name))||String(first.id).localeCompare(String(second.id));
  }).map(place=>({
    id:place.id,
    name:place.name,
    display_name:[place.name,place.parent_name&&String(place.parent_name).toLowerCase()!==String(place.name).toLowerCase()?place.parent_name:null,place.country_name].filter(Boolean).join(', '),
    country_name:place.country_name,country_code:place.country_code,parent_name:place.parent_name,
    place_type:place.place_type,lat:place.latitude,lng:place.longitude,population:place.population,
    wikidata_id:place.wikidata_id,source:place.source
  }));
  const distinct=[],byLabel=new Map();
  const coordinates=place=>[place.lat,place.lng].every(Number.isFinite);
  for(const place of ranked){
    const key=place.display_name.normalize('NFC').toLowerCase();
    const indexes=byLabel.get(key)||[];
    const alias=indexes.find(index=>{
      const peer=distinct[index];
      return coordinates(peer)&&coordinates(place)&&samePlaceChoice(peer,place);
    });
    if(alias!==undefined){
      // Keep both catalog rows for saved references. Suggestions prefer OSM.
      if(String(distinct[alias].id).startsWith('builtin:')&&String(place.id).startsWith('osm:'))distinct[alias]=place;
      continue;
    }
    indexes.push(distinct.length);byLabel.set(key,indexes);distinct.push(place);
  }
  for(const indexes of byLabel.values())if(indexes.length>1)for(const index of indexes){
    const place=distinct[index];
    if(coordinates(place))distinct[index]={...place,place_context:`${Math.abs(place.lat).toFixed(2)}° ${place.lat<0?'S':'N'}, ${Math.abs(place.lng).toFixed(2)}° ${place.lng<0?'W':'E'}`};
  }
  return distinct.slice(0,boundedLimit);
}

function publicBoardTime(value){
  if(!value)return null;
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return String(value);
  return formatWeekdayDate(date,'en-US',{time:true});
}

function encodePublicCursor(row){
  return Buffer.from(JSON.stringify([row.updated_at,row.id]),'utf8').toString('base64url');
}

function decodePublicCursor(value){
  if(!value)return null;
  try{
    const parsed=JSON.parse(Buffer.from(String(value),'base64url').toString('utf8'));
    if(!Array.isArray(parsed)||parsed.length!==2||!parsed.every(item=>typeof item==='string'))return null;
    return {updatedAt:parsed[0],id:parsed[1]};
  }catch{return null;}
}

function validPlacePoints(value,minimum){
  const source=Array.isArray(value)?value:[];
  const points=source.slice(0,5).map(point=>({
    key:String(point?.key||''),label:String(point?.label||''),place_ref:String(point?.place_ref||''),
    lat:Number(point?.lat),lng:Number(point?.lng)
  })).filter(point=>Number.isFinite(point.lat)&&Number.isFinite(point.lng));
  return points.length>=minimum?points:[];
}

function verificationBadges(subjectType,records){return verificationBadgesFromApproved(subjectType,records);}

async function capacityOwnerEvidence(client,rows){
  const organizationIds=[...new Set(rows.map(row=>row.provider_organization_id).filter(Boolean))];
  const providerIds=[...new Set(rows.map(row=>row.provider_profile_id).filter(Boolean))];
  if(!rows.length)return new Map();
  const {data,error}=await client.rpc('capacity_owner_documents',{organization_ids:organizationIds,provider_ids:providerIds});
  if(error)throw new Error('SUPABASE_CAPACITY_OWNER_DOCUMENTS_FAILED',{cause:error});
  return new Map((data||[]).map(owner=>[owner.subject_id,{
    badges:verificationBadges(owner.subject_type,owner.documents),accountIsDemo:owner.account_is_demo===true
  }]));
}

export async function listSupabasePublicCapacityCursor(filters={},options={}){
  const client=createSupabaseAdminClient();
  filters=await currentCapacityLinkFilters(client,filters);
  const pageSize=Math.max(12,Math.min(16,Number(options.pageSize)||14));
  if(filters.vehicleNumberMissing)return {items:[],hasMore:false,nextCursor:null,pageSize};
  const cursor=decodePublicCursor(options.cursor);
  const resolved=await resolveCapacityFilterPlaces(client,filters);
  if(resolved.filterError)return {items:[],hasMore:false,nextCursor:null,pageSize:pageSize,filterError:resolved.filterError};
  const [originPlace,destinationPlace,areaPlace,truckCity]=resolved.places;
  const nearLat=truckCity?.center_lat??Number(filters.nearLat),nearLng=truckCity?.center_lng??Number(filters.nearLng);
  let query;
  try{query={...capacityDatabaseFilters(filters,resolved.places),example_itineraries:true,
    ...(filters.vehicleIds!==undefined?{vehicle_ids:publicFleetVehicleIds(filters.vehicleIds)}:{}),
    provider_organization_id:filters.providerOrganizationId||null,provider_profile_id:filters.providerProfileId||null};}
  catch{return {items:[],hasMore:false,nextCursor:null,pageSize,filterError:'Map bounds are invalid. Move the map and try again.'};}
  if(filters.exampleGroup){
    const categories=exampleVehicleCategories(filters);
    if(!categories)return {items:[],hasMore:false,nextCursor:null,pageSize};
    query.vehicle_category=categories;
  }
  const hasNear=query.near_lat!==null&&query.near_lng!==null;
  // Cluster the same bounded guest roster on the client. A separate aggregate
  // over all market records would reveal unrelated vehicles through counts.
  const rows=[];
  const ownerEvidence=new Map();
  let scanCursor=cursor,scanComplete=false,scanPages=0;
  while(rows.length<=pageSize&&!scanComplete&&scanPages<25){
    const {data,error}=await client.rpc('demo_dispatch_page',{
      query,cursor_updated_at:scanCursor?.updatedAt||null,cursor_id:scanCursor?.id||null,requested_page_size:pageSize
    });
    if(error)throw new Error('SUPABASE_PUBLIC_CAPACITY_FAILED',{cause:error});
    const batch=(data||[]).map(row=>row.payload||row);
    const candidates=batch.filter(row=>row.current_signal_geometry_visible!==false);
    const evidence=await capacityOwnerEvidence(client,candidates.filter(row=>!ownerEvidence.has(row.provider_organization_id||row.provider_profile_id)));
    for(const [id,owner] of evidence)ownerEvidence.set(id,owner);
    rows.push(...candidates.filter(row=>ownerEvidence.get(row.provider_organization_id||row.provider_profile_id)?.accountIsDemo===true));
    scanPages+=1;
    scanComplete=batch.length<=pageSize;
    const tail=batch.at(-1);
    if(!scanComplete&&tail)scanCursor={updatedAt:tail.updated_at,id:tail.id};
    else if(!tail)scanComplete=true;
  }
  const hasMore=rows.length>pageSize;
  const selected=rows.slice(0,pageSize);
  const items=selected.map(row=>{
    const recurring=(row.recurring_corridors||[]).map(signal=>({
      ...signal,geometry:signal.geometry==='RADIUS'?'RADIUS':'ROUTE',
      route_points:validPlacePoints(signal.route_points,signal.geometry==='RADIUS'?0:2),
      area_boundary:validPlacePoints(signal.area_boundary,signal.geometry==='RADIUS'?3:0)
    }));
    const distance=hasNear&&row.near_center_distance_km!=null
      ?possibleDistanceRange(Number(row.near_center_distance_km),Number(row.location_precision_km||20),BUSINESS_SEARCH_PRIVACY_KM):null;
    const driverKind=row.provider_kind==='FLEET_TRANSPORTER'?'COMPANY_DRIVER':row.provider_kind;
    const capacityAge=capacityUpdatePresentation(row.updated_at);
    const currentGeometryVisible=row.current_signal_geometry_visible!==false;
    const locationAge=currentGeometryVisible?capacityUpdatePresentation(row.location_updated_at,{kind:'location'}):null;
    const preview=row.example_itinerary===true;
    const base={...row,planned_legs:preview?row.planned_legs:undefined,matched_routes:preview?row.matched_routes:undefined,example_itinerary:preview||undefined,...capacityContactProjection(row,true),provider_kind:undefined,driver_documents:undefined,vehicle_documents:undefined,authorization_documents:undefined,
      recurring_corridors:recurring,current_route_points:validPlacePoints(row.current_route_points,row.availability_geometry==='ROUTE'?2:0),
      capacity_area_boundary:validPlacePoints(row.capacity_area_boundary,row.availability_geometry==='RADIUS'?3:0),
      driver_kind:driverKind,driver_kind_label:'Driver',
      account_is_demo:true,
      owner_verification_badges:ownerEvidence.get(row.provider_organization_id||row.provider_profile_id)?.badges||[],
      driver_verification_badges:verificationBadges('DRIVER',row.driver_documents),
      truck_verification_badges:publicVehicleAuthorityBadges(row.authority,truckDocumentBadges(row.vehicle_documents,row.authorization_documents,row.vehicle_id,row.platform_number)),
      possible_distance_min_km:distance?.minKm??null,possible_distance_max_km:distance?.maxKm??null,
      near_center_distance_km:undefined,updated_label:publicBoardTime(row.updated_at),
      capacity_update_stage:capacityAge.stage,capacity_updated_label:capacityAge.label,
      capacity_confirmation_needed:offerNeedsConfirmation(row.status,row.updated_at,row.available_percent_reported_at),
      location_update_stage:locationAge?.stage??null,location_updated_label:locationAge?.label??null,
      location_is_last_reported:locationAge?.lastReported??null,
      accepts_full_load:Boolean(row.accepts_full_load),accepts_partial_load:Boolean(row.accepts_partial_load),
      accepts_multi_pick:Boolean(row.accepts_multi_pick),accepts_multi_drop:Boolean(row.accepts_multi_drop)
    };
    const match=capacityGeographicMatch(base,filters,originPlace,destinationPlace,areaPlace);
    return {...base,geographic_match_label:match.label,geographic_match_sources:match.sources||[]};
  });
  return {items,nextCursor:hasMore?encodePublicCursor(selected.at(-1)):null,hasMore,pageSize};
}

function capacityContactProjection(row,accountIsDemo){
  return {
    contact_phone:accountIsDemo?null:row.contact_phone,
    assigned_driver_phone:accountIsDemo?null:row.assigned_driver_phone
  };
}

function managedCapacityError(code,error){
  const message=String(error?.message||'');
  if(/NOT_FOUND/.test(message))return new Error('NOT_FOUND');
  if(/FORBIDDEN/.test(message))return new Error('FORBIDDEN');
  if(/EXCLUSIVE_RECIPIENT_ONLY/.test(message))return new Error('EXCLUSIVE_RECIPIENT_ONLY');
  if(/CONTACT_NAME_REQUIRED/.test(message))return new Error('CONTACT_NAME_REQUIRED');
  if(/INVALID_EMAIL/.test(message))return new Error('INVALID_EMAIL');
  return new Error(code,{cause:error});
}

export async function listSupabasePrivateCapacityNetwork(user){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('private_capacity_network',{actor_user_id:user.id});
  if(error)throw managedCapacityError('SUPABASE_PRIVATE_CAPACITY_NETWORK_FAILED',error);
  return (data||[]).map(row=>row.payload||row);
}

/** @returns {Promise<{id:string}>} */
export async function grantSupabasePrivateCapacityAccess(_user,_input){
  throw new Error('EMAIL_CAPACITY_RETIRED');
}

export async function nameSupabasePrivateCapacityContact(_user,_input){
  throw new Error('EMAIL_CAPACITY_RETIRED');
}

export async function setSupabaseLoadgisticCapacityAccess(){throw new Error('PLATFORM_CAPACITY_RETIRED');}

export async function revokeSupabasePrivateCapacityAccess(user,grantId){
  const client=createSupabaseAdminClient();
  const {error}=await client.rpc('revoke_private_capacity_access',{
    actor_user_id:user.id,target_grant_id:String(grantId||'')
  });
  if(error)throw managedCapacityError('SUPABASE_PRIVATE_CAPACITY_REVOKE_FAILED',error);
}

function projectPrivateCapacityRow(row,hasNear,nearLat,nearLng,businessWorkspaceId){
  const recurring=(row.recurring_corridors||[]).map(signal=>({
    ...signal,geometry:signal.geometry==='RADIUS'?'RADIUS':'ROUTE',
    route_points:validPlacePoints(signal.route_points,signal.geometry==='RADIUS'?0:2),
    area_boundary:validPlacePoints(signal.area_boundary,signal.geometry==='RADIUS'?3:0)
  }));
  const currentGeometryVisible=row.matched_preferred!==true&&row.current_signal_geometry_visible!==false;
  const nearCenterDistance=hasNear&&currentGeometryVisible&&row.location_lat!=null&&row.location_lng!=null&&Number.isFinite(Number(row.location_lat))&&Number.isFinite(Number(row.location_lng))
    ?distanceBetweenKm({lat:nearLat,lng:nearLng},{lat:Number(row.location_lat),lng:Number(row.location_lng)}):null;
  const distance=nearCenterDistance==null?null
    :possibleDistanceRange(nearCenterDistance,Number(row.location_precision_km||20),BUSINESS_SEARCH_PRIVACY_KM);
  const capacityAge=capacityUpdatePresentation(row.updated_at);
  const locationAge=capacityUpdatePresentation(row.location_updated_at,{kind:'location'});
  const driverKind=row.provider_kind==='FLEET_TRANSPORTER'?'COMPANY_DRIVER':row.provider_kind;
  const item={...row,provider_kind:undefined,driver_documents:undefined,vehicle_documents:undefined,authorization_documents:undefined,
    recurring_corridors:recurring,current_route_points:validPlacePoints(row.current_route_points,row.availability_geometry==='ROUTE'?2:0),
    capacity_area_boundary:validPlacePoints(row.capacity_area_boundary,row.availability_geometry==='RADIUS'?3:0),
    driver_kind:driverKind,driver_kind_label:'Driver',
    driver_verification_badges:verificationBadges('DRIVER',row.driver_documents),
    truck_verification_badges:publicVehicleAuthorityBadges(row.authority,truckDocumentBadges(row.vehicle_documents,row.authorization_documents,row.vehicle_id,row.platform_number)),
    possible_distance_min_km:distance?.minKm??null,possible_distance_max_km:distance?.maxKm??null,
    updated_label:publicBoardTime(row.updated_at),capacity_update_stage:capacityAge.stage,
    capacity_updated_label:capacityAge.label,capacity_confirmation_needed:row.capacity_confirmation_needed===true||offerNeedsConfirmation(row.status,row.updated_at,row.available_percent_reported_at),
    location_update_stage:locationAge.stage,location_updated_label:locationAge.label,
    location_is_last_reported:locationAge.lastReported,
    accepts_full_load:Boolean(row.accepts_full_load),accepts_partial_load:Boolean(row.accepts_partial_load),
    accepts_multi_pick:Boolean(row.accepts_multi_pick),accepts_multi_drop:Boolean(row.accepts_multi_drop),
    current_signal_geometry_visible:currentGeometryVisible,near_center_distance_km:nearCenterDistance};
  // A personal share never gets the team deadline, including on a team map.
  if(Object.hasOwn(item,'dedicated_until')){
    const until=typeof item.dedicated_until==='string'?Date.parse(item.dedicated_until):NaN;
    if(businessWorkspaceId&&item.access_scope==='BUSINESS'&&until>Date.now())item.dedicated_until=new Date(until).toISOString();
    else delete item.dedicated_until;
  }
  return item;
}

export async function listSupabaseAccountCapacity(actorId,emailDigest,filters={},options={}){
  if(!actorId||!emailDigest)throw new Error('ACCOUNT_CAPACITY_FORBIDDEN');
  return listSupabasePrivateCapacityProjection('ACCOUNT',emailDigest,actorId,filters,options);
}

export async function listSupabaseBusinessCapacity(actorId,workspaceId,filters={},options={}){
  return listSupabasePrivateCapacityProjection('BUSINESS',null,actorId,filters,options,workspaceId);
}

export async function listSupabaseLoadgisticSharedCapacity(){throw new Error('PLATFORM_CAPACITY_RETIRED');}

async function listSupabasePrivateCapacityProjection(audience,emailDigest,actorUserId,filters,options,businessWorkspaceId){
  const client=createSupabaseAdminClient();
  filters=await currentCapacityLinkFilters(client,filters);
  const resolved=await resolveCapacityFilterPlaces(client,filters);
  if(resolved.filterError)return {items:[],hasMore:false,nextCursor:null,pageSize:100,filterError:resolved.filterError};
  const [originPlace,destinationPlace,areaPlace,truckCity]=resolved.places;
  const nearLat=truckCity?.center_lat??Number(filters.nearLat),nearLng=truckCity?.center_lng??Number(filters.nearLng);
  const pageSize=Math.max(12,Math.min(100,Number(options.pageSize)||100));
  let query;
  try{query=capacityDatabaseFilters(filters,resolved.places);}
  catch{return {items:[],hasMore:false,nextCursor:null,pageSize,filterError:'Map bounds are invalid. Move the map and try again.'};}
  if(businessWorkspaceId)Object.assign(query,privatePhotoDatabaseFilters(filters));
  const hasNear=query.near_lat!==null&&query.near_lng!==null;
  const cursor=decodePublicCursor(options.cursor);
  const rpcName=businessWorkspaceId?'business_capacity_filtered_page':audience==='ACCOUNT'?'account_capacity_filtered_page':'private_capacity_filtered_page';
  const {data,error}=await client.rpc(rpcName,{
    ...(businessWorkspaceId?{target_workspace_id:businessWorkspaceId}:audience==='ACCOUNT'?{recipient_digest:emailDigest}:{requested_audience:audience,requested_digest:emailDigest}),actor_user_id:actorUserId,
    cursor_updated_at:cursor?.updatedAt||null,cursor_id:cursor?.id||null,requested_page_size:pageSize,query
  });
  if(error)throw managedCapacityError('SUPABASE_PRIVATE_CAPACITY_PROJECTION_FAILED',error);
  if(filters.vehicleNumberMissing)return {items:[],hasMore:false,nextCursor:null,pageSize};
  const rows=(data||[]).map(row=>row.payload||row);
  const selected=rows.slice(0,pageSize);
  const ownerEvidence=await capacityOwnerEvidence(client,selected);
  const items=selected.map(row=>{
    const item=projectPrivateCapacityRow(row,hasNear,nearLat,nearLng,businessWorkspaceId);
    const owner=ownerEvidence.get(row.provider_organization_id||row.provider_profile_id);
    const accountIsDemo=owner?.accountIsDemo===true;
    const match=capacityGeographicMatch(item,filters,originPlace,destinationPlace,areaPlace);
    return {...item,...capacityContactProjection(item,accountIsDemo),account_is_demo:accountIsDemo,owner_verification_badges:owner?.badges||[],geographic_match_label:match.label,geographic_match_sources:match.sources||[]};
  });
  const hasMore=rows.length>pageSize;
  return {items,nextCursor:hasMore?encodePublicCursor(selected.at(-1)):null,hasMore,pageSize};
}

export async function listSupabasePendingAccessEmailDeliveries(limit=20){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('pending_access_email_deliveries',{requested_limit:Math.max(1,Math.min(100,Number(limit)||20))});
  if(error)throw managedCapacityError('SUPABASE_ACCESS_EMAIL_QUEUE_FAILED',error);
  return (data||[]).map(row=>row.payload||row);
}

export async function claimSupabaseAccessEmailDelivery(kind,entityId){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('claim_access_email_delivery',{
    requested_kind:String(kind||''),requested_entity_id:String(entityId||'')
  });
  if(error)throw managedCapacityError('SUPABASE_ACCESS_EMAIL_TARGET_FAILED',error);
  return data?.payload||data||null;
}

export async function recordSupabaseAccessEmailDeliveryAttempt(id,{leaseToken,sent,error}={}){
  const client=createSupabaseAdminClient();
  const {data,error:queryError}=await client.rpc('record_access_email_delivery_attempt',{
    delivery_id:id,claimed_lease_token:String(leaseToken||''),was_sent:Boolean(sent),
    failure_message:sent?null:String(error||'DELIVERY_FAILED').slice(0,500)
  });
  if(queryError)throw managedCapacityError('SUPABASE_ACCESS_EMAIL_RECORD_FAILED',queryError);
  return Boolean(data);
}

export async function isSupabaseAccessEmailDeliveryDeliverable(id,leaseToken){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('access_email_delivery_is_deliverable',{
    delivery_id:String(id||''),claimed_lease_token:String(leaseToken||'')
  });
  if(error)throw managedCapacityError('SUPABASE_ACCESS_EMAIL_DELIVERY_CHECK_FAILED',error);
  return Boolean(data);
}

export async function purgeSupabaseSharedCapacityAccess(limit=100){
  const client=createSupabaseAdminClient();
  const requestedLimit=Math.max(1,Math.min(500,Number(limit)||100));
  const [{data,error},{data:trackingData,error:trackingError}]=await Promise.all([
    client.rpc('shared_capacity_access_cleanup',{requested_limit:requestedLimit}),
    client.rpc('tracking_email_otp_cleanup',{requested_limit:requestedLimit})
  ]);
  if(error||trackingError)throw managedCapacityError('SUPABASE_SHARED_CAPACITY_CLEANUP_FAILED',error||trackingError);
  return {
    otpCount:Math.max(0,Number(data?.otpCount)||0),
    deliveryCount:Math.max(0,Number(data?.deliveryCount)||0),
    guestDeliveryCount:Math.max(0,Number(data?.guestDeliveryCount)||0),
    trackingOtpCount:Math.max(0,Number(trackingData?.otpCount)||0),
    trackingDeliveryCount:Math.max(0,Number(trackingData?.deliveryCount)||0)
  };
}

function seededTransporterPortraitUrl(filename){
  const value=String(filename||'');
  return /^[a-z0-9-]+\.png$/.test(value)?`/marketing/transporters/${value}`:null;
}

export async function findPublicProviderOwner(client,handle,viewerId){
  const normalized=String(handle||'').trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(normalized))return null;
  const result=await client.rpc('directory_provider_handle',{requested_handle:normalized,viewer_id:viewerId??null});
  if(result.error)throw new Error('SUPABASE_PUBLIC_PROVIDER_LOOKUP_FAILED',{cause:result.error});
  const owner=result.data;
  if(!owner||!['ORGANIZATION','PROVIDER_PROFILE'].includes(owner.kind)||typeof owner.example!=='boolean'||(!viewerId&&!owner.example))return null;
  const company=owner.kind==='ORGANIZATION';
  const query=company?client.from('organizations').select('id,name,handle,city,type').eq('type','TRANSPORT_COMPANY')
    :client.from('provider_profiles').select('id,user_id,handle');
  const {data,error}=await query.eq('id',owner.id).eq('public_visibility','PUBLIC').eq('content_hidden',false).eq('review_workspace',false).maybeSingle();
  if(error)throw new Error('SUPABASE_PUBLIC_PROVIDER_LOOKUP_FAILED',{cause:error});
  if(!data||data.handle!==owner.handle)return null;
  return {kind:owner.kind,id:owner.id,example:owner.example,organization:company?data:null,profile:company?null:data};
}

export async function getSupabasePublicProviderProfileImage(handle,viewerId=null){
  const client=createSupabaseAdminClient();
  const owner=await findPublicProviderOwner(client,handle,viewerId);
  if(!owner)return null;
  const ownerColumn=owner.kind==='ORGANIZATION'?'organization_id':'provider_profile_id';
  const {data,error}=await client.from('company_pages')
    .select('profile_image_path,profile_image_mime,profile_image_updated_at,published')
    .eq(ownerColumn,owner.id).eq('published',true).not('profile_image_path','is',null).maybeSingle();
  if(error)throw new Error('SUPABASE_PUBLIC_PROVIDER_IMAGE_FAILED',{cause:error});
  return data?{file_path:data.profile_image_path,mime_type:data.profile_image_mime,profile_image_updated_at:data.profile_image_updated_at}:null;
}

export async function getSupabasePublicProvider(handle,options={}){
  const client=createSupabaseAdminClient();
  const owner=await findPublicProviderOwner(client,handle,options.viewerId);
  if(!owner)return null;
  const reviewOwner=owner.kind==='ORGANIZATION'
    ?{requested_organization_id:owner.id,requested_provider_profile_id:null}
    :{requested_organization_id:null,requested_provider_profile_id:owner.id};
  const [pageResult,vehicleResult,reviewSummaryResult,providerVerificationResult]=await Promise.all([
    client.rpc('public_provider_page_details',reviewOwner),
    loadPublicProviderFleet(client,owner,options.truckPage),
    client.rpc('public_provider_review_summary',reviewOwner),
    client.from('verification_requests').select('subject_type,subject_id,verification_type,reviewed_at,expires_on,related_vehicle_id')
      .eq('subject_type',owner.kind).eq('subject_id',owner.id).eq('status','APPROVED')
      .order('reviewed_at',{ascending:false,nullsFirst:false})
  ]);
  const initialError=pageResult.error||reviewSummaryResult.error||providerVerificationResult.error;
  if(initialError)throw new Error('SUPABASE_PUBLIC_PROVIDER_FAILED',{cause:initialError});
  const page=pageResult.data;
  if(!page||!vehicleResult)return null;
  // The map reads its own scoped Capacity feed. Keep the owner and count
  // checks above while skipping unused vehicle, driver and capacity hydration.
  const vehicles=options.includeVehicleDetails===false?[]:vehicleResult.items;
  const vehicleIds=vehicles.map(vehicle=>vehicle.id);
  const [vehicleDocumentResult,authorizationDocumentResult]=await Promise.all([
    vehicleIds.length?client.from('verification_requests').select('subject_type,subject_id,verification_type,reviewed_at,expires_on,related_vehicle_id')
      .eq('subject_type','VEHICLE').in('subject_id',vehicleIds).eq('status','APPROVED')
      .order('reviewed_at',{ascending:false,nullsFirst:false}):Promise.resolve({data:[],error:null}),
    vehicleIds.length?client.from('verification_requests').select('subject_type,subject_id,verification_type,reviewed_at,expires_on,related_vehicle_id')
      .eq('verification_type','VEHICLE_AUTHORIZATION').in('related_vehicle_id',vehicleIds).eq('status','APPROVED')
      .order('reviewed_at',{ascending:false,nullsFirst:false}):Promise.resolve({data:[],error:null})
  ]);
  const secondaryError=vehicleDocumentResult.error||authorizationDocumentResult.error;
  if(secondaryError)throw new Error('SUPABASE_PUBLIC_PROVIDER_DETAIL_FAILED',{cause:secondaryError});
  const vehicleDocuments=vehicleDocumentResult.data||[],authorizations=authorizationDocumentResult.data||[];
  const providerKind=transporterKind(page.operating_model)||(owner.kind==='ORGANIZATION'?'FLEET_TRANSPORTER':'SELF_MANAGED_DRIVER');
  const accountIsDemo=owner.example;
  const trucks=vehicles.map(vehicle=>{
    const personalOwner=owner.kind==='PROVIDER_PROFILE'&&owner.profile.user_id===vehicle.assigned_driver_id;
    const currentPairings=authorizations.filter(doc=>doc.related_vehicle_id===vehicle.id&&
      doc.subject_type===(personalOwner?'PROVIDER_PROFILE':'DRIVER')&&doc.subject_id===(personalOwner?owner.id:vehicle.assigned_driver_id));
    return {authority:vehicle.authority,platform_number:vehicle.platform_number,make:vehicle.make,model:vehicle.model,
      cargo_configuration:vehicle.cargo_configuration||vehicle.category,
      truck_verification_badges:publicVehicleAuthorityBadges(vehicle.authority,truckDocumentBadges(
        vehicleDocuments.filter(doc=>doc.subject_id===vehicle.id),currentPairings,vehicle.id,vehicle.platform_number)),capacity:null};
  });
  const reviewSummary=reviewSummaryResult.data||{};
  const providerBadges=verificationBadges(owner.kind,providerVerificationResult.data||[]);
  const contact=publishedProviderContacts(page,providerKind==='FLEET_TRANSPORTER',accountIsDemo);
  const providerHandle=owner.organization?.handle||owner.profile?.handle;
  const providerName=page.account_name||page.public_name||owner.organization?.name||providerHandle;
  return {account_is_demo:accountIsDemo,account_name:providerName,manager_name:page.manager_name||null,name:providerName,handle:providerHandle,headline:page.headline,about:page.about,services:'',
    city:owner.organization?.city||'',theme_primary:page.theme_primary,theme_accent:page.theme_accent,
    cover_video_id:page.cover_video_id,youtube_video_id:page.youtube_video_id,
    contact_phone:contact.phone,contact_whatsapp:contact.whatsapp,
    contact_email:!accountIsDemo&&page.show_contact_email?page.contact_email:null,
    contact_website:!accountIsDemo&&page.show_contact_website?page.contact_website:null,
    provider_organization_id:owner.organization?.id||null,provider_profile_id:owner.profile?.id||null,
    profile_image_url:page.has_profile_image?`/api/public/providers/${encodeURIComponent(providerHandle)}/image?v=${encodeURIComponent(page.profile_image_updated_at||'1')}`:seededTransporterPortraitUrl(page.profile_image_preset),
    provider_kind:providerKind,provider_kind_label:transporterKindLabel(providerKind),authoritySummary:vehicleResult.authority_summary,
    directory_history:page.directory_history||null,
    fleet_page:{page:vehicleResult.page,pageCount:vehicleResult.page_count,total:options.includeVehicleDetails===false?(page.directory_truck_count??vehicleResult.total):vehicleResult.total,pageSize:vehicleResult.page_size},
    vehicles:trucks.map(({capacity:unusedCapacity,...vehicle})=>vehicle),trucks,capacities:[],reviews:[],
    regular_service:null,
    verification_badges:providerBadges,review_count:Number(reviewSummary.review_count||0),
    average_rating:reviewSummary.average_rating==null?null:Number(reviewSummary.average_rating)};
}
