export const metadata={"title":"Manage partners","description":"Invite transport partners, manage connections and choose who can see your vehicles.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect} from 'next/navigation';
import Link from 'next/link';
import {networkPartnersIntent,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {Network,Search} from 'lucide-react';
import styles from '@/components/business-directory.module.css';
import {logisticsDirectoryPath} from '@/lib/logistics-directory-links';
import {NetworkViews} from '@/components/business-directory';
import {AccountNetwork} from '@/components/account-network';
import {InviteTransporter} from '@/components/invite-transporter';
import {VehicleSharingBoard,type SharingVehicle} from '@/components/vehicle-sharing-board';
import {Text} from '@/components/localization';
import {requireUser} from '@/lib/auth';
import {listPrivateCapacityNetwork} from '@/lib/private-capacity.js';
import {PageHeader} from '@/components/page-header';
import {Flash} from '@/components/flash';
import {FleetSetupEmpty} from '@/components/fleet-setup-empty';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {accountDirectoryPort} from '@/lib/account-directory';
import {managedBusinessContext} from '@/lib/identity/business-context.js';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import type {PartnerWorkspace} from '@/lib/partner-workspace.js';

async function partnerInviteAction(actorId:string,workspace?:PartnerWorkspace){
 if(workspace?.example)return null;
 const {error}=await createSupabaseAdminClient().rpc('manage_partner_invite',{
  actor_user_id:actorId,workspace_id:workspace?.id??null,member_revision:workspace?.membershipRevision??null,command:{action:'LIST'}
 });
 if(error&&['PARTNER_INVITE_ACCOUNT_REQUIRED','DIRECTORY_WORKSPACE_REQUIRED','DIRECTORY_FORBIDDEN','DIRECTORY_REVISION_CONFLICT'].includes(error.message))return null;
 return <InviteTransporter key={workspace?.id} workspace={workspace}/>;
}

export default async function DirectoryPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const query=await searchParams;
 const user=await requireUser(['TRANSPORTER','DRIVER','CUSTOMER','SHIPPER','RECEIVER'],{allowLimited:true});
 const provider=['TRANSPORTER','DRIVER'].includes(user.role);
 const tab=query.partners==='find'||query.partners===undefined&&(query.q||query.start==='broker')?'find':'connections';
 const term=tab==='find'?(query.partnerQuery??query.q):undefined;
 const intent=networkPartnersIntent('private',tab,term,query.workspace);
 const title=<Text message="Manage partners"/>;
 if(!provider||query.workspace!==undefined){
  const workspace=managedBusinessContext(user);
  if(!workspace&&!query.workspace)redirect(networkWorkspaceHref(intent));
  if(!workspace||query.workspace!==undefined&&(!intent||query.workspace!==workspace.id))return <div className="page stack"><PageHeader icon={Network} title={title}/><p><Text message="This selection is no longer available in this workspace."/></p><Link className="button secondary" href={networkWorkspaceHref(intent)}><Text message="Switch workspace"/></Link></div>;
  if(tab==='find'&&!term)redirect('/?view=directory');
  const invite=workspace.permissions.capacity&&workspace.permissions.team?await partnerInviteAction(user.id,workspace):null;
  return <div className="page private-capacity-network"><PageHeader icon={Network} title={title} subtitle={workspace.name} action={invite}/>
   <Flash error={query.error} success={query.success}/>
   <AccountNetwork key={`${workspace.id}:${workspace.membershipRevision}:${tab}:${term??''}`} workspace={workspace} canShareVehicles={false} canViewPrivateCapacity={workspace.permissions.capacity} initialView={tab==='find'?'FIND':'CONNECTIONS'} initialQuery={intent?term:undefined}/>
  </div>;
 }
 const findTeams=<Link className={styles.discover} href={logisticsDirectoryPath}>
  <Search aria-hidden="true"/><Text message="Discover logistics providers"/>
 </Link>;
 const vehicles=await listPrivateCapacityNetwork(user) as SharingVehicle[];
 if(user.driver_kind==='COMPANY'&&!vehicles.length)return <div className="page private-capacity-network"><PageHeader icon={Network} title={title}/><NetworkViews discoveryLink={findTeams} key={`${user.id}:${tab}:${term||''}`} initialDirectory={tab==='find'} initialQuery={term||''} sharingLabel="Vehicle sharing"><FleetSetupEmpty companyDriver fleetOwner={false}/></NetworkViews></div>;
 const connections=await accountDirectoryPort().acceptedConnections(user.id);
 const capabilities=providerWorkspaceCapabilities(user);
 const invite=user.active&&capabilities.ownsProviderAccount&&!user.exampleAccount?await partnerInviteAction(user.id):null;
 return <div className="page private-capacity-network">
  <PageHeader icon={Network} title={title} action={invite}/>
  <Flash error={query.error} success={query.success}/>
  <AccountNetwork key={JSON.stringify([user.id,tab,term,query.view,query.vehicle])} discoveryLink={findTeams} ownsTransporter={capabilities.ownsProviderAccount} canShareVehicles canBrowseBusinesses canViewPrivateCapacity={false} initialQuery={term||''} initialView={tab==='find'?'FIND':query.view==='vehicles'?'VEHICLES':'CONNECTIONS'}>
   {vehicles.length?<VehicleSharingBoard vehicles={vehicles} connections={connections} initialVehicleId={query.vehicle} origin={tab==='connections'&&query.view==='vehicles'&&capabilities.ownsProviderAccount?query.returnTo:undefined}/>:<FleetSetupEmpty companyDriver={user.driver_kind==='COMPANY'} fleetOwner={capabilities.canManageFleet}/>}
  </AccountNetwork>
</div>;
}
