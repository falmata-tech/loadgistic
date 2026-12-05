import {capacityFilterRecord,capacityFilterValue,capacityProviderHandles} from './capacity-filter-values.js';

const names=['origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm',
  'directionMode','currentArea','currentAreaPlaceRef','currentAreaRadiusKm','vehicleCategory','provider','providers','routeScope','geometry'];
const searchable=['origin','originPlaceRef','destination','destinationPlaceRef','currentArea','currentAreaPlaceRef','vehicleCategory','provider','providers','routeScope'];

/** @returns {Record<string,string>} */
export function savedLaneFilters(value) {
  const filters={};
  for (const name of names) {
    const text=typeof value?.[name]==='string'?value[name].trim():'';
    if(!text)continue;
    if(name!=='providers'&&text.length>(name==='vehicleCategory'?2048:150))throw Error('INVALID_BUSINESS_INPUT');
    if(name==='vehicleCategory')filters[name]=capacityFilterValue(name,text);
    else if(name==='providers'){
      try{filters[name]=capacityProviderHandles(text).join(',');}catch{throw Error('INVALID_BUSINESS_INPUT');}
    }
    else if(name==='provider'){
      if(!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(text))throw Error('INVALID_BUSINESS_INPUT');
      filters[name]=text;
    }else if(name.endsWith('RadiusKm')){
      if(!/^\d{1,3}$/.test(text)||Number(text)<1||Number(text)>300)throw Error('INVALID_BUSINESS_INPUT');
      filters[name]=text;
    }else if(name==='directionMode'){
      if(!['DIRECT','EITHER'].includes(text))throw Error('INVALID_BUSINESS_INPUT');
      filters[name]=text;
    }else filters[name]=text;
  }
  try{capacityFilterRecord(filters,{business:true});}catch{throw Error('INVALID_BUSINESS_INPUT');}
  if(filters.routeScope!=='PREFERRED')delete filters.geometry;
  return searchable.some(name=>filters[name])?filters:{};
}
