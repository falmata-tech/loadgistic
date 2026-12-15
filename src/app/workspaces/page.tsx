import {networkReturnIntent} from '@/lib/network-return-intent.js';
import {PublicHeader} from '@/components/public-header';
import {BusinessWorkspaceChoice} from '@/components/business-workspace-choice';
import {ContentPolicyConsent} from '@/components/content-policy-consent';
import {workspaceChoiceIdentity} from '@/lib/identity/workspace-choice';
import {managedProviderSignupEligible} from '@/lib/provider-signup.js';
import {transporterKindLabel} from '@/lib/transporter-kind.js';
import {Text} from '@/components/localization';
export const dynamic='force-dynamic';
export const metadata={title:'Your workspaces',robots:{index:false,follow:false}};
export default async function WorkspaceChoicePage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const query=await searchParams;
 const user=await workspaceChoiceIdentity();
 return <><PublicHeader/><main className="page container" style={{maxWidth:950,paddingBottom:100}}><header className="page-header"><div><h1 className="page-title"><Text message="Your workspaces"/></h1><p className="page-subtitle"><Text message="Choose where you want to work."/></p></div></header><ContentPolicyConsent actorId={user.id}><BusinessWorkspaceChoice key={user.id} actorId={user.id} returnTo={networkReturnIntent(query.continue)} workspaces={user.business_workspaces||[]} invitations={user.business_invitations||[]} providerAvailable={Boolean(user.provider_workspace_available)} providerLabel={transporterKindLabel(user.provider_operating_model)} canCreateProvider={await managedProviderSignupEligible(user.id)} startBusiness={query.start==='business'}/></ContentPolicyConsent></main></>;
}
