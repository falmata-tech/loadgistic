import type {SupabaseClient} from '@supabase/supabase-js';

// This RPC projects only the authenticated caller. Bind it to the identity the
// route just verified before allowing a new membership or workspace to be created.
export async function hasChosenPersonalUsername(client:Pick<SupabaseClient,'rpc'>,actorId:string):Promise<boolean>{
 const {data,error}=await client.rpc('current_user_projection');
 if(error)throw Error('USERNAME_STATE_UNAVAILABLE',{cause:error});
 return data?.id===actorId&&data.username_chosen===true;
}
