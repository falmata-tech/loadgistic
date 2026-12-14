import {redirect} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {ownPracticePreference} from '@/lib/practice-preference';
import {PracticeWorkspace} from '@/components/practice-workspace';

export const dynamic='force-dynamic';
export const metadata={title:'Practice workspace',robots:{index:false,follow:false,nosnippet:true},alternates:{canonical:null},openGraph:null,twitter:null};

export default async function PracticePage({searchParams}:{searchParams:Promise<{from?:string}>}){
 const user=await requireUser(['CUSTOMER','TRANSPORTER','DRIVER','SHIPPER','RECEIVER'],{allowLimited:true});
 const capabilities=providerWorkspaceCapabilities(user);
 const workspace=user.selected_business_workspace;
 if(user.role==='CUSTOMER'&&!workspace)redirect('/workspaces');
 const hidden=await ownPracticePreference(user.id).catch(()=>null);
 const profile={role:user.role,fleet:capabilities.canManageFleet,drives:capabilities.drivesTruck,broker:workspace?.kind==='BROKER',operatingModel:user.provider_operating_model};
 const {from}=await searchParams;
 const returnTo=user.role==='CUSTOMER'?(from==='dispatch'?'/?view=private':'/app/business/account'):
  ['SHIPPER','RECEIVER'].includes(user.role)?'/app/tracking':
  from==='driver'?'/app/home':from==='fleet'?'/app/home/vehicles':'/app/more';
 return <PracticeWorkspace key={user.id+':'+(workspace?.id||user.role)} profile={profile} initialHidden={hidden} returnTo={returnTo} now={Date.now()}/>;
}
