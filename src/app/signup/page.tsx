export const metadata={"title":"Create your account","description":"Join Loadgistic as a logistics team or transporter. Find partners, share available space and follow agreed shipments.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {Mail,KeyRound,Send,LogIn,RotateCcw,Network,Truck} from 'lucide-react';
import {Text} from '@/components/localization';
import {PublicHeader} from '@/components/public-header';
import {PublicAuthShell} from '@/components/public-auth-shell';
import {Flash} from '@/components/flash';
import {hasJoinableFleetInvitation} from '@/lib/fleet-driver-management';
import {localAuthInboxUrl,managedWorkspaceDestination} from '@/lib/auth-flow.js';
import {MANAGED_SIGNUP_COOKIE,managedProviderSignupEligible,maskedProviderSignupEmail,readProviderSignupHandoff} from '@/lib/provider-signup.js';
import {getManagedCurrentUser} from '@/lib/identity/supabase';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {signupAudience} from '@/lib/signup-audience.js';
import {platformAbout,publicWorkspaceIntro,signupBenefits} from '@/lib/platform-copy.js';
import {networkAuthContinuation,networkBusinessSignupHref,networkLoginHref,networkPostLoginTarget,networkWorkspaceHref} from '@/lib/network-return-intent.js';

const audienceOptions=[
 {value:'BUSINESS',title:'Plan freight with your transporters',workspace:'Logistics team',benefit:signupBenefits.business[0],icon:Network},
 {value:'PROVIDER',title:'Manage vehicles and share capacity',workspace:'Transporter',benefit:signupBenefits.provider[2],icon:Truck},
] as const;

export default async function SignupPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const query=await searchParams,audience=signupAudience(query.audience)==='BUSINESS'?'BUSINESS':'PROVIDER';
 const continuation=networkAuthContinuation(audience,query.from,query.continue);
 const signupUrl=continuation?networkBusinessSignupHref(continuation):audience==='BUSINESS'?networkBusinessSignupHref(''):'/signup';
 const handoff=readProviderSignupHandoff((await cookies()).get(MANAGED_SIGNUP_COOKIE)?.value||'');
 const codeStep=query.step==='code'&&Boolean(handoff?.email);
 const client=await createSupabaseServerClient();
 const {data,error}=await client.auth.getUser();
 const actor=!error&&data.user?.email_confirmed_at?data.user:null;
 const identity=actor?await getManagedCurrentUser(client,actor):null;
 if(identity?.active)redirect(networkPostLoginTarget(identity,query.from,continuation)||managedWorkspaceDestination(identity.role,identity.selected_business_workspace));
 const matchingEmail=Boolean(actor?.email&&handoff?.email===actor.email.trim().toLowerCase());
 let verified=false;
 if(actor&&identity&&(!handoff||matchingEmail)){
  if(identity.business_invitations?.length&&audience==='BUSINESS')redirect(networkWorkspaceHref(continuation));
  if(audience!=='BUSINESS'&&await hasJoinableFleetInvitation(actor.id))redirect('/join-fleet');
  if(await managedProviderSignupEligible(actor.id)){
   if(audience==='BUSINESS')redirect(networkWorkspaceHref(continuation,true));
   if(!handoff)redirect('/workspaces');
   verified=true;
  }
 }
 const localInbox=localAuthInboxUrl();
 return <><PublicHeader user={null} hideSignInAction/><PublicAuthShell variant="signup" illustrated taskKicker="New account" title={verified?'Choose your account':codeStep?'Enter your code':'Create an account'}
  description={verified?'Your email is verified. Choose how you will use Loadgistic.':codeStep?<Text message="We sent a six-digit code to {email}." values={{email:maskedProviderSignupEmail(handoff?.email||'')}}/>:'Choose your account type, then verify your email.'}
  feedback={<Flash error={query.error} success={codeStep?undefined:query.success}/>}
  contextTitle={publicWorkspaceIntro.title} contextDescription={platformAbout.body}>
  {verified?<div className="signup-verified-actions">
   <div><Truck className="signup-choice-icon" aria-hidden="true"/><div><strong><Text message="Transporter"/></strong><p><Text message={signupBenefits.provider[1]}/></p></div><Link className="button" href="/apply"><Text message="Continue as a transporter"/></Link></div>
   <div><Network className="signup-choice-icon" aria-hidden="true"/><div><strong><Text message="Logistics team"/></strong><p><Text message={signupBenefits.business[0]}/></p></div><Link className="button secondary" href="/workspaces?start=business"><Text message="Continue as a logistics team"/></Link></div>
   </div>
   :<form action={codeStep?'/api/applications/email-otp/verify':'/api/applications/email-otp/request'} method="post" className="stack auth-primary-form">
    {continuation?<><input type="hidden" name="from" value="shared-capacity"/><input type="hidden" name="continue" value={continuation}/></>:null}
    {codeStep?<><input type="hidden" name="audience" value={audience}/><div className="form-group"><label htmlFor="signup-code"><KeyRound aria-hidden="true"/><Text message="Six-digit code"/></label><input id="signup-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} aria-describedby="signup-code-help" required/><small id="signup-code-help"><Text message="Codes expire after ten minutes and can be used once."/></small></div><button className="button auth-primary-action" type="submit"><LogIn aria-hidden="true"/><Text message="Continue"/></button><Link className="auth-inline-link" href={signupUrl}><RotateCcw aria-hidden="true"/><Text message="Use a different email"/></Link></>
     :<><fieldset className="signup-audience"><legend><Text message="I want to"/></legend>
      {audienceOptions.map(({value,title,workspace,benefit,icon:Icon})=>{
       const id='signup-'+value.toLowerCase();
       return <label key={value}><input type="radio" name="audience" value={value} aria-labelledby={id+'-title'} aria-describedby={id+'-workspace'} defaultChecked={audience===value}/>
        <Icon className="signup-choice-icon" aria-hidden="true"/>
        <span className="signup-choice-copy"><strong id={id+'-title'}><Text message={title}/></strong><small id={id+'-workspace'}><Text message={workspace}/></small><small className="signup-choice-benefit"><Text message={benefit}/></small></span>
       </label>;
      })}
     </fieldset><div className="form-group"><label htmlFor="signup-email"><Mail aria-hidden="true"/><Text message="Email"/></label><input id="signup-email" name="email" type="email" autoComplete="email" required/></div><button className="button auth-primary-action" type="submit"><Send aria-hidden="true"/><Text message="Email me a code"/></button></>}
    <p className="auth-switch-link"><Text message="Already have an account? "/><Link href={continuation?networkLoginHref(continuation):'/login'}><Text message="Sign in"/></Link></p>
    {!codeStep&&<Link className="auth-inline-link" href="/about"><Text message="See how Loadgistic works"/></Link>}
    {localInbox?<a className="auth-inline-link auth-local-inbox" href={localInbox} target="_blank" rel="noreferrer"><Text message="Local testing: open the email inbox "/>↗</a>:null}
   </form>}
 </PublicAuthShell></>;
}
