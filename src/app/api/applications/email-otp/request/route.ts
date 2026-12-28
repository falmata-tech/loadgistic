import {networkAuthContinuation} from '@/lib/network-return-intent.js';
import {NextRequest,NextResponse} from 'next/server.js';
import {
  MANAGED_AUTH_CODE_SENT,MANAGED_AUTH_UNAVAILABLE,managedAuthCallbackUrl,normalizeManagedAuthEmail
} from '@/lib/auth-flow.js';
import {
  createProviderSignupHandoff,MANAGED_SIGNUP_COOKIE,MANAGED_SIGNUP_MAX_AGE_SECONDS
} from '@/lib/provider-signup.js';
import {MANAGED_OAUTH_COOKIE} from '@/lib/managed-oauth-flow.js';
import {requestEmailOtp} from '@/lib/otp-delivery';
import {checkRateLimit,requestKey} from '@/lib/rate-limit';
import {redirectUrl,text} from '@/lib/redirects';
import {createSupabaseRouteClient} from '@/lib/supabase/route';
import {signupAudience,signupEntry} from '@/lib/signup-audience.js';

export const runtime='nodejs';

function redirectAccess(request:NextRequest,key:'error'|'success',message:string,step='',audience='EXISTING',from='',continuation=''){
  const location=redirectUrl(request,audience==='EXISTING'?'/login':'/signup');
  if(step)location.searchParams.set('step',step);
  if(audience!=='EXISTING')location.searchParams.set('audience',audience);
  if(from)location.searchParams.set('from',from);
  if(continuation)location.searchParams.set('continue',continuation);
  location.searchParams.set(key,message);
  const response=NextResponse.redirect(location,303);
  response.headers.set('Cache-Control','no-store');
  return response;
}

export async function POST(request:NextRequest){
  const form=await request.formData();
  const email=normalizeManagedAuthEmail(text(form,'email'));
  const audience=signupAudience(text(form,'audience'));
  const from=signupEntry(text(form,'from'));
  const continuation=networkAuthContinuation(audience,from,text(form,'continue'));
  if(!email)return redirectAccess(request,'error','Enter a valid email address.','',audience,from,continuation);
  const [clientRate,accountRate]=await Promise.all([
    checkRateLimit(requestKey(request,'managed-account-email-request'),10,10*60_000),
    checkRateLimit(`managed-account-email-request:${email}`,5,10*60_000)
  ]);
  if(!clientRate.allowed||!accountRate.allowed){
    const seconds=Math.max(clientRate.retryAfterSeconds,accountRate.retryAfterSeconds);
    const minutes=Math.max(1,Math.ceil(seconds/60));
    return redirectAccess(request,'error',`Too many code requests. Try again in about ${minutes} minute${minutes===1?'':'s'}.`,'',audience,from,continuation);
  }
  const callbackUrl=managedAuthCallbackUrl({requestUrl:redirectUrl(request,'/').toString()});
  if(!callbackUrl)return redirectAccess(request,'error',MANAGED_AUTH_UNAVAILABLE,'',audience,from,continuation);

  const response=redirectAccess(request,'success',MANAGED_AUTH_CODE_SENT,'code',audience,from,continuation);
  const delivery=await requestEmailOtp(()=>createSupabaseRouteClient(request,response).auth.signInWithOtp({
    email,options:{shouldCreateUser:true,emailRedirectTo:callbackUrl}
  }));
  if(delivery!=='SENT'){
    // Discard any provisional Auth cookie writes. Leave the previous valid
    // handoff intact if an immediate resend was throttled.
    const message=delivery==='WAIT'?'Please wait before requesting another code.':'Could not send a code. Please try again later.';
    return redirectAccess(request,'error',message,'',audience,from,continuation);
  }
  response.cookies.set(MANAGED_SIGNUP_COOKIE,createProviderSignupHandoff(email),{
    httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',
    maxAge:MANAGED_SIGNUP_MAX_AGE_SECONDS
  });
  response.cookies.set(MANAGED_OAUTH_COOKIE,'',{
    httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0
  });
  return response;
}
