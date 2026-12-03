import {readContinuityUpdates} from '@/lib/tracking-sessions/continuity-updates';
import {mobileActor,mobileJson} from '@/lib/mobile/server';
import {readChatAlerts} from '@/lib/chat-read-server';
import {mobileChatReadFailure,limitMobileChatAlerts} from '@/lib/mobile/chat-read-server';
export async function GET(request:Request){try{const user=await mobileActor(request,true);await limitMobileChatAlerts(user.id);const withContinuity=new URL(request.url).searchParams.get('continuity')==='1';
 const [chat,continuity]=await Promise.all([readChatAlerts(user.id),withContinuity?readContinuityUpdates(user.id):undefined]);
 return mobileJson(continuity?{...chat,continuity}:chat);}catch(error){return mobileChatReadFailure(error);}}
