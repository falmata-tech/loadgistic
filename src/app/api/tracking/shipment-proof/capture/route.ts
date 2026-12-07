import {z} from 'zod';
import {businessActorIdentity,businessBody,businessFailure,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {beginTrackingProofCapture} from '@/lib/provider-tracking.js';
import {cameraProofStatus} from '@/lib/provider-tracking/proof-photo';
import {mobileFailure} from '@/lib/mobile/server';
import {trackingFailure} from '@/lib/mobile/tracking-server';

export const runtime='nodejs';

const captureInput=z.object({shipmentId:z.string().uuid(),status:cameraProofStatus}).strict();

export async function POST(request:Request){
  try{
    const actor=await businessActorIdentity(request);
    await businessLimit(actor.id,'tracking-proof-capture',20);
    const input=captureInput.safeParse(await businessBody(request));
    if(!input.success)throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
    try{
      return businessJson(await beginTrackingProofCapture(actor.id,input.data.shipmentId,input.data.status),201);
    }catch(error){
      try{trackingFailure(error);}catch(failure){return mobileFailure(failure);}
    }
  }catch(error){return businessFailure(error);}
}
