export const metadata={"title":"Update vehicle capacity","description":"Confirm this vehicle’s available space and current or planned routes.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect,notFound} from 'next/navigation';
import {z} from 'zod';
import {requireUser} from '@/lib/auth';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {visibilitySnapshot} from '@/lib/handover-alert-server';

export default async function CapacityUpdateLink({params}:{params:Promise<{vehicleId:string}>}){
 const actor=await requireUser(['DRIVER','TRANSPORTER'],{allowLimited:true});
 const {vehicleId}=await params;
 if(!z.string().uuid().safeParse(vehicleId).success)notFound();
 const snapshot=await visibilitySnapshot(actor.id,{present:true});
 if(!snapshot.items.some(item=>item.id===vehicleId&&item.approvalKind!=='DIRECTORY_BASE'))redirect('/app/home');
 const {data:owns,error}=await createSupabaseAdminClient().rpc('fleet_actor_can_use_vehicle',{actor_user_id:actor.id,target_vehicle_id:vehicleId,owner_required:true});
 if(error)throw Error('CAPACITY_ACCESS_UNAVAILABLE');
 redirect(owns?'/app/fleet/'+vehicleId:'/app/home');
}
