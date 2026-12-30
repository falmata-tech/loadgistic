import {NextRequest,NextResponse} from 'next/server.js';
import {getCurrentUser} from '@/lib/auth';
import {addFleetDriver} from '@/lib/fleet-driver-management';
import {canManageProviderFleet} from '@/lib/fleet.js';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import {errorMessage} from '@/lib/errors';
import {redirectWith,text} from '@/lib/redirects';
import {checkRateLimit} from '@/lib/rate-limit';

export async function POST(request:NextRequest){
  const asJson=request.headers.get('accept')==='application/json';
  const user=await getCurrentUser();
  if(!user)return asJson?NextResponse.json({error:'Sign in to continue.'},{status:401}):NextResponse.redirect(new URL('/login',request.url),303);
  const form=await request.formData();
  const returnTo=fleetReturnPath(text(form,'returnTo'),'/app/fleet?view=drivers');
  const addPath=`/app/fleet/drivers/new?${new URLSearchParams({returnTo})}`;
  const fail=(status:number,message:string)=>asJson?NextResponse.json({error:message},{status}):redirectWith(request,addPath,'error',message);
  try{
    if(!canManageProviderFleet(user))return fail(403,errorMessage(Error('FORBIDDEN')));
    const rate=await checkRateLimit(`fleet-driver-add:${user.id}`,20,10*60_000);
    if(!rate.allowed)return fail(429,'Please wait before adding more drivers.');
    await addFleetDriver(user.id,{email:text(form,'email'),name:text(form,'name'),phone:text(form,'phone')});
    const message='Driver added. You can assign a vehicle now; email verification happens when they sign in.';
    return asJson?NextResponse.json({ok:true,destination:returnTo,message},{status:201}):redirectWith(request,returnTo,'success',message);
  }catch(error){
    const code=error instanceof Error?error.message:'';
    const status=code==='FORBIDDEN'?403:code==='INVALID_DRIVER_CONTACT'?400:
      ['DRIVER_ALREADY_IN_FLEET','DRIVER_ACCOUNT_CONFLICT','INVITATION_LIMIT_REACHED'].includes(code)?409:500;
    return fail(status,errorMessage(error));
  }
}
