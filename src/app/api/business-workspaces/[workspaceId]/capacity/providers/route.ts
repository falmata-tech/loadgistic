import {businessActor,businessFailure,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {listBusinessCapacityProviders} from '@/lib/business-capacity/supabase';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request,{params}:{params:Promise<{workspaceId:string}>}){
 try{
  const actor=await businessActor(request);
  await businessLimit(actor,'capacity-providers',60);
  const items=await listBusinessCapacityProviders(actor,(await params).workspaceId);
  return businessJson({items});
 }catch(error){return businessFailure(error);}
}
