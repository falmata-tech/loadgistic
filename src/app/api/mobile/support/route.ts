import { mobileActor, mobileBody, mobileJson, mobileFailure, MobileError } from '@/lib/mobile/server';
import { startSupport, supportQuery, supportSummary } from '@/lib/mobile/support-contract';
import { supportFailure } from '@/lib/mobile/support-server';
import { createSupportConversation, getOpenMemberSupportConversation, getSupportTrackingPreview, listMemberSupportConversations } from '@/lib/support.js';
import {supportTrackingContextInput,supportTrackingPreview} from '@/lib/support/tracking-context';
export const runtime = 'nodejs';
export async function GET(request: Request) {
 try { const user = await mobileActor(request, true), parsed = supportQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) throw new MobileError(400, 'INVALID_INPUT', 'Choose a valid history page.');
  try { const {page,trackingSession,trackingShipment,trackingCase}=parsed.data,context=supportTrackingContextInput.safeParse({trackingSession,trackingShipment,trackingCase});
   const [open, history,rawPreview] = await Promise.all([getOpenMemberSupportConversation(user), listMemberSupportConversations(user,{page,pageSize:10}),context.success?getSupportTrackingPreview(user,context.data):null]);
   const preview=supportTrackingPreview.safeParse(rawPreview);
   return mobileJson({ open: open ? supportSummary(open) : null, history: history.items.map(supportSummary), page: history.page, pageCount: history.pageCount,...(context.success?{trackingContext:preview.success?preview.data:null}:{}) });
  } catch (error) { supportFailure(error); }
 } catch (error) { return mobileFailure(error); }
}
export async function POST(request: Request) {
 try { const user = await mobileActor(request, true), parsed = startSupport.safeParse(await mobileBody(request));
  if (!parsed.success) throw new MobileError(400, 'INVALID_INPUT', 'Choose a topic and enter a message of up to 2,000 characters.');
  try { return mobileJson({ id: await createSupportConversation(user, parsed.data) }, 201); } catch (error) { supportFailure(error); }
 } catch (error) { return mobileFailure(error); }
}
