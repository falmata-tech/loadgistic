export const metadata={"title":"Create shipment tracking","description":"Set up tracking for freight you have agreed to move.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};


import {Text} from '@/components/localization';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ClipboardPlus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderTrackingWorkspace } from '@/lib/provider-tracking.js';
import { PageHeader } from '@/components/page-header';
import { ProviderShipmentForm } from '@/components/provider-shipment-form';
import {FleetSetupEmpty} from '@/components/fleet-setup-empty';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {TrackingRequests} from '@/components/connect-tracking';

export default async function NewProviderShipmentPage(){
  const user=await requireUser();
  if(!['TRANSPORTER','DRIVER'].includes(user.role))redirect('/app/home?error=Only+transport+providers+can+start+Tracking.');
  const workspace=await getProviderTrackingWorkspace(user,{limit:1});
  if(workspace.access?.can_manage_tracking===false)redirect('/app/provider-shipments?error=Tracking+access+is+off.');
  const vehicles=workspace.vehicles||[];
  const capabilities=providerWorkspaceCapabilities(user);
  return <div className="page"><PageHeader icon={ClipboardPlus} title={<Text message="Start Tracking"/>} subtitle={<Text message="Give your shipment partners a private view of progress on the work you’ve agreed."/>} action={<Link className="button secondary" href="/app/provider-shipments"><ArrowLeft aria-hidden="true"/><Text message="Tracking"/></Link>}/>{vehicles.length?<><TrackingRequests/><ProviderShipmentForm vehicles={vehicles} lockVehicleSelection={!capabilities.canManageFleet}/></>:<FleetSetupEmpty companyDriver={user.driver_kind==='COMPANY'} fleetOwner={capabilities.canManageFleet}/>}</div>;
}
