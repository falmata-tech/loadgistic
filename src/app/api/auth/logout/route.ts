import { NextRequest, NextResponse } from 'next/server.js';
import { signOutSupabaseRoute } from '@/lib/supabase/logout';
import { MANAGED_SIGNUP_COOKIE } from '@/lib/provider-signup.js';
import { MANAGED_OAUTH_COOKIE } from '@/lib/managed-oauth-flow.js';

export const runtime='nodejs';

export async function POST(request: NextRequest) {
  const destination=new URLSearchParams({success:'You’re signed out.'});
  // A fixed relative destination keeps the browser's origin behind proxies.
  // An internal request host would break the CSP-protected form navigation.
  const response = new NextResponse(null,{status:303,headers:{Location:`/?${destination}`}});
  const result=await signOutSupabaseRoute(request,response);
  for(const name of [MANAGED_SIGNUP_COOKIE,MANAGED_OAUTH_COOKIE]){
    response.cookies.set(name,'',{path:'/',httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:0});
  }
  if(!result.remoteRevocationConfirmed){
    destination.delete('success');
    destination.set('error','Signed out of this browser. We could not confirm sign-out on other devices.');
    response.headers.set('Location',`/?${destination}`);
  }
  response.headers.set('Cache-Control','no-store');
  return response;
}
