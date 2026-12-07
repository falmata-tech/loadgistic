import {getCurrentUser} from '@/lib/auth';
import {canManageProviderVehicles} from '@/lib/fleet.js';
import {getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {readOwnerFleetMap} from '@/lib/fleet-map-server.js';

const headers={'Cache-Control':'private, no-store'};
export async function GET(){
 try{
 const user=await getCurrentUser();
 if(!user)return Response.json({error:'Please sign in.'},{status:401,headers});
 if(!canManageProviderVehicles(user))return Response.json({error:'You do not have access to this fleet.'},{status:403,headers});
 return Response.json({actorId:user.id,items:await readOwnerFleetMap(user,await getProviderCapacityWorkspace(user))},{headers});
 }catch{return Response.json({error:'Could not refresh your fleet. Please try again.'},{status:503,headers});}
}
