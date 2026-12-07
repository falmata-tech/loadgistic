import {createSupabaseAdminClient} from './supabase-adapter.js';
import {canManageProviderVehicles} from './fleet.js';
import {projectFleetMap} from './fleet-map.js';

/** Contacts are private to this caller-owned fleet. IDs originate only from the
 * already-authorized workspace; neither a request's IDs nor a public provider
 * handle may choose these profiles. Keep contact queries bounded.
 */
export async function readOwnerFleetMap(user,workspace,client){
 if(!canManageProviderVehicles(user))throw Error('FORBIDDEN');
 client??=createSupabaseAdminClient();
 const ids=[...new Set((workspace.vehicles||[]).map(vehicle=>vehicle.assigned_driver?.id).filter(Boolean))];
 const phones=new Map(),allowed=new Set(ids);
 for(let offset=0;offset<ids.length;offset+=100){
  const {data,error}=await client.from('profiles').select('id,phone').in('id',ids.slice(offset,offset+100));
  if(error)throw Error('FLEET_CONTACTS_UNAVAILABLE');
  for(const row of data||[])if(allowed.has(row.id))phones.set(row.id,typeof row.phone==='string'?row.phone:null);
 }
 return projectFleetMap({...workspace,vehicles:workspace.vehicles.map(vehicle=>({...vehicle,
  assigned_driver:vehicle.assigned_driver?{...vehicle.assigned_driver,phone:phones.get(vehicle.assigned_driver.id)||null}:null}))});
}
