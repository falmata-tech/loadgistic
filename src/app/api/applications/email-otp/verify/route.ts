import {networkPostLoginTarget,networkAuthContinuation,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {usernameOnboardingUrl,usesPersonalUsername} from '@/lib/account-username.js';
import {NextRequest,NextResponse} from 'next/server.js';
import {isNumericEmailOtp,MANAGED_AUTH_ERROR,MANAGED_AUTH_UNAVAILABLE,managedAccountLoginDestination} from '@/lib/auth-flow.js';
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

type VerificationFailure={status?:number;code?:string;name?:string;message?:string};
const waitBeforeRetry='Please wait before trying another code.';
const invalidCode='The code is incorrect or expired. Request a fresh code if needed.';
function verificationFeedback(error:VerificationFailure){
  if(error.status===429||error.code==='over_request_rate_limit')return waitBeforeRetry;
  if(error.status===0||error.status===408||(error.status??0)>=500||error.code==='request_timeout'||
    error.name==='AuthRetryableFetchError'||error.name==='AuthUnknownError')return MANAGED_AUTH_UNAVAILABLE;
  return '';
}
function canTryEmailVerifier(error:VerificationFailure){
  return ['otp_expired','invalid_credentials'].includes(error.code||'')||
    !error.code&&[400,401,403].includes(error.status??0)&&error.message==='Token has expired or is invalid';
}

function responseFor(request:NextRequest,step='code',error=MANAGED_AUTH_ERROR,audience='EXISTING',from='',continuation=''){
  const location=redirectUrl(request,audience==='EXISTING'?'/login':'/signup');
  if(step)location.searchParams.set('step',step);
  if(audience!=='EXISTING')location.searchParams.set('audience',audience);
  if(from)location.searchParams.set('from',from);
  if(continuation)location.searchParams.set('continue',continuation);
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
  const businessEntry=audience==='BUSINESS'||(audience==='EXISTING'&&from==='shared-capacity');
  const continuation=networkAuthContinuation(audience,from,text(form,'continue'));
  if(!handoff?.email){
    const restart=responseFor(request,'',invalidCode,audience,from,continuation);
    clearSignupCookie(restart);
    clearOAuthCookie(restart);
    return restart;
  }
  if(!isNumericEmailOtp(code))return responseFor(request,'code',invalidCode,audience,from,continuation);
  const [clientRate,accountRate]=await Promise.all([
    checkRateLimit(requestKey(request,'managed-account-email-verify'),10,10*60_000),
    checkRateLimit(`managed-account-email-verify:${handoff.email}`,6,10*60_000)
  ]);
  if(!clientRate.allowed||!accountRate.allowed)return responseFor(request,'code',waitBeforeRetry,audience,from,continuation);

  const response=responseFor(request,'code',MANAGED_AUTH_ERROR,audience,from,continuation);
  let client:ReturnType<typeof createSupabaseRouteClient>|null=null;
  try{
    client=createSupabaseRouteClient(request,response);
    let verification=await client.auth.verifyOtp({email:handoff.email,token:code,type:'signup'});
    if(verification.error&&!verificationFeedback(verification.error)&&canTryEmailVerifier(verification.error)){
      verification=await client.auth.verifyOtp({email:handoff.email,token:code,type:'email'});
    }
    const {data,error}=verification;
    if(error){
      const feedback=verificationFeedback(error);
      if(feedback||canTryEmailVerifier(error)){
        const location=new URL(response.headers.get('Location')!);
        location.searchParams.set('error',feedback||invalidCode);
        response.headers.set('Location',location.toString());
        if(feedback)return response;
      }
    }
    const projection=!error&&data.user?await getManagedCurrentUser(client,data.user):null;
    const authenticatedEmail=String(data.user?.email||'').trim().toLowerCase();
    if(error||!projection||authenticatedEmail!==handoff.email)throw new Error('SIGNUP_IDENTITY_REQUIRED');
    if(!projection.active&&projection.business_invitations?.length&&audience!=='PROVIDER'){
      response.headers.set('Location',redirectUrl(request,networkWorkspaceHref(continuation)).toString());
      clearSignupCookie(response);clearOAuthCookie(response);return response;
    }
    if(!projection.active&&!businessEntry&&await hasJoinableFleetInvitation(data.user.id)){
      response.headers.set('Location',redirectUrl(request,'/join-fleet').toString());
      clearOAuthCookie(response);
      return response;
    }
    if(projection.active){
      const destination=networkPostLoginTarget(projection,from,continuation)||managedAccountLoginDestination(projection.role,projection.selected_business_workspace,from);
      response.headers.set('Location',projection.username_chosen===false&&usesPersonalUsername(projection.role)?usernameOnboardingUrl(destination):destination);
      clearSignupCookie(response);
      clearOAuthCookie(response);
      return response;
    }
    if(await managedProviderSignupEligible(data.user.id)){
      response.headers.set('Location',redirectUrl(request,audience==='PROVIDER'?'/apply':businessEntry?networkWorkspaceHref(continuation,true):'/signup?verified=1').toString());
      clearOAuthCookie(response);
      return response;
    }
    await client.auth.signOut({scope:'local'});
    clearSignupCookie(response);
    clearOAuthCookie(response);
    return response;
  }catch{
    // A failed sign-in on this device must not revoke other devices.
    if(client)await client.auth.signOut({scope:'local'}).catch(()=>undefined);
    return response;
  }
}
