import {
  addSupabaseProviderRegularCapacity,getSupabaseProviderCapacityWorkspace,
  publishSupabaseProviderCapacity,refreshSupabaseProviderCapacityLocation,
  removeSupabaseProviderRegularCapacity,setSupabaseProviderAssignedVehicleDuty
} from './provider-capacity/supabase.js';

/** @typedef {{vehicleId:string,expectedDriverId:string}} RegularCapacityScope */

export async function getProviderCapacityWorkspace(user){
  return getSupabaseProviderCapacityWorkspace(user);
}

/** A failed workspace read must never be rendered as an empty fleet. */
export function capacityReadUnavailable(/** @type {unknown} */ error){
  if(error instanceof Error&&(
    error.message==='SUPABASE_PROVIDER_CAPACITY_WORKSPACE_FAILED'
    ||error.message==='CAPACITY_REVIEWS_UNAVAILABLE'
  ))return null;
  throw error;
}

/** Read only the caller-authorized selected truck's expected current pair. */
export async function getProviderRegularCapacity(user,/** @type {RegularCapacityScope} */ scope){
  const workspace=await getSupabaseProviderCapacityWorkspace(user);
  const vehicle=workspace.vehicles.find(vehicle=>vehicle.id===scope.vehicleId);
  if(!vehicle)throw new Error('NOT_FOUND');
  if(!scope.expectedDriverId||vehicle.assigned_driver?.id!==scope.expectedDriverId)throw new Error('TRUCK_DRIVER_CHANGED');
  return {preferredCoverage:workspace.preferredCoverage.filter(signal=>signal.vehicle_id===scope.vehicleId&&signal.driver_user_id===scope.expectedDriverId).slice(0,1)};
}

export async function publishProviderCapacity(user,input){
  return publishSupabaseProviderCapacity(user,input);
}

export async function refreshProviderCapacityLocation(user,input){
  return refreshSupabaseProviderCapacityLocation(user,input);
}

export async function setProviderAssignedVehicleDuty(user,vehicleId,onDuty,input={}){
  return setSupabaseProviderAssignedVehicleDuty(user,vehicleId,onDuty,input);
}

export async function addProviderRegularCapacity(user,input,replaceId=/** @type {string|null} */(null)){
  return addSupabaseProviderRegularCapacity(user,input,replaceId);
}

export async function removeProviderRegularCapacity(user,id,/** @type {RegularCapacityScope} */ scope){
  return removeSupabaseProviderRegularCapacity(user,id,scope);
}
