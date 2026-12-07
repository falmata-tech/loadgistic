import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { closeSupportConversation } from '@/lib/support.js';
import { errorMessage } from '@/lib/errors';
import { redirectUrl,redirectWith,text } from '@/lib/redirects';
import {supportConversationReturnPath,teamConversationHref} from '@/lib/team-navigation.js';
import {memberSupportHref} from '@/lib/support-history.js';

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return NextResponse.redirect(new URL('/login',request.url),303);
  const {id}=await params;
  const returnTo=supportConversationReturnPath(request.nextUrl.searchParams.get('returnTo'),user.role);
  const team=user.role==='SUPPORT'||user.role==='ADMIN';
  const page=request.nextUrl.searchParams.get('page');
  try {
    const resolution=team?text(await request.formData(),'resolution'):'';
    await closeSupportConversation(user,id,resolution);
    if(!team)return redirectWith(request,memberSupportHref({page}),'success','Chat ended. You can start a new one.');
    return NextResponse.redirect(redirectUrl(request,teamConversationHref('support',id,returnTo)),303);
  } catch(error) {
    let path=memberSupportHref({conversation:id,page});
    if(user.role==='SUPPORT'||user.role==='ADMIN'){
      try{path=teamConversationHref('support',id,returnTo);}catch{path=returnTo;}
    }
    return redirectWith(request,path,'error',errorMessage(error));
  }
}
