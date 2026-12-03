export const metadata={"title":"Your shipments","description":"Manage the agreed freight your transport service is moving.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';

import {Text} from '@/components/localization';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, CalendarClock, ClipboardList, CirclePlus, MapPin, PackageCheck } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderTrackingWorkspace } from '@/lib/provider-tracking.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import {TrackingRequests} from '@/components/connect-tracking';

export default async function ProviderShipmentsPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  if(!['TRANSPORTER','DRIVER'].includes(user.role))redirect('/app/home');
  const query=await searchParams;
  const workspace=await getProviderTrackingWorkspace(user,{limit:100});
  const trackingAllowed=workspace.access?.can_manage_tracking!==false;
  if(!trackingAllowed)return <div className="page"><PageHeader icon={ClipboardList} title={<Text message="Tracking"/>} subtitle={<Text message="Your fleet owner controls access to assigned Tracking work."/>}/><Flash error={query.error} success={query.success}/><div className="empty-state"><ClipboardList aria-hidden="true"/><strong><Text message="Tracking access is off."/></strong><span><Text message="Ask your fleet owner to enable Tracking updates in Driver access."/></span><Link className="button secondary" href="/app/home"><Text message="Return to capacity"/></Link></div></div>;
  const shipments=workspace.shipments||[];
  const mayCreate=trackingAllowed;
  return <div className="page"><PageHeader icon={ClipboardList} title={<Text message="Tracking"/>} subtitle={<Text message="Keep brokers and customers informed with private shipment updates."/>} action={mayCreate?<Link className="button" href="/app/provider-shipments/new"><CirclePlus aria-hidden="true"/><Text message="Start Tracking"/></Link>:undefined}/><Flash error={query.error} success={query.success}/>
    {mayCreate&&workspace.vehicles?.length?<TrackingRequests/>:null}
    <div className="tracking-list provider-shipment-list">{shipments.map((shipment:any)=><Link href={`/app/provider-shipments/${shipment.id}`} className="tracking-row" key={shipment.id}>
      <div className="tracking-row-icon"><PackageCheck aria-hidden="true"/></div>
      <div><strong>{shipment.code}</strong>{isDemoTrackingShipment(shipment.id)?<DemoTrackingLabel/>:null}<div className="meta">{shipment.cargo_summary}</div></div>
      <div><div className="route"><MapPin aria-hidden="true"/>{shipment.origin}<span>→</span>{shipment.destination}</div><div className="meta"><CalendarClock aria-hidden="true"/><Text message=" Updated "/><DisplayDate value={shipment.updated_at} time/></div></div>
      <div><strong>{shipment.platform_number}</strong><div className="meta">{shipment.driver_name}</div></div>
      <StatusPill status={shipment.operational_status}/><ArrowRight aria-hidden="true"/>
    </Link>)}</div>
    {!shipments.length?<div className="empty-state"><ClipboardList aria-hidden="true"/><strong><Text message="No Tracking sessions yet."/></strong><span><Text message="Once the work is agreed, start Tracking and invite your shipment partners to follow its progress."/></span>{mayCreate?<Link className="button" href="/app/provider-shipments/new"><CirclePlus aria-hidden="true"/><Text message="Start Tracking"/></Link>:null}</div>:null}
  </div>;
}
