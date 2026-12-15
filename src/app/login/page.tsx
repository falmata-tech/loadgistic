import {DisclosureSummary} from '@/components/disclosure-summary';
import {networkBusinessSignupHref,networkPostLoginTarget,networkReturnIntent,networkLoginHref,networkProviderIntent} from '@/lib/network-return-intent.js';
export const metadata={"title":"Sign in","description":"Sign in to manage your transport network, see privately shared vehicle capacity and follow agreed shipments.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};


import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {LockKeyhole, LogIn, Mail, RotateCcw, Send} from 'lucide-react';
import {PublicAuthShell} from '@/components/public-auth-shell';
import {PublicHeader} from '@/components/public-header';
import {Flash} from '@/components/flash';
import {getCurrentUser} from '@/lib/auth';
import {signupEntry} from '@/lib/signup-audience.js';
import {localAuthInboxUrl,localFixturePasswordLoginEnabled,managedAccountLoginDestination} from '@/lib/auth-flow.js';
import {
  MANAGED_SIGNUP_COOKIE,maskedProviderSignupEmail,readProviderSignupHandoff
} from '@/lib/provider-signup.js';

export default async function LoginPage({
  searchParams
}:{
  searchParams:Promise<Record<string,string|undefined>>;
}){
  const query=await searchParams;
  const from=signupEntry(query.from);
  const continuation=from==='shared-capacity'?networkReturnIntent(query.continue):'';
  const user=await getCurrentUser({allowLimited:true});
  if(user?.active)redirect(networkPostLoginTarget(user,from,continuation)||managedAccountLoginDestination(user.role,user.selected_business_workspace,from));
  const store=await cookies();
  const handoff=readProviderSignupHandoff(store.get(MANAGED_SIGNUP_COOKIE)?.value||'');
  const codeStep=query.step==='code'&&Boolean(handoff?.email);
  const localInbox=localAuthInboxUrl();
  const fixturePassword=localFixturePasswordLoginEnabled();
  const sharedEntry=from==='shared-capacity';
  // A new business first connects with the provider. An existing business
  // resumes the exact vehicle and has its grant checked after sign-in.
  const signupIntent=continuation.startsWith('/@')?networkProviderIntent(continuation.slice(2).split('?')[0]):continuation;

  return <>
    <PublicHeader/>
    <PublicAuthShell
      variant="login"
      signInStep={codeStep?'code':'email'}
      taskKicker={from==='tracking'?<Text message="Tracking"/>:from==='support'?<Text message="Support"/>:sharedEntry?<Text message="Dispatch Vehicles"/>:null}
      title={codeStep?'Enter your code':'Sign in'}
      description={codeStep
        ?<Text message="We sent a six-digit code to {email}." values={{email:maskedProviderSignupEmail(handoff?.email||'')}}/>
        :<Text message={sharedEntry?'Sign in to see vehicles your transport partners share with you.':'Enter your email to sign in securely.'}/>}
      feedback={<Flash error={query.error} success={query.success}/>}
    >
      <div className="managed-login-stack">
        {codeStep?<EmailCodeForm localInbox={localInbox} from={from} continuation={continuation}/>:<EmailRequestForm localInbox={localInbox} from={from} continuation={continuation}/>}
      </div>
      <div className="auth-sign-in-guidance">
        <p className="auth-switch-link"><Text message="Don't have an account? "/><Link href={sharedEntry?networkBusinessSignupHref(signupIntent):'/signup'}><Text message="Sign up"/></Link></p>
        {!codeStep?<p className="auth-driver-hint"><Text message="Added as a driver by a transporter on Loadgistic? Use the email they registered for you."/></p>:null}
      </div>
      <p className="auth-privacy-note"><LockKeyhole aria-hidden="true"/><Text message="Your login email stays private."/></p>
      {fixturePassword?<LocalFixtureLogin from={from} continuation={continuation}/>:null}
    </PublicAuthShell>
  </>;
}

function EmailRequestForm({localInbox,from,continuation}:{localInbox:string|null;from:string;continuation:string}){
  const helpId='account-email-help';
  return <form action="/api/applications/email-otp/request" method="post" className="stack auth-primary-form" data-testid="email-code-request-form">
    {from?<input type="hidden" name="from" value={from}/>:null}{continuation&&<input type="hidden" name="continue" value={continuation}/>}
    <input type="hidden" name="audience" value="EXISTING"/>
    <div className="form-group">
      <label htmlFor="account-email"><Text message="Email"/></label>
      <input id="account-email" name="email" type="email" autoComplete="email" aria-describedby={helpId} required/>
      <small id={helpId}><Text message="No password needed."/></small>
    </div>
    <button className="button auth-primary-action" type="submit"><Send aria-hidden="true"/><Text message="Email me a code"/></button>
    {localInbox?<LocalInboxLink url={localInbox}/>:null}
  </form>;
}

function EmailCodeForm({localInbox,from,continuation}:{localInbox:string|null;from:string;continuation:string}){
  const helpId='account-code-help';
  return <form action="/api/applications/email-otp/verify" method="post" className="stack auth-primary-form" data-testid="email-code-form">
    <input type="hidden" name="audience" value="EXISTING"/>{from?<input type="hidden" name="from" value={from}/>:null}{continuation&&<input type="hidden" name="continue" value={continuation}/>}
    <div className="form-group">
      <label htmlFor="account-code"><Text message="Six-digit code"/></label>
      <input id="account-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} aria-describedby={helpId} required/>
      <small id={helpId}><Text message="Codes expire after ten minutes and can be used once."/></small>
    </div>
    <button className="button auth-primary-action" type="submit"><LogIn aria-hidden="true"/><Text message="Continue"/></button>
    <Link className="auth-inline-link auth-sign-in-reset" href={continuation?networkLoginHref(continuation):from?`/login?from=${from}`:'/login'}><RotateCcw aria-hidden="true"/><Text message="Use another email or resend"/></Link>
    {localInbox?<LocalInboxLink url={localInbox}/>:null}
  </form>;
}

function LocalInboxLink({url}:{url:string}){
  return <Localized as="a" copy={["aria-label"]} className="auth-inline-link auth-local-inbox" href={url} target="_blank" rel="noreferrer" aria-label="Open the local email inbox in a new tab"><Text message="Local testing: open the email inbox "/><span aria-hidden="true">↗</span></Localized>;
}

function LocalFixtureLogin({from,continuation}:{from:string;continuation:string}){
  return <details className="auth-fixture-login">
    <DisclosureSummary><Text message="Local test accounts"/></DisclosureSummary>
    <form action="/api/auth/login" method="post" className="stack" data-testid="login-form">
      {from&&<input type="hidden" name="from" value={from}/>}
      {continuation&&<input type="hidden" name="continue" value={continuation}/>}
      <div className="form-group"><label htmlFor="fixture-email"><Mail aria-hidden="true"/><Text message="Email"/></label><input id="fixture-email" name="email" type="email" autoComplete="email" required/></div>
      <div className="form-group"><label htmlFor="fixture-password"><LockKeyhole aria-hidden="true"/><Text message="Password"/></label><input id="fixture-password" name="password" type="password" autoComplete="current-password" required/></div>
      <button className="button secondary" type="submit"><LogIn aria-hidden="true"/><Text message="Log in"/></button>
    </form>
  </details>;
}
