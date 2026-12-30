import { after } from 'next/server.js';
import { mobileActor, mobileBody, mobileFailure, mobileJson, MobileError } from '@/lib/mobile/server';
import { createTracking, trackingWorkspace } from '@/lib/mobile/tracking-contract';
import { trackingFailure } from '@/lib/mobile/tracking-server';
import { createProviderShipment, getProviderTrackingWorkspace, getProviderTrackingHistory } from '@/lib/provider-tracking.js';
import { deliverPendingShipmentEmails } from '@/lib/email-delivery';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  try {
    const user=await mobileActor(request),params=new URL(request.url).searchParams;
    if(!params.has('page')&&!params.has('reference'))return mobileJson(trackingWorkspace(await getProviderTrackingWorkspace(user,{limit:100})));
    const history=await getProviderTrackingHistory(user,{page:params.get('page'),reference:params.get('reference')});
    return mobileJson({...trackingWorkspace(history),page:history.page,pageCount:history.pageCount});
  }
  catch (error) { return mobileFailure(error); }
}
export async function POST(request: Request) {
  try {
    const user = await mobileActor(request), input=await mobileBody(request),parsed = createTracking.safeParse(input);
    if (!parsed.success){
      throw new MobileError(400, 'INVALID_INPUT', 'Check the vehicle, route, cargo and logistics team email.');
    }
    let created;
    try { created = await createProviderShipment(user, parsed.data); } catch (error) { trackingFailure(error); }
    after(async () => { try { await deliverPendingShipmentEmails(25); } catch { /* Committed outbox retries separately. */ } });
    return mobileJson({ id: created.id, code: created.code }, 201);
  } catch (error) { return mobileFailure(error); }
}
