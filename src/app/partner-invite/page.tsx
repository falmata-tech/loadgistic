import {ContentPolicyConsent} from '@/components/content-policy-consent';
import {PartnerInviteLanding} from '@/components/partner-invite-landing';
import {PublicAuthShell} from '@/components/public-auth-shell';
import {PublicHeader} from '@/components/public-header';
import {getCurrentUser} from '@/lib/auth';

export const metadata={title:'Partner invitation',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';

export default async function PartnerInvitePage(){
 const user=await getCurrentUser({allowLimited:true});
 const landing=<PartnerInviteLanding signedIn={Boolean(user)} providerAvailable={Boolean(user&&(user.provider_workspace_available||['TRANSPORTER','DRIVER'].includes(user.role)))}
  activeWorkspaceId={user?.selected_business_workspace?.id}
  workspaces={(user?.business_workspaces||[]).filter(item=>item.permissions.team).map(({id,name,membershipRevision,permissions})=>({id,name,membershipRevision,permissions}))}/>;
 return <><PublicHeader user={user}/><PublicAuthShell variant="login" taskKicker="Transport Network" title="Partner invitation" description="Review the invitation and choose whether to connect.">
  {user?<ContentPolicyConsent actorId={user.id}>{landing}</ContentPolicyConsent>:landing}
 </PublicAuthShell></>;
}
