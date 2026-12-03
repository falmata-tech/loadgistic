import {profileVehicleNumber} from './vehicle-number.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Resolve the stable public number to one report. The caller must still use the
// ordinary provider, audience and vehicle filters before returning any details.
export async function capacityIdForVehicleNumber(client,value){
 const number=profileVehicleNumber(value);
 if(!number)return null;
 const vehicle=await client.from('vehicles').select('id').eq('platform_number',number).maybeSingle();
 if(vehicle.error)throw Error('CAPACITY_LINK_UNAVAILABLE');
 if(!vehicle.data)return null;
 const latest=await client.from('capacities').select('id').eq('vehicle_id',vehicle.data.id)
  .order('updated_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle();
 if(latest.error)throw Error('CAPACITY_LINK_UNAVAILABLE');
 return latest.data?.id||null;
}

/** Resolve identity only. The caller must still run its normal authorized,
 * filtered projection; neither of these private rows may be serialized.
 */
export async function currentCapacityLinkFilters(client,filters){
 if(filters.vehicle){
  const capacityId=await capacityIdForVehicleNumber(client,filters.vehicle);
  // Private readers still check the actor's workspace authority on a miss.
  return {...filters,capacityId:capacityId||'00000000-0000-0000-0000-000000000000',vehicleNumberMissing:!capacityId};
 }
 const id=filters.capacityId||filters.truck;
 if(typeof id!=='string'||!uuid.test(id))return filters;
 const source=await client.from('capacities').select('vehicle_id').eq('id',id).maybeSingle();
 if(source.error)throw new Error('CAPACITY_LINK_UNAVAILABLE');
 if(!source.data?.vehicle_id)return filters;
 const latest=await client.from('capacities').select('id').eq('vehicle_id',source.data.vehicle_id)
  .order('updated_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle();
 if(latest.error)throw new Error('CAPACITY_LINK_UNAVAILABLE');
 return latest.data?{...filters,capacityId:latest.data.id}:filters;
}
