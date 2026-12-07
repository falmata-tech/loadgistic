import {fleetRosterFilters} from './fleet-roster.js';

// Keep redirects inside Fleet and retain only known UI state, never arbitrary URLs.
export function fleetReturnPath(value,fallback='/app/fleet'){
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||value.includes('\\'))return fallback;
  const url=new URL(value,'https://fleet.invalid');
  if(!/^\/app\/fleet(?:\/[a-f0-9-]{36})?$/.test(url.pathname)&&url.pathname!=='/app/home/vehicles')return fallback;
  const params=new URLSearchParams();
  for(const key of ['truckPage','driverPage','retiredPage'])if(/^[1-9][0-9]{0,4}$/.test(url.searchParams.get(key)||''))params.set(key,url.searchParams.get(key));
  const roster=fleetRosterFilters({query:url.searchParams.get('vehicleQuery'),publication:url.searchParams.get('publication'),space:url.searchParams.get('space')});
  if(roster.query)params.set('vehicleQuery',roster.query);
  if(roster.publication)params.set('publication',roster.publication);
  if(roster.space)params.set('space',roster.space);
  for(const key of ['vehicle','driver','mapVehicle'])if(/^[a-f0-9-]{36}$/.test(url.searchParams.get(key)||''))params.set(key,url.searchParams.get(key));
  const choices={layout:['map','list'],view:['trucks','drivers','devices','signals','details','documents','location'],scope:['retired'],task:['assignment','documents','contact']};
  for(const [key,values] of Object.entries(choices))if(values.includes(url.searchParams.get(key)))params.set(key,url.searchParams.get(key));
  return url.pathname+(params.size?`?${params}`:'')+(url.hash==='#driver-access'?'#driver-access':'');
}

export function fleetLifecycleReturnPath(value,id,action,success=false){
  const fallback='/app/fleet';
  if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return fallback;
  const requested=fleetReturnPath(value,'');
  if(!requested)return fallback;
  const url=new URL(requested,'https://fleet.invalid');
  const vehiclePath='/app/fleet/'+id;
  const restore=action==='RESTORE';
  if(restore&&url.pathname!=='/app/home/vehicles'&&url.pathname!=='/app/fleet')return fallback;
  if(!restore&&url.pathname!==vehiclePath)return fallback;
  if(!success)return requested;
  const params=new URLSearchParams();
  for(const key of ['truckPage','vehicleQuery','publication','space','layout','mapVehicle']){
    const selected=url.searchParams.get(key);
    if(selected)params.set(key,selected);
  }
  if(restore)params.set('view','details');
  return (restore?vehiclePath:'/app/home/vehicles')+(params.size?'?'+params:'');
}
