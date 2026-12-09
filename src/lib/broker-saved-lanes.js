import {capacityFilterRecord} from './capacity-filter-values.js';
import {CAPACITY_FILTER_PRESENTATION} from './capacity-filter-presentation.ts';
import {privatePhotoFilterValues} from './business-capacity/photo-filter.js';

const places=[['origin','originRadiusKm'],['destination','destinationRadiusKm'],['currentArea','currentAreaRadiusKm'],['truckCity','truckLocationRadiusKm']];
const selections=['vehicleCategory','status','stopOption','freshness','locationSource','minAvailablePercent','providers','routeScope','geometry'];
const names=[...places.flatMap(([place,radius])=>[place,`${place}PlaceRef`,radius]),...selections,
  'directionMode','provider','photoPresent','photoMaxAgeHours',...CAPACITY_FILTER_PRESENTATION.documents.groups.map(group=>group.key)];
const invalid=()=>{throw Error('INVALID_BUSINESS_INPUT');};

/** @returns {Record<string,string>} */
export function savedLaneFilters(value,{strict=false}={}) {
  if(strict&&Object.entries(value).some(([name,filter])=>!names.includes(name)||typeof filter!=='string'))invalid();
  const filters={};
  for (const name of names) {
    const text=typeof value?.[name]==='string'?value[name].trim():'';
    if(!text)continue;
    if(name!=='providers'&&text.length>(name==='vehicleCategory'?2048:150))invalid();
    filters[name]=text;
  }
  const hasPlace=place=>Boolean(filters[place]||filters[`${place}PlaceRef`]);
  for(const [place,radius] of places){
    if(!hasPlace(place))delete filters[radius];
    else if(filters[radius]){
      const value=Number(filters[radius]);
      if(!/^\d{1,3}$/.test(filters[radius])||value<1||value>300)invalid();
      // Older records accepted 1–4 km, which Dispatch interpreted as its default radius.
      if(value<5)delete filters[radius];
    }
  }
  if(!hasPlace('origin')&&!hasPlace('destination'))delete filters.directionMode;
  if(filters.directionMode&&!['DIRECT','EITHER'].includes(filters.directionMode))invalid();
  if(filters.provider&&!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(filters.provider))invalid();
  for(const group of CAPACITY_FILTER_PRESENTATION.documents.groups){
    if(!filters[group.key])continue;
    const values=filters[group.key].split(',');
    if(values.some(token=>!group.options.some(([option])=>token===option)))invalid();
    filters[group.key]=[...new Set(values)].sort().join(',');
  }
  try{
    const canonical=capacityFilterRecord(filters,{business:true});
    for(const name of selections)if(canonical[name])filters[name]=canonical[name];
    const photo=privatePhotoFilterValues(filters);
    for(const name of ['photoPresent','photoMaxAgeHours']){
      if(photo[name])filters[name]=photo[name];else delete filters[name];
    }
  }catch{invalid();}
  if(filters.routeScope!=='PREFERRED')delete filters.geometry;
  return filters;
}

export function savedLaneMapParams(filters,workspaceId){
  return {...savedLaneFilters(filters),view:'private',workspace:workspaceId};
}

export function savedLaneFeedback(code){
  if(code==='SAVED_LANE_LIMIT')return 'Remove a saved lane before adding another.';
  if(code==='BUSINESS_FORBIDDEN')return 'You do not have access to this workspace.';
  if(code==='SIGN_IN_REQUIRED')return 'Sign in to continue.';
  if(code==='RATE_LIMITED')return 'Please wait before trying again.';
  if(code==='INVALID_BUSINESS_INPUT')return 'Check the information and try again.';
  return 'Could not load or update saved lanes. Try again.';
}
