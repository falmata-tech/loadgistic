import {capacityFilterValue} from './capacity-filter-values.js';

const names=['origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm',
  'directionMode','currentArea','currentAreaPlaceRef','currentAreaRadiusKm','vehicleCategory','provider'];
const searchable=['origin','originPlaceRef','destination','destinationPlaceRef','currentArea','currentAreaPlaceRef','vehicleCategory','provider'];

/** @returns {Record<string,string>} */
export function savedLaneFilters(value) {
  const filters={};
  for (const name of names) {
    const text=typeof value?.[name]==='string'?value[name].trim():'';
    if(!text)continue;
    if(text.length>(name==='vehicleCategory'?2048:150))throw Error('INVALID_BUSINESS_INPUT');
    if(name==='vehicleCategory')filters[name]=capacityFilterValue(name,text);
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
  return searchable.some(name=>filters[name])?filters:{};
}
