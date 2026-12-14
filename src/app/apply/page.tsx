export const metadata={"title":"Set up your transport account","description":"Set up your transport provider account to manage vehicles and share availability with the partners you choose.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {usernameOnboardingUrl} from '@/lib/account-username.js';

import {ContentPolicyConsent} from '@/components/content-policy-consent';
import {Text} from '@/components/localization';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {ProviderSignupDetailsForm} from '@/components/provider-signup-details-form';
import {PublicAuthShell} from '@/components/public-auth-shell';
import {PublicHeader} from '@/components/public-header';
import {Flash} from '@/components/flash';
import {managedWorkspaceDestination} from '@/lib/auth-flow.js';
import {getManagedCurrentUser} from '@/lib/identity/supabase';
import {hasJoinableFleetInvitation} from '@/lib/fleet-driver-management';
import {managedProviderSignupEligible,MANAGED_SIGNUP_COOKIE,readProviderSignupHandoff} from '@/lib/provider-signup.js';
import {createSupabaseServerClient} from '@/lib/supabase/server';

export default async function ApplyPage({
  searchParams
}:{
  searchParams:Promise<Record<string,string|undefined>>;
}){
  const query=await searchParams;
  const store=await cookies();
  const handoff=readProviderSignupHandoff(store.get(MANAGED_SIGNUP_COOKIE)?.value||'');
  let identityProved=false;
  let activeDestination='';
  let identityId='';
  let username='',needsUsername=false;
  const client=await createSupabaseServerClient();
  const {data,error}=await client.auth.getUser();
  const actor=!error&&data.user?.email_confirmed_at?data.user:null;
  const projection=actor?await getManagedCurrentUser(client,actor):null;
  if(actor&&projection){
    const eligible=await managedProviderSignupEligible(actor.id);
    if(projection.active&&(!eligible||!handoff))
      activeDestination=managedWorkspaceDestination(projection.role,projection.selected_business_workspace);
    else if(!projection.active&&await hasJoinableFleetInvitation(actor.id))
      activeDestination='/join-fleet';
    else if(eligible&&!handoff)
      activeDestination='/workspaces';
    identityId=actor.id;
    username=projection.username||'';
    needsUsername=projection.username_chosen===false;
    const authenticatedEmail=String(actor.email||'').trim().toLowerCase();
    identityProved=Boolean(handoff&&eligible&&(!handoff.email||authenticatedEmail===handoff.email));
  }
  if(activeDestination)redirect(activeDestination);
  if(needsUsername&&identityProved)redirect(usernameOnboardingUrl('/apply'));
  if(!identityProved){
    redirect(handoff?.email?'/login?step=code':'/login');
  }

  return <>
    <PublicHeader user={null} hideSignInAction/>
    <PublicAuthShell
      variant="signup"
      taskKicker={<Text message="Transporter setup"/>}
      title={<Text message="Set up your transporter workspace"/>}
      description={<Text message="Add vehicles and drivers from your workspace."/>}
      contextKicker={<Text message="Build your presence"/>}
      contextTitle={<Text message="Help customers plan and track their freight"/>}
      contextDescription={<Text message="Manage your vehicles and drivers. Share available space with the logistics providers you choose and follow agreed shipments with your customers."/>}
      contextNoteTitle={<Text message="Email verified"/>}
      contextNote={<Text message="Your account remains inactive until this short transporter setup is complete."/>}
      footerNote={<Text message="Creating an account does not mean that a driver, vehicle or document has been reviewed."/>}
      feedback={<Flash error={query.error} success={query.success}/>}
    >
      <ContentPolicyConsent actorId={identityId}>
        <ProviderSignupDetailsForm username={username}/>
      </ContentPolicyConsent>
    </PublicAuthShell>
  </>;
}
