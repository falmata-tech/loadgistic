import {usernameOnboardingUrl} from '@/lib/account-username.js';
import {NextRequest,NextResponse} from 'next/server.js';
import {isNumericEmailOtp,MANAGED_AUTH_ERROR,managedAccountLoginDestination} from '@/lib/auth-flow.js';
import {getManagedCurrentUser} from '@/lib/identity/supabase';
import {hasJoinableFleetInvitation} from '@/lib/fleet-driver-management';
import {
  managedProviderSignupEligible,MANAGED_SIGNUP_COOKIE,readProviderSignupHandoff
} from '@/lib/provider-signup.js';
import {MANAGED_OAUTH_COOKIE} from '@/lib/managed-oauth-flow.js';
import {checkRateLimit,requestKey} from '@/lib/rate-limit';
import {redirectUrl,text} from '@/lib/redirects';
import {createSupabaseRouteClient} from '@/lib/supabase/route';
import {signupAudience,signupEntry} from '@/lib/signup-audience.js';

export const runtime='nodejs';

function responseFor(request:NextRequest,step='code',error=MANAGED_AUTH_ERROR,audience='EXISTING',from=''){
  const location=redirectUrl(request,audience==='EXISTING'?'/login':'/signup');
  if(step)location.searchParams.set('step',step);
  if(audience!=='EXISTING')location.searchParams.set('audience',audience);
  if(from)location.searchParams.set('from',from);
  if(error)location.searchParams.set('error',error);
  const response=NextResponse.redirect(location,303);
  response.headers.set('Cache-Control','no-store');
  return response;
}

function clearSignupCookie(response:NextResponse){
  response.cookies.set(MANAGED_SIGNUP_COOKIE,'',{
    httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0
  });
}

function clearOAuthCookie(response:NextResponse){
  response.cookies.set(MANAGED_OAUTH_COOKIE,'',{
    httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0
  });
}

export async function POST(request:NextRequest){
  const handoff=readProviderSignupHandoff(request.cookies.get(MANAGED_SIGNUP_COOKIE)?.value||'');
  const form=await request.formData();
  const code=text(form,'code');
  const audience=signupAudience(text(form,'audience'));
  const from=signupEntry(text(form,'from'));
  if(!handoff?.email||!isNumericEmailOtp(code))return responseFor(request,'code',MANAGED_AUTH_ERROR,audience,from);
  const clientRate=await checkRateLimit(requestKey(request,'managed-account-email-verify'),10,10*60_000);
  const accountRate=await checkRateLimit(`managed-account-email-verify:${handoff.email}`,6,10*60_000);
  if(!clientRate.allowed||!accountRate.allowed)return responseFor(request,'code','Please wait before trying another code.',audience,from);

  const response=responseFor(request,'code',MANAGED_AUTH_ERROR,audience,from);
  let client:ReturnType<typeof createSupabaseRouteClient>|null=null;
  try{
    client=createSupabaseRouteClient(request,response);
    let verification=await client.auth.verifyOtp({email:handoff.email,token:code,type:'signup'});
    if(verification.error){
      verification=await client.auth.verifyOtp({email:handoff.email,token:code,type:'email'});
    }
    const {data,error}=verification;
    const projection=!error&&data.user?await getManagedCurrentUser(client,data.user):null;
    const authenticatedEmail=String(data.user?.email||'').trim().toLowerCase();
    if(error||!projection||authenticatedEmail!==handoff.email)throw new Error('SIGNUP_IDENTITY_REQUIRED');
    if(!projection.active&&await hasJoinableFleetInvitation(data.user.id)){
      response.headers.set('Location',redirectUrl(request,'/join-fleet').toString());
      clearOAuthCookie(response);
      return response;
    }
    if(projection.active){
      const destination=from==='shared-capacity'&&projection.role==='CUSTOMER'?'/?view=private':managedAccountLoginDestination(projection.role,projection.selected_business_workspace,from);
      response.headers.set('Location',projection.username_chosen===false?usernameOnboardingUrl(destination):destination);
      clearSignupCookie(response);
      clearOAuthCookie(response);
      return response;
    }
    if(await managedProviderSignupEligible(data.user.id)){
      response.headers.set('Location',redirectUrl(request,audience==='PROVIDER'?'/apply':audience==='BUSINESS'?'/workspaces?start=business':'/signup?verified=1').toString());
      clearOAuthCookie(response);
      return response;
    }
    await client.auth.signOut();
    clearSignupCookie(response);
    clearOAuthCookie(response);
    return response;
  }catch{
    if(client)await client.auth.signOut().catch(()=>undefined);
    return response;
  }
}
