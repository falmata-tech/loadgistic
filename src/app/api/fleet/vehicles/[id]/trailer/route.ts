import {NextRequest,NextResponse} from 'next/server.js';
import {getCurrentUser} from '@/lib/auth';
import {setProviderVehicleAttachedTrailer} from '@/lib/fleet.js';
import {errorMessage} from '@/lib/errors';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import {redirectWith,text} from '@/lib/redirects';

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser();
  if(!user)return NextResponse.redirect(new URL('/login',request.url),303);
  const {id}=await params;
  const form=await request.formData();
  const returnTo=fleetReturnPath(text(form,'returnTo'),`/app/fleet/${id}?view=details`);
  try{
    await setProviderVehicleAttachedTrailer(user,id,text(form,'cargoConfiguration'));
    return redirectWith(request,returnTo,'success','Attached trailer updated.');
  }catch(error){
    return redirectWith(request,returnTo,'error',errorMessage(error));
  }
}
