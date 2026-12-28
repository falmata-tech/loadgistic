export const metadata={"title":"Create shipment tracking","description":"Set up tracking for freight you have agreed to move.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};


import {Text} from '@/components/localization';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ClipboardPlus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderTrackingWorkspace } from '@/lib/provider-tracking.js';
import { PageHeader } from '@/components/page-header';
import { ProviderShipmentForm } from '@/components/provider-shipment-form';
import {FleetSetupEmpty} from '@/components/fleet-setup-empty';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import styles from '../history.module.css';

export default async function NewProviderShipmentPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  if(!['TRANSPORTER','DRIVER'].includes(user.role))redirect('/app/home?error=Only+transporters+can+start+Tracking.');
  const workspace=await getProviderTrackingWorkspace(user,{limit:1});
  if(workspace.access?.can_manage_tracking===false)redirect('/app/provider-shipments?error=Tracking+access+is+off.');
  const vehicles=workspace.vehicles||[];
  const query=await searchParams;
  const initialVehicleId=vehicles.some((vehicle:{id:string})=>vehicle.id===query.vehicleId)?query.vehicleId:'';
  const invalidSelection=Boolean(query.vehicleId&&!initialVehicleId);
  const returnTo=fleetReturnPath(query.returnTo,'');
  const capabilities=providerWorkspaceCapabilities(user);
  return <div className={`page ${styles.history}`}><PageHeader icon={ClipboardPlus} title={<Text message="Start Tracking"/>} action={<Link className="button secondary" href={returnTo||"/app/provider-shipments"}><ArrowLeft aria-hidden="true"/><Text message={returnTo?"Manage vehicles":"Tracking"}/></Link>}/>{invalidSelection?<p role="alert" className="alert error"><Text message="This vehicle is no longer available for Tracking."/></p>:vehicles.length?<ProviderShipmentForm fleetOwner={capabilities.ownsProviderAccount&&user.provider_operating_model==='FLEET_TRANSPORTER'} vehicles={vehicles} initialVehicleId={initialVehicleId} returnTo={returnTo} lockVehicleSelection={!capabilities.canManageFleet}/>:<FleetSetupEmpty companyDriver={user.driver_kind==='COMPANY'} fleetOwner={capabilities.canManageFleet}/>}</div>;
}
