import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {fleetRosterFilters} from '../fleet-roster.js';

const VEHICLE_ERRORS=[
  'SINGLE_TRUCK_LIMIT','TRUCK_CHANGED','TRUCK_CHANGE_CONFIRMATION_REQUIRED','TRUCK_CHANGE_REQUIRED','INVALID_VEHICLE_USE_BASIS','TRUCK_HAS_ACTIVE_TRACKING','AGREEMENT_GPS_LOCKED','GPS_DEVICE_HAS_ACTIVE_TRACKING',
  'VEHICLE_OWNER_INACTIVE',
  'FORBIDDEN','SUBSCRIPTION_ACCESS_REQUIRED','INVALID_VEHICLE_INPUT','INVALID_VEHICLE_MAKE',
  'INVALID_VEHICLE_MODEL','INVALID_VEHICLE_PLATE','INVALID_VEHICLE_CONFIGURATION',
  'INVALID_TRAILER_CONFIGURATION','NOT_INTERCHANGEABLE_TRACTOR','INCOMPATIBLE_TRAILER_CONFIGURATION','NOT_FOUND'
];

function vehicleError(error){
  const message=String(error?.message||'');
  return new Error(VEHICLE_ERRORS.find(code=>message.includes(code))||'SUPABASE_VEHICLE_CREATE_FAILED',{cause:error});
}

export async function getSupabaseFleetVehiclePage(user,options={}){
  const {query,publication,space}=fleetRosterFilters(options.filters);
  const requestedPage=Number(options.page),requestedSize=Number(options.pageSize);
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('fleet_vehicle_page',{
    actor_user_id:user.id,
    requested_page:Number.isSafeInteger(requestedPage)&&requestedPage>=1&&requestedPage<=100000?requestedPage:1,
    requested_limit:Number.isSafeInteger(requestedSize)&&requestedSize>=1?Math.min(30,requestedSize):10,
    search_text:query,publication_filter:publication,reported_only:space==='REPORTED',
    exact_vehicle_id:options.vehicleId??null,options_only:options.optionsOnly===true
  });
  if(error){
    const code=String(error?.message||'');
    throw new Error(VEHICLE_ERRORS.find(value=>code.includes(value))||'SUPABASE_FLEET_VEHICLE_PAGE_FAILED',{cause:error});
  }
  if(!Array.isArray(data?.items)||!Number.isSafeInteger(data.activeTotal)||!Number.isSafeInteger(data.total))
    throw new Error('SUPABASE_FLEET_VEHICLE_PAGE_FAILED');
  if(options.optionsOnly||!data.items.length)return {...data,capacities:[]};
  const items=data.items.map(({capacity,...vehicle})=>({...vehicle,
    external_sharing_permitted:vehicle.authority?.externallyShareable}));
  return {...data,items,capacities:data.items.flatMap(vehicle=>vehicle.capacity?[vehicle.capacity]:[])};
}

export async function createSupabaseProviderVehicle(user,input={}){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('create_provider_vehicle',{actor_user_id:user.id,command:{
    make:String(input.make||'').trim(),model:String(input.model||'').trim(),
    cargo_configuration:String(input.cargoConfiguration||'').trim(),plate:String(input.plate||'').trim(),
    trailer_interchangeable:Boolean(input.trailerInterchangeable),
    use_basis:input.useBasis||null,replace_vehicle_id:input.replaceVehicleId||null,replacement_confirmed:input.replacementConfirmed===true,
    supported_trailer_configurations:Array.isArray(input.supportedTrailerConfigurations)
      ?input.supportedTrailerConfigurations.map(value=>String(value||'').trim()).filter(Boolean):[]
  }});
  if(error)throw vehicleError(error);
  return data;
}

export async function setSupabaseProviderVehicleAttachedTrailer(user,vehicleId,cargoConfiguration){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('set_provider_vehicle_attached_trailer',{actor_user_id:user.id,command:{
    vehicle_id:String(vehicleId||''),cargo_configuration:String(cargoConfiguration||'').trim()
  }});
  if(error)throw vehicleError(error);
  return data;
}

export async function updateSupabaseProviderVehicleDetails(user,vehicleId,input){
  const {data,error}=await createSupabaseAdminClient().rpc('update_provider_vehicle_details',{
    actor_user_id:user.id,command:{vehicle_id:vehicleId,make:input.make,model:input.model,
      plate:input.plate,cargo_configuration:input.cargoConfiguration,use_basis:input.useBasis||null}
  });
  if(error)throw vehicleError(error);
  return data;
}
