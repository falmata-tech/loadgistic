import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { createProviderShipment } from '@/lib/provider-tracking.js';
import { errorMessage } from '@/lib/errors';
import { text } from '@/lib/redirects';

export const runtime='nodejs';

export async function POST(request:NextRequest){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:'Sign in to start Tracking.'},{status:401});
  const form=await request.formData();
  const passingPlaceRef=text(form,'passingPlaceRef');
  if(text(form,'passing')&&!passingPlaceRef){
    return NextResponse.json({error:'Choose a passing-through city from the search results.'},{status:400});
  }
  let created;
  try{
    created=await createProviderShipment(user,{
      vehicleId:text(form,'vehicleId'),
      origin:text(form,'origin'),originPlaceRef:text(form,'originPlaceRef'),
      passingPlaceRef,
      destination:text(form,'destination'),destinationPlaceRef:text(form,'destinationPlaceRef'),
      cargoSummary:text(form,'cargoSummary'),customerEmail:text(form,'customerEmail'),
      additionalRecipientEmails:text(form,'additionalRecipientEmails').split(/[\s,;]+/).filter(Boolean),
      expectedPickupDate:text(form,'expectedPickupDate'),expectedDeliveryDate:text(form,'expectedDeliveryDate'),
      trackingMode:text(form,'trackingMode')
    });
  }catch(error){
    const code=error instanceof Error?error.message:'';
    const status=code==='SUPABASE_PROVIDER_TRACKING_CREATE_FAILED'?503:['TRACKING_USE_CONFLICT','VEHICLE_TRACKING_REVIEW_HOLD','VEHICLE_DEDICATED'].includes(code)?409:400;
    return NextResponse.json({error:errorMessage(error)},{status,headers:{'cache-control':'no-store'}});
  }
  return NextResponse.json(created,{status:201,headers:{'cache-control':'no-store'}});
}
