export const metadata={"title":"Your transport connections","description":"Invite transport partners, manage connections and choose who can see your vehicles.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect} from 'next/navigation';
import Link from 'next/link';
import {privatePartnersHref} from '@/lib/partner-workspace.js';
import {Network} from 'lucide-react';
import {AccountNetwork} from '@/components/account-network';
import {VehicleSharingBoard,type SharingVehicle} from '@/components/vehicle-sharing-board';
import {Text} from '@/components/localization';
import {requireUser} from '@/lib/auth';
import {listPrivateCapacityNetwork} from '@/lib/private-capacity.js';
import {PageHeader} from '@/components/page-header';
import {Flash} from '@/components/flash';
import {FleetSetupEmpty} from '@/components/fleet-setup-empty';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {accountDirectoryPort} from '@/lib/account-directory';

export default async function DirectoryPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const query=await searchParams;
 const user=await requireUser(['TRANSPORTER','DRIVER','CUSTOMER'],{allowLimited:true});
 const provider=user.role!=='CUSTOMER';
 if(!provider)redirect(privatePartnersHref(query.q||query.start==='broker'?'find':'connections',query.q));
 const vehicles=await listPrivateCapacityNetwork(user) as SharingVehicle[];
 if(user.driver_kind==='COMPANY'&&!vehicles.length)return <div className="page private-capacity-network"><PageHeader icon={Network} title={<Text message="Network"/>}/><FleetSetupEmpty companyDriver fleetOwner={false}/>{!user.hide_examples&&<Link className="button secondary small" href="/?view=example"><Text message="Explore example vehicles"/></Link>}</div>;
 const connections=provider?(await accountDirectoryPort().connections(user.id)).filter(item=>item.status==='ACCEPTED'):[];
 return <div className="page private-capacity-network">
  <PageHeader icon={Network} title={<Text message="Network"/>}/>
  <Flash error={query.error} success={query.success}/>
  <AccountNetwork initialQuery={typeof query.q==='string'?query.q.slice(0,120):''} canShareVehicles={provider} canViewPrivateCapacity={false} initialView={query.view==='vehicles'?'VEHICLES':'FIND'}>
   {vehicles.length?<VehicleSharingBoard vehicles={vehicles} connections={connections}/>:provider?<FleetSetupEmpty companyDriver={user.driver_kind==='COMPANY'} fleetOwner={providerWorkspaceCapabilities(user).canManageFleet}/>:null}
  </AccountNetwork>
  {!user.hide_examples&&!connections.length?<Link className="button secondary small" href="/?view=example"><Text message="Explore example vehicles"/></Link>:null}
 </div>;
}
