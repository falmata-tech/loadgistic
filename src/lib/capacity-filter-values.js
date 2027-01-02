import {isExampleDispatchGroup,matchesExampleDispatchGroup} from './dispatch-examples.js';
import {capacityJourneyWindow} from './capacity-journey.js';

// FEAT-MKT-001: one bounded canonical value per OR group; groups remain ANDed.
export const CAPACITY_FILTER_CHOICES=Object.freeze({
 vehicleCategory:Object.freeze(['Courier motorcycle','Courier car','Cargo van','Pickup truck','Pickup stake body',
  'Mini Open Body Truck','Mini Stake Body Truck','Mini Box Truck','Light Stake Body Truck','Light Box Truck',
  'Medium Stake Body Truck','Medium Box Truck','Heavy Rigid Stake Body Truck','Heavy Rigid Stake Body Truck + Trailer','Tractor + Dry Van Trailer']),
 status:Object.freeze(['EMPTY','PARTIAL','FULL']),loadType:Object.freeze(['FTL','PTL']),
 stopOption:Object.freeze(['MULTI_PICK','MULTI_DROP']),freshness:Object.freeze(['FRESH','UPDATE_NEEDED']),
 locationSource:Object.freeze(['GPS','MOBILE'])
});
const fail=()=>{throw new Error('INVALID_CAPACITY_FILTER');};
export const MAX_CAPACITY_PROVIDERS=32;
export function capacityProviderHandles(value){
 if(value===undefined||value===null||value==='')return[];
 if(typeof value!=='string'&&!Array.isArray(value)||typeof value==='string'&&value.length>MAX_CAPACITY_PROVIDERS*65)fail();
 const parts=Array.isArray(value)?value:value.split(',');
 if(parts.length>MAX_CAPACITY_PROVIDERS)fail();
 return [...new Set(parts.map(part=>{
  if(typeof part!=='string'||!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(part))fail();
  return part.toLowerCase();
 }))].sort();
}
function minimumAvailablePercent(value){
 if(value===undefined||value===null||value==='')return'';
 if(typeof value!=='string'&&typeof value!=='number')fail();
 const token=String(value);
 if(!/^(?:100|[1-9][0-9]?)$/.test(token))fail();
 return token;
}
export function capacityFilterValues(key,value){
 if(!Object.hasOwn(CAPACITY_FILTER_CHOICES,key))fail();
 if(value===undefined||value===null||value==='')return[];
 if(typeof value!=='string'&&!Array.isArray(value))fail();
 if(typeof value==='string'&&value.length>2048)fail();
 if(typeof value==='string'&&value.trim()==='')return[];
 const parts=Array.isArray(value)?value:value.split(',');
 if(parts.length>32)fail();
 const values=parts.map(part=>{
  if(typeof part!=='string'||part.length>128||part.trim()==='')fail();
  const token=key==='vehicleCategory'?part.trim():part.trim().toUpperCase();
  if(!CAPACITY_FILTER_CHOICES[key].includes(token))fail();return token;
 });
 return [...new Set(values)].sort();
}
export function capacityFilterValue(key,values){return capacityFilterValues(key,values).join(',');}
export function parseCapacityFilterValues(value,key){return capacityFilterValue(key,value)||null;}
export function canonicalCapacityFilters(filters={}){
 const result=Object.fromEntries(Object.keys(CAPACITY_FILTER_CHOICES).map(key=>[key,capacityFilterValue(key,filters[key])]));
 if(filters.routeScope){if(!['CURRENT','PLANNED','PREFERRED'].includes(filters.routeScope))fail();result.routeScope=filters.routeScope;}
 if(filters.dispatchGroup!==undefined&&filters.dispatchGroup!==null&&filters.dispatchGroup!==''){
  if(typeof filters.dispatchGroup!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(filters.dispatchGroup))fail();
  result.dispatchGroup=filters.dispatchGroup.toLowerCase();
 }
 const providers=capacityProviderHandles(filters.providers);
 if(providers.length)result.providers=providers.join(',');
 result.minAvailablePercent=minimumAvailablePercent(filters.minAvailablePercent);
 try{
  const journey=capacityJourneyWindow(filters.departAfter,filters.arriveBy);
  if(journey.start)result.departAfter=journey.start;
  if(journey.end)result.arriveBy=journey.end;
 }catch{return fail();}
 if(result.routeScope==='PREFERRED'){
  if(!['ROUTE','RADIUS'].includes(filters.geometry)||[result.status,result.loadType,result.minAvailablePercent,result.departAfter,result.arriveBy,result.freshness,result.stopOption,result.locationSource].some(Boolean))fail();
  result.geometry=filters.geometry;
 }
 if(result.loadType==='FTL'&&result.status==='PARTIAL')fail();
 return result;
}
// Only the bounded guest roster gets illustrative vehicle groups. Intersect
// with the user's explicit vehicle choices before pagination. An empty
// intersection must never be passed to SQL as an unrestricted category.
export function exampleVehicleCategories({exampleGroup,vehicleCategory}){
 if(!isExampleDispatchGroup(exampleGroup)||!exampleGroup)fail();
 const narrowed=capacityFilterValues('vehicleCategory',vehicleCategory);
 const allowed=narrowed.length?narrowed:CAPACITY_FILTER_CHOICES.vehicleCategory;
 return allowed.filter(choice=>matchesExampleDispatchGroup(exampleGroup,choice)).sort().join(',');
}
export function capacityFilterParams(params,{business=false,example=false}={}){
 const seen=new Set();for(const [key]of params){if(seen.has(key))fail();seen.add(key);}
 // A single transporter link and a multi-transporter workspace filter have
 // distinct scopes. The map also sends provider='' when showing everyone.
 if(params.get('provider'))capacityProviderHandles([params.get('provider')]);
 const exampleGroup=params.get('exampleGroup');
 if(exampleGroup!==null&&(!example||business||!isExampleDispatchGroup(exampleGroup)))fail();
 const input={};
 for(const key of Object.keys(CAPACITY_FILTER_CHOICES)){
  const values=params.getAll(key);if(values.length>1)fail();input[key]=values[0]||'';
 }
 const minimum=params.getAll('minAvailablePercent');if(minimum.length>1)fail();
 input.routeScope=params.get('routeScope')||'';
 input.providers=params.get('providers')||'';
 input.dispatchGroup=params.get('dispatchGroup')||'';
 if(!business&&(input.dispatchGroup||input.providers||input.routeScope==='PREFERRED'))fail();
 if(input.routeScope==='PREFERRED'){
  input.geometry=params.get('geometry')||'';
  const inactive=input.geometry==='RADIUS'
   ?['origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm','directionMode']
   :['currentArea','currentAreaPlaceRef','currentAreaRadiusKm'];
  if([...inactive,'photoPresent','photoMaxAgeHours','truckCity','truckCityPlaceRef','truckLocationRadiusKm','nearLat','nearLng','nearRadiusKm'].some(key=>params.get(key)))fail();
 }
 input.minAvailablePercent=minimum[0]||'';
 input.departAfter=params.get('departAfter')||'';
 input.arriveBy=params.get('arriveBy')||'';
 const selections=canonicalCapacityFilters(input);
 return exampleGroup?{...selections,exampleGroup}:selections;
}
export function capacityFilterRecord(record,options){
 const params=new URLSearchParams();
 for(const [key,value]of Object.entries(record)){
  if(value===undefined)continue;if(typeof value!=='string')fail();params.append(key,value);
 }
 return capacityFilterParams(params,options);
}

export function capacityCompatibilityParams(input){
 const params=new URLSearchParams({view:'private'});
 const ambiguousPartner=['partners','partnerQuery','workspace'].some(key=>Array.isArray(input[key])&&input[key].length>1);
 for(const [key,value] of Object.entries(input)){
  if(key==='view'||key==='loadType'||value===undefined)continue;
  if(key==='providers'||Object.hasOwn(CAPACITY_FILTER_CHOICES,key)){
   const requested=Array.isArray(value)?value.join(','):value;
   try{
    const canonical=key==='providers'?capacityProviderHandles(requested).join(','):capacityFilterValue(key,requested);
    if(canonical)params.set(key,canonical);
   }catch{params.set(key,requested);}
   continue;
  }
  // Partner navigation reads its intent before the Dispatch filter validator.
  // An ambiguous binding must reach that validator without a usable intent.
  if(key==='partners'&&ambiguousPartner)params.append(key,'');
  for(const item of Array.isArray(value)?value:[value])params.append(key,item);
 }
 return params;
}
