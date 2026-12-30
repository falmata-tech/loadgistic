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

// Once removed, the driver's record is no longer accessible. Return to the
// originating roster (including a vehicle being assigned), never the editor.
export function fleetDriverRemovalReturnPath(value,driverId){
  const fallback='/app/home/vehicles?view=drivers';
  const safe=fleetReturnPath(value,'');
  if(!safe||!driverId)return fallback;
  const {pathname,searchParams}=new URL(safe,'https://fleet.invalid');
  if(!['/app/fleet','/app/home/vehicles'].includes(pathname)||searchParams.get('driver')!==driverId)return fallback;
  for(const key of ['driver','task','scope','retiredPage'])searchParams.delete(key);
  searchParams.set('view','drivers');
  return pathname+'?'+searchParams;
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

// Sharing is managed by Partners. Only restore the map or capacity editor
// that opened it, and never carry one vehicle's selection into another.
export function vehicleSharingReturnPath(value,vehicleId){
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(vehicleId))return '';
  if(value==='/app/home')return value;
  const safe=fleetReturnPath(value,'');
  if(!safe)return '';
  const {pathname,searchParams:params}=new URL(safe,'https://fleet.invalid');
  const pin=params.get('mapVehicle');
  if(pin&&pin!==vehicleId)return '';
  if(params.has('scope')||params.has('task')||params.has('vehicle')||params.has('driver'))return '';
  // A fleet vehicle's default tab is Capacity signals.
  if(pathname==='/app/fleet/'+vehicleId&&(!params.has('view')||params.get('view')==='signals'))return safe;
  const fleet=pathname==='/app/home/vehicles'||pathname==='/app/fleet';
  return fleet&&pin===vehicleId&&params.get('layout')==='map'&&!params.has('view')?safe:'';
}

export function vehicleSharingHref(vehicleId,origin='',success=''){
  const params=new URLSearchParams({view:'vehicles',vehicle:vehicleId});
  const returnTo=vehicleSharingReturnPath(origin,vehicleId);
  if(returnTo)params.set('returnTo',returnTo);
  if(success)params.set('success',success);
  return '/app/network?'+params;
}
