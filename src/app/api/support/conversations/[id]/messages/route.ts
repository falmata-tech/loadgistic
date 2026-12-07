import {canSendSupportMessage} from '@/lib/support-policy.js';
import {sendSupportAttachment} from '@/lib/support-attachments.js';
import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { getSupportConversation,sendSupportMessage } from '@/lib/support.js';
import { errorMessage } from '@/lib/errors';
import { redirectUrl,redirectWith, text } from '@/lib/redirects';
import { checkRateLimit, requestKey } from '@/lib/rate-limit';
import {supportConversationReturnPath,teamConversationHref} from '@/lib/team-navigation.js';
import {memberSupportHref} from '@/lib/support-history.js';

function returnPath(user:any,id:string,request:NextRequest) {
  if(user.role!=='SUPPORT'&&user.role!=='ADMIN')return memberSupportHref({conversation:id,page:request.nextUrl.searchParams.get('page')});
  const queue=supportConversationReturnPath(request.nextUrl.searchParams.get('returnTo'),user.role);
  try{return teamConversationHref('support',id,queue);}catch{return queue;}
}

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser({allowLimited:true});
  const headers={'Cache-Control':'private, no-store'};
  if(!user||!canSendSupportMessage(user))return NextResponse.json({error:'Access required.'},{status:403,headers});
  const {id}=await params;
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return NextResponse.json({error:'Updates unavailable.'},{status:400,headers});
  try{
    const thread=await getSupportConversation(user,id);
    return NextResponse.json({destination:returnPath(user,id,request),open:thread.status!=='CLOSED',
      messages:thread.messages.filter((message:{sender_user_id:string})=>message.sender_user_id===user.id)
        .map((message:{sequence:number;body:string;attachment_name?:string})=>({sequence:Number(message.sequence),body:message.body,file:message.attachment_name??null})),
    },{headers});
  }catch(error){
    const denied=error instanceof Error&&['FORBIDDEN','NOT_FOUND'].includes(error.message);
    return NextResponse.json({error:'Could not check Support. Try again.'},{status:denied?403:503,headers});
  }
}

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const asJson=request.headers.get('accept')==='application/json';
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return asJson?NextResponse.json({error:'Sign in to continue.'},{status:401}):NextResponse.redirect(new URL('/login',request.url),303);
  if(!canSendSupportMessage(user))return NextResponse.json({error:errorMessage(Error('FORBIDDEN'))},{status:403});
  const {id}=await params;
  const path=returnPath(user,id,request);
  const fail=(status:number,error:string)=>asJson?NextResponse.json({error},{status}):redirectWith(request,path,'error',error);
  const rate=await checkRateLimit(`${requestKey(request,'support-message')}:${user.id}`,20,60_000);
  if(!rate.allowed)return fail(429,'Too many messages. Wait a minute and try again.');
  const form=await request.formData();
  try {
    const keys=[...form.keys()];
    if(keys.length!==new Set(keys).size||keys.some(key=>!['body','file'].includes(key)))throw new Error('INVALID_SUPPORT_MESSAGE');
    const file=form.get('file');
    if(file!==null&&(!(file instanceof File)||(!file.size&&file.name)))throw new Error('INVALID_SUPPORT_MESSAGE');
    if(file instanceof File&&file.size)await sendSupportAttachment(user,id,text(form,'body'),file);
    else await sendSupportMessage(user,id,text(form,'body'));
    const success='Message sent.';
    if(!asJson)return redirectWith(request,path,'success',success);
    const url=redirectUrl(request,path);
    url.searchParams.set('success',success);
    return NextResponse.json({ok:true,destination:url.pathname+url.search});
  } catch(error) {
    const code=error instanceof Error?error.message:'';
    const status=code==='FORBIDDEN'?403:code==='NOT_FOUND'?404:code==='SUPPORT_MESSAGE_RATE_LIMITED'?429:
      ['SUPPORT_UPLOAD_BUSY','SUPPORT_CONVERSATION_CLOSED'].includes(code)?409:
      code.startsWith('INVALID_')||['SUPPORT_MESSAGE_REQUIRED','SUPPORT_MESSAGE_TOO_LONG','FILE_TOO_LARGE','FILE_CONTENT_MISMATCH','UNSUPPORTED_FILE_TYPE','ATTACHMENT_REQUIRED'].includes(code)?400:503;
    return fail(status,errorMessage(error));
  }
}
