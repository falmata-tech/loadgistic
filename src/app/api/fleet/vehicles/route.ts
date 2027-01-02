import {NextRequest,NextResponse} from 'next/server.js';
import {getCurrentUser} from '@/lib/auth';
import {createProviderVehicle} from '@/lib/fleet.js';
import {errorMessage} from '@/lib/errors';
import {redirectWith,text} from '@/lib/redirects';

export async function POST(request:NextRequest){
  const asJson=request.headers.get('accept')==='application/json';
  const user=await getCurrentUser();
  if(!user)return asJson?NextResponse.json({error:'Sign in to continue.'},{status:401}):NextResponse.redirect(new URL('/login',request.url),303);
  const form=await request.formData();
  try{
    const vehicle=await createProviderVehicle(user,{
      make:text(form,'make'),model:text(form,'model'),
      cargoConfiguration:text(form,'cargoConfiguration'),plate:text(form,'plate'),
      trailerInterchangeable:text(form,'vehicleKind')==='INTERCHANGEABLE_TRACTOR',
      useBasis:text(form,'useBasis'),replaceVehicleId:text(form,'replaceVehicleId'),replacementConfirmed:text(form,'replacementConfirmed')==='on',
      supportedTrailerConfigurations:form.getAll('supportedTrailerConfigurations').map(String)
    });
    if(!vehicle?.id)throw Error('SUPABASE_VEHICLE_CREATE_FAILED');
    const destination=`/app/fleet/${vehicle.id}`;
    const message=text(form,'replaceVehicleId')?'Vehicle changed. Add fresh location and capacity for this vehicle.':'Vehicle added. Complete its capacity and document details when ready.';
    return asJson?NextResponse.json({ok:true,destination,message},{status:201}):redirectWith(request,destination,'success',message);
  }catch(error){
    if(asJson){
      const code=error instanceof Error?error.message:'';
      const status=['FORBIDDEN','VEHICLE_OWNER_INACTIVE','SUBSCRIPTION_ACCESS_REQUIRED'].includes(code)?403:
        code.startsWith('INVALID_')?400:['SINGLE_TRUCK_LIMIT','TRUCK_CHANGE_REQUIRED','TRUCK_CHANGED','TRUCK_CHANGE_CONFIRMATION_REQUIRED','TRUCK_HAS_ACTIVE_TRACKING','AGREEMENT_GPS_LOCKED','GPS_DEVICE_HAS_ACTIVE_TRACKING','NOT_INTERCHANGEABLE_TRACTOR','INCOMPATIBLE_TRAILER_CONFIGURATION'].includes(code)?409:500;
      return NextResponse.json({error:errorMessage(error)},{status});
    }
    const replacement=text(form,'replaceVehicleId');
    return redirectWith(request,'/app/fleet/new'+(/^[0-9a-f-]{36}$/i.test(replacement)?'?replace='+replacement:''),'error',errorMessage(error));
  }
}
