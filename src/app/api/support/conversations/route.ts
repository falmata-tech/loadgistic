import {isTransportSupportMember} from '@/lib/support-policy.js';
import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { createSupportConversation,getOpenMemberSupportConversation,getSupportConversation } from '@/lib/support.js';
import { errorMessage } from '@/lib/errors';
import { redirectUrl,redirectWith, text } from '@/lib/redirects';
import {supportForTrackingHref,supportTrackingContextInput} from '@/lib/support/tracking-context';
import {memberSupportHref,memberSupportPage} from '@/lib/support-history.js';

export async function GET(request:NextRequest){
  const user=await getCurrentUser({allowLimited:true});
  const headers={'Cache-Control':'private, no-store'};
  if(!user||!isTransportSupportMember(user))return NextResponse.json({error:'Sign in to continue.'},{status:401,headers});
  try{
    const open=await getOpenMemberSupportConversation(user);
    if(!open?.id)return NextResponse.json({destination:null,body:null,category:null},{headers});
    const thread=await getSupportConversation(user,open.id);
    const opening=thread.messages.find((message:{sequence:number;sender_user_id:string})=>Number(message.sequence)===1&&message.sender_user_id===user.id);
    return NextResponse.json({destination:memberSupportHref({conversation:open.id,page:request.nextUrl.searchParams.get('page')}),body:opening?.body??null,category:thread.category},{headers});
  }catch{return NextResponse.json({error:'Could not check Support. Try again.'},{status:503,headers});}
}

export async function POST(request:NextRequest) {
  const asJson=request.headers.get('accept')==='application/json';
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return asJson?NextResponse.json({error:'Sign in to continue.'},{status:401}):NextResponse.redirect(new URL('/login',request.url),303);
  if(!isTransportSupportMember(user))return NextResponse.json({error:errorMessage(Error('FORBIDDEN'))},{status:403});
  const form=await request.formData();
  const page=memberSupportPage(text(form,'page'));
  const trackingSession=text(form,'trackingSession')||undefined,trackingShipment=text(form,'trackingShipment')||undefined;
  const trackingCase=text(form,'trackingCase')||undefined;
  const withTracking=form.has('trackingSession')||form.has('trackingShipment')||form.has('trackingCase');
  const trackingContext=supportTrackingContextInput.safeParse({trackingSession,trackingShipment,trackingCase});
  const fail=(path:string,status:number,error:string)=>asJson?NextResponse.json({error},{status}):redirectWith(request,path,'error',error);
  if(withTracking&&!trackingContext.success)return fail(memberSupportHref({page}),400,'This shipment is unavailable. Open Tracking to try again.');
  const context=trackingContext.success?trackingContext.data:undefined;
  const retry=trackingSession&&context?supportForTrackingHref({sessionId:trackingSession,caseId:context.trackingCase}):trackingShipment&&context?supportForTrackingHref({shipmentId:trackingShipment}):memberSupportHref({start:true,page});
  const retryUrl=new URL(retry,request.nextUrl.origin);
  if(page)retryUrl.searchParams.set('page',page);
  const category=text(form,'category');
  if(!withTracking&&['ACCOUNT','VERIFICATION','LOAD_TRACKING','CAPACITY','GPS_SETUP','OTHER'].includes(category))retryUrl.searchParams.set('category',category);
  try {
    const id=await createSupportConversation(user,{category,body:text(form,'body'),trackingContext:context});
    if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw Error('SUPPORT_CREATE_UNCONFIRMED');
    const destination=memberSupportHref({conversation:id,page});
    return asJson?NextResponse.json({ok:true,destination},{status:201}):NextResponse.redirect(redirectUrl(request,destination),303);
  } catch(error) {
    const code=error instanceof Error?error.message:'';
    const status=['FORBIDDEN','NOT_FOUND'].includes(code)?403:code==='SUPPORT_CONVERSATION_ALREADY_OPEN'?409:
      code.startsWith('INVALID_')||code==='SUPPORT_MESSAGE_REQUIRED'||code==='SUPPORT_MESSAGE_TOO_LONG'?400:503;
    return fail(retryUrl.pathname+retryUrl.search,status,errorMessage(error));
  }
}
