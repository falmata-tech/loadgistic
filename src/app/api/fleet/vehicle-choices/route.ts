import {getCurrentUser} from '@/lib/auth';
import {canManageProviderVehicles,getFleetVehiclePage} from '@/lib/fleet.js';

const headers={'Cache-Control':'private, no-store'};

export async function GET(request:Request){
 const user=await getCurrentUser();
 if(!user)return Response.json({error:'UNAUTHENTICATED'},{status:401,headers});
 if(!canManageProviderVehicles(user))return Response.json({error:'FORBIDDEN'},{status:403,headers});
 const params=new URL(request.url).searchParams;
 const query=params.get('q')??'',page=params.get('page')??'1';
 if(params.getAll('q').length>1||params.getAll('page').length>1||!/^\d{1,5}$/.test(page)||Number(page)<1||query.length>80)
  return Response.json({error:'INVALID_VEHICLE_PAGE'},{status:400,headers});
 try{
  return Response.json(await getFleetVehiclePage(user,{page,pageSize:10,filters:{query},optionsOnly:true}),{headers});
 }catch(error){
  const denied=error instanceof Error&&['FORBIDDEN','SUBSCRIPTION_ACCESS_REQUIRED'].includes(error.message);
  return Response.json({error:denied?'FORBIDDEN':'FLEET_VEHICLES_UNAVAILABLE'},{status:denied?403:503,headers});
 }
}
